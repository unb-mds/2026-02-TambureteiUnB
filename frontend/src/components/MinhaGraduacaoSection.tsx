"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import type { HistoricoImportacaoResponse } from "@/services/historicoService";
import type { MatrizCurricularItem } from "@/types/curso";
import type { DisciplinaElegivelItem } from "@/types/historico";
import curriculosCursos from "@/data/curriculos-cursos.json";
import {
  buildExecutiveGraduationSummary,
  DEMO_CONCLUIDAS_CODIGOS,
  DEMO_CURSANDO_CODIGOS,
  getDisciplinePrerequisites,
  getEquivalentCodes,
  getOfficialCurriculumUrl,
  isApprovedHistoryItem,
  normalizeDisciplineCode,
  resolveCourseSlug,
} from "@/utils/courseCurriculum";

interface MinhaGraduacaoSectionProps {
  importedData?: HistoricoImportacaoResponse | null;
}

type GradeFilterType = "todas" | "concluidas" | "andamento" | "pendentes";
type EligibilityTabType = "liberadas" | "apos_atual" | "bloqueadas";

interface GradeItem {
  codigo: string;
  nome: string;
  slug?: string | null;
  ch?: number;
  creditos?: number;
  departamento?: string;
  periodo_sugerido: number;
  is_obrigatoria: boolean;
  natureza: "Obrigatoria" | "Optativa";
  status: "Concluída" | "Em andamento" | "Pendente";
  mencao?: string | null;
  semestreConclusao?: string | null;
}

export default function MinhaGraduacaoSection({
  importedData,
}: MinhaGraduacaoSectionProps) {
  const [filter, setFilter] = useState<GradeFilterType>("todas");
  const [eligibilityTab, setEligibilityTab] =
    useState<EligibilityTabType>("liberadas");
  const [selectedDiscipline, setSelectedDiscipline] = useState<GradeItem | null>(
    null
  );

  // 1. Identifica o curso do estudante
  const nomeCurso =
    importedData?.dados_academicos.curso || "Engenharia de Software";
  const slugCurso = resolveCourseSlug(nomeCurso);
  const linkOficialSigaa = getOfficialCurriculumUrl({ slug: slugCurso });

  // 2. Matriz curricular oficial cadastrada para o curso detectado
  const curriculos = curriculosCursos as Record<string, MatrizCurricularItem[]>;
  const temMatrizCadastrada = Boolean(curriculos[slugCurso]);

  const matrizCurso = useMemo<MatrizCurricularItem[]>(() => {
    return (
      curriculos[slugCurso] ||
      (!importedData ? curriculos["engenharia-de-software"] : []) ||
      []
    );
  }, [curriculos, slugCurso, importedData]);

  // 3. Visão executiva de horas pendentes e disciplinas liberadas para o próximo semestre
  const executiveSummary = useMemo(
    () =>
      buildExecutiveGraduationSummary({
        importedData,
        matrizCurso,
        cursoSlug: slugCurso,
        nomeCurso,
        temMatrizCadastrada,
      }),
    [importedData, matrizCurso, slugCurso, nomeCurso, temMatrizCadastrada]
  );

  const { horas } = executiveSummary;

  // 4. Monta a grade curricular oficial do curso detectado e cruza com histórico real
  const fullGrade = useMemo<GradeItem[]>(() => {
    const concluidasMap = new Map<
      string,
      { mencao?: string | null; semestre?: string | null }
    >();
    const cursandoSet = new Set<string>();

    if (importedData) {
      for (const c of importedData.cursadas || []) {
        if (isApprovedHistoryItem(c)) {
          concluidasMap.set(normalizeDisciplineCode(c.codigo), {
            mencao: c.mencao,
            semestre: c.semestre,
          });
        }
      }

      for (const c of importedData.cursando || []) {
        cursandoSet.add(normalizeDisciplineCode(c.codigo));
      }

      for (const p of importedData.pendentes || []) {
        if (p.matriculado) {
          cursandoSet.add(normalizeDisciplineCode(p.codigo));
        }
      }
    } else {
      for (const cod of DEMO_CONCLUIDAS_CODIGOS) {
        concluidasMap.set(cod, { mencao: "MS", semestre: "2024/2" });
      }
      for (const cod of DEMO_CURSANDO_CODIGOS) {
        cursandoSet.add(cod);
      }
    }

    return matrizCurso.map((d: MatrizCurricularItem) => {
      const codeUpper = normalizeDisciplineCode(d.codigo);
      let status: "Concluída" | "Em andamento" | "Pendente" = "Pendente";
      let mencao: string | null = null;
      let semestreConclusao: string | null = null;

      const equivCodes = getEquivalentCodes(codeUpper);
      const matchedConcluidaCode = equivCodes.find((code) =>
        concluidasMap.has(code)
      );

      if (matchedConcluidaCode) {
        status = "Concluída";
        const info = concluidasMap.get(matchedConcluidaCode);
        mencao = info?.mencao ?? null;
        semestreConclusao = info?.semestre ?? null;
      } else if (equivCodes.some((code) => cursandoSet.has(code))) {
        status = "Em andamento";
      }

      return {
        codigo: d.codigo,
        nome: d.nome,
        slug: d.slug,
        ch: d.ch || undefined,
        creditos: d.creditos || (d.ch ? Math.round(d.ch / 15) : undefined),
        departamento: d.departamento || undefined,
        periodo_sugerido: d.periodo_sugerido,
        is_obrigatoria: true,
        natureza: "Obrigatoria",
        status,
        mencao,
        semestreConclusao,
      };
    });
  }, [importedData, matrizCurso]);

  // Agrupamento por Semestre da grade oficial do curso
  const semestresAgrupados = useMemo(() => {
    const maxSemestre = Math.max(
      ...fullGrade.map((d) => d.periodo_sugerido),
      1
    );

    const list: Array<{
      numero: number;
      titulo: string;
      chTotal: number;
      chConcluida: number;
      disciplinas: GradeItem[];
      totalConcluidas: number;
      totalDisciplinas: number;
    }> = [];

    for (let s = 1; s <= maxSemestre; s++) {
      const discs = fullGrade.filter((d) => d.periodo_sugerido === s);
      if (discs.length === 0) continue;

      const chTotal = discs.reduce((acc, d) => acc + (d.ch || 0), 0);
      const chConcluida = discs
        .filter((d) => d.status === "Concluída")
        .reduce((acc, d) => acc + (d.ch || 0), 0);

      list.push({
        numero: s,
        titulo: `${s}º semestre`,
        chTotal,
        chConcluida,
        disciplinas: discs,
        totalConcluidas: discs.filter((d) => d.status === "Concluída").length,
        totalDisciplinas: discs.length,
      });
    }

    return list;
  }, [fullGrade]);

  const activeEligibilityItems = useMemo<DisciplinaElegivelItem[]>(() => {
    if (eligibilityTab === "liberadas") {
      return executiveSummary.liberadasImediatamente;
    }
    if (eligibilityTab === "apos_atual") {
      return executiveSummary.liberadasAposAtual;
    }
    return executiveSummary.bloqueadas;
  }, [eligibilityTab, executiveSummary]);

  function openDisciplineDetailsFromEligible(item: DisciplinaElegivelItem) {
    const fromGrade = fullGrade.find(
      (g) => normalizeDisciplineCode(g.codigo) === normalizeDisciplineCode(item.codigo)
    );
    if (fromGrade) {
      setSelectedDiscipline(fromGrade);
      return;
    }
    setSelectedDiscipline({
      codigo: item.codigo,
      nome: item.nome,
      slug: item.slug,
      ch: item.ch || undefined,
      creditos: item.creditos,
      departamento: item.departamento,
      periodo_sugerido: item.periodo_sugerido || 1,
      is_obrigatoria: true,
      natureza: "Obrigatoria",
      status: "Pendente",
    });
  }

  function matchesFilter(item: GradeItem): boolean {
    if (filter === "todas") return true;
    if (filter === "concluidas") return item.status === "Concluída";
    if (filter === "andamento") return item.status === "Em andamento";
    if (filter === "pendentes") return item.status === "Pendente";
    return true;
  }

  const selectedPrerequisites = selectedDiscipline
    ? getDisciplinePrerequisites(selectedDiscipline.codigo)
    : [];

  return (
    <div className="space-y-6">
      {/* 1. Progresso Geral (Bloco único compacto) */}
      <section
        aria-labelledby="progresso-geral-heading"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3
              id="progresso-geral-heading"
              className="text-sm font-semibold text-[var(--text-muted)]"
            >
              Conclusão da graduação
            </h3>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold tracking-tight text-[var(--primary)]">
                {horas.percentualTotal}%
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                ({horas.totalIntegralizado} de {horas.totalExigido} h integralizadas)
              </span>
            </div>
          </div>
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Faltam {horas.totalPendente} h para integralizar o curso
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Progresso geral de conclusão"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={horas.percentualTotal}
          className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-soft)]"
        >
          <div
            className="h-full rounded-full bg-[var(--primary)] transition-all duration-300"
            style={{ width: `${horas.percentualTotal}%` }}
          />
        </div>
      </section>

      {/* 2. Integralização Curricular e Resumo de Horas Pendentes */}
      <section
        aria-labelledby="integralizacao-curricular-heading"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3
              id="integralizacao-curricular-heading"
              className="text-sm font-semibold text-[var(--foreground)]"
            >
              Integralização curricular
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Resumo executivo de horas integralizadas e pendentes entre obrigatórias, optativas e complementares.
            </p>
          </div>
          <span className="rounded-full bg-[var(--surface-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)]">
            Total pendente: {horas.totalPendente} h
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {horas.categorias.map((categoria) => {
            const barColorClass =
              categoria.id === "obrigatorias"
                ? "bg-[var(--primary)]"
                : categoria.id === "optativas"
                ? "bg-[var(--secondary)]"
                : "bg-emerald-600 dark:bg-emerald-400";

            const hasRequirement = categoria.exigido > 0 || categoria.pendente > 0;
            const pendingText = !hasRequirement
              ? "Sem exigência"
              : categoria.pendente === 0
              ? "Concluída"
              : `${categoria.pendente} h pendentes`;

            return (
              <div
                key={categoria.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--foreground)]">
                    {categoria.label}
                  </span>
                  <span className="font-semibold text-[var(--primary-text)]">
                    {hasRequirement ? `${categoria.percentualConcluido}%` : "—"}
                  </span>
                </div>

                <p className="mt-2 text-lg font-extrabold tracking-tight text-[var(--foreground)]">
                  {pendingText}
                </p>

                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  {categoria.integralizado} de {categoria.exigido} h integralizadas
                </p>

                <div
                  role="progressbar"
                  aria-label={categoria.label}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={categoria.percentualConcluido}
                  className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-soft)]"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barColorClass}`}
                    style={{ width: `${categoria.percentualConcluido}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Visão Executiva: Disciplinas Liberadas para o Próximo Semestre */}
      <section
        aria-labelledby="disciplinas-liberadas-heading"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-[var(--border-subtle)] pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--primary-text)]">
              Planejamento executivo
            </p>
            <h3
              id="disciplinas-liberadas-heading"
              className="mt-1 text-base font-bold text-[var(--foreground)]"
            >
              Disciplinas Liberadas para o Próximo Semestre
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {temMatrizCadastrada
                ? `Sugestões priorizadas a partir das suas aprovações e da árvore de pré-requisitos de ${nomeCurso}.`
                : `Pendências obrigatórias identificadas no histórico importado para ${nomeCurso}.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 py-1 font-semibold text-[var(--status-success-text)]">
              {executiveSummary.contadores.liberadasImediatamente} liberadas agora
            </span>
            {executiveSummary.contadores.liberadasAposAtual > 0 && (
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--primary-soft)] px-2.5 py-1 font-semibold text-[var(--primary-text)]">
                +{executiveSummary.contadores.liberadasAposAtual} após semestre atual
              </span>
            )}
          </div>
        </div>

        {/* Filtros de elegibilidade */}
        <div
          role="tablist"
          aria-label="Filtrar disciplinas pendentes por elegibilidade"
          className="mt-4 flex flex-wrap gap-2"
        >
          {(
            [
              {
                id: "liberadas",
                label: "Liberadas agora",
                count: executiveSummary.contadores.liberadasImediatamente,
              },
              {
                id: "apos_atual",
                label: "Com aprovação atual",
                count: executiveSummary.contadores.liberadasAposAtual,
              },
              {
                id: "bloqueadas",
                label: "Com pré-requisito pendente",
                count: executiveSummary.contadores.bloqueadas,
              },
            ] as const
          ).map((tab) => {
            const active = eligibilityTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setEligibilityTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[var(--primary)] text-white"
                    : "bg-[var(--surface-soft)] text-[var(--text-muted)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary-text)]"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-[var(--surface)] text-[var(--foreground)]"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Lista de disciplinas recomendadas / elegíveis */}
        {activeEligibilityItems.length > 0 ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activeEligibilityItems.map((disc) => {
              const badgeClasses =
                disc.elegibilidade === "liberada"
                  ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]"
                  : disc.elegibilidade === "liberada_apos_atual"
                  ? "border-[var(--border-subtle)] bg-[var(--primary-soft)] text-[var(--primary-text)]"
                  : "border-[var(--status-neutral-border)] bg-[var(--status-neutral-bg)] text-[var(--status-neutral-text)]";

              const statusLabel =
                disc.elegibilidade === "liberada"
                  ? "Apta para matrícula"
                  : disc.elegibilidade === "liberada_apos_atual"
                  ? "Libera com semestre atual"
                  : "Bloqueada";

              return (
                <article
                  key={disc.codigo}
                  className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3.5 transition-colors hover:border-[var(--primary)]/50"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-[11px] font-bold tracking-wide text-[var(--primary-text)]">
                        {disc.codigo}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClasses}`}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    <h4 className="mt-1.5 text-xs font-bold leading-snug text-[var(--foreground)]">
                      {disc.nome}
                    </h4>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                      {disc.periodo_sugerido !== null && (
                        <span>{disc.periodo_sugerido}º semestre</span>
                      )}
                      {disc.periodo_sugerido !== null && disc.ch > 0 && (
                        <span aria-hidden="true">·</span>
                      )}
                      {disc.ch > 0 && <span>{disc.ch} h</span>}
                      {disc.desbloqueia_quantidade > 0 && (
                        <span className="rounded-md bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--primary-text)]">
                          Destrava {disc.desbloqueia_quantidade}{" "}
                          {disc.desbloqueia_quantidade === 1
                            ? "disciplina"
                            : "disciplinas"}
                        </span>
                      )}
                    </div>

                    {/* Status resumido dos pré-requisitos */}
                    <div className="mt-2.5 border-t border-[var(--border-subtle)] pt-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
                      {disc.sem_pre_requisitos ? (
                        <span>Sem pré-requisitos obrigatórios mapeados.</span>
                      ) : disc.elegibilidade === "liberada" ? (
                        <span>
                          Pré-requisitos cumpridos:{" "}
                          <strong className="font-semibold text-[var(--foreground)]">
                            {disc.pre_requisitos_cumpridos
                              .map((p) => p.codigo)
                              .join(", ")}
                          </strong>
                        </span>
                      ) : disc.elegibilidade === "liberada_apos_atual" ? (
                        <span>
                          Aguarda aprovação em:{" "}
                          <strong className="font-semibold text-[var(--primary-text)]">
                            {disc.pre_requisitos_em_andamento
                              .map((p) => p.codigo)
                              .join(", ")}
                          </strong>
                        </span>
                      ) : (
                        <span>
                          Pré-requisitos pendentes:{" "}
                          <strong className="font-semibold text-[var(--foreground)]">
                            {disc.pre_requisitos_pendentes
                              .map((p) => p.codigo)
                              .join(", ")}
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 pt-1">
                    {disc.slug ? (
                      <Link
                        href={`/disciplinas/${disc.slug}`}
                        className="text-xs font-semibold text-[var(--primary-text)] hover:underline"
                      >
                        Ver disciplina
                      </Link>
                    ) : (
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Obrigatória pendente
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openDisciplineDetailsFromEligible(disc)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface-soft)]"
                    >
                      Detalhes
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-5 text-center">
            <p className="text-xs font-semibold text-[var(--foreground)]">
              {executiveSummary.contadores.pendentes === 0
                ? temMatrizCadastrada
                  ? "Nenhuma disciplina obrigatória pendente encontrada na matriz."
                  : "Nenhuma pendência obrigatória listada para este curso."
                : eligibilityTab === "liberadas"
                ? "Nenhuma disciplina pendente com todos os pré-requisitos já aprovados no momento."
                : eligibilityTab === "apos_atual"
                ? "Nenhuma disciplina adicional depende exclusivamente das matérias em andamento."
                : "Nenhuma disciplina pendente bloqueada por pré-requisitos."}
            </p>
            {executiveSummary.contadores.pendentes === 0 && !temMatrizCadastrada && (
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Consulte a grade oficial no SIGAA para planejar as próximas matrículas de{" "}
                {nomeCurso}.
              </p>
            )}
          </div>
        )}
      </section>

      {/* 4. Mapa Curricular Visual do Curso do Estudante */}
      <section
        aria-labelledby="grade-curricular-heading"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h3
              id="grade-curricular-heading"
              className="text-base font-bold text-[var(--foreground)]"
            >
              Grade curricular · {nomeCurso}
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {temMatrizCadastrada
                ? `Estrutura curricular oficial baseada no seu curso (${semestresAgrupados.length} semestres · ${fullGrade.length} matérias obrigatórias).`
                : `Estrutura curricular oficial do seu curso no SIGAA da UnB.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={linkOficialSigaa}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)] transition-colors"
            >
              <span>Grade oficial no SIGAA</span>
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
            </a>

            {/* Legenda sutil */}
            {temMatrizCadastrada && (
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80 border border-emerald-400/30" />
                  <span className="text-[var(--text-muted)] text-[11px]">
                    Concluída
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--primary)] border border-[var(--secondary)]/40" />
                  <span className="text-[var(--text-muted)] text-[11px]">
                    Em andamento
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-neutral-400 dark:bg-neutral-600 border border-neutral-500/30" />
                  <span className="text-[var(--text-muted)] text-[11px]">
                    Pendente
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Filtros discretos */}
        {temMatrizCadastrada && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-3 text-xs">
            {(
              [
                { id: "todas", label: "Todas" },
                { id: "concluidas", label: "Concluídas" },
                { id: "andamento", label: "Em andamento" },
                { id: "pendentes", label: "Pendentes" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  filter === tab.id
                    ? "bg-[var(--primary)] text-white"
                    : "bg-[var(--surface-soft)] text-[var(--text-muted)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Grade de Semestres (Organização Horizontal por Semestres) */}
        {semestresAgrupados.length > 0 ? (
          <div className="mt-5 overflow-x-auto pb-3">
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-3.5 min-w-full sm:min-w-max items-start">
              {semestresAgrupados.map((sem) => {
                const filteredDiscs = sem.disciplinas.filter(matchesFilter);
                if (filteredDiscs.length === 0 && filter !== "todas") {
                  return null;
                }

                return (
                  <div
                    key={sem.titulo}
                    className="w-full sm:w-[185px] shrink-0 flex flex-col gap-2 rounded-xl bg-[var(--surface-muted)] p-2.5 border border-[var(--border-subtle)]"
                  >
                    {/* Cabeçalho do Semestre */}
                    <div className="flex items-center justify-between px-1 pb-1 border-b border-[var(--border-subtle)]/60">
                      <span className="text-xs font-bold text-[var(--foreground)]">
                        {sem.titulo}
                      </span>
                      <span className="text-[10px] text-[var(--text-muted)] font-medium">
                        {sem.totalConcluidas}/{sem.totalDisciplinas}
                      </span>
                    </div>

                    {/* Blocos Compactos das Disciplinas */}
                    <div className="flex flex-col gap-1.5">
                      {filteredDiscs.map((disc) => {
                        const isConcluida = disc.status === "Concluída";
                        const isAndamento = disc.status === "Em andamento";

                        let cardStyle =
                          "border-neutral-200 dark:border-neutral-800 bg-neutral-100/60 dark:bg-neutral-900/60 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400";
                        let codeColor = "text-neutral-500 dark:text-neutral-500";
                        let titleColor =
                          "text-neutral-800 dark:text-neutral-200";

                        if (isConcluida) {
                          cardStyle =
                            "border-emerald-600/40 bg-emerald-950/25 dark:bg-emerald-950/35 text-emerald-300 hover:border-emerald-500/70";
                          codeColor = "text-emerald-600 dark:text-emerald-500/90";
                          titleColor = "text-emerald-950 dark:text-emerald-100";
                        } else if (isAndamento) {
                          cardStyle =
                            "border-[var(--primary)]/45 bg-[var(--primary-soft)] text-[var(--primary-text)] hover:border-[var(--primary)]";
                          codeColor = "text-[var(--primary-text)]";
                          titleColor = "text-[var(--foreground)]";
                        }

                        return (
                          <div
                            key={disc.codigo}
                            role="button"
                            tabIndex={0}
                            onClick={() => setSelectedDiscipline(disc)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setSelectedDiscipline(disc);
                              }
                            }}
                            className={`group relative flex flex-col justify-between rounded-lg border p-2 transition-all cursor-pointer ${cardStyle}`}
                          >
                            <div>
                              <span
                                className={`text-[10px] font-semibold tracking-wider ${codeColor}`}
                              >
                                {disc.codigo}
                              </span>
                              <p
                                className={`mt-0.5 text-[11px] font-bold leading-snug line-clamp-2 ${titleColor}`}
                              >
                                {disc.nome}
                              </p>
                            </div>

                            <div className="mt-2 flex items-center justify-between text-[10px] text-[var(--text-muted)] opacity-80">
                              <span>{disc.ch ? `${disc.ch} h` : ""}</span>
                              {disc.creditos && <span>{disc.creditos} cr</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-8 text-center">
            <h4 className="text-base font-bold text-[var(--foreground)]">
              Grade curricular de {nomeCurso}
            </h4>
            <p className="mt-2 max-w-md mx-auto text-xs sm:text-sm text-[var(--text-muted)]">
              A matriz curricular interativa deste curso está disponível para consulta pública diretamente no portal oficial do SIGAA da UnB.
            </p>
            <div className="mt-5">
              <a
                href={linkOficialSigaa}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:opacity-90 transition-opacity"
              >
                <span>Acessar grade oficial no SIGAA</span>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                  <polyline points="15 3 21 3 21 9" />
                  <line x1="10" y1="14" x2="21" y2="3" />
                </svg>
              </a>
            </div>
          </div>
        )}
      </section>

      {/* 5. Popover / Modal de Detalhes da Disciplina */}
      {selectedDiscipline && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="discipline-details-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setSelectedDiscipline(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-xl transition-all sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
              <div>
                <span className="text-xs font-bold text-[var(--primary)]">
                  {selectedDiscipline.codigo}
                </span>
                <h4
                  id="discipline-details-title"
                  className="mt-1 text-sm font-bold text-[var(--foreground)] leading-snug"
                >
                  {selectedDiscipline.nome}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDiscipline(null)}
                aria-label="Fechar detalhes da disciplina"
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--foreground)]"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="mt-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-muted)]">Situação</span>
                <span
                  className={`font-semibold ${
                    selectedDiscipline.status === "Concluída"
                      ? "text-emerald-600 dark:text-emerald-400"
                      : selectedDiscipline.status === "Em andamento"
                      ? "text-[var(--primary)]"
                      : "text-neutral-500"
                  }`}
                >
                  {selectedDiscipline.status}
                  {selectedDiscipline.mencao
                    ? ` (${selectedDiscipline.mencao})`
                    : ""}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-muted)]">
                  Semestre sugerido
                </span>
                <span className="font-medium text-[var(--foreground)]">
                  {selectedDiscipline.periodo_sugerido}º semestre
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-muted)]">Carga horária</span>
                <span className="font-medium text-[var(--foreground)]">
                  {selectedDiscipline.ch ? `${selectedDiscipline.ch} h` : "—"} ·{" "}
                  {selectedDiscipline.creditos
                    ? `${selectedDiscipline.creditos} cr`
                    : "—"}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-muted)]">Natureza</span>
                <span className="font-medium text-[var(--foreground)]">
                  Obrigatória
                </span>
              </div>

              <div className="flex items-start justify-between gap-4 py-1 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-muted)]">Pré-requisitos</span>
                <span className="text-right font-medium text-[var(--foreground)]">
                  {selectedPrerequisites.length > 0
                    ? selectedPrerequisites
                        .map((clause) => clause.join(" ou "))
                        .join(", ")
                    : "Sem pré-requisitos"}
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 pt-2">
              {selectedDiscipline.slug && (
                <Link
                  href={`/disciplinas/${selectedDiscipline.slug}`}
                  className="rounded-xl bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                >
                  Ver estatísticas
                </Link>
              )}
              <button
                type="button"
                onClick={() => setSelectedDiscipline(null)}
                className="rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--foreground)]"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
