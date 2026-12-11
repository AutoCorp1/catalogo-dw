"use client";

import { useEffect, useState } from "react";
import { type Aplicacao, MAX_APLICACOES, MONTADORAS_COMUNS, listaAnos, normaliza } from "@/lib/pecas";

const OUTRA = "__outra__";
const ANOS = listaAnos();

type Linha = { chave: number; outra: boolean; montadora: string; modelo: string; ano_de: string; ano_ate: string; motor: string };

export type Veiculos = {
  montadoras: string[];
  modelosPorMontadora: Record<string, string[]>;
  motores: string[];
};

let proxima = 0;
const nova = (a?: Partial<Aplicacao>): Linha => ({
  chave: proxima++,
  outra: false,
  montadora: a?.montadora ?? "",
  modelo: a?.modelo ?? "",
  ano_de: a?.ano_de ? String(a.ano_de) : "",
  ano_ate: a?.ano_ate ? String(a.ano_ate) : "",
  motor: a?.motor ?? "",
});

/** Lista editável de aplicações (em quais veículos a peça serve). Envia tudo num campo oculto em JSON. */
export default function AplicacoesEditor({
  iniciais,
  veiculos,
  onChange,
}: {
  iniciais: Aplicacao[];
  veiculos: Veiculos;
  /** Recebe a lista sempre que algo muda (para a prévia da descrição). */
  onChange?: (aplicacoes: Aplicacao[]) => void;
}) {
  const [linhas, setLinhas] = useState<Linha[]>(() => (iniciais.length ? iniciais.map(nova) : [nova()]));

  useEffect(() => {
    onChange?.(
      linhas.map((l) => ({
        montadora: l.montadora.trim(),
        modelo: l.modelo.trim(),
        motor: l.motor.trim() || null,
        ano_de: Number(l.ano_de) || null,
        ano_ate: Number(l.ano_ate) || null,
      })),
    );
  }, [linhas, onChange]);

  const muda = (chave: number, mudanca: Partial<Omit<Linha, "chave">>) =>
    setLinhas((ls) => ls.map((l) => (l.chave === chave ? { ...l, ...mudanca } : l)));

  // Comuns + já cadastradas, sem repetir grafias ("chevrolet" x "Chevrolet").
  const montadoras = [...veiculos.montadoras];
  for (const m of MONTADORAS_COMUNS) {
    if (!montadoras.some((x) => normaliza(x) === normaliza(m))) montadoras.push(m);
  }
  montadoras.sort((a, b) => a.localeCompare(b, "pt-BR"));

  const adicionar = () =>
    setLinhas((ls) => {
      // Nova linha já vem com a montadora da última, que é o caso mais comum.
      const ultima = ls[ls.length - 1];
      return ls.length >= MAX_APLICACOES ? ls : [...ls, nova({ montadora: ultima?.montadora ?? "" })];
    });

  const remover = (chave: number) => setLinhas((ls) => ls.filter((l) => l.chave !== chave));

  const todosModelos = [...new Set(Object.values(veiculos.modelosPorMontadora).flat())].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
  const campo = "rounded-md border border-zinc-300 px-2 py-1.5 text-sm w-full min-w-0";

  return (
    <div className="space-y-2">
      <input
        type="hidden"
        name="aplicacoes"
        value={JSON.stringify(linhas.map((l) => ({ montadora: l.montadora, modelo: l.modelo, motor: l.motor, ano_de: l.ano_de, ano_ate: l.ano_ate })))}
      />

      <div className="hidden sm:grid grid-cols-[1.2fr_1.4fr_1fr_0.8fr_0.8fr_auto] gap-2 text-xs font-medium text-zinc-600 px-1">
        <span>Montadora *</span>
        <span>Modelo *</span>
        <span>Motor</span>
        <span>Ano de</span>
        <span>Ano até</span>
        <span className="w-8" />
      </div>

      {linhas.map((l, i) => {
        const modelos = veiculos.modelosPorMontadora[l.montadora] ?? todosModelos;
        return (
          <div
            key={l.chave}
            className="grid grid-cols-2 sm:grid-cols-[1.2fr_1.4fr_1fr_0.8fr_0.8fr_auto] gap-2 items-center rounded-lg border border-zinc-300 sm:border-0 p-2 sm:p-0"
          >
            {l.outra ? (
              <div className="flex gap-1 min-w-0">
                <input
                  aria-label={`Montadora da aplicação ${i + 1}`}
                  placeholder="Digite a montadora"
                  autoFocus
                  value={l.montadora}
                  onChange={(e) => muda(l.chave, { montadora: e.target.value })}
                  className={campo}
                />
                <button
                  type="button"
                  onClick={() => muda(l.chave, { outra: false, montadora: "" })}
                  className="shrink-0 rounded-md border border-zinc-300 px-2 text-xs text-zinc-600 hover:bg-vazio"
                  title="Voltar para a lista"
                >
                  Lista
                </button>
              </div>
            ) : (
              <select
                aria-label={`Montadora da aplicação ${i + 1}`}
                value={l.montadora}
                onChange={(e) =>
                  e.target.value === OUTRA
                    ? muda(l.chave, { outra: true, montadora: "" })
                    : muda(l.chave, { montadora: e.target.value })
                }
                className={campo}
              >
                <option value="">Montadora…</option>
                {[...new Set([l.montadora, ...montadoras].filter(Boolean))].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
                <option value={OUTRA}>Outra… (digitar)</option>
              </select>
            )}
            <input
              aria-label={`Modelo da aplicação ${i + 1}`}
              placeholder="Modelo (ex.: Onix)"
              list={`lista-modelos-${l.chave}`}
              autoComplete="off"
              value={l.modelo}
              onChange={(e) => muda(l.chave, { modelo: e.target.value })}
              className={campo}
            />
            <datalist id={`lista-modelos-${l.chave}`}>
              {modelos.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
            <input
              aria-label={`Motor da aplicação ${i + 1}`}
              placeholder="Motor (ex.: 1.0 12V)"
              list="lista-motores"
              autoComplete="off"
              value={l.motor}
              onChange={(e) => muda(l.chave, { motor: e.target.value })}
              className={`${campo} col-span-2 sm:col-span-1`}
            />
            <select
              aria-label={`Ano inicial da aplicação ${i + 1}`}
              value={l.ano_de}
              onChange={(e) => muda(l.chave, { ano_de: e.target.value })}
              className={campo}
            >
              <option value="">Ano de…</option>
              {ANOS.filter((a) => !l.ano_ate || a <= Number(l.ano_ate)).map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <select
              aria-label={`Ano final da aplicação ${i + 1}`}
              value={l.ano_ate}
              onChange={(e) => muda(l.chave, { ano_ate: e.target.value })}
              className={campo}
            >
              <option value="">Ano até…</option>
              {ANOS.filter((a) => !l.ano_de || a >= Number(l.ano_de)).map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => remover(l.chave)}
              className="col-span-2 sm:col-span-1 sm:w-8 rounded-md border border-zinc-300 py-1 text-sm text-zinc-600 hover:bg-vazio"
              title="Remover esta aplicação"
            >
              <span className="sm:hidden">Remover</span>
              <span className="hidden sm:inline">✕</span>
            </button>
          </div>
        );
      })}
      <datalist id="lista-motores">
        {veiculos.motores.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={adicionar}
          disabled={linhas.length >= MAX_APLICACOES}
          className="rounded-md border border-zinc-400 px-3 py-1.5 text-sm font-medium hover:bg-vazio disabled:opacity-50"
        >
          + Adicionar aplicação
        </button>
        <p className="text-xs text-zinc-500">Ano vazio = sem limite (ex.: só &quot;Ano de 2015&quot; = 2015 em diante).</p>
      </div>
    </div>
  );
}
