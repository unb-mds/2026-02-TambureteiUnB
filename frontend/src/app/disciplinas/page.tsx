"use client";

import React, { useState, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import StoolIllustration from "@/components/StoolIllustration";
import Pagination from "@/components/Pagination";
import OpenDataExportBar from "@/components/OpenDataExportBar";
import CatalogYearFilter from "@/components/CatalogYearFilter";
import { getDisciplines } from "@/services/disciplineService";
import { exportDisciplinesOpenData } from "@/services/openDataService";
import {
  applyDisciplineYearFilter,
  getAvailableDisciplineCatalogYears,
  type CatalogYearSelection,
} from "@/utils/catalogYearFilter";
import useAsyncList from "@/hooks/useAsyncList";
import {
  GLOBAL_CAMPUSES,
  GLOBAL_AREAS,
  Discipline,
} from "@/types/disciplina";
import { normalizeSearchTerm } from "@/utils/search";
import { getDepartmentOptions } from "@/utils/disciplineDepartments";
import { matchesDisciplineCampus } from "@/utils/disciplineCampuses";
import DisciplineCard from "@/components/DisciplineCard";
import { useDisciplineDetailedMetrics } from "@/hooks/useDisciplineApprovalMetrics";
import {
  DISCIPLINE_SORT_OPTIONS,
  sortDisciplines,
  type DisciplineSortOption,
} from "@/utils/disciplineSorting";

const ITEMS_PER_PAGE = 25;

function DisciplinasContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";

  const { items: disciplines, loading } = useAsyncList(
    getDisciplines,
    "Erro ao carregar catálogo de disciplinas:"
  );

  const [query, setQuery] = useState(initialQuery);
  const [campus, setCampus] = useState("Todos os Campi");
  const [department, setDepartment] = useState("Todos os Departamentos");
  const departmentOptions = useMemo(
    () => getDepartmentOptions(disciplines),
    [disciplines],
  );
  const [area, setArea] = useState("Todas");
  const [selectedYear, setSelectedYear] = useState<CatalogYearSelection>("all");
  const [sort, setSort] = useState<DisciplineSortOption>("data_priority");
  const [onlyWithClasses, setOnlyWithClasses] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);

  const availableYears = useMemo(
    () => getAvailableDisciplineCatalogYears(disciplines),
    [disciplines]
  );
  const activeYear: CatalogYearSelection =
    selectedYear === "all" || availableYears.includes(selectedYear)
      ? selectedYear
      : "all";

  const handleQueryChange = (newQuery: string) => {
    setQuery(newQuery);
    setCurrentPage(1);
  };

  const filteredResults: Discipline[] = useMemo(() => {
    const normalizedQuery = normalizeSearchTerm(query);

    const filtered = disciplines.filter((discipline) => {
      const matchesTurmas =
        !onlyWithClasses ||
        (discipline.total_turmas !== undefined && discipline.total_turmas > 0);
      if (!matchesTurmas) return false;

      const searchable = normalizeSearchTerm(
        `${discipline.name} ${discipline.code} ${discipline.departmentName} ${discipline.department}`
      );
      const matchesQuery = !normalizedQuery || searchable.includes(normalizedQuery);
      const matchesCampus = matchesDisciplineCampus(discipline, campus);
      const matchesDepartment =
        department === "Todos os Departamentos" ||
        discipline.departmentName === department;
      const matchesArea = area === "Todas" || discipline.area === area;

      return matchesQuery && matchesCampus && matchesDepartment && matchesArea;
    });

    const yearAdjusted =
      activeYear === "all"
        ? filtered.map((d) => applyDisciplineYearFilter(d, "all"))
        : filtered.map((d) => applyDisciplineYearFilter(d, activeYear));

    return sortDisciplines(yearAdjusted, sort);
  }, [disciplines, query, campus, department, area, sort, onlyWithClasses, activeYear]);

  const totalPages = Math.max(1, Math.ceil(filteredResults.length / ITEMS_PER_PAGE));
  const activePage = Math.min(currentPage, totalPages);

  const paginatedResults = useMemo(() => {
    const start = (activePage - 1) * ITEMS_PER_PAGE;
    return filteredResults.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredResults, activePage]);
  const detailedMetrics = useDisciplineDetailedMetrics(paginatedResults);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 320, behavior: "smooth" });
    }
  };

  const handleCampusChange = (newCampus: string) => {
    setCampus(newCampus);
    setCurrentPage(1);
  };

  const handleDepartmentChange = (newDept: string) => {
    setDepartment(newDept);
    setCurrentPage(1);
  };

  const handleAreaChange = (newArea: string) => {
    setArea(newArea);
    setCurrentPage(1);
  };

  const handleSortChange = (newSort: DisciplineSortOption) => {
    setSort(newSort);
    setCurrentPage(1);
  };

  const handleYearChange = (year: CatalogYearSelection) => {
    setSelectedYear(year);
    setCurrentPage(1);
  };

  const executeSearch = () => {
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setQuery("");
    setCampus("Todos os Campi");
    setDepartment("Todos os Departamentos");
    setArea("Todas");
    setSelectedYear("all");
    setSort("data_priority");
    setOnlyWithClasses(true);
    setCurrentPage(1);
  };

  return (
    <div className="min-h-screen bg-surface-soft flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 pb-16">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-white border-b border-border-subtle">
          <div className="relative mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 max-w-7xl">
            <div className="flex items-center gap-5">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-soft">
                <StoolIllustration size={44} />
              </div>
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider mb-1">
                  <span>Universidade de Brasília</span>
                  <span>•</span>
                  <span>Catálogo Geral</span>
                </div>
                <h1 className="text-2xl sm:text-4xl font-extrabold text-foreground tracking-tight">
                  Pesquisar Disciplinas da UnB
                </h1>
                <p className="mt-1.5 text-sm sm:text-base text-gray-500 max-w-3xl">
                  Busque qualquer matéria da universidade por nome, código SIGAA ou departamento, sem restrição de curso.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Área de Filtros e Busca */}
        <div className="mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 max-w-7xl">
          <section className="mb-8 rounded-3xl bg-white p-5 sm:p-6 border border-border-subtle shadow-xs">
            {/* Barra de Pesquisa */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 rounded-2xl bg-white border-2 border-[#DDD8FA] p-2 pl-4 focus-within:border-primary transition-all">
              <div className="flex items-center gap-3 flex-1">
                <svg width="22" height="22" viewBox="0 0 23 23" fill="none" aria-hidden="true" className="text-secondary">
                  <circle cx="10" cy="10" r="6.5" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M15 15l4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => handleQueryChange(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") executeSearch();
                  }}
                  placeholder="Digite o nome da disciplina ou código ex: MAT0025, CIC0004, FGA0138..."
                  aria-label="Pesquisar disciplinas da UnB"
                  className="flex-1 bg-transparent py-2 text-sm text-foreground outline-none placeholder-gray-400"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => handleQueryChange("")}
                    className="p-1 text-gray-400 hover:text-gray-600 transition-colors mr-2"
                    aria-label="Limpar busca"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={executeSearch}
                className="rounded-xl bg-primary px-6 sm:px-8 py-3 text-sm font-bold text-white transition-all hover:brightness-110 shadow-xs active:scale-95"
              >
                Buscar
              </button>
            </div>

            {/* Filtros de Campus e Departamento */}
            <div className="mt-6 flex flex-col md:flex-row items-stretch md:items-start justify-between gap-6">
              <div className="flex-1">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">Campus</p>
                <div className="flex flex-wrap gap-2">
                  {GLOBAL_CAMPUSES.map((item) => {
                    const selected = campus === item;
                    return (
                      <button
                        type="button"
                        key={item}
                        onClick={() => handleCampusChange(item)}
                        aria-pressed={selected}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                          selected
                            ? "bg-primary text-white shadow-xs"
                            : "bg-surface-soft text-gray-600 border border-border-subtle hover:border-primary/40 hover:text-primary"
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex w-full md:w-64 flex-col gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Instituto / Departamento
                </span>
                <div className="relative">
                  <select
                    value={department}
                    onChange={(event) => handleDepartmentChange(event.target.value)}
                    className="w-full appearance-none rounded-xl bg-surface-soft border border-border-subtle px-4 py-2.5 pr-10 text-xs font-medium text-foreground outline-none focus:border-primary"
                  >
                    <option value="Todos os Departamentos">
                      Todos os Departamentos
                    </option>
                    {departmentOptions.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                  <svg
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                    width="16"
                    height="16"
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
            </div>

            {/* Filtro por Grande Área */}
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-5">
              <span className="mr-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                Grande área:
              </span>
              {GLOBAL_AREAS.map((item) => {
                const selected = area === item;
                return (
                  <button
                    type="button"
                    key={item}
                    onClick={() => handleAreaChange(item)}
                    aria-pressed={selected}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all ${
                      selected
                        ? "bg-primary-soft text-primary"
                        : "text-gray-500 hover:text-gray-900"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>

            {/* Alternador: Apenas disciplinas com turmas ofertadas */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
              <label className="relative inline-flex items-center cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyWithClasses}
                  onChange={(e) => {
                    setOnlyWithClasses(e.target.checked);
                    setCurrentPage(1);
                  }}
                  className="sr-only peer"
                />
                <div
                  className={`relative w-10 h-5.5 rounded-full transition-colors peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/30 ${
                    onlyWithClasses
                      ? "bg-[var(--primary)]"
                      : "border border-[var(--border-subtle)] bg-[var(--surface-muted)]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute top-[2px] left-[2px] h-4.5 w-4.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] transition-transform ${
                      onlyWithClasses
                        ? "translate-x-4.5"
                        : "translate-x-0"
                    }`}
                  />
                </div>
                <span className="ml-3 text-xs sm:text-sm font-semibold text-[var(--foreground)]">
                  Apenas disciplinas com turmas ofertadas
                </span>
              </label>

              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)]">
                {onlyWithClasses ? "Ocultando sem turmas" : "Exibindo todas (inclusive sem turmas)"}
              </span>
            </div>
          </section>

          {/* Barra de Ordenação e Contador */}
          <div className="mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <p className="text-xs sm:text-sm text-gray-600">
              Exibindo <strong className="text-foreground">{filteredResults.length} disciplinas</strong>{" "}
              {query.trim() && (
                <>
                  para <strong className="text-primary">&quot;{query.trim()}&quot;</strong>
                </>
              )}{" "}
              {onlyWithClasses ? "com turmas ofertadas" : "no catálogo geral"}
            </p>

            <label className="flex items-center gap-2.5 self-end sm:self-auto">
              <span className="text-xs font-medium text-gray-500">Ordenar por:</span>
              <div className="relative w-48">
                <select
                  value={sort}
                  onChange={(event) =>
                    handleSortChange(event.target.value as DisciplineSortOption)
                  }
                  className="w-full appearance-none rounded-xl bg-white border border-border-subtle px-3.5 py-2 pr-8 text-xs font-semibold text-foreground outline-none focus:border-primary"
                >
                  {DISCIPLINE_SORT_OPTIONS.map((option) => (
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
          </div>

          <CatalogYearFilter
            years={availableYears}
            selectedYear={activeYear}
            onChange={handleYearChange}
            allLabel="Todos os anos"
            description="Exibindo acumulado consolidado de todos os anos disponíveis"
          />

          <div className="mb-6">
            <OpenDataExportBar
              title={
                activeYear === "all"
                  ? "Exportar Catalogo Analitico de Disciplinas"
                  : `Exportar Catalogo Analitico de Disciplinas (${activeYear})`
              }
              recordCount={filteredResults.length}
              recordLabel="disciplinas"
              disabled={loading}
              compact={true}
              onExport={(format) =>
                exportDisciplinesOpenData(filteredResults, format, {
                  year: activeYear,
                  identifier: department !== "Todos os Departamentos" ? department : null,
                })
              }
            />
          </div>

          {/* Grade de Disciplinas */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl border border-border-subtle p-6 shadow-xs animate-pulse flex flex-col justify-between h-56"
                >
                  <div>
                    <div className="h-4 bg-gray-200 rounded-md w-1/4 mb-4" />
                    <div className="h-6 bg-gray-200 rounded-md w-3/4 mb-2" />
                    <div className="h-4 bg-gray-100 rounded-md w-1/2" />
                  </div>
                  <div className="pt-4 border-t border-gray-100 flex justify-between items-center">
                    <div className="h-4 bg-gray-200 rounded-md w-1/3" />
                    <div className="h-8 bg-gray-200 rounded-xl w-24" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredResults.length > 0 ? (
            <>
              <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {paginatedResults.map((discipline) => {
                  const detailed =
                    activeYear === "all" ? detailedMetrics[discipline.slug] : undefined;

                  return (
                    <DisciplineCard
                      key={discipline.slug || discipline.code}
                      discipline={discipline}
                      detailedMetrics={detailed}
                    />
                  );
                })}
              </section>

              <Pagination
                currentPage={activePage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
                totalItems={filteredResults.length}
                itemsPerPage={ITEMS_PER_PAGE}
                itemName="disciplinas"
              />
            </>
          ) : (
            <section className="flex flex-col items-center rounded-3xl bg-white border border-border-subtle px-8 py-16 text-center max-w-md mx-auto">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-soft">
                <StoolIllustration size={42} />
              </div>
              <h2 className="text-lg font-bold text-foreground">Nenhuma disciplina encontrada</h2>
              <p className="mt-2 text-xs text-gray-500 leading-relaxed">
                {onlyWithClasses
                  ? "Nenhuma disciplina com turmas ofertadas atendeu aos critérios. Você pode desmarcar o filtro para consultar o catálogo histórico completo."
                  : "Tente remover um filtro ou pesquisar outro nome, código ou departamento."}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                {onlyWithClasses && (
                  <button
                    type="button"
                    onClick={() => setOnlyWithClasses(false)}
                    className="rounded-xl border border-primary text-primary bg-white px-4 py-2 text-xs font-semibold hover:bg-primary-soft/40 transition-colors"
                  >
                    Exibir disciplinas sem turmas
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:brightness-110 transition-colors"
                >
                  Redefinir filtros
                </button>
              </div>
            </section>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function DisciplinasPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-surface-soft flex items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      }
    >
      <DisciplinasContent />
    </Suspense>
  );
}
