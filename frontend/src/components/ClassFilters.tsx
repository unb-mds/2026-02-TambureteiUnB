import React from "react";
import { ClassShiftFilter, ClassSortOption } from "@/types/turma";

export const CLASS_SHIFT_OPTIONS: ClassShiftFilter[] = [
  "Todos",
  "Matutino",
  "Vespertino",
  "Noturno",
];

export const CLASS_SORT_OPTIONS: {
  value: ClassSortOption;
  label: string;
}[] = [
  { value: "code_asc", label: "Identificador (01–99 / A–Z)" },
  { value: "occupancy_asc", label: "Menor ocupação (mais vagas)" },
  { value: "occupancy_desc", label: "Maior ocupação (mais disputadas)" },
];

export interface ClassFiltersProps {
  selectedShift: ClassShiftFilter;
  onShiftChange: (shift: ClassShiftFilter) => void;
  sortBy: ClassSortOption;
  onSortChange: (sort: ClassSortOption) => void;
  totalCount: number;
  filteredCount: number;
  onResetFilters?: () => void;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  periodosDisponiveis?: string[];
  periodoSelecionado?: string;
  aoAlterarPeriodo?: (periodo: string) => void;
  hideOfferControls?: boolean;
}

export default function ClassFilters({
  selectedShift,
  onShiftChange,
  sortBy,
  onSortChange,
  totalCount,
  filteredCount,
  onResetFilters,
  searchQuery = "",
  onSearchChange,
  periodosDisponiveis = [],
  periodoSelecionado = "Todos",
  aoAlterarPeriodo,
  hideOfferControls = false,
}: ClassFiltersProps) {
  const hasActiveFilter =
    (!hideOfferControls && selectedShift !== "Todos") ||
    (!hideOfferControls && sortBy !== "code_asc") ||
    searchQuery.trim().length > 0 ||
    periodoSelecionado !== "Todos";

  return (
    <div
      className="mb-6 flex flex-col gap-3.5 rounded-2xl border border-border-subtle bg-surface-muted p-4"
      role="region"
      aria-label="Filtros e ordenação de turmas"
    >
      {/* Linha superior: Busca por professor/turma e Filtro por Período */}
      {(onSearchChange || (aoAlterarPeriodo && periodosDisponiveis.length > 0)) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {onSearchChange && (
            <div className="relative w-full max-w-lg">
              <svg
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Buscar por professor, turma ou semestre..."
                aria-label="Buscar turma por professor, código ou semestre"
                className="w-full rounded-xl border border-border-subtle bg-white py-2 pl-9 pr-3 text-xs font-medium text-foreground placeholder-gray-400 outline-none transition-colors focus:border-primary"
              />
            </div>
          )}

          {aoAlterarPeriodo && periodosDisponiveis.length > 0 && (
            <label className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 whitespace-nowrap">
                Período:
              </span>
              <div className="relative w-44 sm:w-48">
                <select
                  value={periodoSelecionado}
                  onChange={(event) => aoAlterarPeriodo(event.target.value)}
                  aria-label="Filtrar turmas por período"
                  className="w-full appearance-none rounded-xl border border-border-subtle bg-white px-3.5 py-2 pr-8 text-xs font-semibold text-foreground outline-none transition-colors focus:border-primary cursor-pointer"
                >
                  <option value="Todos">Todos os períodos</option>
                  {periodosDisponiveis.map((periodo) => (
                    <option key={periodo} value={periodo}>
                      {periodo}
                    </option>
                  ))}
                </select>
                <svg
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                  width="14"
                  height="14"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 6l4 4 4-4"
                    stroke="#6B7280"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </label>
          )}
        </div>
      )}

      {/* Linha inferior: Turno, Resumo e Ordenação */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      {/* Filtro por Turno (somente para turmas com horário de oferta) */}
      {!hideOfferControls && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 shrink-0">
            Turno:
          </span>
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filtrar turmas por turno"
          >
            {CLASS_SHIFT_OPTIONS.map((shift) => {
              const selected = selectedShift === shift;
              return (
                <button
                  key={shift}
                  type="button"
                  onClick={() => onShiftChange(shift)}
                  aria-pressed={selected}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    selected
                      ? "bg-primary text-white shadow-xs"
                      : "bg-white text-gray-600 border border-border-subtle hover:border-primary/40 hover:text-primary"
                  }`}
                >
                  {shift}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Ordenação Rápida e Resumo */}
      <div
        className={`flex flex-wrap items-center justify-between lg:justify-end gap-3 ${
          hideOfferControls ? "" : "pt-2 lg:pt-0 border-t lg:border-t-0 border-border-subtle"
        }`}
      >
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <span>
            Exibindo{" "}
            <strong className="font-bold text-foreground">{filteredCount}</strong>{" "}
            de <strong className="font-bold text-foreground">{totalCount}</strong>{" "}
            {totalCount === 1 ? "turma" : "turmas"}
          </span>
          {hasActiveFilter && onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="ml-1 font-semibold text-primary hover:underline cursor-pointer"
            >
              Limpar
            </button>
          )}
        </div>

        {!hideOfferControls && (
          <label className="flex items-center gap-2">
            <span className="text-xs font-medium text-gray-500 whitespace-nowrap">
              Ordenar por:
            </span>
            <div className="relative w-56 sm:w-64">
              <select
                value={sortBy}
                onChange={(event) =>
                  onSortChange(event.target.value as ClassSortOption)
                }
                aria-label="Ordenar lista de turmas"
                className="w-full appearance-none rounded-xl bg-white border border-border-subtle px-3.5 py-2 pr-8 text-xs font-semibold text-foreground outline-none transition-colors focus:border-primary cursor-pointer"
              >
                {CLASS_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <svg
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 6l4 4 4-4"
                  stroke="#6B7280"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </label>
        )}
      </div>
    </div>
    </div>
  );
}

