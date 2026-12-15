from pydantic import BaseModel, ConfigDict, Field
from typing import List, Literal, Optional


class MetricaConsolidadaSchema(BaseModel):
    matriculados: int = 0
    aprovados: int = 0
    reprovados_nota: int = 0
    reprovados_falta: int = 0
    trancamentos: int = 0
    taxa_aprovacao_acumulada: Optional[float] = None
    total_turmas_suprimidas: int = 0

    model_config = ConfigDict(from_attributes=True)


class MetricaAcademicaSchema(BaseModel):
    ano: int
    semestre: int
    matriculados: int = 0
    aprovados: int = 0
    reprovados_nota: int = 0
    reprovados_falta: int = 0
    trancamentos: int = 0
    taxa_aprovacao: Optional[float] = None
    amostragem_suprimida_lgpd: bool = False
    origem: Literal["SIGAA_COMUNIDADE", "LAI"] = "SIGAA_COMUNIDADE"

    model_config = ConfigDict(from_attributes=True)


class DisciplinaResumo(BaseModel):
    id: Optional[int] = None
    codigo: str
    nome: str
    slug: str
    departamento: Optional[str] = None
    creditos: Optional[int] = None
    total_turmas: int = 0
    possui_dados_pizza: bool = False
    locais_oferta: List[str] = Field(default_factory=list)
    metrica_consolidada: Optional[MetricaConsolidadaSchema] = None
    metricas: List[MetricaAcademicaSchema] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class CursoDisciplinaInfo(BaseModel):
    curso_nome: str
    curso_slug: str
    periodo_sugerido: Optional[int] = None
    is_obrigatoria: bool = True
    natureza: str = "Obrigatoria"

    model_config = ConfigDict(from_attributes=True)


class DisciplinaResponse(DisciplinaResumo):
    carga_horaria: Optional[int] = None
    ementa: Optional[str] = None
    pre_requisitos: Optional[str] = None
    co_requisitos: Optional[str] = None
    equivalencias: Optional[str] = None
    pre_requisitos_itens: List[DisciplinaResumo] = Field(default_factory=list)
    equivalencias_itens: List[DisciplinaResumo] = Field(default_factory=list)
    cursos: List[CursoDisciplinaInfo] = Field(default_factory=list)


class DisciplinaListaPaginada(BaseModel):
    items: List[DisciplinaResumo]
    total: int
    page: int
    size: int
    pages: int
