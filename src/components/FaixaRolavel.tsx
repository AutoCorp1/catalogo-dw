"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Itens em uma linha só, com setas ‹ › quando não cabem na tela.
 * O item com aria-current fica visível ao abrir.
 */
export default function FaixaRolavel({
  rotulo,
  selecionado,
  children,
}: {
  rotulo: string;
  selecionado?: string;
  children: React.ReactNode;
}) {
  const faixa = useRef<HTMLDivElement>(null);
  const [rolagem, setRolagem] = useState({ sobra: false, antes: false, depois: false });

  function medir() {
    const el = faixa.current;
    if (!el) return;
    const resto = el.scrollWidth - el.clientWidth;
    setRolagem({ sobra: resto > 1, antes: el.scrollLeft > 1, depois: el.scrollLeft < resto - 1 });
  }

  useEffect(() => {
    const el = faixa.current;
    if (!el) return;
    const observador = new ResizeObserver(medir); // também mede na primeira vez
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    const el = faixa.current;
    const atual = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && atual) el.scrollLeft = atual.offsetLeft - (el.clientWidth - atual.offsetWidth) / 2;
  }, [selecionado, rolagem.sobra]);

  const mover = (sentido: 1 | -1) =>
    faixa.current?.scrollBy({ left: sentido * faixa.current.clientWidth * 0.7, behavior: "smooth" });

  const seta = (sentido: 1 | -1, ativa: boolean) => (
    <button
      type="button"
      onClick={() => mover(sentido)}
      disabled={!ativa}
      aria-label={sentido === 1 ? "Ver mais categorias" : "Voltar nas categorias"}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-marca text-xl leading-none text-marca disabled:border-zinc-800 disabled:text-zinc-600"
    >
      <span aria-hidden>{sentido === 1 ? "›" : "‹"}</span>
    </button>
  );

  return (
    <nav aria-label={rotulo} className="flex items-center gap-2 text-sm">
      {rolagem.sobra && seta(-1, rolagem.antes)}
      <div
        ref={faixa}
        onScroll={medir}
        className="relative flex min-w-0 flex-1 gap-2 overflow-x-auto py-1 whitespace-nowrap [scrollbar-width:none]"
      >
        {children}
      </div>
      {rolagem.sobra && seta(1, rolagem.depois)}
    </nav>
  );
}
