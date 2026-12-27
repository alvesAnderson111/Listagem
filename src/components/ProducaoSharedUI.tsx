"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Lock, Plus, X } from "lucide-react";
import type { ModoLancamento } from "@/types/producao";

interface StatusAlertsProps {
  errorMsg: string | null;
  feedbackMsg: string | null;
  onDismissError: () => void;
  onDismissFeedback: () => void;
}

/**
 * Exibe banners padronizados de erro e feedback operacional.
 */
export function StatusAlerts({
  errorMsg,
  feedbackMsg,
  onDismissError,
  onDismissFeedback,
}: StatusAlertsProps) {
  return (
    <>
      {errorMsg && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-700 bg-red-50 px-4 py-3 text-sm text-red-900">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={onDismissError}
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
            onClick={onDismissFeedback}
            className="rounded-lg p-1 text-neutral-600 hover:bg-neutral-200 hover:text-black"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
}

interface LancamentoFormProps {
  formData: string;
  onFormDataChange: (val: string) => void;
  formPares: string;
  onFormParesChange: (val: string) => void;
  formModo: ModoLancamento;
  onFormModoChange: (modo: ModoLancamento) => void;
  formObs: string;
  onFormObsChange: (val: string) => void;
  submitting: boolean;
  editingDate: string | null;
  onCancelEdit: () => void;
  onSubmit: (e: React.FormEvent) => void;
  paresInputRef?: React.RefObject<HTMLInputElement | null>;
  idPrefix?: string;
}

/**
 * Formulário reutilizável para lançamento manual e edição de registros diários.
 */
export function LancamentoForm({
  formData,
  onFormDataChange,
  formPares,
  onFormParesChange,
  formModo,
  onFormModoChange,
  formObs,
  onFormObsChange,
  submitting,
  editingDate,
  onCancelEdit,
  onSubmit,
  paresInputRef,
  idPrefix = "form",
}: LancamentoFormProps) {
  return (
    <>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-black">
          {editingDate ? "Editar lançamento" : "Lançamento manual rápido"}
        </h2>
        {editingDate && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="text-xs font-medium text-neutral-600 underline hover:text-black"
          >
            Cancelar edição
          </button>
        )}
      </div>

      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <div>
          <label
            htmlFor={`${idPrefix}-data`}
            className="mb-1.5 block text-xs font-semibold text-neutral-800"
          >
            Data
          </label>
          <input
            id={`${idPrefix}-data`}
            type="date"
            required
            value={formData}
            onChange={(e) => onFormDataChange(e.target.value)}
            className="w-full rounded-xl border border-black bg-white px-3 py-2.5 text-sm text-black outline-none transition focus:ring-2 focus:ring-black/15"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-pares`}
            className="mb-1.5 block text-xs font-semibold text-neutral-800"
          >
            Quantidade de pares
          </label>
          <input
            ref={paresInputRef}
            id={`${idPrefix}-pares`}
            type="number"
            min={0}
            step={1}
            required
            placeholder="Ex.: 180"
            value={formPares}
            onChange={(e) => onFormParesChange(e.target.value)}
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
              onClick={() => onFormModoChange("definir")}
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
              onClick={() => onFormModoChange("somar")}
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
            htmlFor={`${idPrefix}-obs`}
            className="mb-1.5 block text-xs font-semibold text-neutral-800"
          >
            Observação (opcional)
          </label>
          <input
            id={`${idPrefix}-obs`}
            type="text"
            maxLength={280}
            placeholder="Ex.: Sola TR preta lote tarde"
            value={formObs}
            onChange={(e) => onFormObsChange(e.target.value)}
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
    </>
  );
}

interface AuthUnlockModalProps {
  open: boolean;
  onClose: () => void;
  authPromptNote: string | null;
  authTokenInput: string;
  onAuthTokenChange: (val: string) => void;
  authErrorMsg: string | null;
  authSubmitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
  authInputRef: React.RefObject<HTMLInputElement | null>;
}

/**
 * Modal de desbloqueio de edição por chave de acesso via Portal.
 */
export function AuthUnlockModal({
  open,
  onClose,
  authPromptNote,
  authTokenInput,
  onAuthTokenChange,
  authErrorMsg,
  authSubmitting,
  onSubmit,
  authInputRef,
}: AuthUnlockModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => authInputRef.current?.focus(), 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, authInputRef]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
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
            onClick={onClose}
            className="rounded-lg border border-transparent p-1.5 text-neutral-600 transition hover:border-black hover:text-black"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-5 space-y-4">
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
              onChange={(e) => onAuthTokenChange(e.target.value)}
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
              onClick={onClose}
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
  );
}
