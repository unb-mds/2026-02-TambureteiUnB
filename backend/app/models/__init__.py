from app.core.database import Base
from app.models.curso import Curso, CursoDisciplina
from app.models.disciplina import Disciplina
from app.models.professor import Professor
from app.models.turma import Turma, turmas_professores
from app.models.usuario import Usuario
from app.models.metrica import (
    MetricaAcademica,
    MetricaAcademicaLAI,
    MetricaConsolidada,
    MetricaCurso,
)
from app.models.situacao import SituacaoDisciplina
from app.models.conteudo import Conteudo
from app.models.curadoria import Curadoria
from app.models.comentario import Comentario
from app.models.denuncia import Denuncia
from app.models.relato_bug import RelatoBug
from app.models.voto import VotoUtil
from app.models.doacao import DoacaoEstatistica
from app.models.estatistica_consolidada import EstatisticaConsolidada
from app.models.amostra_historico import AmostraHistorico
from app.models.notificacao import Notificacao



__all__ = [
    "Base",
    "Curso",
    "CursoDisciplina",
    "Disciplina",
    "Professor",
    "Turma",
    "turmas_professores",
    "Usuario",
    "MetricaAcademica",
    "MetricaAcademicaLAI",
    "MetricaConsolidada",
    "MetricaCurso",
    "SituacaoDisciplina",
    "Conteudo",
    "Curadoria",
    "Comentario",
    "Denuncia",
    "RelatoBug",
    "VotoUtil",
    "DoacaoEstatistica",
    "EstatisticaConsolidada",
    "AmostraHistorico",
    "Notificacao",
]
