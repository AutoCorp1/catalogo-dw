"use client";

import { useState } from "react";
import { listaAnos } from "@/lib/pecas";

const ANOS = listaAnos();

const select = "rounded-md border border-zinc-300 px-3 py-2 w-full min-w-0";

/** Montadora → Modelo (só os modelos da montadora escolhida) → Ano. */
export default function FiltroVeiculo({
  montadoras,
  modelosPorMontadora,
  montadora: montadoraInicial,
  modelo: modeloInicial,
  ano,
}: {
  montadoras: string[];
  modelosPorMontadora: Record<string, string[]>;
  montadora?: string;
  modelo?: string;
  ano?: number;
}) {
  const [montadora, setMontadora] = useState(montadoraInicial ?? "");
  const [modelo, setModelo] = useState(modeloInicial ?? "");

  const modelos = montadora
    ? (modelosPorMontadora[montadora] ?? [])
    : [...new Set(Object.values(modelosPorMontadora).flat())].sort((a, b) => a.localeCompare(b, "pt-BR"));

  return (
    <>
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Montadora</span>
        <select
          name="montadora"
          value={montadora}
          onChange={(e) => {
            setMontadora(e.target.value);
            setModelo("");
          }}
          className={select}
        >
          <option value="">Todas</option>
          {montadoras.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Modelo</span>
        <select name="modelo" value={modelo} onChange={(e) => setModelo(e.target.value)} className={select}>
          <option value="">Todos</option>
          {modelos.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Ano</span>
        <select name="ano" defaultValue={ano ?? ""} className={select}>
          <option value="">Todos</option>
          {ANOS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
