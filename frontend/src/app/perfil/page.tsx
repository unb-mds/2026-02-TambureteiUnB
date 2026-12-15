"use client";

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import AcademicProfileDashboard from "@/components/AcademicProfileDashboard";
import HistoricoTipoAviso from "@/components/HistoricoTipoAviso";
import MinhasContribuicoesSection, {
  type FiltroStatus as FiltroContribuicoes,
} from "@/components/MinhasContribuicoesSection";
import TurmaEstatisticaModal from "@/components/TurmaEstatisticaModal";
import { extrairTurmasCursadasDoHistorico } from "@/services/turmaEstatisticaService";
import {
  getStoredUser,
  isAuthenticated,
  subscribeAuthChange,
} from "@/services/authService";
import {
  clearImportedHistorico,
  loadImportedHistorico,
  saveImportedHistorico,
  uploadHistoricoPdf,
  type HistoricoImportacaoResponse,
} from "@/services/historicoService";

const HISTORICO_CHANGE_EVENT = "tamburetei-historico-change";

let cachedHistoricoRaw: string | null | undefined;
let cachedHistoricoParsed: HistoricoImportacaoResponse | null = null;

function subscribeHistorico(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(HISTORICO_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(HISTORICO_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getHistoricoSnapshot(): HistoricoImportacaoResponse | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem("tamburetei_historico_sigaa");
  if (raw !== cachedHistoricoRaw) {
    cachedHistoricoRaw = raw;
    cachedHistoricoParsed = loadImportedHistorico();
  }
  return cachedHistoricoParsed;
}

const profileDemo = {
  name: "Marina Oliveira",
  registrationNumber: "DEMO-000000",
  course: "Engenharia de Software",
  campus: "FCTE - Campus UnB Gama",
  educationLevel: "Graduação",
  status: "Ativo",
  shift: "Noturno",
  email: "estudante.demo@example.com",
  admissionPeriod: "2023/1",
  currentSemester: "7º semestre",
};

function ProfileLoading() {
  return (
    <main
      aria-label="Carregando perfil"
      className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8"
    >
      <div className="h-8 w-56 animate-pulse rounded-lg bg-surface-muted" />
      <div className="mt-6 h-64 animate-pulse rounded-3xl bg-surface border border-border-subtle" />
      <div className="mt-6 h-80 animate-pulse rounded-3xl bg-surface border border-border-subtle" />
    </main>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-background font-sans">
          <Navbar />
          <ProfileLoading />
          <Footer />
        </div>
      }
    >
      <ProfilePageContent />
    </Suspense>
  );
}

function ProfilePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const abaParam = searchParams.get("aba");
  const filtroParam = (searchParams.get("filtro") || "").toUpperCase();
  const initialContributionsFilter: FiltroContribuicoes =
    filtroParam === "PENDENTE" || filtroParam === "APROVADO" || filtroParam === "RECUSADO"
      ? filtroParam
      : "TODOS";
  const initialSection =
    abaParam === "seguranca"
      ? "security"
      : abaParam === "graduacao"
      ? "degree"
      : "overview";

  const fileInputRef = useRef<HTMLInputElement>(null);
  const authenticated = useSyncExternalStore(
    subscribeAuthChange,
    isAuthenticated,
    () => null
  );
  const importedHistorico = useSyncExternalStore(
    subscribeHistorico,
    getHistoricoSnapshot,
    () => null
  );
  const [hasAcademicConsent, setHasAcademicConsent] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [isTurmaModalOpen, setIsTurmaModalOpen] = useState(false);

  useEffect(() => {
    if (authenticated === false) {
      router.replace("/login?redirect=%2Fperfil");
    }
  }, [authenticated, router]);

  const storedUserName = useSyncExternalStore(
    subscribeAuthChange,
    () => getStoredUser()?.nome ?? null,
    () => null
  );
  const storedUser = getStoredUser();
  const currentUserId = storedUser?.id ?? null;

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadError(null);
    setUploadSuccess(null);
    try {
      const result = await uploadHistoricoPdf(file);
      saveImportedHistorico(result, { userId: currentUserId });
      window.dispatchEvent(new Event(HISTORICO_CHANGE_EVENT));
      setHasAcademicConsent(true);
      setUploadSuccess(
        `Histórico importado com sucesso! ${result.contribuicao.novas_contribuicoes} novas amostras adicionadas às estatísticas da comunidade (${result.contribuicao.duplicadas_ignoradas} já contabilizadas anteriormente).`
      );
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : "Não foi possível importar o Histórico Escolar."
      );
      const previousValidHistorico = loadImportedHistorico({ userId: currentUserId });
      if (previousValidHistorico) {
        saveImportedHistorico(previousValidHistorico, { userId: currentUserId });
        window.dispatchEvent(new Event(HISTORICO_CHANGE_EVENT));
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function handleClearHistorico() {
    clearImportedHistorico({ userId: currentUserId });
    window.dispatchEvent(new Event(HISTORICO_CHANGE_EVENT));
    setUploadSuccess(null);
    setUploadError(null);
  }

  if (authenticated !== true) {
    return (
      <div className="flex min-h-screen flex-col bg-background font-sans">
        <Navbar />
        <ProfileLoading />
        <Footer />
      </div>
    );
  }

  const dadosReais = importedHistorico?.dados_academicos;
  const isRealProfile = Boolean(dadosReais);
  const displayName = isRealProfile
    ? storedUserName || "Estudante UnB"
    : profileDemo.name;
  const displayInitials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "EU";
  const displayCourse = dadosReais?.curso || profileDemo.course;
  const displayStatus = dadosReais?.status || profileDemo.status;
  const displayPeriod = dadosReais?.periodo_atual
    ? `${dadosReais.periodo_atual}º período`
    : profileDemo.currentSemester;
  const displayCampus = profileDemo.campus;
  const displayIra = dadosReais?.ira !== undefined && dadosReais.ira !== null
    ? dadosReais.ira.toFixed(4).replace(".", ",")
    : "—";
  const displayIngresso = dadosReais?.periodo_inicial || profileDemo.admissionPeriod;
  const ch = importedHistorico?.carga_horaria;
  const pctIntegralizacao = ch?.exigido?.total && ch?.integralizado?.total
    ? Math.min(100, Math.round((ch.integralizado.total / ch.exigido.total) * 100))
    : isRealProfile
    ? 0
    : 75;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground font-sans transition-colors duration-200">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {/* Hidden input for PDF Upload */}
        <input
          ref={fileInputRef}
          id="historico-pdf-input"
          type="file"
          accept="application/pdf,.pdf"
          onChange={handleFileChange}
          className="sr-only"
          disabled={uploading}
        />

        {/* ========================================================
            MODELO B: Header Hero + Barra de Métricas Flutuantes
           ======================================================== */}
        <section
          aria-labelledby="academic-identity-title"
          className="rounded-3xl border border-border-subtle bg-surface shadow-xs overflow-hidden"
        >
          {/* Banner Decorativo Editorial */}
          <div className="h-28 bg-gradient-to-r from-primary/15 via-primary/5 to-surface-muted border-b border-border-subtle relative">
            <div className="absolute top-4 right-6">
              <span className="w-fit rounded-full border border-border-subtle bg-surface px-3 py-1 text-xs font-semibold text-primary-text shadow-xs">
                {isRealProfile ? "Histórico SIGAA importado" : "Painel demonstrativo"}
              </span>
            </div>
          </div>

          <div className="px-6 pb-6 pt-0 sm:px-8 sm:pb-8 relative">
            {/* Linha de Identificação e Ações */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 -mt-12 mb-6">
              <div className="flex items-end gap-5">
                <div
                  role="img"
                  aria-label={`Avatar de ${displayName}`}
                  className="h-24 w-24 rounded-full bg-surface border-4 border-surface shadow-md flex items-center justify-center text-2xl font-extrabold text-primary bg-primary/10 shrink-0"
                >
                  {displayInitials}
                </div>
                <div className="mb-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h1
                      id="academic-identity-title"
                      className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground"
                    >
                      {displayName}
                    </h1>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      {displayStatus}
                    </span>
                  </div>
                  <p className="text-xs text-text-muted mt-1 font-medium">
                    {displayCourse} • {displayCampus}
                  </p>
                </div>
              </div>

              {/* Botões de Ação */}
              <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                <label
                  htmlFor="historico-pdf-input"
                  className={`inline-flex cursor-pointer items-center justify-center rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors ${
                    uploading
                      ? "bg-primary/60 cursor-wait"
                      : "bg-primary hover:bg-primary-dark"
                  }`}
                >
                  {uploading ? "Processando PDF..." : "Importar Histórico (PDF)"}
                </label>

                <button
                  type="button"
                  onClick={() => {
                    if (!isRealProfile) {
                      setUploadError("Para enviar o gráfico de pizza de uma turma, você precisa primeiro importar seu Histórico Escolar (PDF) para comprovar a matrícula na turma.");
                      return;
                    }
                    setIsTurmaModalOpen(true);
                  }}
                  className="rounded-xl bg-surface-muted hover:bg-surface border border-border-subtle px-3.5 py-2.5 text-xs font-semibold text-primary transition-colors shadow-xs"
                >
                  Enviar Pizza da Turma
                </button>

                {isRealProfile && (
                  <button
                    type="button"
                    onClick={handleClearHistorico}
                    className="rounded-xl border border-border-subtle px-3 py-2.5 text-xs font-semibold text-text-muted hover:text-foreground hover:bg-surface-muted transition-colors"
                  >
                    Limpar dados
                  </button>
                )}
              </div>
            </div>

            {/* Alertas de upload */}
            {uploadError && (
              <p
                role="alert"
                className="mb-6 rounded-xl border border-status-danger-border bg-status-danger-bg px-4 py-3 text-xs font-medium text-status-danger-text"
              >
                {uploadError}
              </p>
            )}
            {uploadSuccess && (
              <p
                role="status"
                className="mb-6 rounded-xl border border-status-success-border bg-status-success-bg px-4 py-3 text-xs font-medium text-status-success-text"
              >
                {uploadSuccess}
              </p>
            )}

            {/* Barra de Métricas Principais em Linha */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-surface-muted border border-border-subtle">
              <div>
                <span className="text-[11px] text-text-muted uppercase tracking-wider block font-medium">IRA Geral</span>
                <span className="text-lg font-bold text-foreground mt-0.5 block">{displayIra}</span>
              </div>
              <div>
                <span className="text-[11px] text-text-muted uppercase tracking-wider block font-medium">Semestre / Período</span>
                <span className="text-lg font-bold text-foreground mt-0.5 block">{displayPeriod}</span>
              </div>
              <div>
                <span className="text-[11px] text-text-muted uppercase tracking-wider block font-medium">Integralização</span>
                <span className="text-lg font-bold text-foreground mt-0.5 block">{pctIntegralizacao}% Concluído</span>
              </div>
              <div>
                <span className="text-[11px] text-text-muted uppercase tracking-wider block font-medium">Ingresso</span>
                <span className="text-lg font-bold text-foreground mt-0.5 block">{displayIngresso}</span>
              </div>
            </div>

            {/* Accordion / Orientações do Histórico SIGAA */}
            <div className="mt-4">
              <HistoricoTipoAviso />
            </div>
          </div>
        </section>

        {!isRealProfile && (
          <div
            role="note"
            className="rounded-2xl border border-border-subtle bg-surface px-4 py-3 text-xs leading-5 text-text-muted"
          >
            Os dados acadêmicos apresentados acima e abaixo são fictícios até que você importe seu Histórico Escolar oficial do SIGAA.
          </div>
        )}

        {/* Dashboard com Abas e Conteúdo Completo */}
        <AcademicProfileDashboard
          consented={hasAcademicConsent}
          onConsent={() => setHasAcademicConsent(true)}
          onRevokeConsent={() => setHasAcademicConsent(false)}
          importedData={importedHistorico}
          initialSection={initialSection}
        />

        {/* Seção de Contribuições do Usuário */}
        <MinhasContribuicoesSection
          key={initialContributionsFilter}
          initialFilter={initialContributionsFilter}
        />

        {/* Modal de envio de graficos e estatisticas da turma (Issue #284) */}
        <TurmaEstatisticaModal
          isOpen={isTurmaModalOpen}
          turmasCursadas={extrairTurmasCursadasDoHistorico(importedHistorico)}
          onClose={() => setIsTurmaModalOpen(false)}
          onSuccess={(msg) => {
            setIsTurmaModalOpen(false);
            setUploadSuccess(msg);
          }}
        />
      </main>

      <Footer />
    </div>
  );
}
