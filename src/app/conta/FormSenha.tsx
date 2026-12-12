"use client";

import { useActionState } from "react";
import { trocarSenha } from "./actions";

export default function FormSenha() {
  const [estado, acao, salvando] = useActionState(trocarSenha, {});
  const campo = "rounded-md border border-zinc-800 px-3 py-2 w-full";

  return (
    <form action={acao} className="bg-cartao rounded-xl border border-zinc-800 p-5 grid gap-4">
      <h2 className="font-semibold">Trocar senha</h2>
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Senha atual</span>
        <input name="atual" type="password" required autoComplete="current-password" className={campo} />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Senha nova</span>
        <input name="nova" type="password" required minLength={8} autoComplete="new-password" placeholder="mín. 8 caracteres" className={campo} />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Repita a senha nova</span>
        <input name="repetida" type="password" required minLength={8} autoComplete="new-password" className={campo} />
      </label>
      {estado.erro && <p className="text-sm text-red-400">{estado.erro}</p>}
      {estado.ok && <p className="text-sm text-green-400">{estado.ok}</p>}
      <button disabled={salvando} className="justify-self-start rounded-md btn-marca px-5 py-2 font-medium disabled:opacity-60">
        {salvando ? "Trocando..." : "Trocar senha"}
      </button>
    </form>
  );
}
