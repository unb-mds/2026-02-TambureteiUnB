"use client";

import Link from "next/link";
import React from "react";
import ApprovalBadge from "./ApprovalBadge.ts";
import { Discipline } from "../types/disciplina.ts";

interface DisciplineCardProps {
  discipline: Discipline;
  detailedMetrics?: {
    approval?: number | null;
    failedGrade?: number;
    failedAttendance?: number;
    withdrawn?: number;
    matriculados?: number;
  };
}

export default function DisciplineCard({ discipline, detailedMetrics }: DisciplineCardProps) {
  const resolvedApproval = detailedMetrics?.approval ?? discipline.approval;
  const hasClasses = discipline.total_turmas !== undefined && discipline.total_turmas > 0;

  // Subtítulo limpo: Departamento / Área • Campus
  const subtituloPartes: string[] = [];
  if (discipline.departmentName) {
    subtituloPartes.push(discipline.departmentName);
  } else if (discipline.department) {
    subtituloPartes.push(discipline.department);
  }
  const campusLabel = discipline.offeringCampuses?.length
    ? discipline.offeringCampuses.join(" / ")
    : discipline.campus;
  if (campusLabel) subtituloPartes.push(campusLabel);
  const subtitulo = subtituloPartes.join(" • ");

  return (
    <article className="relative group flex flex-col justify-between rounded-3xl bg-surface p-6 border border-border-subtle shadow-xs hover:shadow-md hover:border-primary/40 transition-all duration-200 cursor-pointer focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 h-full">
      {/* Link overlay cobrindo todo o retangulo do card com acessibilidade */}
      <Link
        href={`/disciplinas/${discipline.slug}`}
        className="absolute inset-0 z-30 rounded-3xl focus:outline-hidden"
        aria-label={`Acessar disciplina ${discipline.name}`}
      >
        <span className="sr-only">Acessar disciplina {discipline.name}</span>
      </Link>

      <div className="pointer-events-none space-y-4 flex-1 flex flex-col">
        {/* Topo: Código em pill neutra e Índice de Aprovação */}
        <div className="flex items-center justify-between gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-surface-muted text-text-muted border border-border-subtle">
            {discipline.code}
          </span>
          <div className="relative z-20">
            <ApprovalBadge approval={resolvedApproval} />
          </div>
        </div>

        {/* Nome da Disciplina e Subtítulo com altura mínima fixa para alinhamento uniforme */}
        <div className="min-h-[64px]">
          <h2 className="text-xl font-bold tracking-tight text-foreground group-hover:text-primary transition-colors leading-snug line-clamp-2">
            {discipline.name}
          </h2>
          <p className="text-xs text-text-muted mt-1 font-medium truncate">
            {subtitulo || "Disciplina acadêmica"}
          </p>
        </div>

        {/* Grade Simétrica de Métricas Chave empurrada para a base do container */}
        <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs mt-auto">
          <div className="p-3 rounded-2xl bg-surface-muted border border-border-subtle flex flex-col justify-between">
            <span className="text-[11px] text-text-muted font-normal">Carga / Créditos</span>
            <span className="font-bold text-foreground text-sm mt-0.5">
              {discipline.hours ? `${discipline.hours}h` : ""}
              {discipline.hours && discipline.credits ? " • " : ""}
              {discipline.credits || "Sem carga"}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-surface-muted border border-border-subtle flex flex-col justify-between">
            <span className="text-[11px] text-text-muted font-normal">Oferta de Turmas</span>
            <span className="font-bold text-foreground text-sm mt-0.5">
              {hasClasses
                ? `${discipline.total_turmas} ${discipline.total_turmas === 1 ? "turma" : "turmas"}`
                : "Sem turmas"}
            </span>
          </div>
        </div>
      </div>

      {/* Rodapé com Botão de Ação e Feedback Interativo */}
      <div className="pt-4 border-t border-border-subtle mt-4 pointer-events-none">
        <div className="relative z-20">
          <div className="w-full h-10 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-xs group-hover:bg-primary-dark group-hover:shadow-md group-hover:scale-[1.02] active:scale-[0.98] transition-all duration-200">
            <span>Acessar disciplina</span>
            <svg
              className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </div>
        </div>
      </div>
    </article>
  );
}
