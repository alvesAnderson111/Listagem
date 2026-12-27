import type { Metadata } from "next";
import HistoricoClient from "@/components/HistoricoClient";

export const metadata: Metadata = {
  title: "Histórico de Produção — Listagem",
  description: "Lista completa dos registros diários de produção de solas.",
};

export default function HistoricoPage() {
  return <HistoricoClient />;
}
