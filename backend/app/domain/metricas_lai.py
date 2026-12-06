from decimal import Decimal, ROUND_HALF_UP
from typing import Any, List, Optional, Sequence, Tuple

from app.api.schemas.disciplina import (
    MetricaAcademicaSchema,
    MetricaConsolidadaSchema,
)


def mesclar_metricas_disciplina(
    metricas_comunidade: Sequence[Any],
    metricas_lai: Sequence[Any],
    consolidada_persistida: Optional[Any] = None,
    min_amostras_lgpd: int = 5,
) -> Tuple[List[MetricaAcademicaSchema], Optional[MetricaConsolidadaSchema]]:
    """
    Seleciona, semestre a semestre, a metrica a exibir na leitura da API sem
    alterar objetos ORM nem gravar em tabelas colaborativas.

    Regra (Opcao 1):
    - Quando existe registro da comunidade valido (nao suprimido por LGPD e com
      matriculados >= min_amostras_lgpd), mantem integralmente o dado comunitario.
    - Caso contrario, utiliza o registro da LAI quando disponivel.
    """
    if not metricas_lai:
        metricas_atuais = [MetricaAcademicaSchema.model_validate(m) for m in metricas_comunidade]
        consolidada_atual = (
            MetricaConsolidadaSchema.model_validate(consolidada_persistida)
            if consolidada_persistida is not None
            else None
        )
        return metricas_atuais, consolidada_atual

    com_por_chave = {(m.ano, m.semestre): m for m in metricas_comunidade}
    lai_por_chave = {
        (m.ano, m.semestre): m
        for m in metricas_lai
        if m.matriculados >= min_amostras_lgpd
    }

    chaves_ordenadas = sorted(set(com_por_chave.keys()) | set(lai_por_chave.keys()))
    resultado_metricas: List[MetricaAcademicaSchema] = []
    substituidas_comunidade: List[Any] = []
    selecionadas_lai: List[Any] = []

    for chave in chaves_ordenadas:
        com = com_por_chave.get(chave)
        lai = lai_por_chave.get(chave)

        com_valida = (
            com is not None
            and not bool(getattr(com, "amostragem_suprimida_lgpd", False))
            and com.matriculados >= min_amostras_lgpd
        )

        if com_valida:
            resultado_metricas.append(MetricaAcademicaSchema.model_validate(com))
        elif lai is not None:
            if com is not None:
                substituidas_comunidade.append(com)
            selecionadas_lai.append(lai)
            resultado_metricas.append(
                MetricaAcademicaSchema(
                    ano=lai.ano,
                    semestre=lai.semestre,
                    matriculados=lai.matriculados,
                    aprovados=lai.aprovados,
                    reprovados_nota=lai.reprovados_nota,
                    reprovados_falta=lai.reprovados_falta,
                    trancamentos=lai.trancamentos,
                    taxa_aprovacao=float(lai.taxa_aprovacao) if lai.taxa_aprovacao is not None else None,
                    amostragem_suprimida_lgpd=False,
                    origem="LAI",
                )
            )
        elif com is not None:
            resultado_metricas.append(MetricaAcademicaSchema.model_validate(com))

    if not selecionadas_lai:
        consolidada_inalterada = (
            MetricaConsolidadaSchema.model_validate(consolidada_persistida)
            if consolidada_persistida is not None
            else None
        )
        return resultado_metricas, consolidada_inalterada

    if consolidada_persistida is not None:
        base_mat = consolidada_persistida.matriculados
        base_apr = consolidada_persistida.aprovados
        base_rn = consolidada_persistida.reprovados_nota
        base_rf = consolidada_persistida.reprovados_falta
        base_tr = consolidada_persistida.trancamentos
        base_sup = consolidada_persistida.total_turmas_suprimidas
    else:
        base_mat = sum(m.matriculados for m in metricas_comunidade)
        base_apr = sum(m.aprovados for m in metricas_comunidade)
        base_rn = sum(m.reprovados_nota for m in metricas_comunidade)
        base_rf = sum(m.reprovados_falta for m in metricas_comunidade)
        base_tr = sum(m.trancamentos for m in metricas_comunidade)
        base_sup = sum(
            1 for m in metricas_comunidade if bool(getattr(m, "amostragem_suprimida_lgpd", False))
        )

    mat_total = max(0, base_mat - sum(c.matriculados for c in substituidas_comunidade)) + sum(
        o.matriculados for o in selecionadas_lai
    )
    apr_total = max(0, base_apr - sum(c.aprovados for c in substituidas_comunidade)) + sum(
        o.aprovados for o in selecionadas_lai
    )
    rn_total = max(0, base_rn - sum(c.reprovados_nota for c in substituidas_comunidade)) + sum(
        o.reprovados_nota for o in selecionadas_lai
    )
    rf_total = max(0, base_rf - sum(c.reprovados_falta for c in substituidas_comunidade)) + sum(
        o.reprovados_falta for o in selecionadas_lai
    )
    tr_total = max(0, base_tr - sum(c.trancamentos for c in substituidas_comunidade)) + sum(
        o.trancamentos for o in selecionadas_lai
    )
    sup_total = max(
        0,
        base_sup
        - sum(
            1 for c in substituidas_comunidade if bool(getattr(c, "amostragem_suprimida_lgpd", False))
        ),
    )

    taxa_acumulada = (
        float(
            (Decimal(apr_total * 100) / Decimal(mat_total)).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            )
        )
        if mat_total >= min_amostras_lgpd
        else None
    )

    consolidada_mesclada = MetricaConsolidadaSchema(
        matriculados=mat_total,
        aprovados=apr_total,
        reprovados_nota=rn_total,
        reprovados_falta=rf_total,
        trancamentos=tr_total,
        taxa_aprovacao_acumulada=taxa_acumulada,
        total_turmas_suprimidas=sup_total,
    )
    return resultado_metricas, consolidada_mesclada
