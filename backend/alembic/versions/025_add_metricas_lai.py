"""adiciona tabela isolada metricas_academicas_lai para dados obtidos via LAI

Revision ID: 025_add_metricas_lai
Revises: 024_add_notificacoes
Create Date: 2026-12-06 13:22:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "025_add_metricas_lai"
down_revision: Union[str, None] = "024_add_notificacoes"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "metricas_academicas_lai",
        sa.Column("id", sa.BigInteger(), nullable=False),
        sa.Column("disciplina_id", sa.Integer(), nullable=False),
        sa.Column("ano", sa.Integer(), nullable=False),
        sa.Column("semestre", sa.Integer(), nullable=False),
        sa.Column("matriculados", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("aprovados", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("reprovados_nota", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("reprovados_falta", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("trancamentos", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("taxa_aprovacao", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("semestre IN (1, 2)", name="chk_metrica_lai_semestre_valido"),
        sa.ForeignKeyConstraint(["disciplina_id"], ["disciplinas.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("disciplina_id", "ano", "semestre", name="uq_metrica_lai_disc_ano_sem"),
    )
    op.create_index("ix_metricas_academicas_lai_id", "metricas_academicas_lai", ["id"], unique=False)
    op.create_index(
        "ix_metricas_academicas_lai_disciplina_id",
        "metricas_academicas_lai",
        ["disciplina_id"],
        unique=False,
    )
    op.create_index("ix_metricas_academicas_lai_ano", "metricas_academicas_lai", ["ano"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_metricas_academicas_lai_ano", table_name="metricas_academicas_lai")
    op.drop_index("ix_metricas_academicas_lai_disciplina_id", table_name="metricas_academicas_lai")
    op.drop_index("ix_metricas_academicas_lai_id", table_name="metricas_academicas_lai")
    op.drop_table("metricas_academicas_lai")
