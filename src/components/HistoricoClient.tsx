"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  ArrowLeft,
  Database,
  Lock,
  LockOpen,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import HistoricoSection from "@/components/HistoricoSection";
import {
  AuthUnlockModal,
  LancamentoForm,
  StatusAlerts,
} from "@/components/ProducaoSharedUI";
import { useProducaoManager } from "@/components/useProducaoManager";
import type { RegistroProducao } from "@/types/producao";

/**
 * Página dedicada com a listagem completa do histórico de produção.
 */
export default function HistoricoClient() {
  const manager = useProducaoManager({ initialYearFilter: "todos" });
  const [showFormModal, setShowFormModal] = useState(false);
  const [mounted, setMounted] = useState(false);
  const paresInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!showFormModal) return;
    const timer = setTimeout(() => paresInputRef.current?.focus(), 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !manager.showAuthModal) {
        setShowFormModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [showFormModal, manager.showAuthModal]);

  const handleOpenForm = (targetDate: string, registro?: RegistroProducao | null) => {
    if (!manager.prepareFormForDate(targetDate, registro)) return;
    setShowFormModal(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    const ok = await manager.handleSubmitManual(e);
    if (ok) {
      setShowFormModal(false);
    }
  };

  const handleCloseForm = () => {
    manager.resetForm();
    setShowFormModal(false);
  };

  return (
    <main className="grid-paper min-h-screen w-full px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Cabeçalho */}
        <header className="flex flex-col gap-4 border-b border-black pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/"
              className="group inline-flex items-center gap-2 rounded-full border border-black bg-transparent px-4 py-2 text-xs font-semibold uppercase tracking-wider text-black transition-colors hover:bg-black hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              Voltar à página inicial
            </Link>

            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-extrabold tracking-[0.2em] text-black sm:text-2xl">
                  HISTÓRICO
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-black bg-white px-2.5 py-0.5 text-[11px] font-medium text-neutral-800">
                  <Database className="h-3 w-3" />
                  {manager.storageMode === "supabase" ? "Supabase" : "Local JSON"}
                </span>
              </div>
              <p className="text-xs text-neutral-600">
                Lista completa de registros diários de produção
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
              onClick={() => handleOpenForm(manager.hoje, null)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-neutral-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Novo lançamento
            </button>
          </div>
        </header>

        <StatusAlerts
          errorMsg={manager.errorMsg}
          feedbackMsg={manager.feedbackMsg}
          onDismissError={() => manager.setErrorMsg(null)}
          onDismissFeedback={() => manager.setFeedbackMsg(null)}
        />

        <HistoricoSection
          registros={manager.registrosFiltrados}
          totalRegistros={manager.registros.length}
          loading={manager.loading}
          anoFiltro={manager.anoFiltro}
          onAnoFiltroChange={manager.setAnoFiltro}
          anosDisponiveis={manager.anosDisponiveis}
          allowAllYears
          mesFiltro={manager.mesFiltro}
          onMesFiltroChange={manager.setMesFiltro}
          origemFiltro={manager.origemFiltro}
          onOrigemFiltroChange={manager.setOrigemFiltro}
          onEdit={(item) => handleOpenForm(item.data, item)}
          confirmDeleteDate={manager.confirmDeleteDate}
          deletingDate={manager.deletingDate}
          onRequestDelete={manager.handleRequestDelete}
          onCancelDelete={() => manager.setConfirmDeleteDate(null)}
          onConfirmDelete={manager.handleDelete}
          emptyHint='Clique em "Novo lançamento" acima para registrar um dia de produção.'
        />
      </div>

      {/* Modal de edição/lançamento */}
      {mounted &&
        showFormModal &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              manager.editingDate ? "Editar lançamento" : "Novo lançamento"
            }
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          >
            <div className="relative w-full max-w-md rounded-2xl border-[1.5px] border-black bg-white p-6 shadow-2xl">
              <button
                type="button"
                aria-label="Fechar formulário"
                onClick={handleCloseForm}
                className="absolute right-4 top-4 rounded-lg border border-transparent p-1.5 text-neutral-600 transition hover:border-black hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="pr-8">
                <LancamentoForm
                  idPrefix="historico-form"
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
                  onCancelEdit={handleCloseForm}
                  onSubmit={handleFormSubmit}
                  paresInputRef={paresInputRef}
                />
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
    </main>
  );
}
