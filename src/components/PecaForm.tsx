"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { excluirPeca, salvarPeca } from "@/app/admin/actions";
import { type Aplicacao, BUCKET, type Peca, fotoUrl, textoAplicacoesDescricao } from "@/lib/pecas";
import { createClient } from "@/lib/supabase/client";
import AplicacoesEditor, { type Veiculos } from "./AplicacoesEditor";

const MAX_FOTOS = 10;

/** Reduz a imagem no navegador e devolve um JPEG. */
async function reduzir(arquivo: File, ladoMax: number, qualidade: number): Promise<Blob> {
  const bitmap = await createImageBitmap(arquivo);
  const escala = Math.min(1, ladoMax / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((ok, falha) =>
    canvas.toBlob((b) => (b ? ok(b) : falha(new Error("Falha ao converter a imagem"))), "image/jpeg", qualidade),
  );
}

export default function PecaForm({
  peca,
  categorias,
  fabricantes,
  veiculos,
}: {
  peca?: Peca;
  categorias: string[];
  fabricantes: string[];
  veiculos: Veiculos;
}) {
  const [estado, acao, salvando] = useActionState(salvarPeca, {});
  const [fotos, setFotos] = useState<string[]>(peca?.fotos ?? []);
  const [aplicacoes, setAplicacoes] = useState<Aplicacao[]>(peca?.aplicacoes ?? []);
  const [enviando, setEnviando] = useState(0);
  const [erroFoto, setErroFoto] = useState<string | null>(null);

  async function adicionarFotos(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivos = Array.from(e.target.files ?? []).slice(0, MAX_FOTOS - fotos.length);
    e.target.value = "";
    if (!arquivos.length) return;
    setErroFoto(null);
    setEnviando((n) => n + arquivos.length);
    const supabase = createClient();

    for (const arquivo of arquivos) {
      try {
        const nome = `${crypto.randomUUID()}.jpg`;
        const [grande, pequena] = await Promise.all([reduzir(arquivo, 1600, 0.82), reduzir(arquivo, 400, 0.75)]);
        const opcoes = { contentType: "image/jpeg", cacheControl: "31536000" };
        const r1 = await supabase.storage.from(BUCKET).upload(`fotos/${nome}`, grande, opcoes);
        if (r1.error) throw r1.error;
        const r2 = await supabase.storage.from(BUCKET).upload(`thumbs/${nome}`, pequena, opcoes);
        if (r2.error) throw r2.error;
        setFotos((atuais) => [...atuais, `fotos/${nome}`]);
      } catch {
        setErroFoto(`Não foi possível enviar "${arquivo.name}". Use JPG, PNG ou WEBP.`);
      } finally {
        setEnviando((n) => n - 1);
      }
    }
  }

  function mover(i: number, d: -1 | 1) {
    setFotos((atuais) => {
      const novo = [...atuais];
      const j = i + d;
      if (j < 0 || j >= novo.length) return atuais;
      [novo[i], novo[j]] = [novo[j], novo[i]];
      return novo;
    });
  }

  const campo = "rounded-md border border-zinc-300 px-3 py-2";

  return (
    <div className="space-y-6">
      <form action={acao} className="bg-cartao rounded-xl border border-zinc-300 p-5 grid gap-4 sm:grid-cols-2">
        {peca && <input type="hidden" name="id" value={peca.id} />}
        <input type="hidden" name="fotos" value={JSON.stringify(fotos)} />

        <label className="grid gap-1 text-sm sm:col-span-2">
          <span className="font-medium">Nome da peça *</span>
          <input name="nome" required defaultValue={peca?.nome} placeholder="Ex.: Porta dianteira esquerda" className={campo} />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Código *</span>
          <input name="codigo" required defaultValue={peca?.codigo} className={campo} />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Categoria</span>
          <input
            name="categoria"
            list="lista-categorias"
            autoComplete="off"
            defaultValue={peca?.categoria ?? ""}
            placeholder="Ex.: Motor, Lataria, Suspensão"
            className={campo}
          />
          <datalist id="lista-categorias">
            {categorias.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Fabricante da peça</span>
          <input
            name="fabricante"
            list="lista-fabricantes"
            autoComplete="off"
            defaultValue={peca?.fabricante ?? ""}
            placeholder="Ex.: Original GM, Cofap, Nakata"
            className={campo}
          />
          <datalist id="lista-fabricantes">
            {fabricantes.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </label>
        <fieldset className="sm:col-span-2 grid gap-2">
          <legend className="text-sm font-medium mb-1">Aplicações (em quais veículos a peça serve)</legend>
          <AplicacoesEditor iniciais={peca?.aplicacoes ?? []} veiculos={veiculos} onChange={setAplicacoes} />
        </fieldset>
        <div className="grid gap-2 text-sm sm:col-span-2">
          <span className="font-medium">Descrição</span>
          <div className="rounded-md border border-dashed border-zinc-400 bg-vazio/50 px-3 py-2">
            <p className="text-xs text-zinc-500 mb-1">Parte automática (vem das aplicações acima e muda sozinha):</p>
            <p className="whitespace-pre-line text-zinc-700">
              {textoAplicacoesDescricao(aplicacoes) || "Nenhuma aplicação preenchida."}
            </p>
          </div>
          <label className="grid gap-1">
            <span className="text-zinc-600">Informações complementares</span>
            <textarea
            name="descricao"
            rows={4}
            maxLength={2000}
            defaultValue={peca?.descricao ?? ""}
            placeholder="Ex.: Cabeçote completo com válvulas, revisado, sem trincas."
            className={campo}
            />
          </label>
        </div>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Preço (R$)</span>
          <input
            name="preco"
            inputMode="decimal"
            defaultValue={peca?.preco != null ? peca.preco.toFixed(2).replace(".", ",") : ""}
            placeholder="Vazio = Consulte"
            className={campo}
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Estoque</span>
          <input name="estoque" type="number" min={0} step={1} defaultValue={peca?.estoque ?? 0} className={campo} />
        </label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="ativo" defaultChecked={peca?.ativo ?? true} />
          Mostrar no catálogo
        </label>

        <div className="sm:col-span-2 space-y-2">
          <span className="text-sm font-medium">
            Fotos ({fotos.length}/{MAX_FOTOS}) · a primeira é a capa
          </span>
          <div className="flex flex-wrap gap-3">
            {fotos.map((f, i) => (
              <div key={f} className="w-28 space-y-1">
                <div className="relative h-28 w-28 rounded-md overflow-hidden bg-vazio border">
                  <Image src={fotoUrl(f, true)} alt="" fill sizes="112px" className="object-cover" />
                </div>
                <div className="flex justify-between text-xs">
                  <button type="button" onClick={() => mover(i, -1)} disabled={i === 0} className="px-1 disabled:opacity-30" aria-label="Mover para a esquerda">
                    ←
                  </button>
                  <button type="button" onClick={() => setFotos((a) => a.filter((x) => x !== f))} className="text-red-700">
                    Remover
                  </button>
                  <button type="button" onClick={() => mover(i, 1)} disabled={i === fotos.length - 1} className="px-1 disabled:opacity-30" aria-label="Mover para a direita">
                    →
                  </button>
                </div>
              </div>
            ))}
            {fotos.length < MAX_FOTOS && (
              <label className="h-28 w-28 rounded-md border-2 border-dashed border-zinc-300 grid place-items-center text-center text-xs text-zinc-500 cursor-pointer hover:bg-vazio">
                {enviando > 0 ? `Enviando ${enviando}...` : "+ Adicionar fotos"}
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={adicionarFotos} className="sr-only" />
              </label>
            )}
          </div>
          {erroFoto && <p className="text-sm text-red-700">{erroFoto}</p>}
          {peca && <p className="text-xs text-zinc-500">Foto removida só é apagada de vez quando você salvar.</p>}
        </div>

        {estado.erro && <p className="sm:col-span-2 text-sm text-red-700">{estado.erro}</p>}

        <div className="sm:col-span-2 flex gap-3">
          <button
            disabled={salvando || enviando > 0}
            className="rounded-md bg-zinc-900 text-white px-5 py-2 font-medium disabled:opacity-60"
          >
            {salvando ? "Salvando..." : enviando > 0 ? "Aguarde as fotos..." : "Salvar"}
          </button>
        </div>
      </form>

      {peca && (
        <form
          action={excluirPeca}
          onSubmit={(e) => {
            if (!confirm(`Excluir "${peca.nome}" e as fotos dela? Isso não pode ser desfeito.`)) e.preventDefault();
          }}
        >
          <input type="hidden" name="id" value={peca.id} />
          <button className="text-sm text-red-700 underline">Excluir peça</button>
        </form>
      )}
    </div>
  );
}
