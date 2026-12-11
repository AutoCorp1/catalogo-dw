"use client";

import { useActionState } from "react";
import { entrar } from "../actions";

export default function Login() {
  const [estado, acao, enviando] = useActionState(entrar, {});

  return (
    <div className="max-w-sm mx-auto mt-10 bg-cartao rounded-xl border border-zinc-300 p-6 space-y-4">
      <h1 className="text-xl font-bold">Entrar</h1>
      <p className="text-sm text-zinc-600">Área de funcionários da DW Autopeças.</p>
      <form action={acao} className="space-y-3">
        <label className="grid gap-1 text-sm">
          <span className="font-medium">E-mail</span>
          <input name="email" type="email" autoComplete="username" required className="rounded-md border border-zinc-300 px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Senha</span>
          <input name="senha" type="password" autoComplete="current-password" required className="rounded-md border border-zinc-300 px-3 py-2" />
        </label>
        {estado.erro && <p className="text-sm text-red-700">{estado.erro}</p>}
        <button disabled={enviando} className="w-full rounded-md bg-zinc-900 text-white py-2 font-medium disabled:opacity-60">
          {enviando ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </div>
  );
}
