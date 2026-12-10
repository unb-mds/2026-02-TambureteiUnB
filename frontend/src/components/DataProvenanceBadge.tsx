import React, { useState } from "react";

export type DataOrigin = "DPO" | "SIGAA_COMUNIDADE" | "MISTO";

export interface DataProvenanceBadgeProps {
  origem?: DataOrigin;
  anoBaseOuSemestre?: string;
  totalAmostras?: number;
  suprimidoPorLgpd?: boolean;
  minimoLgpd?: number;
  className?: string;
}

export function DataProvenanceBadge({
  origem = "DPO",
  anoBaseOuSemestre = "Todos os períodos",
  totalAmostras = 0,
  suprimidoPorLgpd = false,
  minimoLgpd = 5,
  className = "",
}: DataProvenanceBadgeProps) {
  const [isOpen, setIsOpen] = useState(false);

  const getOrigemLabel = () => {
    switch (origem) {
      case "DPO":
        return "Dados Oficiais (DPO / UnB)";
      case "SIGAA_COMUNIDADE":
        return "Históricos SIGAA da Comunidade";
      case "MISTO":
      default:
        return "Dados Oficiais + Colaboração SIGAA";
    }
  };

  const getOrigemDescricao = () => {
    switch (origem) {
      case "DPO":
        return "Indicadores consolidados a partir do Anuário Estatístico Oficial do Decanato de Planejamento, Orçamento e Avaliação Institucional (DPO/UnB).";
      case "SIGAA_COMUNIDADE":
        return "Estatísticas agregadas de turmas enviadas de forma anônima e colaborativa por estudantes através de seus Históricos Escolares do SIGAA.";
      case "MISTO":
      default:
        return "Combinação de dados oficiais históricos do DPO/UnB complementados por registros auditados da comunidade estudantil.";
    }
  };

  return (
    <div className={`relative inline-block text-left ${className}`}>
      <div className="flex flex-wrap items-center gap-2">
        {/* Selo Principal de Fonte */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          aria-label="Informações sobre a fonte dos dados e metodologia"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-muted px-3 py-1.5 text-xs font-semibold text-text-muted hover:border-primary/40 hover:text-foreground transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <svg className="w-3.5 h-3.5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          <span>{getOrigemLabel()}</span>
          <span className="text-[10px] text-text-muted/70 font-mono">({anoBaseOuSemestre})</span>
          <svg className={`w-3 h-3 text-text-muted transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {/* Selo LGPD se aplicável */}
        {suprimidoPorLgpd && (
          <span className="inline-flex items-center gap-1 rounded-xl bg-purple-500/10 border border-purple-500/20 px-2.5 py-1 text-xs font-semibold text-primary">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <span>Protegido por LGPD (RN07)</span>
          </span>
        )}
      </div>

      {/* Popover Explicativo de Metodologia e Auditoria */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Detalhes da metodologia e auditoria dos dados"
          className="absolute left-0 top-full mt-2 z-50 w-80 sm:w-96 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-2xl space-y-3"
          style={{ backgroundColor: "var(--surface)" }}
        >
          <div className="flex items-start justify-between border-b border-[var(--border-subtle)] pb-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">Transparência Acadêmica</span>
              <h4 className="text-sm font-bold text-[var(--foreground)] mt-0.5">Metodologia e Procedência</h4>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
            >
              ✕
            </button>
          </div>

          <div className="text-xs text-[var(--text-muted)] space-y-2 leading-relaxed">
            <p>
              <strong className="text-[var(--foreground)]">Fonte:</strong> {getOrigemDescricao()}
            </p>
            <p>
              <strong className="text-[var(--foreground)]">Recorte Temporal:</strong> Período analisado: <span className="font-semibold text-[var(--foreground)]">{anoBaseOuSemestre}</span>.
            </p>
            <p>
              <strong className="text-[var(--foreground)]">Amostragem:</strong> {totalAmostras > 0 ? `${totalAmostras} matrículas contabilizadas` : "Amostragem global consolidada"}.
            </p>
            <div className="rounded-xl bg-[var(--surface-muted)] p-2.5 border border-[var(--border-subtle)] mt-2">
              <strong className="block text-[11px] font-bold text-[var(--foreground)]">Regra de Proteção (RN07 / LGPD):</strong>
              <span className="text-[11px]">
                Turmas ou recortes semestrais com menos de {minimoLgpd} discentes têm os percentuais individuais suprimidos para preservar a privacidade do estudante.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DataProvenanceBadge;
