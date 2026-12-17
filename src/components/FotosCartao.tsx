"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { fotoUrl } from "@/lib/pecas";

/** Foto do cartão; com mais de uma, ganha setas ‹ › para passar sem sair da lista. */
export default function FotosCartao({ fotos, nome, href }: { fotos: string[]; nome: string; href: string }) {
  const [atual, setAtual] = useState(0);
  const i = Math.min(atual, Math.max(0, fotos.length - 1)); // a lista pode encolher depois de editar
  const passar = (sentido: 1 | -1) => setAtual((i + sentido + fotos.length) % fotos.length);

  const seta = (sentido: 1 | -1) => (
    <button
      type="button"
      onClick={() => passar(sentido)}
      aria-label={sentido === 1 ? "Próxima foto" : "Foto anterior"}
      className={`absolute top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-zinc-700 bg-black/90 text-xl leading-none text-zinc-300 hover:border-marca hover:text-white ${
        sentido === 1 ? "right-2" : "left-2"
      }`}
    >
      <span aria-hidden>{sentido === 1 ? "›" : "‹"}</span>
    </button>
  );

  return (
    <div className="relative aspect-square bg-white">
      <Link href={href} className="absolute inset-0" aria-label={nome}>
        {fotos[i] ? (
          <Image src={fotoUrl(fotos[i], true)} alt={nome} fill sizes="(max-width: 768px) 50vw, 25vw" className="object-contain" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-xs text-zinc-400">Sem foto</span>
        )}
      </Link>
      {fotos.length > 1 && (
        <>
          {seta(-1)}
          {seta(1)}
          <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white">
            {i + 1}/{fotos.length}
          </span>
        </>
      )}
    </div>
  );
}
