"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { ArrowRight } from "lucide-react";
import ListagemPanel from "@/components/ListagemPanel";

const Sola3D = dynamic(() => import("@/components/Sola3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center">
      <div className="h-44 w-44 animate-pulse rounded-full border border-black/10 bg-black/5" />
    </div>
  ),
});

export default function HomeClient() {
  const [entered, setEntered] = useState(false);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-white">
      {/* Container deslizante lateral (Capa <-> Listagem) */}
      <div
        className={`relative flex h-full w-[200%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          entered ? "-translate-x-1/2" : "translate-x-0"
        }`}
      >
        {/* PÁGINA 1: CAPA 3D (fundo branco com grade quadriculada, sola 3D e botão ENTRAR) */}
        <section
          aria-hidden={entered}
          className="grid-paper relative flex h-full w-1/2 flex-col items-center justify-center px-4 py-6 md:flex-row md:gap-6 md:px-12"
        >
          {/* Centro-esquerda: Sola 3D */}
          <div className="relative h-[58vh] w-full md:h-[88vh] md:w-[58%]">
            <Sola3D />
          </div>

          {/* Centro-direita: botão ENTRAR transparente com contorno preto */}
          <div className="flex w-full items-center justify-center md:w-[42%] md:justify-start">
            <button
              type="button"
              onClick={() => setEntered(true)}
              className="group relative inline-flex items-center gap-3 rounded-full border-[1.5px] border-black bg-transparent px-10 py-4 text-sm font-bold uppercase tracking-[0.22em] text-black transition-colors duration-200 hover:bg-black hover:text-white"
            >
              <span>ENTRAR</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </div>
        </section>

        {/* PÁGINA 2: PAINEL DE LISTAGEM (mesma grade quadriculada minimalista) */}
        <section className="grid-paper relative h-full w-1/2 overflow-y-auto">
          <ListagemPanel
            isActive={entered}
            onBackToCover={() => setEntered(false)}
          />
        </section>
      </div>
    </main>
  );
}
