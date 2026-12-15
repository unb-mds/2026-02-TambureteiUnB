"use client";

import Link from "next/link";
import React from "react";
import { Course } from "../types/curso.ts";
import { type CatalogYearSelection } from "../utils/catalogYearFilter.ts";
import { findPasAdmission, formatPasScore, getPasSourceForYear } from "../utils/pasAdmission.ts";

interface CourseCardProps {
  course: Course;
  activeYear?: CatalogYearSelection;
}

function getCampusBadgeClasses(): string {
  return "bg-surface-muted text-text-muted border-border-subtle";
}

export default function CourseCard({ course, activeYear = "all" }: CourseCardProps) {
  const selectedSource = getPasSourceForYear(activeYear);
  const admission = selectedSource ? findPasAdmission(course, selectedSource) : undefined;

  // Montagem do subtítulo direto: Grau • Turno • Matriz
  const subtituloPartes: string[] = [];
  if (course.grau) subtituloPartes.push(course.grau);
  if (course.modalidade === "A Distância") {
    subtituloPartes.push("A Distância");
  } else if (course.turno) {
    subtituloPartes.push(course.turno);
  }
  if (course.matriz_curricular) {
    subtituloPartes.push(`Matriz ${course.matriz_curricular}`);
  }
  const subtitulo = subtituloPartes.join(" • ");

  return (
    <div className="relative group bg-surface rounded-3xl border border-border-subtle p-6 shadow-xs hover:shadow-md hover:border-primary/40 transition-all duration-200 flex flex-col justify-between cursor-pointer focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 h-full">
      {/* Link overlay cobrindo todo o retangulo do card com acessibilidade */}
      <Link
        href={`/cursos/${course.slug}`}
        className="absolute inset-0 z-10 rounded-3xl focus:outline-hidden"
        aria-label={`Ver curso ${course.nome}`}
      >
        <span className="sr-only">Ver curso {course.nome}</span>
      </Link>

      <div className="pointer-events-none space-y-4 flex-1 flex flex-col">
        {/* Topo: Campus e Nota de Corte PAS */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${getCampusBadgeClasses()}`}
            >
              {course.campus}
            </span>
            {course.modalidade === "A Distância" && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                EaD
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-primary-text bg-surface-muted px-2.5 py-1 rounded-xl border border-border-subtle">
              {admission ? `PAS: ${formatPasScore(admission.minimo)}` : "PAS: Não ofertado"}
            </span>
          </div>
        </div>

        {/* Título e Subtítulo limpo (Opção 3A) com altura mínima alinhada */}
        <div className="min-h-[64px]">
          <h3 className="text-xl font-bold tracking-tight text-foreground group-hover:text-primary transition-colors leading-snug line-clamp-2">
            {course.nome}
          </h3>
          <p className="text-xs text-text-muted mt-1 font-medium truncate">
            {subtitulo || "Graduação presencial"}
          </p>
        </div>

        {/* Métricas Principais em Grade Compacta (Duração e Disciplinas) empurradas para a base */}
        <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs mt-auto">
          <div className="p-3 rounded-2xl bg-surface-muted border border-border-subtle flex flex-col justify-between">
            <span className="text-[11px] text-text-muted font-normal">Duração Prevista</span>
            <span className="font-bold text-foreground text-sm mt-0.5">
              {course.semestres ? `${course.semestres} semestres` : "Fluxo regular"}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-surface-muted border border-border-subtle flex flex-col justify-between">
            <span className="text-[11px] text-text-muted font-normal">Grade Curricular</span>
            <span className="font-bold text-foreground text-sm mt-0.5">
              {course.total_disciplinas !== undefined
                ? `${course.total_disciplinas} disciplinas`
                : "Matriz completa"}
            </span>
          </div>
        </div>
      </div>

      {/* Rodapé com Ação Principal e Feedback Interativo */}
      <div className="pt-4 border-t border-border-subtle mt-4 pointer-events-none">
        <div className="relative z-20">
          <div className="w-full h-10 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-xs group-hover:bg-primary-dark group-hover:shadow-md group-hover:scale-[1.02] active:scale-[0.98] transition-all duration-200">
            <span>Ver disciplinas</span>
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
    </div>
  );
}
