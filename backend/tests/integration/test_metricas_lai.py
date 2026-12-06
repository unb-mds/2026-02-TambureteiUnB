from app.models.amostra_historico import AmostraHistorico
from app.models.disciplina import Disciplina
from app.models.doacao import DoacaoEstatistica
from app.models.estatistica_consolidada import EstatisticaConsolidada
from app.models.metrica import (
    MetricaAcademica,
    MetricaAcademicaLAI,
    MetricaConsolidada,
)
from app.pipeline.runner import ETLRunner


def _criar_disc(db, codigo: str, slug: str, nome: str, depto: str = "LAITEST") -> Disciplina:
    d = Disciplina(codigo=codigo, slug=slug, nome=nome, departamento=depto)
    db.add(d)
    db.commit()
    db.refresh(d)
    return d


def test_regressao_tabela_oficial_vazia_mantem_resposta_atual_com_origem_comunidade(client, db):
    disc = _criar_disc(db, "LAI0001", "lai-vazia-teste", "Disciplina Sem LAI")
    db.add(
        MetricaAcademica(
            disciplina_id=disc.id,
            ano=2024,
            semestre=1,
            matriculados=50,
            aprovados=40,
            reprovados_nota=5,
            reprovados_falta=2,
            trancamentos=3,
            taxa_aprovacao=80.0,
            amostragem_suprimida_lgpd=False,
        )
    )
    db.add(
        MetricaConsolidada(
            disciplina_id=disc.id,
            matriculados=50,
            aprovados=40,
            reprovados_nota=5,
            reprovados_falta=2,
            trancamentos=3,
            taxa_aprovacao_acumulada=80.0,
            total_turmas_suprimidas=0,
        )
    )
    db.commit()

    resp = client.get(f"/cadeiras/{disc.slug}")
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["metricas"]) == 1
    assert body["metricas"][0]["matriculados"] == 50
    assert body["metricas"][0]["origem"] == "SIGAA_COMUNIDADE"
    assert body["metrica_consolidada"]["matriculados"] == 50


def test_carga_lai_dry_run_idempotencia_e_isolamento_de_tabelas(db, tmp_path):
    disc = _criar_disc(db, "LAI0002", "lai-carga-isolada", "Disciplina Carga LAI")
    db.add(
        MetricaAcademica(
            disciplina_id=disc.id,
            ano=2024,
            semestre=1,
            matriculados=30,
            aprovados=25,
            reprovados_nota=3,
            reprovados_falta=1,
            trancamentos=1,
            taxa_aprovacao=83.33,
            amostragem_suprimida_lgpd=False,
        )
    )
    db.commit()

    antes_ma = db.query(MetricaAcademica).count()
    antes_mc = db.query(MetricaConsolidada).count()
    antes_ah = db.query(AmostraHistorico).count()
    antes_de = db.query(DoacaoEstatistica).count()
    antes_ec = db.query(EstatisticaConsolidada).count()

    csv_path = tmp_path / "lai_carga.csv"
    csv_path.write_text(
        "\n".join(
            [
                "ano,periodo,codigo_disciplina,disciplina,situacao_matricula,quantidade,observacao",
                "2024,1,LAI0002,Disciplina Carga LAI,Aprovado,100,",
                "2024,1,LAI0002,Disciplina Carga LAI,Trancado,20,",
                "2024,2,LAI0002,Disciplina Carga LAI,Aprovado,80,",
                "2024,2,LAI0002,Disciplina Carga LAI,Reprovados por Nota,20,",
                "2025,1,NAOEX99,Disciplina Fora Catalogo,Aprovado,50,",
            ]
        ),
        encoding="utf-8",
    )

    runner = ETLRunner()
    res_dry = runner.run_lai_pipeline(input_file=str(csv_path), dry_run=True, db=db)
    assert res_dry["codigos_sem_correspondencia"] == ["NAOEX99"]
    assert db.query(MetricaAcademicaLAI).filter_by(disciplina_id=disc.id).count() == 0

    res_1 = runner.run_lai_pipeline(input_file=str(csv_path), dry_run=False, db=db)
    assert res_1["loaded"]["metricas_lai"] == 2
    assert res_1["codigos_sem_correspondencia"] == ["NAOEX99"]

    res_2 = runner.run_lai_pipeline(input_file=str(csv_path), dry_run=False, db=db)
    assert res_2["loaded"]["metricas_lai"] == 2
    assert db.query(MetricaAcademicaLAI).filter_by(disciplina_id=disc.id).count() == 2

    assert db.query(MetricaAcademica).count() == antes_ma
    assert db.query(MetricaConsolidada).count() == antes_mc
    assert db.query(AmostraHistorico).count() == antes_ah
    assert db.query(DoacaoEstatistica).count() == antes_de
    assert db.query(EstatisticaConsolidada).count() == antes_ec


def test_leitura_mescla_fontes_sem_contaminar_orm_e_ordena_catalogo(client, db):
    d_mista = _criar_disc(db, "LAI0003", "alfa-mista", "Alfa Mista", "LAIMRG")
    d_so_lai = _criar_disc(db, "LAI0004", "zebra-so-lai", "Zebra So LAI", "LAIMRG")
    _criar_disc(db, "LAI0005", "beta-vazia", "Beta Vazia", "LAIMRG")

    db.add_all(
        [
            MetricaAcademica(
                disciplina_id=d_mista.id,
                ano=2024,
                semestre=1,
                matriculados=60,
                aprovados=45,
                reprovados_nota=8,
                reprovados_falta=4,
                trancamentos=3,
                taxa_aprovacao=75.0,
                amostragem_suprimida_lgpd=False,
            ),
            MetricaAcademica(
                disciplina_id=d_mista.id,
                ano=2024,
                semestre=2,
                matriculados=2,
                aprovados=2,
                reprovados_nota=0,
                reprovados_falta=0,
                trancamentos=0,
                taxa_aprovacao=None,
                amostragem_suprimida_lgpd=True,
            ),
            MetricaConsolidada(
                disciplina_id=d_mista.id,
                matriculados=62,
                aprovados=47,
                reprovados_nota=8,
                reprovados_falta=4,
                trancamentos=3,
                taxa_aprovacao_acumulada=75.81,
                total_turmas_suprimidas=1,
            ),
            MetricaAcademicaLAI(
                disciplina_id=d_mista.id,
                ano=2024,
                semestre=1,
                matriculados=500,
                aprovados=400,
                reprovados_nota=50,
                reprovados_falta=25,
                trancamentos=25,
                taxa_aprovacao=80.0,
            ),
            MetricaAcademicaLAI(
                disciplina_id=d_mista.id,
                ano=2024,
                semestre=2,
                matriculados=140,
                aprovados=105,
                reprovados_nota=20,
                reprovados_falta=5,
                trancamentos=10,
                taxa_aprovacao=75.0,
            ),
            MetricaAcademicaLAI(
                disciplina_id=d_mista.id,
                ano=2025,
                semestre=1,
                matriculados=200,
                aprovados=150,
                reprovados_nota=30,
                reprovados_falta=10,
                trancamentos=10,
                taxa_aprovacao=75.0,
            ),
            MetricaAcademicaLAI(
                disciplina_id=d_so_lai.id,
                ano=2025,
                semestre=1,
                matriculados=100,
                aprovados=90,
                reprovados_nota=5,
                reprovados_falta=2,
                trancamentos=3,
                taxa_aprovacao=90.0,
            ),
        ]
    )
    db.commit()

    detalhe = client.get(f"/cadeiras/{d_mista.slug}")
    assert detalhe.status_code == 200
    payload = detalhe.json()
    por_sem = {(m["ano"], m["semestre"]): m for m in payload["metricas"]}

    assert por_sem[(2024, 1)]["matriculados"] == 60
    assert por_sem[(2024, 1)]["origem"] == "SIGAA_COMUNIDADE"

    assert por_sem[(2024, 2)]["matriculados"] == 140
    assert por_sem[(2024, 2)]["origem"] == "LAI"

    assert por_sem[(2025, 1)]["matriculados"] == 200
    assert por_sem[(2025, 1)]["origem"] == "LAI"

    assert payload["metrica_consolidada"]["matriculados"] == 400
    assert payload["metrica_consolidada"]["aprovados"] == 300
    assert payload["metrica_consolidada"]["taxa_aprovacao_acumulada"] == 75.0
    assert payload["metrica_consolidada"]["total_turmas_suprimidas"] == 0

    lista = client.get("/cadeiras?departamento=LAIMRG")
    assert lista.status_code == 200
    codigos = [i["codigo"] for i in lista.json()]
    assert codigos == ["LAI0003", "LAI0004", "LAI0005"]

    catalogo = client.get("/catalogo/cadeiras?departamento=LAIMRG")
    assert catalogo.status_code == 200
    assert [i["codigo"] for i in catalogo.json()["items"]] == ["LAI0003", "LAI0004", "LAI0005"]

    db.flush()
    linhas_ma = (
        db.query(MetricaAcademica)
        .filter(MetricaAcademica.disciplina_id == d_mista.id)
        .all()
    )
    assert len(linhas_ma) == 2
    mc_db = (
        db.query(MetricaConsolidada)
        .filter(MetricaConsolidada.disciplina_id == d_mista.id)
        .one()
    )
    assert mc_db.matriculados == 62
