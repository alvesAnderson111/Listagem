"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Database,
  Edit3,
  Lock,
  LockOpen,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import {
  formatDateBR,
  formatMonthLabel,
  formatTimestampBR,
  formatWeekdayBR,
} from "@/lib/date";
import HistoricoSection from "@/components/HistoricoSection";
import {
  AuthUnlockModal,
  LancamentoForm,
  StatusAlerts,
} from "@/components/ProducaoSharedUI";
import {
  NUMBER_FORMAT,
  useProducaoManager,
} from "@/components/useProducaoManager";
import type { RegistroProducao } from "@/types/producao";

interface ListagemPanelProps {
  onBackToCover: () => void;
  isActive: boolean;
}

const MAX_HOME_HISTORICO_ITEMS = 5;

export default function ListagemPanel({
  onBackToCover,
  isActive,
}: ListagemPanelProps) {
  // Busca por data específica
  const [dataBusca, setDataBusca] = useState<string>("");
  const hasInitializedBuscaRef = useRef<boolean>(false);

  const manager = useProducaoManager({
    initialYearFilter: "current",
    onAfterSave: (targetDate) => setDataBusca(targetDate),
  });

  // Modal Muse
  const [showMuseModal, setShowMuseModal] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [mounted, setMounted] = useState<boolean>(false);

  const paresInputRef = useRef<HTMLInputElement>(null);
  const formSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!manager.loading && !hasInitializedBuscaRef.current) {
      setDataBusca(manager.hoje);
      hasInitializedBuscaRef.current = true;
    }
  }, [manager.loading, manager.hoje]);

  useEffect(() => {
    if (!showMuseModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowMuseModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showMuseModal]);

  const registroBuscado = useMemo(() => {
    if (!dataBusca) return null;
    return manager.registros.find((r) => r.data === dataBusca) ?? null;
  }, [manager.registros, dataBusca]);

  const mesReferenciaResumo = useMemo(() => {
    if (manager.mesFiltro !== "todos") {
      return `${manager.anoFiltro}-${manager.mesFiltro}`;
    }
    if (manager.anoFiltro === manager.hoje.slice(0, 4)) {
      return manager.hoje.slice(0, 7);
    }
    return `${manager.anoFiltro}-12`;
  }, [manager.anoFiltro, manager.mesFiltro, manager.hoje]);

  const resumoPeriodo = useMemo(() => {
    let totalAno = 0;
    let diasAno = 0;
    let totalMes = 0;
    let diasMes = 0;

    for (const r of manager.registros) {
      if (r.data.startsWith(`${manager.anoFiltro}-`)) {
        totalAno += r.pares;
        if (r.pares > 0) diasAno += 1;
      }
      if (r.data.startsWith(`${mesReferenciaResumo}-`)) {
        totalMes += r.pares;
        if (r.pares > 0) diasMes += 1;
      }
    }

    const mediaAno = diasAno > 0 ? Math.round(totalAno / diasAno) : 0;
    const mediaMes = diasMes > 0 ? Math.round(totalMes / diasMes) : 0;
    const ultimoRegistro = manager.registros[0] ?? null;

    return {
      totalAno,
      diasAno,
      totalMes,
      diasMes,
      mediaAno,
      mediaMes,
      ultimoRegistro,
    };
  }, [manager.registros, manager.anoFiltro, mesReferenciaResumo]);

  const handlePrepararLancamentoNaData = (
    targetDate: string,
    registro?: RegistroProducao | null
  ) => {
    if (!manager.prepareFormForDate(targetDate, registro)) return;
    formSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
    setTimeout(() => paresInputRef.current?.focus(), 200);
  };

  const copyToClipboard = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      manager.setErrorMsg("Não foi possível copiar para a área de transferência.");
    }
  };

  const originUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://seu-site.vercel.app";
  const museEndpoint = `${originUrl}/api/producao`;
  const musePayloadExample = JSON.stringify(
    {
      data: manager.hoje,
      pares: 120,
      origem: "muse",
    },
    null,
    2
  );
  const museCurlExample = `curl -X POST "${museEndpoint}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer <SEU_MUSE_API_TOKEN>" \\
  -d '{"data":"${manager.hoje}","pares":120,"origem":"muse"}'`;

  return (
    <div
      aria-hidden={!isActive}
      className="relative min-h-full w-full px-4 py-6 sm:px-8 sm:py-8 lg:px-12"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Cabeçalho */}
        <header className="flex flex-col gap-4 border-b border-black pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onBackToCover}
              className="group inline-flex items-center gap-2 rounded-full border border-black bg-transparent px-4 py-2 text-xs font-semibold uppercase tracking-wider text-black transition-colors hover:bg-black hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              Voltar à capa
            </button>

            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-extrabold tracking-[0.2em] text-black sm:text-2xl">
                  LISTAGEM
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-black bg-white px-2.5 py-0.5 text-[11px] font-medium text-neutral-800">
                  <Database className="h-3 w-3" />
                  {manager.storageMode === "supabase" ? "Supabase" : "Local JSON"}
                </span>
              </div>
              <p className="text-xs text-neutral-600">
                Controle diário e anual de pares de sola produzidos
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {manager.authRequired &&
              (manager.authenticated ? (
                <button
                  type="button"
                  onClick={manager.handleLockSession}
                  title="Clique para bloquear a edição neste navegador"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-black bg-transparent px-3.5 py-2 text-xs font-semibold text-black transition-colors hover:bg-black hover:text-white"
                >
                  <LockOpen className="h-3.5 w-3.5" />
                  Edição liberada · Bloquear
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => manager.openUnlockModal()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-black bg-black px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Desbloquear edição
                </button>
              ))}

            <button
              type="button"
              onClick={manager.fetchProducao}
              disabled={manager.loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-black bg-transparent px-3.5 py-2 text-xs font-semibold text-black transition-colors hover:bg-black hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${manager.loading ? "animate-spin" : ""}`}
              />
              Atualizar
            </button>

            <button
              type="button"
              onClick={() => setShowMuseModal(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-black bg-transparent px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-black hover:text-white"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Integrar Muse (WhatsApp)
            </button>
          </div>
        </header>

        {/* Alertas */}
        <StatusAlerts
          errorMsg={manager.errorMsg}
          feedbackMsg={manager.feedbackMsg}
          onDismissError={() => manager.setErrorMsg(null)}
          onDismissFeedback={() => manager.setFeedbackMsg(null)}
        />

        {/* Busca por data específica */}
        <section className="rounded-2xl border border-black bg-white/95 p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.08)]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-black">
                <Search className="h-3.5 w-3.5" />
                Consulta por data específica
              </div>
              <p className="text-xs text-neutral-600">
                Escolha um dia para conferir imediatamente quantos pares foram produzidos.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex items-center">
                <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-neutral-700" />
                <input
                  type="date"
                  aria-label="Buscar produção por data"
                  value={dataBusca}
                  onChange={(e) => setDataBusca(e.target.value)}
                  className="rounded-xl border border-black bg-white py-2 pl-9 pr-3 text-sm font-medium text-black outline-none transition focus:ring-2 focus:ring-black/15"
                />
              </div>

              <button
                type="button"
                onClick={() => setDataBusca(manager.hoje)}
                className="rounded-xl border border-black bg-transparent px-3.5 py-2 text-xs font-semibold text-black transition-colors hover:bg-black hover:text-white"
              >
                Hoje
              </button>
            </div>
          </div>

          {dataBusca && (
            <div className="mt-4 rounded-xl border border-black/25 bg-neutral-50 p-4">
              {registroBuscado ? (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-sm font-bold text-black">
                        {formatDateBR(registroBuscado.data)}
                      </span>
                      <span className="rounded-md border border-black/20 bg-white px-2 py-0.5 text-[11px] font-semibold uppercase text-neutral-800">
                        {formatWeekdayBR(registroBuscado.data)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          registroBuscado.origem === "muse"
                            ? "border-black bg-black text-white"
                            : "border-black bg-white text-black"
                        }`}
                      >
                        {registroBuscado.origem === "muse" ? (
                          <Sparkles className="h-3 w-3" />
                        ) : null}
                        Origem:{" "}
                        {registroBuscado.origem === "muse"
                          ? "Muse (WhatsApp)"
                          : "Manual"}
                      </span>
                    </div>

                    <p className="text-xs text-neutral-600">
                      {registroBuscado.observacao
                        ? `Obs.: ${registroBuscado.observacao}`
                        : "Sem observação registrada para este dia."}
                      {registroBuscado.updated_at
                        ? ` · Atualizado em ${formatTimestampBR(
                            registroBuscado.updated_at
                          )}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-left sm:text-right">
                      <div className="font-mono text-3xl font-bold tabular-nums text-black">
                        {NUMBER_FORMAT.format(registroBuscado.pares)}
                      </div>
                      <div className="text-[11px] uppercase tracking-wider text-neutral-600">
                        pares produzidos
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        handlePrepararLancamentoNaData(
                          registroBuscado.data,
                          registroBuscado
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-black bg-transparent px-3 py-2 text-xs font-semibold text-black transition-colors hover:bg-black hover:text-white"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Editar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-black">
                      Nenhum registro encontrado para{" "}
                      <span className="font-mono font-bold">
                        {formatDateBR(dataBusca)}
                      </span>
                      .
                    </p>
                    <p className="text-xs text-neutral-600">
                      Você pode lançar a produção deste dia agora mesmo.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePrepararLancamentoNaData(dataBusca, null)}
                    className="inline-flex items-center gap-2 self-start rounded-xl bg-black px-4 py-2 text-xs font-bold text-white transition hover:bg-neutral-800 sm:self-auto"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Lançar nesta data
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Cards de resumo do período */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-black bg-white/95 p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.06)]">
            <div className="text-xs font-semibold uppercase tracking-wider text-neutral-600">
              Total em {manager.anoFiltro}
            </div>
            <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-black">
              {NUMBER_FORMAT.format(resumoPeriodo.totalAno)}
            </div>
            <div className="mt-1 text-xs text-neutral-600">
              {resumoPeriodo.diasAno}{" "}
              {resumoPeriodo.diasAno === 1
                ? "dia com produção"
                : "dias com produção"}
            </div>
          </div>

          <div className="rounded-2xl border border-black bg-white/95 p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.06)]">
            <div className="text-xs font-semibold uppercase tracking-wider text-neutral-600">
              Total de {formatMonthLabel(mesReferenciaResumo)}
            </div>
            <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-black">
              {NUMBER_FORMAT.format(resumoPeriodo.totalMes)}
            </div>
            <div className="mt-1 text-xs text-neutral-600">
              {resumoPeriodo.diasMes}{" "}
              {resumoPeriodo.diasMes === 1 ? "dia lançado" : "dias lançados"}
            </div>
          </div>

          <div className="rounded-2xl border border-black bg-white/95 p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.06)]">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-neutral-600">
              <span>Média / dia produzido</span>
              <TrendingUp className="h-3.5 w-3.5 text-black" />
            </div>
            <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-black">
              {NUMBER_FORMAT.format(
                manager.mesFiltro !== "todos"
                  ? resumoPeriodo.mediaMes
                  : resumoPeriodo.mediaAno
              )}
            </div>
            <div className="mt-1 text-xs text-neutral-600">
              {manager.mesFiltro !== "todos"
                ? `Média em ${formatMonthLabel(mesReferenciaResumo)}`
                : `Média no ano de ${manager.anoFiltro}`}
            </div>
          </div>

          <div className="rounded-2xl border border-black bg-white/95 p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.06)]">
            <div className="text-xs font-semibold uppercase tracking-wider text-neutral-600">
              Último registro
            </div>
            {resumoPeriodo.ultimoRegistro ? (
              <>
                <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-black">
                  {NUMBER_FORMAT.format(resumoPeriodo.ultimoRegistro.pares)}
                </div>
                <div className="mt-1 text-xs text-neutral-600">
                  {formatDateBR(resumoPeriodo.ultimoRegistro.data)} ·{" "}
                  {resumoPeriodo.ultimoRegistro.origem === "muse"
                    ? "Muse"
                    : "Manual"}
                </div>
              </>
            ) : (
              <>
                <div className="mt-2 font-mono text-2xl font-bold text-neutral-400">
                  —
                </div>
                <div className="mt-1 text-xs text-neutral-500">
                  Nenhum lançamento ainda
                </div>
              </>
            )}
          </div>
        </section>

        {/* Grid: Lançamento manual rápido + Lista cronológica (limitada aos 5 mais recentes) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section
            ref={formSectionRef}
            className="rounded-2xl border border-black bg-white/95 p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.08)] lg:col-span-4 lg:self-start"
          >
            <LancamentoForm
              formData={manager.formData}
              onFormDataChange={manager.setFormData}
              formPares={manager.formPares}
              onFormParesChange={manager.setFormPares}
              formModo={manager.formModo}
              onFormModoChange={manager.setFormModo}
              formObs={manager.formObs}
              onFormObsChange={manager.setFormObs}
              submitting={manager.submitting}
              editingDate={manager.editingDate}
              onCancelEdit={manager.resetForm}
              onSubmit={manager.handleSubmitManual}
              paresInputRef={paresInputRef}
            />
          </section>

          <HistoricoSection
            className="lg:col-span-8"
            registros={manager.registrosFiltrados}
            totalRegistros={manager.registros.length}
            loading={manager.loading}
            anoFiltro={manager.anoFiltro}
            onAnoFiltroChange={manager.setAnoFiltro}
            anosDisponiveis={manager.anosDisponiveis}
            mesFiltro={manager.mesFiltro}
            onMesFiltroChange={manager.setMesFiltro}
            origemFiltro={manager.origemFiltro}
            onOrigemFiltroChange={manager.setOrigemFiltro}
            selectedDate={dataBusca}
            onSelectDate={setDataBusca}
            onEdit={(item) => handlePrepararLancamentoNaData(item.data, item)}
            confirmDeleteDate={manager.confirmDeleteDate}
            deletingDate={manager.deletingDate}
            onRequestDelete={manager.handleRequestDelete}
            onCancelDelete={() => manager.setConfirmDeleteDate(null)}
            onConfirmDelete={manager.handleDelete}
            maxItems={MAX_HOME_HISTORICO_ITEMS}
            verMaisHref="/historico"
          />
        </div>
      </div>

      {/* Modal: Integrar Muse (WhatsApp) via Portal */}
      {mounted &&
        showMuseModal &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="muse-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          >
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-[1.5px] border-black bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-4 border-b border-black/15 pb-4">
                <div>
                  <h3
                    id="muse-modal-title"
                    className="flex items-center gap-2 text-lg font-bold text-black"
                  >
                    <MessageSquare className="h-5 w-5" />
                    Integrar Muse (WhatsApp)
                  </h3>
                  <p className="mt-1 text-xs text-neutral-600">
                    Configure o Muse (Meta AI) para enviar os lotes produzidos direto do WhatsApp para sua Listagem.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMuseModal(false)}
                  className="rounded-lg border border-transparent p-1.5 text-neutral-600 transition hover:border-black hover:text-black"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-5 space-y-4 text-sm text-neutral-800">
                <div className="rounded-xl border border-black bg-neutral-50 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-black">
                      1. Endpoint (POST)
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard("url", museEndpoint)}
                      className="inline-flex items-center gap-1 rounded-lg border border-black bg-transparent px-2.5 py-1 text-xs font-semibold text-black transition hover:bg-black hover:text-white"
                    >
                      {copiedKey === "url" ? (
                        <>
                          <Check className="h-3 w-3" /> Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copiar URL
                        </>
                      )}
                    </button>
                  </div>
                  <code className="mt-2 block break-all font-mono text-xs text-black">
                    {museEndpoint}
                  </code>
                </div>

                <div className="rounded-xl border border-black bg-neutral-50 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-black">
                      2. Header de Autenticação
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(
                          "header",
                          "Authorization: Bearer <SEU_MUSE_API_TOKEN>"
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-black bg-transparent px-2.5 py-1 text-xs font-semibold text-black transition hover:bg-black hover:text-white"
                    >
                      {copiedKey === "header" ? (
                        <>
                          <Check className="h-3 w-3" /> Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copiar Header
                        </>
                      )}
                    </button>
                  </div>
                  <code className="mt-2 block font-mono text-xs text-black">
                    Authorization: Bearer &lt;SEU_MUSE_API_TOKEN&gt;
                  </code>
                  <p className="mt-1.5 text-xs text-neutral-600">
                    Defina{" "}
                    <code className="rounded bg-neutral-200 px-1 font-mono text-black">
                      MUSE_API_TOKEN
                    </code>{" "}
                    no arquivo{" "}
                    <code className="rounded bg-neutral-200 px-1 font-mono text-black">
                      .env
                    </code>{" "}
                    (ou nas variáveis de ambiente da Vercel).
                  </p>
                </div>

                <div className="rounded-xl border border-black bg-neutral-50 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-black">
                      3. Exemplo de Payload JSON
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard("payload", musePayloadExample)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-black bg-transparent px-2.5 py-1 text-xs font-semibold text-black transition hover:bg-black hover:text-white"
                    >
                      {copiedKey === "payload" ? (
                        <>
                          <Check className="h-3 w-3" /> Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copiar JSON
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="mt-2 overflow-x-auto font-mono text-xs text-black">
                    {musePayloadExample}
                  </pre>
                  <p className="mt-2 text-xs text-neutral-600">
                    Dica: aceita{" "}
                    <code className="rounded bg-neutral-200 px-1 font-mono text-black">
                      pares
                    </code>{" "}
                    ou{" "}
                    <code className="rounded bg-neutral-200 px-1 font-mono text-black">
                      quantidade
                    </code>
                    . Quando{" "}
                    <code className="rounded bg-neutral-200 px-1 font-mono text-black">
                      origem
                    </code>{" "}
                    é{" "}
                    <code className="rounded bg-neutral-200 px-1 font-mono text-black">
                      &quot;muse&quot;
                    </code>
                    , o sistema soma lotes do mesmo dia por padrão e assume a data de hoje (America/Sao_Paulo) se{" "}
                    <code className="rounded bg-neutral-200 px-1 font-mono text-black">
                      data
                    </code>{" "}
                    for omitida.
                  </p>
                </div>

                <div className="rounded-xl border border-black bg-neutral-50 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-black">
                      4. Teste rápido (cURL)
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard("curl", museCurlExample)}
                      className="inline-flex items-center gap-1 rounded-lg border border-black bg-transparent px-2.5 py-1 text-xs font-semibold text-black transition hover:bg-black hover:text-white"
                    >
                      {copiedKey === "curl" ? (
                        <>
                          <Check className="h-3 w-3" /> Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copiar cURL
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="mt-2 overflow-x-auto font-mono text-xs text-neutral-800">
                    {museCurlExample}
                  </pre>
                </div>
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowMuseModal(false)}
                  className="rounded-xl bg-black px-5 py-2 text-xs font-bold text-white transition hover:bg-neutral-800"
                >
                  Entendi
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <AuthUnlockModal
        open={manager.showAuthModal}
        onClose={() => manager.setShowAuthModal(false)}
        authPromptNote={manager.authPromptNote}
        authTokenInput={manager.authTokenInput}
        onAuthTokenChange={manager.setAuthTokenInput}
        authErrorMsg={manager.authErrorMsg}
        authSubmitting={manager.authSubmitting}
        onSubmit={manager.handleUnlockSubmit}
        authInputRef={manager.authInputRef}
      />
    </div>
  );
}
