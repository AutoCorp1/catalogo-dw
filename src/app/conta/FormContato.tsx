"use client";

import { useActionState } from "react";
import { salvarContato } from "./actions";

export default function FormContato({ nome, telefone }: { nome: string; telefone: string }) {
  const [estado, acao, salvando] = useActionState(salvarContato, {});
  const campo = "rounded-md border border-zinc-300 px-3 py-2 w-full";

  return (
    <form action={acao} className="bg-cartao rounded-xl border border-zinc-300 p-5 grid gap-4">
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Seu nome</span>
        <input name="nome" required maxLength={40} defaultValue={nome} className={campo} />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Seu WhatsApp (com DDD)</span>
        <input name="telefone" type="tel" inputMode="tel" required defaultValue={telefone} placeholder="(64) 99999-9999" className={campo} />
      </label>
      {estado.erro && <p className="text-sm text-red-700">{estado.erro}</p>}
      {estado.ok && <p className="text-sm text-green-800">{estado.ok}</p>}
      <button disabled={salvando} className="justify-self-start rounded-md bg-zinc-900 text-white px-5 py-2 font-medium disabled:opacity-60">
        {salvando ? "Salvando..." : "Salvar"}
      </button>
    </form>
  );
}
