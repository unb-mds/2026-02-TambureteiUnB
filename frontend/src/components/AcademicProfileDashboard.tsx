"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import type {
  HistoricoComponenteItem,
  HistoricoImportacaoResponse,
} from "../services/historicoService";
import { request } from "../services/httpClient";
import { SIGAA_TIME_SLOTS as SIGAA_SLOTS, type BackendTurmaResponse } from "../types/turma";
import MinhaGraduacaoSection from "./MinhaGraduacaoSection";
import SecurityTabContent from "./SecurityTabContent";

export interface AcademicProfileDashboardProps {
  consented: boolean;
  onConsent: () => void;
  onRevokeConsent: () => void;
  importedData?: HistoricoImportacaoResponse | null;
  initialSection?: ProfileSectionId;
}

const profileSections = [
  { id: "overview", label: "Visão geral" },
  { id: "degree", label: "Minha graduação" },
  { id: "history", label: "Histórico" },
  { id: "performance", label: "Desempenho" },
  { id: "security", label: "Segurança e Senha" },
] as const;

export type ProfileSectionId = (typeof profileSections)[number]["id"];

const disciplineHistory = [
  {
    semester: "2026/1",
    code: "DSW-220",
    name: "Requisitos de Software",
    mention: "SS",
    attendance: "96%",
    status: "Aprovada",
  },
  {
    semester: "2025/2",
    code: "DSW-205",
    name: "Estruturas de Dados",
    mention: "MS",
    attendance: "91%",
    status: "Aprovada",
  },
  {
    semester: "2025/1",
    code: "MAT-120",
    name: "Cálculo 1",
    mention: "MM",
    attendance: "84%",
    status: "Aprovada",
  },
  {
    semester: "2024/2",
    code: "CIC-110",
    name: "Algoritmos e Programação",
    mention: "II",
    attendance: "70%",
    status: "Reprovada",
  },
  {
    semester: "2024/1",
    code: "FIS-101",
    name: "Fundamentos de Física",
    mention: "—",
    attendance: "—",
    status: "Trancada",
  },
];

export function getDisciplineHistoryForSemester(semester: string) {
  return disciplineHistory.filter((row) => row.semester === semester);
}

const semesterPerformance = [
  { semester: "2024/1", approvals: 72 },
  { semester: "2024/2", approvals: 68 },
  { semester: "2025/1", approvals: 81 },
  { semester: "2025/2", approvals: 86 },
  { semester: "2026/1", approvals: 89 },
];

const scheduleByDay = [
  {
    day: "Segunda",
    classes: [
      { time: "08:00–09:50", name: "Banco de Dados", place: "Sala demonstrativa" },
      { time: "14:00–15:50", name: "Sistemas de Informação", place: "Sala demonstrativa" },
    ],
  },
  {
    day: "Terça",
    classes: [
      {
        time: "10:00–11:50",
        name: "Engenharia de Software Experimental",
        place: "Laboratório demonstrativo",
      },
    ],
  },
  {
    day: "Quarta",
    classes: [
      { time: "08:00–09:50", name: "Banco de Dados", place: "Sala demonstrativa" },
    ],
  },
  {
    day: "Quinta",
    classes: [
      {
        time: "10:00–11:50",
        name: "Engenharia de Software Experimental",
        place: "Laboratório demonstrativo",
      },
    ],
  },
  {
    day: "Sexta",
    classes: [
      { time: "14:00–15:50", name: "Sistemas de Informação", place: "Sala demonstrativa" },
    ],
  },
];

const WEEK_DAYS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"] as const;
const SIGAA_DAY_TO_WEEKDAY: Record<string, (typeof WEEK_DAYS)[number]> = {
  "2": "Segunda",
  "3": "Terça",
  "4": "Quarta",
  "5": "Quinta",
  "6": "Sexta",
};

function formatProfessorNames(
  professores: string[],
  disciplineName: string
): string {
  const escapedName = disciplineName
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "\\s+");
  const prefixRegex = escapedName ? new RegExp(`^${escapedName}\\s+`, "i") : null;

  return professores
    .map((prof) => {
      let cleaned = prof.trim();
      if (prefixRegex) {
        cleaned = cleaned.replace(prefixRegex, "").trim();
      }
      const tituloMatch = cleaned.match(
        /\b(?:Dr\.?|Dra\.?|MSc\.?|Prof\.?|Esp\.?|Me\.?|Ms\.?)\s+/
      );
      if (tituloMatch?.index && tituloMatch.index > 0) {
        cleaned = cleaned.slice(tituloMatch.index).trim();
      }
      return cleaned;
    })
    .filter(Boolean)
    .join(", ");
}

export function buildWeeklySchedule(
  cursando: HistoricoComponenteItem[],
  liveSchedules: Record<string, { horario: string; local: string; slug: string | null }>
) {
  const columns = new Map<
    (typeof WEEK_DAYS)[number],
    Array<{
      time: string;
      name: string;
      place: string;
      codigo: string;
      turma: string | null;
      ch: number;
      professores: string[];
      slug: string | null;
    }>
  >(WEEK_DAYS.map((day) => [day, []]));

  const sigaaTokenRegex = /([2-6]+)([MTN])([1-6]+)/g;

  for (const discipline of cursando) {
    const key = `${discipline.codigo}-${discipline.turma || ""}`;
    const live = liveSchedules[key];
    const rawHorario = (discipline.horario || live?.horario || "").trim();
    const rawLocal = (discipline.local || live?.local || "Local a definir").trim();
    const resolvedSlug = discipline.slug || live?.slug || null;
    if (!rawHorario) continue;

    const baseInfo = {
      name: discipline.nome,
      place: rawLocal,
      codigo: discipline.codigo,
      turma: discipline.turma,
      ch: discipline.ch,
      professores: discipline.professores,
      slug: resolvedSlug,
    };

    const matches = [...rawHorario.toUpperCase().matchAll(sigaaTokenRegex)];
    if (matches.length > 0) {
      for (const m of matches) {
        const [, daysPart, shiftChar, slotsPart] = m;
        const shift = shiftChar as "M" | "T" | "N";
        const firstSlot = SIGAA_SLOTS[shift]?.[slotsPart[0]];
        const lastSlot = SIGAA_SLOTS[shift]?.[slotsPart[slotsPart.length - 1]];
        const timeRange =
          firstSlot && lastSlot
            ? `${firstSlot.start}–${lastSlot.end}`
            : `${shift}${slotsPart}`;

        for (const d of daysPart) {
          const weekday = SIGAA_DAY_TO_WEEKDAY[d];
          if (!weekday) continue;
          const list = columns.get(weekday)!;
          if (!list.some((item) => item.codigo === discipline.codigo && item.turma === discipline.turma && item.time === timeRange)) {
            list.push({ time: timeRange, ...baseInfo });
          }
        }
      }
      continue;
    }

    const timeMatch = rawHorario.match(/(\d{2}:\d{2})\s*[-–]\s*(\d{2}:\d{2})/);
    const timeLabel = timeMatch ? `${timeMatch[1]}–${timeMatch[2]}` : rawHorario;
    for (const weekday of WEEK_DAYS) {
      const prefix = weekday.slice(0, 3).toLowerCase();
      if (rawHorario.toLowerCase().includes(prefix)) {
        columns.get(weekday)!.push({
          time: timeLabel,
          ...baseInfo,
        });
      }
    }
  }

  return WEEK_DAYS.map((day) => {
    const sorted = (columns.get(day) ?? []).sort((a, b) => a.time.localeCompare(b.time));
    const classes: typeof sorted = [];
    for (const item of sorted) {
      const [start, end] = item.time.split("–");
      const previous = classes.find(candidate => {
        if (candidate.codigo !== item.codigo || candidate.turma !== item.turma) return false;
        const previousEnd = candidate.time.split("–")[1];
        // T6 e N1 são consecutivos na oferta SIGAA, com transição de cinco minutos.
        const crossesEveningShift = previousEnd === SIGAA_SLOTS.T["6"].end && start === SIGAA_SLOTS.N["1"].start;
        return previousEnd === start || crossesEveningShift;
      });
      if (previous && end) {
        previous.time = `${previous.time.split("–")[0]}–${end}`;
      } else {
        classes.push({...item});
      }
    }
    return {day, classes};
  });
}

function Metric({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="rounded-2xl border border-border-subtle bg-surface p-4">
      <dt className="text-xs font-semibold text-gray-500">{label}</dt>
      <dd className="mt-2 text-2xl font-extrabold tracking-tight text-foreground">
        {value}
      </dd>
      {detail && <p className="mt-1 text-xs text-gray-500">{detail}</p>}
    </div>
  );
}


function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-5">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
        {eyebrow}
      </p>
      <h2 className="mt-1 text-xl font-bold text-foreground sm:text-2xl">
        {title}
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-gray-600">
        {description}
      </p>
    </div>
  );
}

function OverviewSection({
  importedData,
}: {
  importedData?: HistoricoImportacaoResponse | null;
}) {
  const [liveSchedules, setLiveSchedules] = useState<
    Record<string, { horario: string; local: string; slug: string | null }>
  >({});

  useEffect(() => {
    if (!importedData || importedData.cursando.length === 0) return;

    const pendentes = importedData.cursando.filter((c) => !c.horario || !c.slug);
    if (pendentes.length === 0) return;

    let cancelled = false;

    async function syncSchedules() {
      const updates: Record<
        string,
        { horario: string; local: string; slug: string | null }
      > = {};
      await Promise.all(
        pendentes.map(async (item) => {
          try {
            const discs = await request<
              Array<{ id: number; codigo: string; slug?: string }>
            >(`/cadeiras?codigo=${encodeURIComponent(item.codigo)}`);
            const disc = discs.find(
              (d) => d.codigo.toUpperCase() === item.codigo.toUpperCase()
            );
            if (!disc) return;

            let horario = item.horario || "";
            let local = item.local || "Local a definir";

            if (!horario) {
              const turmas = await request<BackendTurmaResponse[]>(
                `/turmas?disciplina_id=${disc.id}&semestre=${encodeURIComponent(item.semestre)}`
              );
              const codNorm = (item.turma || "").trim().padStart(2, "0");
              const turmaMatch = turmas.find(
                (t) =>
                  t.codigo_turma.trim().padStart(2, "0") === codNorm ||
                  t.codigo_turma.trim().toUpperCase() ===
                    (item.turma || "").trim().toUpperCase()
              );
              if (turmaMatch?.horario) {
                horario = turmaMatch.horario;
                local = turmaMatch.local || local;
              }
            }

            if (horario || disc.slug) {
              updates[`${item.codigo}-${item.turma || ""}`] = {
                horario,
                local,
                slug: disc.slug || item.slug || null,
              };
            }
          } catch {
            // Ignora falhas pontuais de rede mantendo fallback visual
          }
        })
      );

      if (!cancelled && Object.keys(updates).length > 0) {
        setLiveSchedules((prev) => ({ ...prev, ...updates }));
      }
    }

    syncSchedules();
    return () => {
      cancelled = true;
    };
  }, [importedData]);

  if (importedData) {
    const { dados_academicos: dados, cursando } = importedData;
    const ultimoSemestre = cursando[0]?.semestre || dados.periodo_inicial || "Atual";

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border-subtle">
          <div>
            <h3 className="text-xl font-bold tracking-tight text-foreground">
              Grade Semanal de Horários
            </h3>
            <p className="mt-0.5 text-xs text-text-muted">
              Sincronizada diretamente com as turmas ofertadas no SIGAA · Semestre {ultimoSemestre}
            </p>
          </div>
          <span className="w-fit rounded-full bg-primary/10 border border-primary/20 px-3 py-1 text-xs font-semibold text-primary">
            {cursando.length} {cursando.length === 1 ? "disciplina ativa" : "disciplinas ativas"}
          </span>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="grid w-full min-w-[700px] grid-cols-5 gap-3">
            {buildWeeklySchedule(cursando, liveSchedules).map(({ day, classes }) => (
              <section
                key={day}
                aria-labelledby={`schedule-${day.toLowerCase()}`}
                className="rounded-2xl border border-border-subtle bg-surface-muted p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between border-b border-border-subtle pb-2.5 mb-3">
                    <h4
                      id={`schedule-${day.toLowerCase()}`}
                      className="text-xs font-bold text-foreground"
                    >
                      {day}
                    </h4>
                    <span className={`w-2 h-2 rounded-full ${classes.length > 0 ? "bg-primary" : "bg-border-subtle"}`} />
                  </div>

                  {classes.length === 0 ? (
                    <div className="py-8 text-center text-xs text-text-muted/60 font-medium">
                      Sem aulas previstas
                    </div>
                  ) : (
                    <ul className="space-y-2.5">
                      {classes.map((classItem) => (
                        <li key={`${classItem.time}-${classItem.name}`}>
                          <div className="rounded-xl border border-border-subtle bg-surface p-3 shadow-2xs space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <p className="text-xs font-bold text-primary font-mono">
                                {classItem.time}
                              </p>
                              {classItem.turma && (
                                <span className="rounded-md bg-surface-muted border border-border-subtle px-1.5 py-0.5 text-[10px] font-semibold text-text-muted">
                                  T{classItem.turma}
                                </span>
                              )}
                            </div>
                            {classItem.slug ? (
                              <Link
                                href={`/disciplinas/${classItem.slug}`}
                                className="block break-words text-xs font-bold text-foreground hover:text-primary hover:underline line-clamp-2"
                              >
                                {classItem.name}
                              </Link>
                            ) : (
                              <p className="break-words text-xs font-bold text-foreground line-clamp-2">
                                {classItem.name}
                              </p>
                            )}
                            <p className="text-[10px] font-medium text-text-muted">
                              {classItem.codigo} · {classItem.ch}h
                            </p>
                            {(() => {
                              const formattedProfessors = formatProfessorNames(
                                classItem.professores,
                                classItem.name
                              );
                              return (
                                <p className="text-[10px] text-text-muted/80 truncate">
                                  {classItem.place}
                                  {formattedProfessors ? ` • ${formattedProfessors}` : ""}
                                </p>
                              );
                            })()}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            ))}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-surface px-4 py-3 text-xs text-text-muted sm:px-5">
          <span>
            Contribuições à comunidade:{" "}
            <strong className="text-primary">
              {importedData.contribuicao.novas_contribuicoes} novas amostras
            </strong>{" "}
            ({importedData.contribuicao.duplicadas_ignoradas} já contabilizadas)
          </span>
          <span>Mín. LGPD: {importedData.contribuicao.minimo_amostras_lgpd}/turma</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border-subtle">
        <div>
          <h3 className="text-xl font-bold tracking-tight text-foreground">
            Horários demonstrativos
          </h3>
          <p className="mt-0.5 text-xs text-text-muted">
            Sua trajetória em um só lugar com visualização semanal integrada.
          </p>
        </div>
        <span className="w-fit rounded-full bg-primary/10 border border-primary/20 px-3 py-1 text-xs font-semibold text-primary">
          Protótipo ilustrativo
        </span>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="grid w-full min-w-[700px] grid-cols-5 gap-3">
          {scheduleByDay.map(({ day, classes }) => (
            <section
              key={day}
              aria-labelledby={`schedule-${day.toLowerCase()}`}
              className="rounded-2xl border border-border-subtle bg-surface-muted p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between border-b border-border-subtle pb-2.5 mb-3">
                  <h4
                    id={`schedule-${day.toLowerCase()}`}
                    className="text-xs font-bold text-foreground"
                  >
                    {day}
                  </h4>
                  <span className={`w-2 h-2 rounded-full ${classes.length > 0 ? "bg-primary" : "bg-border-subtle"}`} />
                </div>
                {classes.length === 0 ? (
                  <div className="py-8 text-center text-xs text-text-muted/60 font-medium">
                    Sem aulas
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {classes.map((classItem) => (
                      <li key={`${classItem.time}-${classItem.name}`}>
                        <div className="rounded-xl border border-border-subtle bg-surface p-3 shadow-2xs space-y-1">
                          <p className="text-xs font-bold text-primary font-mono">
                            {classItem.time}
                          </p>
                          <p className="text-xs font-bold text-foreground line-clamp-1">
                            {classItem.name}
                          </p>
                          <p className="text-[10px] text-text-muted">
                            {classItem.place}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

export function HistorySection({
  importedData,
}: {
  importedData?: HistoricoImportacaoResponse | null;
}) {
  const realRows = useMemo(
    () =>
      importedData
        ? [...importedData.cursadas, ...importedData.cursando].map((c) => ({
            semester: c.semestre,
            code: c.codigo,
            name: c.nome,
            turma: c.turma || "—",
            mention: c.mencao || "—",
            attendance:
              c.frequencia !== null && c.frequencia !== undefined
                ? `${c.frequencia.toFixed(1).replace(".", ",")}%`
                : "—",
            status: c.situacao,
          }))
        : null,
    [importedData]
  );

  const semesters = realRows
    ? [...new Set(realRows.map((r) => r.semester))].sort((a, b) => b.localeCompare(a))
    : [...new Set(disciplineHistory.map(({ semester }) => semester))];
  const [selectedSemester, setSelectedSemester] = useState(semesters[0] ?? "");
  const effectiveSemester = semesters.includes(selectedSemester)
    ? selectedSemester
    : semesters[0] ?? "";
  const semesterHistory = realRows
    ? realRows.filter((row) => row.semester === effectiveSemester)
    : getDisciplineHistoryForSemester(effectiveSemester);

  return (
    <div>
      <SectionHeading
        eyebrow="Histórico acadêmico"
        title="Histórico por semestre"
        description="Selecione um semestre para consultar as disciplinas, menções e frequências correspondentes."
      />
      <div className="mb-4 flex flex-col gap-2 sm:max-w-xs">
        <label
          htmlFor="history-semester"
          className="text-sm font-semibold text-foreground"
        >
          Semestre
        </label>
        <select
          id="history-semester"
          value={effectiveSemester}
          onChange={(event) => setSelectedSemester(event.target.value)}
          className="rounded-xl border border-border-subtle bg-surface px-3 py-2.5 text-sm font-semibold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
        >
          {semesters.map((semester) => (
            <option key={semester} value={semester}>
              {semester}
            </option>
          ))}
        </select>
      </div>
      <p className="mb-3 text-sm text-text-muted" aria-live="polite">
        {semesterHistory.length}{" "}
        {semesterHistory.length === 1 ? "disciplina" : "disciplinas"} em{" "}
        <span className="font-semibold text-foreground">{effectiveSemester}</span>
      </p>
      <div className="overflow-x-auto rounded-2xl border border-border-subtle bg-surface">
        <table className="min-w-[700px] w-full border-collapse text-left text-sm">
          <caption className="sr-only">
            {realRows
              ? `Histórico acadêmico oficial do semestre ${effectiveSemester}`
              : `Histórico acadêmico demonstrativo do semestre ${effectiveSemester}`}
          </caption>
          <thead className="bg-surface-soft text-xs uppercase tracking-wide text-text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Disciplina</th>
              <th scope="col" className="px-4 py-3 font-semibold">Menção</th>
              <th scope="col" className="px-4 py-3 font-semibold">Frequência</th>
              <th scope="col" className="px-4 py-3 font-semibold">Situação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {semesterHistory.map((row, index) => (
              <tr key={`${row.semester}-${row.code}-${row.status}-${index}`}>
                <td className="px-4 py-3">
                  <span className="block font-semibold text-foreground">{row.name}</span>
                  <span className="mt-0.5 block text-xs text-text-muted">{row.code}</span>
                </td>
                <td className="px-4 py-3 font-semibold text-foreground">{row.mention}</td>
                <td className="px-4 py-3 text-text-muted">{row.attendance}</td>
                <td className="px-4 py-3">
                  <span
                    className={
                      row.status === "Aprovada" || row.status === "APR" || row.status === "CUMP"
                        ? "rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
                        : row.status === "MATR"
                          ? "rounded-full bg-[var(--primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--primary-text)]"
                          : "rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800"
                    }
                  >
                    {row.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!realRows && (
        <p className="mt-3 text-xs leading-5 text-gray-500">
          Menções, notas e frequência são fictícias. O sistema não possui acesso
          ao histórico acadêmico individual; consulte o SIGAA para verificar seus
          dados oficiais.
        </p>
      )}
    </div>
  );
}

function PerformanceSection({
  importedData,
}: {
  importedData?: HistoricoImportacaoResponse | null;
}) {
  if (importedData) {
    const { dados_academicos: dados, cursadas } = importedData;
    const aprovadasSituacoes = new Set(["APR", "CUMP", "DISP"]);
    const elegiveis = cursadas.filter((c) => c.situacao !== "DISP");
    const totalAprovadas = elegiveis.filter((c) => aprovadasSituacoes.has(c.situacao)).length;
    const taxaGeral =
      elegiveis.length > 0 ? Math.round((totalAprovadas / elegiveis.length) * 100) : 0;

    const porSemestre = new Map<string, { total: number; apr: number }>();
    for (const item of elegiveis) {
      const atual = porSemestre.get(item.semestre) ?? { total: 0, apr: 0 };
      atual.total += 1;
      if (aprovadasSituacoes.has(item.situacao)) atual.apr += 1;
      porSemestre.set(item.semestre, atual);
    }
    const serieSemestres = [...porSemestre.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([semester, info]) => ({
        semester,
        approvals: Math.round((info.apr / info.total) * 100),
      }));

    return (
      <div>
        <SectionHeading
          eyebrow="Desempenho"
          title="Evolução acadêmica"
          description="Índices oficiais (IRA e MP) e taxa de aprovação por semestre extraídos do seu histórico."
        />
        <dl className="grid gap-3 sm:grid-cols-3">
          <Metric
            label="IRA oficial"
            value={dados.ira !== null ? dados.ira.toFixed(4).replace(".", ",") : "—"}
            detail="Índice de Rendimento Acadêmico"
          />
          <Metric
            label="MP oficial"
            value={dados.mp !== null ? dados.mp.toFixed(4).replace(".", ",") : "—"}
            detail="Média Ponderada"
          />
          <Metric
            label="Taxa de aprovação"
            value={`${taxaGeral}%`}
            detail={`${totalAprovadas} de ${elegiveis.length} componentes`}
          />
        </dl>
        <section className="mt-4 rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5">
          <h3 className="font-bold text-foreground">Aprovações por semestre</h3>
          <p className="mt-1 text-xs text-gray-500">
            Percentual de componentes aprovados em cada semestre cursado.
          </p>
          <ul className="mt-5 space-y-4">
            {serieSemestres.map(({ semester, approvals }) => (
              <li key={semester} className="grid grid-cols-[3.5rem_1fr_3rem] items-center gap-3">
                <span className="text-xs font-medium text-gray-600">{semester}</span>
                <div
                  role="img"
                  aria-label={`${semester}: ${approvals}% de aprovação`}
                  className="h-2.5 overflow-hidden rounded-full bg-[#E8E6F8]"
                >
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${approvals}%` }}
                  />
                </div>
                <span className="text-right text-xs font-bold text-primary-text">
                  {approvals}%
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    );
  }

  return (
    <div>
      <SectionHeading
        eyebrow="Desempenho"
        title="Evolução acadêmica"
        description="Indicadores demonstrativos para acompanhar tendências, sem substituir o histórico oficial."
      />
      <dl className="grid gap-3 sm:grid-cols-3">
        <Metric label="IRA demonstrativo" value="4,20" detail="Escala ilustrativa" />
        <Metric label="MP demonstrativa" value="8,50" detail="Média parcial fictícia" />
        <Metric label="Aprovações" value="89%" detail="No último semestre demonstrativo" />
      </dl>
      <section className="mt-4 rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5">
        <h3 className="font-bold text-foreground">Aprovações por semestre</h3>
        <p className="mt-1 text-xs text-gray-500">
          Percentual de disciplinas aprovadas em cada semestre fictício.
        </p>
        <ul className="mt-5 space-y-4">
          {semesterPerformance.map(({ semester, approvals }) => (
            <li key={semester} className="grid grid-cols-[3.5rem_1fr_3rem] items-center gap-3">
              <span className="text-xs font-medium text-gray-600">{semester}</span>
              <div
                role="img"
                aria-label={`${semester}: ${approvals}% de aprovação demonstrativa`}
                className="h-2.5 overflow-hidden rounded-full bg-[#E8E6F8]"
              >
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${approvals}%` }}
                />
              </div>
              <span className="text-right text-xs font-bold text-primary-text">
                {approvals}%
              </span>
            </li>
          ))}
        </ul>
      </section>
      <p className="mt-3 text-xs leading-5 text-gray-500">
        IRA e MP são informações sensíveis. Estes valores não são reais nem
        obtidos de uma conta de estudante.
      </p>
    </div>
  );
}

function renderSection(
  sectionId: ProfileSectionId,
  importedData?: HistoricoImportacaoResponse | null
): ReactNode {
  switch (sectionId) {
    case "overview":
      return <OverviewSection importedData={importedData} />;
    case "degree":
      return <MinhaGraduacaoSection importedData={importedData} />;
    case "history":
      return <HistorySection importedData={importedData} />;
    case "performance":
      return <PerformanceSection importedData={importedData} />;
    case "security":
      return <SecurityTabContent />;
  }
}

export function getAdjacentProfileSection(
  currentIndex: number,
  key: string
): number | null {
  if (key === "Home") return 0;
  if (key === "End") return profileSections.length - 1;
  if (key === "ArrowRight") return (currentIndex + 1) % profileSections.length;
  if (key === "ArrowLeft") {
    return (currentIndex - 1 + profileSections.length) % profileSections.length;
  }
  return null;
}

export default function AcademicProfileDashboard({
  consented,
  onConsent,
  onRevokeConsent,
  importedData = null,
  initialSection = "overview",
}: AcademicProfileDashboardProps) {
  const [activeSection, setActiveSection] =
    useState<ProfileSectionId>(initialSection);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeSectionIndex = profileSections.findIndex(
    (section) => section.id === activeSection
  );
  const canShowContent =
    consented ||
    Boolean(importedData) ||
    activeSection === "security";

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    const nextIndex = getAdjacentProfileSection(index, event.key);
    if (nextIndex === null) return;

    event.preventDefault();
    const nextSection = profileSections[nextIndex];
    setActiveSection(nextSection.id);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <section
      aria-label="Painel acadêmico"
      className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-xs sm:p-7 lg:p-8"
    >
      {/* Topo com Título e Segmented Control (Modelo 2) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-6 border-b border-border-subtle">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              Acompanhamento acadêmico
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Minha vida universitária
            </h2>
          </div>

          {!importedData && consented && (
            <button
              type="button"
              onClick={onRevokeConsent}
              className="lg:hidden w-fit rounded-xl border border-border-subtle px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-surface-soft"
            >
              Ocultar demonstração
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 self-start lg:self-auto flex-wrap sm:flex-nowrap">
          {/* Segmented Control Pill Tabs */}
          <div
            role="tablist"
            aria-label="Seções do perfil acadêmico"
            className="inline-flex p-1.5 rounded-2xl bg-surface-muted border border-border-subtle overflow-x-auto"
          >
            {profileSections.map((section, index) => (
              <button
                key={section.id}
                ref={(element) => {
                  tabRefs.current[index] = element;
                }}
                id={`profile-tab-${section.id}`}
                type="button"
                role="tab"
                aria-selected={activeSection === section.id}
                aria-controls="profile-tabpanel"
                tabIndex={activeSection === section.id ? 0 : -1}
                onClick={() => setActiveSection(section.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  activeSection === section.id
                    ? "bg-primary text-white shadow-xs"
                    : "text-text-muted hover:text-foreground hover:bg-surface/50"
                }`}
              >
                {section.label}
              </button>
            ))}
          </div>

          {!importedData && consented && (
            <button
              type="button"
              onClick={onRevokeConsent}
              className="hidden lg:inline-block w-fit rounded-xl border border-border-subtle px-3 py-2 text-xs font-semibold text-primary transition-colors hover:bg-surface-soft"
            >
              Ocultar demonstração
            </button>
          )}
        </div>
      </div>

      <div
        id="profile-tabpanel"
        role="tabpanel"
        aria-labelledby={`profile-tab-${activeSection}`}
        tabIndex={0}
        className="mt-6 min-h-72 focus:outline-none"
      >
        {!canShowContent ? (
          <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-border-subtle bg-surface-muted p-5 sm:p-7">
            <h3 className="font-bold text-foreground">
              Visualize o painel demonstrativo
            </h3>
            <p className="mt-2 text-sm leading-6 text-text-muted">
              As seções contêm exemplos fictícios de trajetória, histórico,
              desempenho e rotina acadêmica. Não consultamos o SIGAA, não usamos
              dados reais e esta autorização vale somente durante esta visita.
            </p>
            <button
              type="button"
              onClick={onConsent}
              className="mt-4 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Concordar e abrir demonstração
            </button>
          </div>
        ) : (
          renderSection(activeSection, importedData)
        )}
      </div>
      <p className="mt-5 border-t border-border-subtle pt-3 text-xs leading-5 text-text-muted">
        {importedData
          ? "Dados reais extraídos do seu Histórico Escolar do SIGAA/UnB e salvos localmente neste navegador."
          : "Protótipo: todos os dados acadêmicos são fictícios. Nenhuma integração com o SIGAA está ativa."}
      </p>
      <span className="sr-only" aria-live="polite">
        Seção {profileSections[activeSectionIndex].label} selecionada
      </span>
    </section>
  );
}
