"use client";

import Image from "next/image";
import { useState } from "react";

export default function Galeria({ fotos, alt }: { fotos: string[]; alt: string }) {
  const [atual, setAtual] = useState(0);

  if (fotos.length === 0) {
    return (
      <div className="aspect-square rounded-xl bg-zinc-100 border border-zinc-200 grid place-items-center text-zinc-400">
        Sem foto
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-square rounded-xl overflow-hidden bg-white border border-zinc-200">
        <Image src={fotos[atual]} alt={alt} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-contain" priority />
      </div>
      {fotos.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {fotos.map((f, i) => (
            <button
              key={f}
              type="button"
              onClick={() => setAtual(i)}
              aria-label={`Foto ${i + 1}`}
              className={`relative h-16 w-16 shrink-0 rounded-md overflow-hidden border-2 ${
                i === atual ? "border-zinc-900" : "border-transparent"
              }`}
            >
              <Image src={f} alt="" fill sizes="64px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
