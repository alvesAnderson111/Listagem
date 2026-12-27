"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatDateBR } from "@/lib/date";
import type {
  ApiProducaoGetResponse,
  ModoLancamento,
  OrigemRegistro,
  RegistroProducao,
} from "@/types/producao";

export const NUMBER_FORMAT = new Intl.NumberFormat("pt-BR");

export interface UseProducaoManagerOptions {
  initialYearFilter?: "current" | "todos";
  onAfterSave?: (targetDate: string) => void;
}

function getLocalTodayYYYYMMDD(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Gerencia estado, autenticação, filtros e operações CRUD de produção diária.
 */
export function useProducaoManager(options: UseProducaoManagerOptions = {}) {
  const { initialYearFilter = "current", onAfterSave } = options;

  const [registros, setRegistros] = useState<RegistroProducao[]>([]);
  const [hoje, setHoje] = useState<string>(getLocalTodayYYYYMMDD);
  const [storageMode, setStorageMode] = useState<"supabase" | "local">("local");
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const hasInitializedDateRef = useRef<boolean>(false);

  // Filtros da listagem cronológica
  const [anoFiltro, setAnoFiltro] = useState<string>(() =>
    initialYearFilter === "todos" ? "todos" : String(new Date().getFullYear())
  );
  const [mesFiltro, setMesFiltro] = useState<string>("todos");
  const [origemFiltro, setOrigemFiltro] = useState<"todos" | OrigemRegistro>(
    "todos"
  );

  // Formulário de lançamento/edição manual
  const [formData, setFormData] = useState<string>("");
  const [formPares, setFormPares] = useState<string>("");
  const [formModo, setFormModo] = useState<ModoLancamento>("definir");
  const [formObs, setFormObs] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [editingDate, setEditingDate] = useState<string | null>(null);

  // Confirmação de exclusão por linha
  const [confirmDeleteDate, setConfirmDeleteDate] = useState<string | null>(
    null
  );
  const [deletingDate, setDeletingDate] = useState<string | null>(null);

  // Autenticação de edição
  const [authRequired, setAuthRequired] = useState<boolean>(false);
  const [authenticated, setAuthenticated] = useState<boolean>(true);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authTokenInput, setAuthTokenInput] = useState<string>("");
  const [authSubmitting, setAuthSubmitting] = useState<boolean>(false);
  const [authErrorMsg, setAuthErrorMsg] = useState<string | null>(null);
  const [authPromptNote, setAuthPromptNote] = useState<string | null>(null);
  const authInputRef = useRef<HTMLInputElement>(null);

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

      if (!hasInitializedDateRef.current) {
        setFormData(data.hoje);
        if (initialYearFilter !== "todos") {
          setAnoFiltro(data.hoje.slice(0, 4));
        }
        hasInitializedDateRef.current = true;
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao carregar produção."
      );
    } finally {
      setLoading(false);
    }
  }, [initialYearFilter]);

  useEffect(() => {
    fetchProducao();
  }, [fetchProducao]);

  useEffect(() => {
    if (!feedbackMsg) return;
    const timer = setTimeout(() => setFeedbackMsg(null), 4000);
    return () => clearTimeout(timer);
  }, [feedbackMsg]);

  const anosDisponiveis = useMemo(() => {
    const set = new Set<string>();
    set.add(hoje.slice(0, 4));
    for (const r of registros) {
      set.add(r.data.slice(0, 4));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [registros, hoje]);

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

  const openUnlockModal = useCallback((note?: string) => {
    setAuthErrorMsg(null);
    setAuthPromptNote(
      note ??
        "Informe a chave de acesso para liberar lançamentos e edições neste navegador por 90 dias."
    );
    setShowAuthModal(true);
  }, []);

  const handleUnlockSubmit = useCallback(
    async (e: React.FormEvent) => {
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
    },
    [authTokenInput]
  );

  const handleLockSession = useCallback(async () => {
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
  }, []);

  const resetForm = useCallback(() => {
    setEditingDate(null);
    setFormData(hoje);
    setFormPares("");
    setFormObs("");
    setFormModo("definir");
  }, [hoje]);

  const prepareFormForDate = useCallback(
    (targetDate: string, registro?: RegistroProducao | null): boolean => {
      if (authRequired && !authenticated) {
        openUnlockModal(
          "Desbloqueie a edição com sua chave de acesso (salva por 90 dias neste navegador) para editar ou lançar registros."
        );
        return false;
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
      return true;
    },
    [authRequired, authenticated, openUnlockModal]
  );

  const handleSubmitManual = useCallback(
    async (e: React.FormEvent): Promise<boolean> => {
      e.preventDefault();

      if (authRequired && !authenticated) {
        openUnlockModal(
          "Para salvar este lançamento, desbloqueie a edição com sua chave de acesso (salva por 90 dias neste navegador)."
        );
        return false;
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
        return false;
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
          return false;
        }

        if (!res.ok) {
          throw new Error(json.error || "Erro ao salvar lançamento.");
        }

        onAfterSave?.(targetDate);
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
        return true;
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Erro ao salvar lançamento."
        );
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [
      authRequired,
      authenticated,
      fetchProducao,
      formData,
      formModo,
      formObs,
      formPares,
      hoje,
      onAfterSave,
      openUnlockModal,
    ]
  );

  const handleRequestDelete = useCallback(
    (targetDate: string) => {
      if (authRequired && !authenticated) {
        openUnlockModal(
          "Desbloqueie a edição com sua chave de acesso (salva por 90 dias neste navegador) para excluir registros."
        );
        return;
      }
      setConfirmDeleteDate(targetDate);
    },
    [authRequired, authenticated, openUnlockModal]
  );

  const handleDelete = useCallback(
    async (targetDate: string) => {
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
    },
    [authRequired, authenticated, editingDate, fetchProducao, openUnlockModal]
  );

  return {
    registros,
    hoje,
    storageMode,
    loading,
    errorMsg,
    setErrorMsg,
    feedbackMsg,
    setFeedbackMsg,
    anoFiltro,
    setAnoFiltro,
    mesFiltro,
    setMesFiltro,
    origemFiltro,
    setOrigemFiltro,
    anosDisponiveis,
    registrosFiltrados,
    formData,
    setFormData,
    formPares,
    setFormPares,
    formModo,
    setFormModo,
    formObs,
    setFormObs,
    submitting,
    editingDate,
    confirmDeleteDate,
    setConfirmDeleteDate,
    deletingDate,
    authRequired,
    authenticated,
    showAuthModal,
    setShowAuthModal,
    authTokenInput,
    setAuthTokenInput,
    authSubmitting,
    authErrorMsg,
    authPromptNote,
    authInputRef,
    fetchProducao,
    openUnlockModal,
    handleUnlockSubmit,
    handleLockSession,
    resetForm,
    prepareFormForDate,
    handleSubmitManual,
    handleRequestDelete,
    handleDelete,
  };
}
