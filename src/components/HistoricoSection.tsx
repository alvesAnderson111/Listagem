"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Edit3, Trash2 } from "lucide-react";
import { formatDateBR, formatWeekdayBR, MESES_PT } from "@/lib/date";
import { NUMBER_FORMAT } from "@/components/useProducaoManager";
import type { OrigemRegistro, RegistroProducao } from "@/types/producao";

interface HistoricoSectionProps {
  registros: RegistroProducao[];
  totalRegistros: number;
  loading: boolean;
  anoFiltro: string;
  onAnoFiltroChange: (ano: string) => void;
  anosDisponiveis: string[];
  allowAllYears?: boolean;
  mesFiltro: string;
  onMesFiltroChange: (mes: string) => void;
  origemFiltro: "todos" | OrigemRegistro;
  onOrigemFiltroChange: (origem: "todos" | OrigemRegistro) => void;
  selectedDate?: string;
  onSelectDate?: (date: string) => void;
  onEdit: (registro: RegistroProducao) => void;
  confirmDeleteDate: string | null;
  deletingDate: string | null;
  onRequestDelete: (date: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (date: string) => void;
  maxItems?: number;
  verMaisHref?: string;
  emptyHint?: string;
  className?: string;
}

/**
 * Seção de histórico cronológico de produção com filtros, ações e paginação opcional.
 */
export default function HistoricoSection({
  registros,
  totalRegistros,
  loading,
  anoFiltro,
  onAnoFiltroChange,
  anosDisponiveis,
  allowAllYears = false,
  mesFiltro,
  onMesFiltroChange,
  origemFiltro,
  onOrigemFiltroChange,
  selectedDate,
  onSelectDate,
  onEdit,
  confirmDeleteDate,
  deletingDate,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  maxItems,
  verMaisHref,
  emptyHint = "Use o formulário ao lado ou integre o Muse para começar a registrar.",
  className = "",
}: HistoricoSectionProps) {
  const totalFiltrado = useMemo(
    () => registros.reduce((acc, r) => acc + r.pares, 0),
    [registros]
  );

  const displayedRegistros = useMemo(
    () => (maxItems ? registros.slice(0, maxItems) : registros),
    [registros, maxItems]
  );

  const isTruncated = Boolean(maxItems && registros.length > maxItems);
  const showVerMais = Boolean(
    verMaisHref && maxItems && (registros.length > maxItems || totalRegistros > maxItems)
  );

  return (
    <section
      className={`rounded-2xl border border-black bg-white/95 p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.08)] ${className}`}
    >
      <div className="flex flex-col gap-4 border-b border-black/15 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-black">
            Histórico cronológico
          </h2>
          <p className="text-xs text-neutral-600">
            {isTruncated
              ? `Mostrando ${displayedRegistros.length} mais recentes de ${registros.length} registros`
              : `${registros.length} ${
                  registros.length === 1 ? "registro" : "registros"
                }`}{" "}
            · Total filtrado:{" "}
            <span className="font-mono font-bold text-black">
              {NUMBER_FORMAT.format(totalFiltrado)} pares
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por ano"
            value={anoFiltro}
            onChange={(e) => onAnoFiltroChange(e.target.value)}
            className="rounded-xl border border-black bg-white px-3 py-2 text-xs font-semibold text-black outline-none focus:ring-2 focus:ring-black/15"
          >
            {allowAllYears && <option value="todos">Todos os anos</option>}
            {anosDisponiveis.map((ano) => (
              <option key={ano} value={ano}>
                {ano}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por mês"
            value={mesFiltro}
            onChange={(e) => onMesFiltroChange(e.target.value)}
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
              onOrigemFiltroChange(e.target.value as "todos" | OrigemRegistro)
            }
            className="rounded-xl border border-black bg-white px-3 py-2 text-xs font-semibold text-black outline-none focus:ring-2 focus:ring-black/15"
          >
            <option value="todos">Todas origens</option>
            <option value="manual">Manual</option>
            <option value="muse">Muse</option>
          </select>
        </div>
      </div>

      {loading && totalRegistros === 0 ? (
        <div className="py-12 text-center text-sm text-neutral-600">
          Carregando registros...
        </div>
      ) : displayedRegistros.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm font-semibold text-black">
            Nenhum lançamento neste filtro.
          </p>
          <p className="mt-1 text-xs text-neutral-600">{emptyHint}</p>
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
                <th className="py-2.5 pl-3 text-right font-bold">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/10">
              {displayedRegistros.map((item) => {
                const isConfirming = confirmDeleteDate === item.data;
                const isSelected = selectedDate === item.data;
                return (
                  <tr
                    key={item.data}
                    className={`transition hover:bg-neutral-100/80 ${
                      isSelected ? "bg-neutral-100" : ""
                    }`}
                  >
                    <td className="py-3 pr-3 whitespace-nowrap">
                      {onSelectDate ? (
                        <button
                          type="button"
                          onClick={() => onSelectDate(item.data)}
                          className="group text-left"
                        >
                          <div className="font-mono text-sm font-bold text-black group-hover:underline">
                            {formatDateBR(item.data)}
                          </div>
                          <div className="text-[11px] uppercase text-neutral-500">
                            {formatWeekdayBR(item.data)}
                          </div>
                        </button>
                      ) : (
                        <div>
                          <div className="font-mono text-sm font-bold text-black">
                            {formatDateBR(item.data)}
                          </div>
                          <div className="text-[11px] uppercase text-neutral-500">
                            {formatWeekdayBR(item.data)}
                          </div>
                        </div>
                      )}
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
                            onClick={() => onConfirmDelete(item.data)}
                            className="rounded-lg bg-black px-2.5 py-1 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
                          >
                            {deletingDate === item.data ? "..." : "Excluir"}
                          </button>
                          <button
                            type="button"
                            onClick={onCancelDelete}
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
                            onClick={() => onEdit(item)}
                            className="rounded-lg p-1.5 text-neutral-700 transition hover:bg-black hover:text-white"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Excluir registro"
                            onClick={() => onRequestDelete(item.data)}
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

      {showVerMais && verMaisHref && (
        <div className="mt-4 flex flex-col items-center justify-between gap-2 border-t border-black/15 pt-4 sm:flex-row">
          <span className="text-xs text-neutral-600">
            {isTruncated
              ? `Exibindo os ${maxItems} registros mais recentes de ${registros.length}.`
              : `${totalRegistros} registros disponíveis no histórico completo.`}
          </span>
          <Link
            href={verMaisHref}
            className="group inline-flex items-center gap-2 rounded-xl border border-black bg-transparent px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-black hover:text-white"
          >
            <span>Ver mais</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      )}
    </section>
  );
}
