from types import SimpleNamespace

from app.api.schemas.disciplina import MetricaAcademicaSchema
from app.domain.metricas_lai import mesclar_metricas_disciplina
from app.pipeline.extractors.lai_extractor import LAIExtractor


def _comunidade(
    ano: int,
    semestre: int,
    matriculados: int,
    aprovados: int,
    reprovados_nota: int = 0,
    reprovados_falta: int = 0,
    trancamentos: int = 0,
    taxa_aprovacao: float | None = None,
    suprimida: bool = False,
) -> SimpleNamespace:
    return SimpleNamespace(
        ano=ano,
        semestre=semestre,
        matriculados=matriculados,
        aprovados=aprovados,
        reprovados_nota=reprovados_nota,
        reprovados_falta=reprovados_falta,
        trancamentos=trancamentos,
        taxa_aprovacao=taxa_aprovacao,
        amostragem_suprimida_lgpd=suprimida,
    )


def _oficial(
    ano: int,
    semestre: int,
    matriculados: int,
    aprovados: int,
    reprovados_nota: int = 0,
    reprovados_falta: int = 0,
    trancamentos: int = 0,
    taxa_aprovacao: float | None = None,
) -> SimpleNamespace:
    return SimpleNamespace(
        ano=ano,
        semestre=semestre,
        matriculados=matriculados,
        aprovados=aprovados,
        reprovados_nota=reprovados_nota,
        reprovados_falta=reprovados_falta,
        trancamentos=trancamentos,
        taxa_aprovacao=taxa_aprovacao,
    )


def test_schema_metrica_academica_define_origem_comunidade_por_padrao():
    orm_obj = _comunidade(2024, 1, 60, 45, 8, 4, 3, 75.0, False)
    schema = MetricaAcademicaSchema.model_validate(orm_obj)
    assert schema.origem == "SIGAA_COMUNIDADE"
    assert schema.matriculados == 60


def test_mesclar_com_lista_oficial_vazia_preserva_comunidade_e_consolidada():
    comunidade = [_comunidade(2024, 1, 60, 45, 8, 4, 3, 75.0, False)]
    consolidada = SimpleNamespace(
        matriculados=60,
        aprovados=45,
        reprovados_nota=8,
        reprovados_falta=4,
        trancamentos=3,
        taxa_aprovacao_acumulada=75.0,
        total_turmas_suprimidas=0,
    )

    metricas, mc = mesclar_metricas_disciplina(comunidade, [], consolidada)

    assert len(metricas) == 1
    assert metricas[0].origem == "SIGAA_COMUNIDADE"
    assert metricas[0].matriculados == 60
    assert mc is not None
    assert mc.matriculados == 60
    assert mc.taxa_aprovacao_acumulada == 75.0


def test_mesclar_prioriza_comunidade_valida_e_preenche_lacunas_e_suprimidas():
    c_valida = _comunidade(2024, 1, 5, 4, 1, 0, 0, 80.0, False)
    c_suprimida = _comunidade(2024, 2, 4, 3, 1, 0, 0, None, True)
    comunidade_original = [c_valida, c_suprimida]

    oficiais = [
        _oficial(2024, 1, 500, 400, 50, 20, 30, 80.0),
        _oficial(2024, 2, 100, 70, 15, 5, 10, 70.0),
        _oficial(2025, 1, 200, 150, 30, 10, 10, 75.0),
    ]
    consolidada = SimpleNamespace(
        matriculados=9,
        aprovados=7,
        reprovados_nota=2,
        reprovados_falta=0,
        trancamentos=0,
        taxa_aprovacao_acumulada=77.78,
        total_turmas_suprimidas=1,
    )

    metricas, mc = mesclar_metricas_disciplina(comunidade_original, oficiais, consolidada)

    assert len(comunidade_original) == 2
    por_periodo = {(m.ano, m.semestre): m for m in metricas}

    assert por_periodo[(2024, 1)].origem == "SIGAA_COMUNIDADE"
    assert por_periodo[(2024, 1)].matriculados == 5

    assert por_periodo[(2024, 2)].origem == "LAI"
    assert por_periodo[(2024, 2)].matriculados == 100
    assert por_periodo[(2024, 2)].amostragem_suprimida_lgpd is False

    assert por_periodo[(2025, 1)].origem == "LAI"
    assert por_periodo[(2025, 1)].matriculados == 200

    assert mc is not None
    assert mc.matriculados == 5 + 100 + 200
    assert mc.aprovados == 4 + 70 + 150
    assert mc.reprovados_nota == 1 + 15 + 30
    assert mc.reprovados_falta == 0 + 5 + 10
    assert mc.trancamentos == 0 + 10 + 10
    assert mc.total_turmas_suprimidas == 0
    assert mc.taxa_aprovacao_acumulada == 73.44


def test_mesclar_sem_consolidada_persistida_soma_oficiais_selecionados():
    oficiais = [_oficial(2025, 2, 100, 65, 20, 5, 10, 65.0)]
    metricas, mc = mesclar_metricas_disciplina([], oficiais, None)

    assert len(metricas) == 1
    assert metricas[0].origem == "LAI"
    assert mc is not None
    assert mc.matriculados == 100
    assert mc.aprovados == 65
    assert mc.taxa_aprovacao_acumulada == 65.0


def test_lai_extractor_respeita_aspas_filtra_verao_suprimidos_e_malformados(tmp_path):
    csv_content = "\n".join(
        [
            "ano,periodo,codigo_disciplina,disciplina,situacao_matricula,quantidade,observacao",
            '2024,1,ART0001,"ARTES, CULTURA E SOCIEDADE",Aprovado,40,',
            '2024,1,ART0001,"ARTES, CULTURA E SOCIEDADE",Reprovados por Nota,5,',
            '2024,1,ART0001,"ARTES, CULTURA E SOCIEDADE",Reprovado por Falta,2,',
            '2024,1,ART0001,"ARTES, CULTURA E SOCIEDADE",Trancado,3,',
            "2024,4,ART0001,VERAO TESTE,Aprovado,30,",
            "2024,2,SUP0001,DISCIPLINA SUPRIMIDA,Aprovado,,Contagens suprimidas por protecao",
            "2025,2,VIS0065,DESENHO 2,Aprovado,Contagens suprimidas sem virgula",
        ]
    )
    csv_file = tmp_path / "lai_amostra.csv"
    csv_file.write_text(csv_content, encoding="utf-8")

    extractor = LAIExtractor()
    resultado = extractor.extract(str(csv_file))

    assert resultado.linhas_lidas == 7
    assert resultado.linhas_malformadas == 1
    assert resultado.pares_verao_descartados == 1
    assert resultado.pares_suprimidos_descartados == 1
    assert len(resultado.registros) == 1

    reg = resultado.registros[0]
    assert reg.codigo_disciplina == "ART0001"
    assert reg.ano == 2024
    assert reg.semestre == 1
    assert reg.matriculados == 50
    assert reg.aprovados == 40
    assert reg.reprovados_nota == 5
    assert reg.reprovados_falta == 2
    assert reg.trancamentos == 3
    assert float(reg.taxa_aprovacao) == 80.0
