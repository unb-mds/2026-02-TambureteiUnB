import logging
from typing import Any, Dict, List, Optional

from app.pipeline.config import pipeline_settings
from app.pipeline.extractors.sigaa_extractor import SIGAAExtractor
from app.pipeline.extractors.dpo_inep_extractor import DPOINEPExtractor
from app.pipeline.extractors.dpo_anuario_extractor import DPOAnuarioExtractor
from app.pipeline.extractors.lai_extractor import LAIExtractor
from app.pipeline.transformers.sigaa_transformer import SIGAATransformer
from app.pipeline.transformers.metricas_transformer import MetricasTransformer
from app.pipeline.transformers.sanitizer import LGPDSanitizer
from app.pipeline.loaders.db_loader import DatabaseLoader
from app.pipeline.loaders.export_loader import ExportLoader

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("ETLRunner")


class ETLRunner:
    """
    Orquestrador central do pipeline de dados do Tamburetei UnB.
    
    Coordena as etapas de:
    1. Extração (SIGAA / Dados Abertos UnB / DPO / INEP)
    2. Transformação (normalização de disciplinas, turmas, professores e métricas)
    3. Sanitização LGPD (anonimização discente e regra RN07 para turmas < 5 alunos)
    4. Carga (persistência relacional no PostgreSQL e/ou exportação de datasets)
    """

    def __init__(
        self,
        sigaa_extractor: Optional[SIGAAExtractor] = None,
        dpo_extractor: Optional[DPOINEPExtractor] = None,
        dpo_anuario_extractor: Optional[DPOAnuarioExtractor] = None,
        lai_extractor: Optional[LAIExtractor] = None,
        sigaa_transformer: Optional[SIGAATransformer] = None,
        metricas_transformer: Optional[MetricasTransformer] = None,
        sanitizer: Optional[LGPDSanitizer] = None,
        db_loader: Optional[DatabaseLoader] = None,
        export_loader: Optional[ExportLoader] = None,
    ):
        self.sigaa_extractor = sigaa_extractor or SIGAAExtractor()
        self.dpo_extractor = dpo_extractor or DPOINEPExtractor()
        self.dpo_anuario_extractor = dpo_anuario_extractor or DPOAnuarioExtractor()
        self.lai_extractor = lai_extractor or LAIExtractor()
        self.sigaa_transformer = sigaa_transformer or SIGAATransformer()
        self.metricas_transformer = metricas_transformer or MetricasTransformer()
        self.sanitizer = sanitizer or LGPDSanitizer()
        self.db_loader = db_loader or DatabaseLoader()
        self.export_loader = export_loader or ExportLoader()

    def run_sigaa_pipeline(
        self,
        semestre: str = "2026.1",
        input_file: Optional[str] = None,
        departamentos: Optional[List[int]] = None,
        max_departamentos: Optional[int] = None,
        dry_run: bool = False,
        export: bool = True,
        fetch_ementas: bool = True,
        fetch_curriculos: bool = True,
        cursos_ids: Optional[List[int]] = None,
        todos_cursos: bool = False,
        todos_curriculos: bool = False,
    ) -> Dict[str, Any]:
        """
        Executa o pipeline completo de ingestão e normalização de dados do SIGAA.
        """
        logger.info(f"=== Iniciando Pipeline ETL SIGAA (Semestre: {semestre}) ===")

        # 1. Extração
        raw_data = self.sigaa_extractor.extract(
            semestre=semestre,
            input_file=input_file,
            departamentos=departamentos,
            max_departamentos=max_departamentos,
            fetch_ementas=fetch_ementas,
            fetch_curriculos=fetch_curriculos,
            cursos_ids=cursos_ids,
            todos_cursos=todos_cursos,
            todos_curriculos=todos_curriculos,
        )
        logger.info("Extração de dados concluída.")

        # 2. Transformação
        transformed = self.sigaa_transformer.transform(raw_data)
        logger.info(
            f"Transformação concluída: {len(transformed.get('cursos', []))} cursos, "
            f"{len(transformed.get('disciplinas', []))} disciplinas, "
            f"{len(transformed.get('docentes', []))} docentes, "
            f"{len(transformed.get('turmas', []))} turmas."
        )

        # 3. Sanitização LGPD (RN01, RN07 e RNF02)
        sanitized_data = self.sanitizer.sanitize_sigaa(transformed)

        # 4. Exportação em arquivos se solicitado
        if export:
            self.export_loader.load(sanitized_data)

        # 5. Carga no banco de dados (se não for dry-run)
        load_stats = {}
        if not dry_run:
            self.db_loader.ensure_schema_up_to_date()
            load_stats = self.db_loader.load(sanitized_data)
        else:
            logger.info("Modo Dry-Run ativo: nenhuma escrita persistida no banco de dados.")

        logger.info("=== Pipeline ETL SIGAA finalizado com sucesso ===")
        return {
            "status": "success",
            "extracted": {k: len(v) for k, v in raw_data.items()},
            "transformed": {k: len(v) for k, v in sanitized_data.items()},
            "loaded": load_stats,
        }

    def run_from_processed(self, dry_run: bool = False) -> Dict[str, Any]:
        """
        Carrega diretamente os dados sanitizados persistidos em app/pipeline/data/processed
        no banco de dados, sem necessidade de reexecutar extração ou scraping do SIGAA.
        """
        import json
        from pathlib import Path
        from app.pipeline.schemas.sigaa import (
            SIGAACursoClean,
            SIGAADisciplinaClean,
            SIGAADocenteClean,
            SIGAATurmaClean,
        )

        proc_dir = Path(__file__).resolve().parent / "data" / "processed"
        logger.info(f"=== Carregando dados a partir de {proc_dir} ===")

        data = {}
        cursos_file = proc_dir / "cursos.json"
        if cursos_file.exists():
            with open(cursos_file, "r", encoding="utf-8") as f:
                data["cursos"] = [SIGAACursoClean.model_validate(c) for c in json.load(f)]

        discs_file = proc_dir / "disciplinas.json"
        if discs_file.exists():
            with open(discs_file, "r", encoding="utf-8") as f:
                data["disciplinas"] = [SIGAADisciplinaClean.model_validate(d) for d in json.load(f)]

        docs_file = proc_dir / "docentes.json"
        if docs_file.exists():
            with open(docs_file, "r", encoding="utf-8") as f:
                data["docentes"] = [SIGAADocenteClean.model_validate(d) for d in json.load(f)]

        turmas_file = proc_dir / "turmas.json"
        if turmas_file.exists():
            with open(turmas_file, "r", encoding="utf-8") as f:
                data["turmas"] = [SIGAATurmaClean.model_validate(t) for t in json.load(f)]

        metricas_cursos_file = proc_dir / "metricas_cursos.json"
        if metricas_cursos_file.exists():
            with open(metricas_cursos_file, "r", encoding="utf-8") as f:
                data["metricas_cursos"] = json.load(f)

        load_stats = {}
        if not dry_run:
            self.db_loader.ensure_schema_up_to_date()
            load_stats = self.db_loader.load(data)
        else:
            logger.info("Modo Dry-Run ativo: nenhuma alteração persistida.")

        logger.info(f"=== Carga concluída com sucesso: {load_stats} ===")
        return {
            "status": "success",
            "loaded": load_stats,
        }

    def run_metricas_pipeline(
        self,
        ano_inicio: int = pipeline_settings.DEFAULT_ANO_INICIO,
        ano_fim: int = pipeline_settings.DEFAULT_ANO_FIM,
        input_file: Optional[str] = None,
        dry_run: bool = False,
        export: bool = True,
    ) -> Dict[str, Any]:
        """
        Executa o pipeline de métricas históricas agregadas do DPO/INEP com proteção LGPD.
        """
        logger.info(f"=== Iniciando Pipeline ETL Métricas DPO/INEP ({ano_inicio} - {ano_fim}) ===")

        # 1. Extração
        raw_metricas = self.dpo_extractor.extract(
            ano_inicio=ano_inicio,
            ano_fim=ano_fim,
            input_file=input_file
        )
        if not raw_metricas:
            logger.warning("Nenhum registro de métrica encontrado para processamento.")
            return {
                "status": "success",
                "metricas_processadas": 0,
                "metricas_consolidadas": 0,
                "loaded": {},
            }

        # 2. Transformação e cálculo de taxas
        clean_metricas = self.metricas_transformer.transform(raw_metricas)

        # 3. Sanitização LGPD (RN07 - Baixa Amostragem < 5 alunos consolidada)
        sanitized_metricas = self.sanitizer.sanitize_metricas(clean_metricas)
        consolidadas = list(self.sanitizer.acumulados_gerais.values())

        payload = {
            "metricas": sanitized_metricas,
            "metricas_suprimidas": list(self.sanitizer.metricas_suprimidas),
            "metricas_consolidadas": consolidadas,
        }

        # 4. Exportação
        if export:
            self.export_loader.load(payload)

        # 5. Carga
        load_stats = {}
        if not dry_run:
            self.db_loader.ensure_schema_up_to_date()
            load_stats = self.db_loader.load(payload)

        logger.info("=== Pipeline ETL Métricas DPO/INEP finalizado com sucesso ===")
        return {
            "status": "success",
            "metricas_processadas": len(sanitized_metricas),
            "metricas_consolidadas": len(consolidadas),
            "loaded": load_stats,
        }

    def run_metricas_cursos_pipeline(
        self,
        ano: Optional[int] = 2024,
        anos: Optional[List[int]] = None,
        input_file: Optional[str] = None,
        dry_run: bool = False,
        export: bool = True,
    ) -> Dict[str, Any]:
        """
        Executa o pipeline de métricas anuais e metadados dos cursos de graduação (DPO).
        Extrai diretamente do Anuário Estatístico oficial da UnB (grad.html) ou consome input_file local.
        Suporta múltiplos anos em lote (ex: anos=[2021, 2022, 2023, 2024]).
        """
        target_years = anos if anos else ([ano] if ano else [2024])
        logger.info(f"=== Iniciando Pipeline de Métricas de Cursos DPO (Anos: {target_years}) ===")

        all_records = []
        for y in sorted(target_years):
            logger.info(f"Processando métricas de cursos para o ano-base {y}...")
            records = self.dpo_anuario_extractor.extract(
                ano=y,
                input_file=input_file,
            )
            logger.info(f"Ano {y}: {len(records)} cursos com métricas mapeadas.")
            all_records.extend(records)

        # 2. Exportação em arquivos se solicitado
        if export and all_records:
            self.export_loader.load({"metricas_cursos": all_records})

        # 3. Carga no banco de dados (se não for dry-run)
        load_stats = {}
        if not dry_run and all_records:
            self.db_loader.ensure_schema_up_to_date()
            load_stats = self.db_loader.load({"metricas_cursos": all_records})
        else:
            logger.info("Modo Dry-Run ativo ou nenhum registro: nenhuma persistência no banco.")

        logger.info(f"=== Métricas de Cursos finalizadas: {len(all_records)} registros em {len(target_years)} anos ===")
        return {
            "status": "success",
            "metricas_cursos_processadas": len(all_records),
            "anos_processados": target_years,
            "loaded": load_stats,
        }

    def run_lai_pipeline(
        self,
        input_file: Optional[str] = None,
        dry_run: bool = False,
        db: Optional[Any] = None,
    ) -> Dict[str, Any]:
        """
        Executa a ingestao isolada de metricas da LAI (2024-2025)
        exclusivamente na tabela `metricas_academicas_lai`.
        """
        if not input_file:
            raise ValueError("O caminho do arquivo CSV deve ser informado via --input-lai.")

        logger.info(f"=== Iniciando Pipeline ETL Metricas LAI ({input_file}) ===")
        extracao = self.lai_extractor.extract(input_file)

        if not dry_run and db is None:
            self.db_loader.ensure_schema_up_to_date()

        carga = self.db_loader.load_metricas_lai(
            extracao.registros,
            dry_run=dry_run,
            db=db,
        )

        logger.info(
            "Relatorio LAI: linhas_lidas=%s, pares_validos=%s, suprimidos=%s, verao=%s, "
            "malformadas=%s, com_match=%s, sem_match=%s, gravados=%s",
            extracao.linhas_lidas,
            len(extracao.registros),
            extracao.pares_suprimidos_descartados,
            extracao.pares_verao_descartados,
            extracao.linhas_malformadas,
            carga["pares_com_correspondencia"],
            len(carga["codigos_sem_correspondencia"]),
            carga["metricas_lai"],
        )

        return {
            "status": "success",
            "linhas_lidas": extracao.linhas_lidas,
            "linhas_malformadas": extracao.linhas_malformadas,
            "pares_verao_descartados": extracao.pares_verao_descartados,
            "pares_suprimidos_descartados": extracao.pares_suprimidos_descartados,
            "pares_abaixo_lgpd_descartados": extracao.pares_abaixo_lgpd_descartados,
            "pares_validos": len(extracao.registros),
            "pares_com_correspondencia": carga["pares_com_correspondencia"],
            "codigos_sem_correspondencia": carga["codigos_sem_correspondencia"],
            "loaded": {"metricas_lai": carga["metricas_lai"]},
        }

