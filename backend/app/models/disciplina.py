from sqlalchemy import Column, Integer, String, Text, DateTime, func, select
from sqlalchemy.orm import relationship, column_property
from app.core.database import Base
from app.models.turma import Turma

class Disciplina(Base):
    __tablename__ = "disciplinas"

    id = Column(Integer, primary_key=True, index=True)
    codigo = Column(String(30), index=True, nullable=True)
    slug = Column(String(150), unique=True, index=True, nullable=False)
    nome = Column(String(150), nullable=False, index=True)
    departamento = Column(String(255), nullable=True, index=True)
    creditos = Column(Integer, nullable=True)
    carga_horaria = Column(Integer, nullable=True)
    ementa = Column(Text, nullable=True)
    pre_requisitos = Column(Text, nullable=True)
    co_requisitos = Column(Text, nullable=True)
    equivalencias = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    total_turmas = column_property(
        select(func.count(Turma.id))
        .where(Turma.disciplina_id == id)
        .correlate_except(Turma)
        .scalar_subquery()
    )

    # Relacionamentos
    cursos_disciplinas = relationship("CursoDisciplina", back_populates="disciplina", cascade="all, delete-orphan")
    turmas = relationship("Turma", back_populates="disciplina", cascade="all, delete-orphan")
    metricas = relationship("MetricaAcademica", back_populates="disciplina", cascade="all, delete-orphan")
    metricas_lai = relationship("MetricaAcademicaLAI", back_populates="disciplina", cascade="all, delete-orphan")
    metrica_consolidada = relationship("MetricaConsolidada", back_populates="disciplina", uselist=False, cascade="all, delete-orphan")
    situacoes = relationship("SituacaoDisciplina", back_populates="disciplina", cascade="all, delete-orphan")
    conteudos = relationship("Conteudo", back_populates="disciplina", cascade="all, delete-orphan")
    comentarios = relationship("Comentario", back_populates="disciplina", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Disciplina(id={self.id}, nome='{self.nome}', slug='{self.slug}')>"
