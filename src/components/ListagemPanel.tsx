"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import {
  formatDateBR,
  formatMonthLabel,
  formatTimestampBR,
  formatWeekdayBR,
  MESES_PT,
} from "@/lib/date";
import type {
  ApiProducaoGetResponse,
  ModoLancamento,
  OrigemRegistro,
  RegistroProducao,
} from "@/types/producao";

interface ListagemPanelProps {
  onBackToCover: () => void;
  isActive: boolean;
}

const NUMBER_FORMAT = new Intl.NumberFormat("pt-BR");

export default function ListagemPanel({
  onBackToCover,
  isActive,
}: ListagemPanelProps) {
  const [registros, setRegistros] = useState<RegistroProducao[]>([]);
  const [hoje, setHoje] = useState<string>(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  });
  const [storageMode, setStorageMode] = useState<"supabase" | "local">("local");
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Busca por data específica
  const [dataBusca, setDataBusca] = useState<string>("");
  const [hasInitializedDate, setHasInitializedDate] = useState<boolean>(false);

  // Filtros da listagem cronológica
  const [anoFiltro, setAnoFiltro] = useState<string>(() =>
    String(new Date().getFullYear())
  );
  const [mesFiltro, setMesFiltro] = useState<string>("todos");
  const [origemFiltro, setOrigemFiltro] = useState<"todos" | OrigemRegistro>(
    "todos"
  );

  // Formulário de lançamento manual
  const [formData, setFormData] = useState<string>("");
  const [formPares, setFormPares] = useState<string>("");
  const [formModo, setFormModo] = useState<ModoLancamento>("definir");
  const [formObs, setFormObs] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [editingDate, setEditingDate] = useState<string | null>(null);

  // Confirmação de exclusão por linha
  const [confirmDeleteDate, setConfirmDeleteDate] = useState<string | null>(null);
  const [deletingDate, setDeletingDate] = useState<string | null>(null);

  // Modal Muse & Autenticação de edição
  const [showMuseModal, setShowMuseModal] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [mounted, setMounted] = useState<boolean>(false);

  const [authRequired, setAuthRequired] = useState<boolean>(false);
  const [authenticated, setAuthenticated] = useState<boolean>(true);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authTokenInput, setAuthTokenInput] = useState<string>("");
  const [authSubmitting, setAuthSubmitting] = useState<boolean>(false);
  const [authErrorMsg, setAuthErrorMsg] = useState<string | null>(null);
  const [authPromptNote, setAuthPromptNote] = useState<string | null>(null);
  const authInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!showAuthModal) return;
    const timer = setTimeout(() => authInputRef.current?.focus(), 60);
    return () => clearTimeout(timer);
  }, [showAuthModal]);

  useEffect(() => {
    if (!showAuthModal && !showMuseModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowAuthModal(false);
        setShowMuseModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showAuthModal, showMuseModal]);

  const paresInputRef = useRef<HTMLInputElement>(null);
  const formSectionRef = useRef<HTMLDivElement>(null);

  const fetchProducao = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/producao", { cache: "no-store" });
      const data = (await res.json()) as ApiProducaoGetResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Falha ao carregar os registros.");
      }

      setRegistros(data.registros);
      setHoje(data.hoje);
      setStorageMode(data.storageMode);
      setAuthRequired(Boolean(data.authRequired));
      setAuthenticated(
        data.authRequired ? Boolean(data.authenticated) : true
      );

      if (!hasInitializedDate) {
        setDataBusca(data.hoje);
        setFormData(data.hoje);
        setAnoFiltro(data.hoje.slice(0, 4));
        setHasInitializedDate(true);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao carregar produção."
      );
    } finally {
      setLoading(false);
    }
  }, [hasInitializedDate]);

  useEffect(() => {
    fetchProducao();
  }, [fetchProducao]);

  useEffect(() => {
    if (!feedbackMsg) return;
    const timer = setTimeout(() => setFeedbackMsg(null), 4000);
    return () => clearTimeout(timer);
  }, [feedbackMsg]);

  const registroBuscado = useMemo(() => {
    if (!dataBusca) return null;
    return registros.find((r) => r.data === dataBusca) ?? null;
  }, [registros, dataBusca]);

  const anosDisponiveis = useMemo(() => {
    const set = new Set<string>();
    set.add(hoje.slice(0, 4));
    for (const r of registros) {
      set.add(r.data.slice(0, 4));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [registros, hoje]);

  const mesReferenciaResumo = useMemo(() => {
    if (mesFiltro !== "todos") {
      return `${anoFiltro}-${mesFiltro}`;
    }
    if (anoFiltro === hoje.slice(0, 4)) {
      return hoje.slice(0, 7);
    }
    return `${anoFiltro}-12`;
  }, [anoFiltro, mesFiltro, hoje]);

  const resumoPeriodo = useMemo(() => {
    let totalAno = 0;
    let diasAno = 0;
    let totalMes = 0;
    let diasMes = 0;

    for (const r of registros) {
      if (r.data.startsWith(`${anoFiltro}-`)) {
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
    const ultimoRegistro = registros[0] ?? null;

    return {
      totalAno,
      diasAno,
      totalMes,
      diasMes,
      mediaAno,
      mediaMes,
      ultimoRegistro,
    };
  }, [registros, anoFiltro, mesReferenciaResumo]);

  const registrosFiltrados = useMemo(() => {
    return registros.filter((r) => {
      if (anoFiltro !== "todos" && !r.data.startsWith(`${anoFiltro}-`)) {
        return false;
      }
      if (mesFiltro !== "todos" && r.data.slice(5, 7) !== mesFiltro) {
        return false;
      }
      if (origemFiltro !== "todos" && r.origem !== origemFiltro) {
        return false;
      }
      return true;
    });
  }, [registros, anoFiltro, mesFiltro, origemFiltro]);

  const totalFiltrado = useMemo(
    () => registrosFiltrados.reduce((acc, r) => acc + r.pares, 0),
    [registrosFiltrados]
  );

  const openUnlockModal = (note?: string) => {
    setAuthErrorMsg(null);
    setAuthPromptNote(
      note ??
        "Informe a chave de acesso para liberar lançamentos e edições neste navegador por 90 dias."
    );
    setShowAuthModal(true);
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authTokenInput.trim()) {
      setAuthErrorMsg("Informe sua chave de acesso.");
      return;
    }

    setAuthSubmitting(true);
    setAuthErrorMsg(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ token: authTokenInput.trim() }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        authenticated?: boolean;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "Chave de acesso inválida.");
      }

      setAuthenticated(true);
      setAuthTokenInput("");
      setAuthPromptNote(null);
      setShowAuthModal(false);
      setFeedbackMsg("Edição liberada neste navegador por 90 dias.");
    } catch (err) {
      setAuthErrorMsg(
        err instanceof Error ? err.message : "Falha ao desbloquear edição."
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLockSession = async () => {
    try {
      await fetch("/api/auth", {
        method: "DELETE",
        credentials: "same-origin",
      });
      setAuthenticated(false);
      setFeedbackMsg("Edição bloqueada neste navegador.");
    } catch {
      setErrorMsg("Não foi possível bloquear a sessão.");
    }
  };

  const handlePrepararLancamentoNaData = (
    targetDate: string,
    registro?: RegistroProducao | null
  ) => {
    if (authRequired && !authenticated) {
      openUnlockModal(
        "Desbloqueie a edição com sua chave de acesso (salva por 90 dias neste navegador) para editar ou lançar registros."
      );
      return;
    }

    setFormData(targetDate);
    if (registro) {
      setFormPares(String(registro.pares));
      setFormObs(registro.observacao);
      setFormModo("definir");
      setEditingDate(registro.data);
    } else {
      setFormPares("");
      setFormObs("");
      setFormModo("definir");
      setEditingDate(null);
    }
    formSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
    setTimeout(() => paresInputRef.current?.focus(), 200);
  };

  const handleSubmitManual = async (e: React.FormEvent) => {
    e.preventDefault();

    if (authRequired && !authenticated) {
      openUnlockModal(
        "Para salvar este lançamento, desbloqueie a edição com sua chave de acesso (salva por 90 dias neste navegador)."
      );
      return;
    }

    const targetDate = formData || hoje;
    const paresNum = Number(formPares);

    if (
      !Number.isInteger(paresNum) ||
      paresNum < 0 ||
      paresNum > 1_000_000 ||
      formPares.trim() === ""
    ) {
      setErrorMsg(
        "Informe uma quantidade inteira válida de pares (entre 0 e 1.000.000)."
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/producao", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          data: targetDate,
          pares: paresNum,
          modo: formModo,
          observacao: formObs,
          origem: "manual",
        }),
      });
      const json = (await res.json()) as {
        registro?: RegistroProducao;
        error?: string;
        code?: string;
      };

      if (res.status === 401) {
        setAuthenticated(false);
        openUnlockModal(
          "Sua sessão expirou ou ainda não foi liberada. Insira sua chave de acesso 1 vez (salva por 90 dias)."
        );
        return;
      }

      if (!res.ok) {
        throw new Error(json.error || "Erro ao salvar lançamento.");
      }

      setDataBusca(targetDate);
      setEditingDate(null);
      setFormPares("");
      setFormObs("");
      setFormModo("definir");
      setFeedbackMsg(
        `Produção de ${formatDateBR(targetDate)} salva: ${NUMBER_FORMAT.format(
          json.registro?.pares ?? paresNum
        )} pares.`
      );
      await fetchProducao();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao salvar lançamento."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestDelete = (targetDate: string) => {
    if (authRequired && !authenticated) {
      openUnlockModal(
        "Desbloqueie a edição com sua chave de acesso (salva por 90 dias neste navegador) para excluir registros."
      );
      return;
    }
    setConfirmDeleteDate(targetDate);
  };

  const handleDelete = async (targetDate: string) => {
    if (authRequired && !authenticated) {
      openUnlockModal(
        "Desbloqueie a edição com sua chave de acesso (salva por 90 dias neste navegador) para excluir registros."
      );
      return;
    }

    setDeletingDate(targetDate);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/producao?data=${encodeURIComponent(targetDate)}`,
        {
          method: "DELETE",
          credentials: "same-origin",
        }
      );
      const json = (await res.json()) as { error?: string };

      if (res.status === 401) {
        setAuthenticated(false);
        setConfirmDeleteDate(null);
        openUnlockModal(
          "Sua sessão expirou ou ainda não foi liberada. Insira sua chave de acesso 1 vez (salva por 90 dias)."
        );
        return;
      }

      if (!res.ok) {
        throw new Error(json.error || "Não foi possível excluir o registro.");
      }
      setConfirmDeleteDate(null);
      if (editingDate === targetDate) {
        setEditingDate(null);
        setFormPares("");
        setFormObs("");
      }
      setFeedbackMsg(`Registro de ${formatDateBR(targetDate)} excluído.`);
      await fetchProducao();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao excluir registro."
      );
    } finally {
      setDeletingDate(null);
    }
  };

  const copyToClipboard = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setErrorMsg("Não foi possível copiar para a área de transferência.");
    }
  };

  const originUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://seu-site.vercel.app";
  const museEndpoint = `${originUrl}/api/producao`;
  const musePayloadExample = JSON.stringify(
    {
      data: hoje,
      pares: 120,
      origem: "muse",
    },
    null,
    2
  );
  const museCurlExample = `curl -X POST "${museEndpoint}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer <SEU_MUSE_API_TOKEN>" \\
  -d '{"data":"${hoje}","pares":120,"origem":"muse"}'`;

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
                  {storageMode === "supabase" ? "Supabase" : "Local JSON"}
                </span>
              </div>
              <p className="text-xs text-neutral-600">
                Controle diário e anual de pares de sola produzidos
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {authRequired &&
              (authenticated ? (
                <button
                  type="button"
                  onClick={handleLockSession}
                  title="Clique para bloquear a edição neste navegador"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-black bg-transparent px-3.5 py-2 text-xs font-semibold text-black transition-colors hover:bg-black hover:text-white"
                >
                  <LockOpen className="h-3.5 w-3.5" />
                  Edição liberada · Bloquear
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openUnlockModal()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-black bg-black px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Desbloquear edição
                </button>
              ))}

            <button
              type="button"
              onClick={fetchProducao}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-black bg-transparent px-3.5 py-2 text-xs font-semibold text-black transition-colors hover:bg-black hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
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
        {errorMsg && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-red-700 bg-red-50 px-4 py-3 text-sm text-red-900">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="rounded-lg p-1 text-red-700 hover:bg-red-100 hover:text-red-950"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {feedbackMsg && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-black bg-neutral-100 px-4 py-3 text-sm font-medium text-black">
            <span className="flex items-center gap-2">
              <Check className="h-4 w-4" />
              {feedbackMsg}
            </span>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="rounded-lg p-1 text-neutral-600 hover:bg-neutral-200 hover:text-black"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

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
                onClick={() => setDataBusca(hoje)}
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
              Total em {anoFiltro}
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
                mesFiltro !== "todos"
                  ? resumoPeriodo.mediaMes
                  : resumoPeriodo.mediaAno
              )}
            </div>
            <div className="mt-1 text-xs text-neutral-600">
              {mesFiltro !== "todos"
                ? `Média em ${formatMonthLabel(mesReferenciaResumo)}`
                : `Média no ano de ${anoFiltro}`}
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

        {/* Grid: Lançamento manual rápido + Lista cronológica */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Lançamento manual rápido */}
          <section
            ref={formSectionRef}
            className="rounded-2xl border border-black bg-white/95 p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.08)] lg:col-span-4 lg:self-start"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-black">
                {editingDate ? "Editar lançamento" : "Lançamento manual rápido"}
              </h2>
              {editingDate && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingDate(null);
                    setFormData(hoje);
                    setFormPares("");
                    setFormObs("");
                    setFormModo("definir");
                  }}
                  className="text-xs font-medium text-neutral-600 underline hover:text-black"
                >
                  Cancelar edição
                </button>
              )}
            </div>

            <form onSubmit={handleSubmitManual} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="form-data"
                  className="mb-1.5 block text-xs font-semibold text-neutral-800"
                >
                  Data
                </label>
                <input
                  id="form-data"
                  type="date"
                  required
                  value={formData}
                  onChange={(e) => setFormData(e.target.value)}
                  className="w-full rounded-xl border border-black bg-white px-3 py-2.5 text-sm text-black outline-none transition focus:ring-2 focus:ring-black/15"
                />
              </div>

              <div>
                <label
                  htmlFor="form-pares"
                  className="mb-1.5 block text-xs font-semibold text-neutral-800"
                >
                  Quantidade de pares
                </label>
                <input
                  ref={paresInputRef}
                  id="form-pares"
                  type="number"
                  min={0}
                  step={1}
                  required
                  placeholder="Ex.: 180"
                  value={formPares}
                  onChange={(e) => setFormPares(e.target.value)}
                  className="w-full rounded-xl border border-black bg-white px-3 py-2.5 font-mono text-base text-black placeholder:text-neutral-400 outline-none transition focus:ring-2 focus:ring-black/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-neutral-800">
                  Modo do lançamento
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormModo("definir")}
                    className={`rounded-xl border border-black px-3 py-2 text-xs font-semibold transition ${
                      formModo === "definir"
                        ? "bg-black text-white"
                        : "bg-transparent text-black hover:bg-neutral-100"
                    }`}
                  >
                    Definir total
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormModo("somar")}
                    className={`rounded-xl border border-black px-3 py-2 text-xs font-semibold transition ${
                      formModo === "somar"
                        ? "bg-black text-white"
                        : "bg-transparent text-black hover:bg-neutral-100"
                    }`}
                  >
                    Somar ao dia
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="form-obs"
                  className="mb-1.5 block text-xs font-semibold text-neutral-800"
                >
                  Observação (opcional)
                </label>
                <input
                  id="form-obs"
                  type="text"
                  maxLength={280}
                  placeholder="Ex.: Sola TR preta lote tarde"
                  value={formObs}
                  onChange={(e) => setFormObs(e.target.value)}
                  className="w-full rounded-xl border border-black bg-white px-3 py-2.5 text-sm text-black placeholder:text-neutral-400 outline-none transition focus:ring-2 focus:ring-black/15"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-black px-4 py-3 text-sm font-bold text-white transition hover:bg-neutral-800 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {submitting
                  ? "Salvando..."
                  : editingDate
                  ? "Atualizar registro"
                  : "Registrar produção"}
              </button>
            </form>
          </section>

          {/* Lista cronológica com filtro mês/ano */}
          <section className="rounded-2xl border border-black bg-white/95 p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.08)] lg:col-span-8">
            <div className="flex flex-col gap-4 border-b border-black/15 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-black">
                  Histórico cronológico
                </h2>
                <p className="text-xs text-neutral-600">
                  {registrosFiltrados.length}{" "}
                  {registrosFiltrados.length === 1 ? "registro" : "registros"} ·
                  Total filtrado:{" "}
                  <span className="font-mono font-bold text-black">
                    {NUMBER_FORMAT.format(totalFiltrado)} pares
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filtrar por ano"
                  value={anoFiltro}
                  onChange={(e) => setAnoFiltro(e.target.value)}
                  className="rounded-xl border border-black bg-white px-3 py-2 text-xs font-semibold text-black outline-none focus:ring-2 focus:ring-black/15"
                >
                  {anosDisponiveis.map((ano) => (
                    <option key={ano} value={ano}>
                      {ano}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filtrar por mês"
                  value={mesFiltro}
                  onChange={(e) => setMesFiltro(e.target.value)}
                  className="rounded-xl border border-black bg-white px-3 py-2 text-xs font-semibold text-black outline-none focus:ring-2 focus:ring-black/15"
                >
                  <option value="todos">Todos os meses</option>
                  {MESES_PT.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filtrar por origem"
                  value={origemFiltro}
                  onChange={(e) =>
                    setOrigemFiltro(
                      e.target.value as "todos" | OrigemRegistro
                    )
                  }
                  className="rounded-xl border border-black bg-white px-3 py-2 text-xs font-semibold text-black outline-none focus:ring-2 focus:ring-black/15"
                >
                  <option value="todos">Todas origens</option>
                  <option value="manual">Manual</option>
                  <option value="muse">Muse</option>
                </select>
              </div>
            </div>

            {loading && registros.length === 0 ? (
              <div className="py-12 text-center text-sm text-neutral-600">
                Carregando registros...
              </div>
            ) : registrosFiltrados.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm font-semibold text-black">
                  Nenhum lançamento neste filtro.
                </p>
                <p className="mt-1 text-xs text-neutral-600">
                  Use o formulário ao lado ou integre o Muse para começar a registrar.
                </p>
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-black/20 text-[11px] uppercase tracking-wider text-neutral-600">
                      <th className="py-2.5 pr-3 font-bold">Data</th>
                      <th className="py-2.5 px-3 font-bold">Pares</th>
                      <th className="py-2.5 px-3 font-bold">Origem</th>
                      <th className="py-2.5 px-3 font-bold">Observação</th>
                      <th className="py-2.5 pl-3 text-right font-bold">
                        Ações
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/10">
                    {registrosFiltrados.map((item) => {
                      const isConfirming = confirmDeleteDate === item.data;
                      const isSelected = dataBusca === item.data;
                      return (
                        <tr
                          key={item.data}
                          className={`transition hover:bg-neutral-100/80 ${
                            isSelected ? "bg-neutral-100" : ""
                          }`}
                        >
                          <td className="py-3 pr-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setDataBusca(item.data)}
                              className="group text-left"
                            >
                              <div className="font-mono text-sm font-bold text-black group-hover:underline">
                                {formatDateBR(item.data)}
                              </div>
                              <div className="text-[11px] uppercase text-neutral-500">
                                {formatWeekdayBR(item.data)}
                              </div>
                            </button>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="font-mono text-base font-bold tabular-nums text-black">
                              {NUMBER_FORMAT.format(item.pares)}
                            </span>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                item.origem === "muse"
                                  ? "border-black bg-black text-white"
                                  : "border-black bg-white text-black"
                              }`}
                            >
                              {item.origem === "muse" ? "Muse" : "Manual"}
                            </span>
                          </td>

                          <td className="max-w-[240px] py-3 px-3">
                            <p className="truncate text-xs text-neutral-700">
                              {item.observacao || "—"}
                            </p>
                          </td>

                          <td className="py-3 pl-3 text-right whitespace-nowrap">
                            {isConfirming ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingDate === item.data}
                                  onClick={() => handleDelete(item.data)}
                                  className="rounded-lg bg-black px-2.5 py-1 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
                                >
                                  {deletingDate === item.data
                                    ? "..."
                                    : "Excluir"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteDate(null)}
                                  className="rounded-lg border border-black px-2 py-1 text-xs font-medium text-black hover:bg-neutral-100"
                                >
                                  Não
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  title="Editar registro"
                                  onClick={() =>
                                    handlePrepararLancamentoNaData(
                                      item.data,
                                      item
                                    )
                                  }
                                  className="rounded-lg p-1.5 text-neutral-700 transition hover:bg-black hover:text-white"
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  title="Excluir registro"
                                  onClick={() => handleRequestDelete(item.data)}
                                  className="rounded-lg p-1.5 text-neutral-700 transition hover:bg-red-600 hover:text-white"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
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

      {/* Modal: Desbloquear edição via Portal */}
      {mounted &&
        showAuthModal &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          >
            <div className="w-full max-w-md rounded-2xl border-[1.5px] border-black bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-4 border-b border-black/15 pb-4">
                <div>
                  <h3
                    id="auth-modal-title"
                    className="flex items-center gap-2 text-lg font-bold text-black"
                  >
                    <Lock className="h-4 w-4" />
                    Desbloquear edição
                  </h3>
                  <p className="mt-1 text-xs text-neutral-600">
                    {authPromptNote ||
                      "Informe sua chave de acesso para liberar lançamentos e edições."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAuthModal(false)}
                  className="rounded-lg border border-transparent p-1.5 text-neutral-600 transition hover:border-black hover:text-black"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleUnlockSubmit} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="auth-token-input"
                    className="mb-1.5 block text-xs font-semibold text-neutral-800"
                  >
                    Chave de acesso
                  </label>
                  <input
                    ref={authInputRef}
                    id="auth-token-input"
                    type="password"
                    autoComplete="current-password"
                    required
                    placeholder="Digite sua chave secreta"
                    value={authTokenInput}
                    onChange={(e) => setAuthTokenInput(e.target.value)}
                    className="w-full rounded-xl border border-black bg-white px-3 py-2.5 font-mono text-sm text-black placeholder:font-sans placeholder:text-neutral-400 outline-none transition focus:ring-2 focus:ring-black/15"
                  />
                </div>

                {authErrorMsg && (
                  <div className="rounded-xl border border-red-700 bg-red-50 px-3 py-2 text-xs font-medium text-red-900">
                    {authErrorMsg}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAuthModal(false)}
                    className="rounded-xl border border-black bg-transparent px-4 py-2 text-xs font-semibold text-black transition hover:bg-neutral-100"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="rounded-xl bg-black px-5 py-2 text-xs font-bold text-white transition hover:bg-neutral-800 disabled:opacity-60"
                  >
                    {authSubmitting ? "Verificando..." : "Desbloquear"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
