"use client";

import { useActionState } from "react";
import { adicionarFuncionario } from "../../funcionarios-actions";

export default function NovoFuncionario() {
  const [estado, acao, enviando] = useActionState(adicionarFuncionario, {});
  const campo = "rounded-md border border-zinc-300 px-3 py-2 w-full";

  return (
    <form action={acao} className="bg-cartao rounded-xl border border-zinc-300 p-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <label className="grid gap-1 text-sm">
        <span className="font-medium">E-mail do funcionário</span>
        <input name="email" type="email" required autoComplete="off" className={campo} />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Senha inicial</span>
        <input name="senha" type="password" autoComplete="new-password" minLength={8} placeholder="mín. 8 caracteres" className={campo} />
      </label>
      <button disabled={enviando} className="rounded-md bg-zinc-900 text-white px-4 py-2 font-medium disabled:opacity-60">
        {enviando ? "Liberando..." : "Liberar acesso"}
      </button>
      <p className="text-xs text-zinc-500 sm:col-span-3">
        Se a pessoa já tiver conta, a senha pode ficar em branco. Passe a senha para ela pessoalmente.
      </p>
      {estado.erro && <p className="text-sm text-red-700 sm:col-span-3">{estado.erro}</p>}
      {estado.ok && <p className="text-sm text-green-800 sm:col-span-3">{estado.ok}</p>}
    </form>
  );
}
