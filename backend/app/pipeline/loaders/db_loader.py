from typing import Any, Dict, List, Optional, Set, Tuple
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.curso import Curso, CursoDisciplina
from app.models.disciplina import Disciplina
from app.models.professor import Professor
from app.models.turma import Turma
from app.models.metrica import (
    MetricaAcademica,
    MetricaAcademicaLAI,
    MetricaConsolidada,
    MetricaCurso,
)
from app.pipeline.loaders.base import BaseLoader
from app.pipeline.schemas.sigaa import (
    SIGAADisciplinaClean,
    SIGAADocenteClean,
    SIGAATurmaClean,
    SIGAACursoClean,
)
from app.pipeline.schemas.metricas import MetricaAcademicaClean


class DatabaseLoader(BaseLoader):
    """
    Carregador relacional otimizado para persistência dos dados no PostgreSQL 17.
    
    Características:
    - Prevenção do problema N+1 através de pré-carregamento em memória (batch hashing).
    - Resolução determinística e inequívoca de disciplinas por código acadêmico canônico.
    - Vinculação exata de docentes por correspondência normalizada (sem falsos positivos de wildcard).
    - Persistência explícita do indicador de supressão LGPD (RN07).
    - Idempotência transacional (upsert com flush periódico e commit atômico).
    """

    def __init__(self, db_session: Optional[Session] = None):
        super().__init__(name="DatabaseLoader")
        self._external_session = db_session

    @staticmethod
    def ensure_schema_up_to_date():
        """Aplica migrações pendentes do Alembic até a revisão head."""
        try:
            import os
            from alembic.config import Config
            from alembic import command
            
            base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
            alembic_ini = os.path.join(base_dir, "alembic.ini")
            if os.path.exists(alembic_ini):
                cfg = Config(alembic_ini)
                command.upgrade(cfg, "head")
        except Exception:
            # Em ambiente sem banco configurado ou teste unitário isolado, não interrompe execução
            pass

    def _get_session(self) -> Session:
        return self._external_session if self._external_session is not None else SessionLocal()

    def load(self, data: Dict[str, Any], **kwargs) -> Dict[str, int]:
        """Persiste todos os dados transformados em uma única transação atômica."""
        stats = {
            "cursos_carregados": 0,
            "disciplinas_carregadas": 0,
            "professores_carregados": 0,
            "turmas_carregadas": 0,
            "metricas_carregadas": 0,
            "metricas_consolidadas_carregadas": 0,
            "metricas_cursos_carregadas": 0,
        }

        db = self._get_session()
        owns_session = self._external_session is None

        try:
            if owns_session:
                self.ensure_schema_up_to_date()

            if "cursos" in data and data["cursos"]:
                stats["cursos_carregados"] = self.load_cursos(db, data["cursos"])

            if "disciplinas" in data:
                stats["disciplinas_carregadas"] = self.load_disciplinas(db, data["disciplinas"])

            if "docentes" in data:
                stats["professores_carregados"] = self.load_professores(db, data["docentes"])

            if "turmas" in data:
                stats["turmas_carregadas"] = self.load_turmas(db, data["turmas"])

            if "metricas" in data:
                stats["metricas_carregadas"] = self.load_metricas(
                    db,
                    data["metricas"],
                    metricas_suprimidas=data.get("metricas_suprimidas"),
                )

            if "metricas_consolidadas" in data:
                stats["metricas_consolidadas_carregadas"] = self.load_metricas_consolidadas(db, data["metricas_consolidadas"])

            if "metricas_cursos" in data and data["metricas_cursos"]:
                stats["metricas_cursos_carregadas"] = self.load_metricas_cursos(db, data["metricas_cursos"])

            db.commit()
            self.logger.info(f"Carga no banco concluída com sucesso: {stats}")
        except Exception as e:
            db.rollback()
            self.logger.error(f"Erro durante a carga no banco de dados. Rollback efetuado: {e}")
            raise
        finally:
            if owns_session:
                db.close()

        return stats

    def load_cursos(self, db: Session, cursos: List[SIGAACursoClean]) -> int:
        """Insere ou atualiza cursos acadêmicos evitando duplicações."""
        if not cursos:
            return 0
        existing_by_slug = {c.slug: c for c in db.query(Curso).all()}
        count = 0
        for item in cursos:
            c = existing_by_slug.get(item.slug)
            if c:
                c.nome = item.nome
                if item.codigo_mec and c.codigo_mec != item.codigo_mec:
                    mec_ocupado = any(other.codigo_mec == item.codigo_mec and other.id != c.id for other in existing_by_slug.values() if other.id is not None)
                    if not mec_ocupado:
                        c.codigo_mec = item.codigo_mec
                    else:
                        self.logger.warning(
                            f"Código MEC '{item.codigo_mec}' já está associado a outro curso. Mantendo '{c.codigo_mec}' para '{c.slug}'."
                        )
                if item.campus:
                    c.campus = item.campus
                if item.grau:
                    c.grau = item.grau
                if item.turno:
                    c.turno = item.turno
            else:
                codigo_mec = item.codigo_mec
                if codigo_mec and any(other.codigo_mec == codigo_mec for other in existing_by_slug.values()):
                    self.logger.warning(
                        f"Código MEC '{codigo_mec}' duplicado ao criar curso '{item.slug}'. Curso será criado sem código MEC duplicado."
                    )
                    codigo_mec = None

                novo = Curso(
                    nome=item.nome,
                    slug=item.slug,
                    codigo_mec=codigo_mec,
                    campus=item.campus,
                    grau=item.grau,
                    turno=item.turno,
                )
                db.add(novo)
                existing_by_slug[item.slug] = novo
                count += 1
        db.flush()
        return count

    def load_disciplinas(self, db: Session, disciplinas: List[SIGAADisciplinaClean]) -> int:
        """
        Insere ou atualiza disciplinas canônicas evitando consultas N+1.
        Resolução determinística: prioriza código canônico; fallback em slug.
        Atualiza também os vínculos com cursos_disciplinas.
        """
        if not disciplinas:
            return 0

        # Pré-carregamento em batch para eliminar N+1
        existing_by_codigo: Dict[str, Disciplina] = {
            d.codigo.upper(): d for d in db.query(Disciplina).filter(Disciplina.codigo.isnot(None)).all()
        }
        existing_by_slug: Dict[str, Disciplina] = {
            d.slug: d for d in db.query(Disciplina).all()
        }
        cursos_by_slug = {c.slug: c.id for c in db.query(Curso).all()}
        existing_cds = {
            (cd.curso_id, cd.disciplina_id): cd
            for cd in db.query(CursoDisciplina).all()
        }

        count = 0
        for item in disciplinas:
            codigo_key = item.codigo.strip().upper() if item.codigo else ""
            existing: Optional[Disciplina] = None

            # Resolução inequívoca por código; fallback por slug APENAS quando não houver código
            if codigo_key and codigo_key in existing_by_codigo:
                existing = existing_by_codigo[codigo_key]
            elif not codigo_key and item.slug in existing_by_slug:
                existing = existing_by_slug[item.slug]

            if existing:
                existing.nome = item.nome
                if item.departamento:
                    existing.departamento = item.departamento
                if item.creditos is not None:
                    existing.creditos = item.creditos
                if item.carga_horaria is not None:
                    existing.carga_horaria = item.carga_horaria
                if item.ementa:
                    existing.ementa = item.ementa
                if item.pre_requisitos:
                    existing.pre_requisitos = item.pre_requisitos
                if item.co_requisitos:
                    existing.co_requisitos = item.co_requisitos
                if item.equivalencias:
                    existing.equivalencias = item.equivalencias
                target_disc = existing
            else:
                slug_to_use = item.slug
                if slug_to_use in existing_by_slug:
                    slug_to_use = f"{item.slug}-{codigo_key.lower()}" if codigo_key else f"{item.slug}-1"

                nova = Disciplina(
                    codigo=codigo_key or None,
                    slug=slug_to_use,
                    nome=item.nome,
                    departamento=item.departamento,
                    creditos=item.creditos,
                    carga_horaria=item.carga_horaria,
                    ementa=item.ementa,
                    pre_requisitos=item.pre_requisitos,
                    co_requisitos=item.co_requisitos,
                    equivalencias=item.equivalencias,
                )
                db.add(nova)
                db.flush()
                if codigo_key:
                    existing_by_codigo[codigo_key] = nova
                existing_by_slug[slug_to_use] = nova
                target_disc = nova

            # Atualiza vínculos da disciplina com a tabela associativa cursos_disciplinas
            cursos_vinculos = getattr(item, "cursos", [])
            if cursos_vinculos and target_disc and target_disc.id:
                for c_vinc in cursos_vinculos:
                    c_slug = getattr(c_vinc, "curso_slug", None) or (c_vinc.get("curso_slug") if isinstance(c_vinc, dict) else None)
                    cid = cursos_by_slug.get(c_slug)
                    if cid:
                        pair = (cid, target_disc.id)
                        p_sug = getattr(c_vinc, "periodo_sugerido", None) if not isinstance(c_vinc, dict) else c_vinc.get("periodo_sugerido")
                        is_obrig = getattr(c_vinc, "is_obrigatoria", True) if not isinstance(c_vinc, dict) else c_vinc.get("is_obrigatoria", True)
                        nat = getattr(c_vinc, "natureza", "Obrigatoria") if not isinstance(c_vinc, dict) else c_vinc.get("natureza", "Obrigatoria")
                        cd_obj = existing_cds.get(pair)
                        if cd_obj:
                            cd_obj.periodo_sugerido = p_sug
                            cd_obj.is_obrigatoria = is_obrig
                            cd_obj.natureza = nat
                        else:
                            new_cd = CursoDisciplina(
                                curso_id=cid,
                                disciplina_id=target_disc.id,
                                periodo_sugerido=p_sug,
                                is_obrigatoria=is_obrig,
                                natureza=nat,
                            )
                            db.add(new_cd)
                            existing_cds[pair] = new_cd

            count += 1

        db.flush()
        return count

    def load_professores(self, db: Session, docentes: List[SIGAADocenteClean]) -> int:
        """
        Insere ou atualiza professores utilizando comparação de nome normalizado exato.
        Elimina consultas N+1 via hashmap pré-carregado.
        """
        if not docentes:
            return 0

        # Pré-carregamento de todos os professores em memória
        existing_by_nome: Dict[str, Professor] = {
            p.nome.strip().lower(): p for p in db.query(Professor).all()
        }

        count = 0
        for item in docentes:
            nome_key = item.nome.strip().lower()
            existing = existing_by_nome.get(nome_key)

            if existing:
                if item.departamento:
                    if not existing.departamento:
                        existing.departamento = item.departamento[:255]
                    elif item.departamento != existing.departamento:
                        deptos_existentes = set(d.strip() for d in existing.departamento.split(","))
                        deptos_novos = set(d.strip() for d in item.departamento.split(","))
                        merged = ", ".join(sorted(deptos_existentes | deptos_novos))
                        if len(merged) > 255:
                            merged = merged[:252] + "..."
                        existing.departamento = merged
            else:
                depto_val = item.departamento[:255] if item.departamento else None
                novo = Professor(
                    nome=item.nome.strip(),
                    departamento=depto_val,
                )
                db.add(novo)
                db.flush()
                existing_by_nome[nome_key] = novo

            count += 1

        db.flush()
        return count

    # Alias semântico para a entidade docentes do pipeline
    load_docentes = load_professores

    def load_turmas(self, db: Session, turmas: List[SIGAATurmaClean]) -> int:
        """
        Insere ou atualiza turmas e associa docentes de forma estrita e sem consultas N+1.
        """
        if not turmas:
            return 0

        # 1. Pré-carregamento de disciplinas por código canônico (e fallback por slug)
        disciplinas_by_code: Dict[str, Disciplina] = {
            d.codigo.upper(): d for d in db.query(Disciplina).filter(Disciplina.codigo.isnot(None)).all()
        }
        disciplinas_by_slug: Dict[str, Disciplina] = {
            d.slug: d for d in db.query(Disciplina).all()
        }

        # 2. Pré-carregamento de professores por nome exato normalizado
        professores_by_nome: Dict[str, Professor] = {
            p.nome.strip().lower(): p for p in db.query(Professor).all()
        }

        # 3. Pré-carregamento de turmas existentes para os semestres do payload
        semestres_payload = list({t.semestre for t in turmas})
        existing_turmas_map: Dict[tuple, Turma] = {
            (t.disciplina_id, t.codigo_turma, t.semestre): t
            for t in db.query(Turma).filter(Turma.semestre.in_(semestres_payload)).all()
        }

        count = 0
        for item in turmas:
            cod_key = item.codigo_disciplina.strip().upper()
            disciplina: Optional[Disciplina] = None

            # Resolução determinística: prioriza código canônico
            if cod_key and cod_key in disciplinas_by_code:
                disciplina = disciplinas_by_code[cod_key]
            elif not cod_key and item.slug_disciplina in disciplinas_by_slug:
                disciplina = disciplinas_by_slug[item.slug_disciplina]

            if not disciplina:
                self.logger.warning(
                    f"Disciplina '{item.codigo_disciplina}' não localizada no banco. "
                    f"Ignorando turma '{item.codigo_turma}' ({item.semestre})."
                )
                continue

            turma_key = (disciplina.id, item.codigo_turma, item.semestre)
            turma = existing_turmas_map.get(turma_key)

            if turma:
                turma.horario = item.horario or turma.horario
                turma.local = item.local or turma.local
                if item.capacidade is not None:
                    turma.capacidade = item.capacidade
                if item.amostragem_suprimida_lgpd:
                    turma.matriculados = None
                elif item.matriculados is not None:
                    turma.matriculados = item.matriculados
            else:
                turma = Turma(
                    disciplina_id=disciplina.id,
                    codigo_turma=item.codigo_turma,
                    semestre=item.semestre,
                    horario=item.horario,
                    local=item.local,
                    capacidade=item.capacidade,
                    matriculados=None if item.amostragem_suprimida_lgpd else item.matriculados,
                )
                db.add(turma)
                db.flush()
                existing_turmas_map[turma_key] = turma

            # Vinculação estrita de docentes (correspondência exata de nome, sem falsos positivos)
            current_profs_ids: Set[int] = {p.id for p in turma.professores}
            for doc_nome in item.docentes:
                doc_key = doc_nome.strip().lower()
                prof = professores_by_nome.get(doc_key)
                if prof and prof.id not in current_profs_ids:
                    turma.professores.append(prof)
                    current_profs_ids.add(prof.id)

            count += 1

        db.flush()
        return count

    def load_metricas(
        self,
        db: Session,
        metricas: List[MetricaAcademicaClean],
        metricas_suprimidas: Optional[List[MetricaAcademicaClean]] = None,
    ) -> int:
        """
        Insere ou atualiza métricas históricas agregadas com persistência do indicador LGPD.
        Elimina consultas N+1 via batch hashing.
        Reconciliação LGPD (RN07): Remove do banco métricas que se tornaram suprimidas.
        """
        if not metricas and not metricas_suprimidas:
            return 0

        disciplinas_by_code: Dict[str, Disciplina] = {
            d.codigo.upper(): d for d in db.query(Disciplina).filter(Disciplina.codigo.isnot(None)).all()
        }
        disciplinas_by_slug: Dict[str, Disciplina] = {
            d.slug: d for d in db.query(Disciplina).all()
        }

        # Pré-carrega métricas existentes em um mapa (disciplina_id, ano, semestre)
        existing_metricas_map: Dict[tuple, MetricaAcademica] = {
            (m.disciplina_id, m.ano, m.semestre): m
            for m in db.query(MetricaAcademica).all()
        }

        # 1. Reconciliação LGPD RN07: Remove registros previamente persistidos que agora possuem baixa amostragem
        if metricas_suprimidas:
            for m_sup in metricas_suprimidas:
                cod_key = m_sup.codigo_disciplina.strip().upper()
                disciplina_sup: Optional[Disciplina] = None

                if cod_key and cod_key in disciplinas_by_code:
                    disciplina_sup = disciplinas_by_code[cod_key]
                elif not cod_key and m_sup.slug_disciplina in disciplinas_by_slug:
                    disciplina_sup = disciplinas_by_slug[m_sup.slug_disciplina]

                if not disciplina_sup:
                    continue

                metrica_key_sup = (disciplina_sup.id, m_sup.ano, m_sup.semestre)
                existing_sup = existing_metricas_map.get(metrica_key_sup)
                if existing_sup:
                    db.delete(existing_sup)
                    del existing_metricas_map[metrica_key_sup]
                    self.logger.warning(
                        f"LGPD RN07: Registro previamente persistido da disciplina '{cod_key}' "
                        f"({m_sup.ano}/{m_sup.semestre}) foi suprimido e excluído de metricas_academicas."
                    )

        count = 0
        for item in metricas:
            cod_key = item.codigo_disciplina.strip().upper()
            disciplina: Optional[Disciplina] = None

            if cod_key and cod_key in disciplinas_by_code:
                disciplina = disciplinas_by_code[cod_key]
            elif not cod_key and item.slug_disciplina in disciplinas_by_slug:
                disciplina = disciplinas_by_slug[item.slug_disciplina]

            if not disciplina:
                continue

            metrica_key = (disciplina.id, item.ano, item.semestre)
            existing = existing_metricas_map.get(metrica_key)

            if existing:
                existing.matriculados = item.matriculados
                existing.aprovados = item.aprovados
                existing.reprovados_nota = item.reprovados_nota
                existing.reprovados_falta = item.reprovados_falta
                existing.trancamentos = item.trancamentos
                existing.taxa_aprovacao = item.taxa_aprovacao
                existing.amostragem_suprimida_lgpd = item.amostragem_suprimida_lgpd
            else:
                nova_metrica = MetricaAcademica(
                    disciplina_id=disciplina.id,
                    ano=item.ano,
                    semestre=item.semestre,
                    matriculados=item.matriculados,
                    aprovados=item.aprovados,
                    reprovados_nota=item.reprovados_nota,
                    reprovados_falta=item.reprovados_falta,
                    trancamentos=item.trancamentos,
                    taxa_aprovacao=item.taxa_aprovacao,
                    amostragem_suprimida_lgpd=item.amostragem_suprimida_lgpd,
                )
                db.add(nova_metrica)
                db.flush()
                existing_metricas_map[metrica_key] = nova_metrica

            count += 1

        db.flush()
        return count

    def load_metricas_consolidadas(self, db: Session, consolidadas: List[Dict[str, Any]]) -> int:
        """
        Insere ou atualiza métricas consolidadas agregadas da disciplina (RN07 - LGPD).
        Garante a integridade do acumulado geral da matéria incluindo turmas suprimidas.
        """
        if not consolidadas:
            return 0

        disciplinas_by_code: Dict[str, Disciplina] = {
            d.codigo.upper(): d for d in db.query(Disciplina).filter(Disciplina.codigo.isnot(None)).all()
        }
        disciplinas_by_slug: Dict[str, Disciplina] = {
            d.slug: d for d in db.query(Disciplina).all()
        }

        existing_map: Dict[int, MetricaConsolidada] = {
            mc.disciplina_id: mc for mc in db.query(MetricaConsolidada).all()
        }

        count = 0
        for item in consolidadas:
            cod_key = str(item.get("codigo_disciplina", "")).strip().upper()
            slug_key = str(item.get("slug_disciplina", "")).strip()

            disciplina: Optional[Disciplina] = None
            if cod_key and cod_key in disciplinas_by_code:
                disciplina = disciplinas_by_code[cod_key]
            elif not cod_key and slug_key in disciplinas_by_slug:
                disciplina = disciplinas_by_slug[slug_key]

            if not disciplina:
                continue

            existing = existing_map.get(disciplina.id)
            if existing:
                existing.matriculados = item.get("matriculados", 0)
                existing.aprovados = item.get("aprovados", 0)
                existing.reprovados_nota = item.get("reprovados_nota", 0)
                existing.reprovados_falta = item.get("reprovados_falta", 0)
                existing.trancamentos = item.get("trancamentos", 0)
                existing.taxa_aprovacao_acumulada = item.get("taxa_aprovacao_acumulada")
                existing.total_turmas_suprimidas = item.get("total_turmas_suprimidas", 0)
            else:
                nova = MetricaConsolidada(
                    disciplina_id=disciplina.id,
                    matriculados=item.get("matriculados", 0),
                    aprovados=item.get("aprovados", 0),
                    reprovados_nota=item.get("reprovados_nota", 0),
                    reprovados_falta=item.get("reprovados_falta", 0),
                    trancamentos=item.get("trancamentos", 0),
                    taxa_aprovacao_acumulada=item.get("taxa_aprovacao_acumulada"),
                    total_turmas_suprimidas=item.get("total_turmas_suprimidas", 0),
                )
                db.add(nova)
                db.flush()
                existing_map[disciplina.id] = nova

            count += 1

        db.flush()
        return count

    def load_metricas_cursos(
        self,
        db: Session,
        metricas_cursos: List[Dict[str, Any]],
    ) -> int:
        """
        Insere ou atualiza métricas anuais dos cursos de graduação (DPO).
        Atualiza também os metadados do curso (modalidade, area_geral, area_especifica) quando presentes.
        """
        if not metricas_cursos:
            return 0

        all_db_cursos = db.query(Curso).all()
        cursos_by_slug: Dict[str, Curso] = {c.slug: c for c in all_db_cursos}
        cursos_by_nome_turno: Dict[Tuple[str, str], Curso] = {
            (c.nome.strip().lower(), (c.turno or "").strip().lower()): c for c in all_db_cursos
        }
        cursos_by_nome: Dict[str, Curso] = {c.nome.strip().lower(): c for c in all_db_cursos}

        existing_metricas_map: Dict[Tuple[int, int], MetricaCurso] = {
            (m.curso_id, m.ano): m for m in db.query(MetricaCurso).all()
        }

        count = 0
        for item in metricas_cursos:
            slug = item.get("curso_slug") or item.get("slug")
            nome = item.get("curso_nome") or item.get("nome")
            turno = item.get("turno") or ""
            curso: Optional[Curso] = None

            if slug and slug in cursos_by_slug:
                curso = cursos_by_slug[slug]
            elif nome and turno and (nome.strip().lower(), turno.strip().lower()) in cursos_by_nome_turno:
                curso = cursos_by_nome_turno[(nome.strip().lower(), turno.strip().lower())]
            elif nome and nome.strip().lower() in cursos_by_nome:
                curso = cursos_by_nome[nome.strip().lower()]

            if not curso:
                self.logger.warning(f"Curso '{slug or nome}' não localizado para associar métricas anuais.")
                continue

            # Atualiza metadados do curso se fornecidos
            if item.get("modalidade"):
                curso.modalidade = item["modalidade"]
            if item.get("area_geral"):
                curso.area_geral = item["area_geral"]
            if item.get("area_especifica"):
                curso.area_especifica = item["area_especifica"]

            ano = int(item.get("ano", 2024))
            existing = existing_metricas_map.get((curso.id, ano))

            vagas = int(item.get("vagas_totais", 0))
            inscritos = int(item.get("inscritos_total", 0))
            ingressantes = int(item.get("ingressantes", 0))
            matriculados = int(item.get("matriculados", 0))
            concluintes = int(item.get("concluintes", 0))
            trancados = int(item.get("trancados", 0))
            desvinculados = int(item.get("desvinculados", 0))

            taxa_sucesso = None
            if ingressantes > 0:
                taxa_sucesso = round((concluintes / ingressantes) * 100, 2)

            taxa_evasao = None
            if matriculados > 0:
                taxa_evasao = round((desvinculados / matriculados) * 100, 2)

            if existing:
                existing.vagas_totais = vagas
                existing.inscritos_total = inscritos
                existing.ingressantes = ingressantes
                existing.matriculados = matriculados
                existing.concluintes = concluintes
                existing.trancados = trancados
                existing.desvinculados = desvinculados
                existing.taxa_sucesso = taxa_sucesso
                existing.taxa_evasao = taxa_evasao
            else:
                nova = MetricaCurso(
                    curso_id=curso.id,
                    ano=ano,
                    vagas_totais=vagas,
                    inscritos_total=inscritos,
                    ingressantes=ingressantes,
                    matriculados=matriculados,
                    concluintes=concluintes,
                    trancados=trancados,
                    desvinculados=desvinculados,
                    taxa_sucesso=taxa_sucesso,
                    taxa_evasao=taxa_evasao,
                )
                db.add(nova)
                existing_metricas_map[(curso.id, ano)] = nova
            count += 1

        db.flush()
        return count

    def load_metricas_lai(
        self,
        registros: List[Any],
        dry_run: bool = False,
        db: Optional[Session] = None,
    ) -> Dict[str, Any]:
        """
        Realiza upsert idempotente exclusivamente em `metricas_academicas_lai`.
        Nao cria, altera nem remove registros nas tabelas colaborativas existentes.
        """
        session = db if db is not None else self._get_session()
        owns_session = db is None and self._external_session is None

        try:
            disciplinas_by_code: Dict[str, Disciplina] = {
                d.codigo.strip().upper(): d
                for d in session.query(Disciplina).filter(Disciplina.codigo.isnot(None)).all()
                if d.codigo and d.codigo.strip()
            }

            codigos_sem_correspondencia = sorted(
                {
                    r.codigo_disciplina.strip().upper()
                    for r in registros
                    if r.codigo_disciplina.strip().upper() not in disciplinas_by_code
                }
            )
            validos_no_catalogo = [
                r for r in registros if r.codigo_disciplina.strip().upper() in disciplinas_by_code
            ]

            if dry_run:
                return {
                    "metricas_lai": 0,
                    "pares_com_correspondencia": len(validos_no_catalogo),
                    "codigos_sem_correspondencia": codigos_sem_correspondencia,
                }

            existing_map: Dict[Tuple[int, int, int], MetricaAcademicaLAI] = {
                (m.disciplina_id, m.ano, m.semestre): m
                for m in session.query(MetricaAcademicaLAI).all()
            }

            count = 0
            for item in validos_no_catalogo:
                disc = disciplinas_by_code[item.codigo_disciplina.strip().upper()]
                chave = (disc.id, item.ano, item.semestre)
                existente = existing_map.get(chave)
                if existente:
                    existente.matriculados = item.matriculados
                    existente.aprovados = item.aprovados
                    existente.reprovados_nota = item.reprovados_nota
                    existente.reprovados_falta = item.reprovados_falta
                    existente.trancamentos = item.trancamentos
                    existente.taxa_aprovacao = item.taxa_aprovacao
                else:
                    nova = MetricaAcademicaLAI(
                        disciplina_id=disc.id,
                        ano=item.ano,
                        semestre=item.semestre,
                        matriculados=item.matriculados,
                        aprovados=item.aprovados,
                        reprovados_nota=item.reprovados_nota,
                        reprovados_falta=item.reprovados_falta,
                        trancamentos=item.trancamentos,
                        taxa_aprovacao=item.taxa_aprovacao,
                    )
                    session.add(nova)
                    existing_map[chave] = nova
                count += 1

            session.flush()
            if owns_session:
                session.commit()
            elif db is not None:
                session.commit()

            return {
                "metricas_lai": count,
                "pares_com_correspondencia": len(validos_no_catalogo),
                "codigos_sem_correspondencia": codigos_sem_correspondencia,
            }
        except Exception:
            session.rollback()
            raise
        finally:
            if owns_session:
                session.close()

