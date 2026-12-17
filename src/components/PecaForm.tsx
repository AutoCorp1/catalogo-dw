"use client";

import Image from "next/image";
import { useActionState, useEffect, useRef, useState } from "react";
import { excluirPeca, salvarPeca } from "@/app/admin/actions";
import { type Aplicacao, BUCKET, type Peca, fotoUrl, normaliza, textoAplicacoesDescricao } from "@/lib/pecas";
import { createClient } from "@/lib/supabase/client";
import AplicacoesEditor, { type Veiculos } from "./AplicacoesEditor";

const MAX_FOTOS = 10;

/** Reduz a imagem no navegador e devolve um JPEG. */
async function reduzir(arquivo: Blob, ladoMax: number, qualidade: number): Promise<Blob> {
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

/**
 * Recorta a peça (pixels não transparentes) e centraliza num quadrado branco,
 * com uma margem de 8% em volta.
 */
async function centralizarPeca(arquivo: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(arquivo);
  const tela = document.createElement("canvas");
  tela.width = bitmap.width;
  tela.height = bitmap.height;
  const ctx = tela.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  const { data } = ctx.getImageData(0, 0, tela.width, tela.height);

  let x0 = tela.width, y0 = tela.height, x1 = -1, y1 = -1;
  for (let y = 0; y < tela.height; y++) {
    for (let x = 0; x < tela.width; x++) {
      if (data[(y * tela.width + x) * 4 + 3] > 16) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  bitmap.close();
  if (x1 < 0) return arquivo; // nada detectado: deixa como está

  const largura = x1 - x0 + 1;
  const altura = y1 - y0 + 1;
  const lado = Math.round(Math.max(largura, altura) * 1.16);
  const saida = document.createElement("canvas");
  saida.width = lado;
  saida.height = lado;
  const sctx = saida.getContext("2d")!;
  sctx.fillStyle = "#fff";
  sctx.fillRect(0, 0, lado, lado);
  const dx = Math.round((lado - largura) / 2);
  const dy = Math.round((lado - altura) / 2);
  const recorte = document.createElement("canvas");
  recorte.width = largura;
  recorte.height = altura;
  recorte.getContext("2d")!.drawImage(tela, x0, y0, largura, altura, 0, 0, largura, altura);
  sctx.drawImage(recorte, dx, dy);
  return new Promise((ok, falha) =>
    saida.toBlob((b) => (b ? ok(b) : falha(new Error("Falha ao centralizar a imagem"))), "image/png"),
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
  const [vendo, setVendo] = useState<string | null>(null); // foto aberta em tamanho grande
  const [segundos, setSegundos] = useState(0); // tempo gasto na foto atual
  const ocupado = enviando > 0;
  useEffect(() => {
    if (!ocupado) return;
    const relogio = setInterval(() => setSegundos((n) => n + 1), 1000);
    return () => clearInterval(relogio);
  }, [ocupado]);
  const [tirarFundo, setTirarFundo] = useState(true);
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [categoria, setCategoria] = useState(peca?.categoria ?? "");
  const [categoriaNova, setCategoriaNova] = useState("");
  const [perguntarCategoria, setPerguntarCategoria] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const cadastrarRef = useRef<HTMLInputElement>(null);
  const confirmadaRef = useRef(false);

  // A peça antiga pode ter categoria que saiu da tabela: mantém na lista para não perder o valor.
  const opcoesCategoria = [...categorias];
  if (peca?.categoria && !opcoesCategoria.includes(peca.categoria)) opcoesCategoria.push(peca.categoria);
  const novaCategoriaExiste = categorias.some((c) => normaliza(c) === normaliza(categoriaNova));

  function aoEnviar(e: React.FormEvent<HTMLFormElement>) {
    if (confirmadaRef.current) {
      confirmadaRef.current = false;
      return; // usuário já confirmou o cadastro
    }
    if (cadastrarRef.current) cadastrarRef.current.value = "";
    if (categoria === "__nova__" && categoriaNova.trim() && !novaCategoriaExiste) {
      e.preventDefault();
      setPerguntarCategoria(true);
    }
  }

  function confirmarCategoria() {
    confirmadaRef.current = true;
    if (cadastrarRef.current) cadastrarRef.current.value = "1";
    setPerguntarCategoria(false);
    formRef.current?.requestSubmit();
  }

  async function adicionarFotos(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivos = Array.from(e.target.files ?? []).slice(0, MAX_FOTOS - fotos.length);
    e.target.value = "";
    if (!arquivos.length) return;
    setErroFoto(null);
    setEnviando((n) => n + arquivos.length);
    const supabase = createClient();

    for (const arquivo of arquivos) {
      setSegundos(0);
      try {
        const nome = `${crypto.randomUUID()}.jpg`;
        // Fundo removido vira branco (reduzir já pinta de branco), no mesmo padrão das outras fotos.
        let origem: Blob = arquivo;
        if (tirarFundo) {
          const { removeBackground } = await import("@imgly/background-removal");
          const semFundo = await removeBackground(arquivo, { output: { format: "image/png" } });
          origem = await centralizarPeca(semFundo);
        }
        const [grande, pequena] = await Promise.all([reduzir(origem, 1600, 0.82), reduzir(origem, 400, 0.75)]);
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

  /** Tira a foto da posição `de` e coloca na posição `para`. */
  function moverPara(de: number, para: number) {
    setFotos((atuais) => {
      if (de === para) return atuais;
      const novo = [...atuais];
      const [item] = novo.splice(de, 1);
      novo.splice(para, 0, item);
      return novo;
    });
  }

  const campo = "rounded-md border border-zinc-800 px-3 py-2";

  return (
    <div className="space-y-6">
      <form
        ref={formRef}
        action={acao}
        onSubmit={aoEnviar}
        className="bg-cartao rounded-xl border border-zinc-800 p-5 grid gap-4 sm:grid-cols-2"
      >
        {peca && <input type="hidden" name="id" value={peca.id} />}
        <input ref={cadastrarRef} type="hidden" name="cadastrar_categoria" defaultValue="" />
        <input type="hidden" name="fotos" value={JSON.stringify(fotos)} />

        <label className="grid gap-1 text-sm sm:col-span-2">
          <span className="font-medium">Nome da peça *</span>
          <input name="nome" required defaultValue={peca?.nome} placeholder="Ex.: Porta dianteira esquerda" className={campo} />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Código{peca ? " *" : ""}</span>
          <input
            name="codigo"
            required={!!peca}
            defaultValue={peca?.codigo}
            placeholder={peca ? undefined : "Automático (deixe vazio)"}
            className={campo}
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Categoria</span>
          <select name="categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} className={campo}>
            <option value="">Sem categoria</option>
            {opcoesCategoria.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="__nova__">+ Nova categoria…</option>
          </select>
          {categoria === "__nova__" && (
            <input
              name="categoria_nova"
              value={categoriaNova}
              onChange={(e) => setCategoriaNova(e.target.value)}
              placeholder="Nome da nova categoria"
              autoComplete="off"
              className={`${campo} mt-1`}
            />
          )}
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
          <div className="rounded-md border border-dashed border-zinc-700 bg-vazio/50 px-3 py-2">
            <p className="text-xs text-zinc-400 mb-1">Parte automática (vem das aplicações acima e muda sozinha):</p>
            <p className="whitespace-pre-line text-zinc-300">
              {textoAplicacoesDescricao(aplicacoes) || "Nenhuma aplicação preenchida."}
            </p>
          </div>
          <label className="grid gap-1">
            <span className="text-zinc-400">Informações complementares</span>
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
              <div
                key={f}
                draggable
                onDragStart={() => setArrastando(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (arrastando !== null) moverPara(arrastando, i);
                  setArrastando(null);
                }}
                onDragEnd={() => setArrastando(null)}
                className={`w-28 space-y-1 cursor-grab ${arrastando === i ? "opacity-40" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => setVendo(f)}
                  aria-label={`Ver foto ${i + 1} em tamanho grande`}
                  className="relative block h-28 w-28 rounded-md overflow-hidden bg-vazio border cursor-zoom-in"
                >
                  <Image src={fotoUrl(f, true)} alt="" fill sizes="112px" className="object-cover pointer-events-none" />
                  {i === 0 && (
                    <span className="absolute left-1 top-1 rounded bg-zinc-900/80 px-1.5 py-0.5 text-[10px] text-white">Capa</span>
                  )}
                </button>
                <div className="flex justify-end text-xs">
                  <button type="button" onClick={() => setFotos((a) => a.filter((x) => x !== f))} className="text-red-400">
                    Remover
                  </button>
                </div>
              </div>
            ))}
          </div>
          {fotos.length < MAX_FOTOS && (
            <div className="flex flex-wrap gap-2">
              <label className="rounded-md border border-dashed border-zinc-700 px-3 py-1.5 text-sm text-zinc-400 cursor-pointer hover:bg-vazio">
                + Tirar foto
                <input type="file" accept="image/*" capture="environment" onChange={adicionarFotos} className="sr-only" />
              </label>
              <label className="rounded-md border border-dashed border-zinc-700 px-3 py-1.5 text-sm text-zinc-400 cursor-pointer hover:bg-vazio">
                + Adicionar fotos
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={adicionarFotos} className="sr-only" />
              </label>
            </div>
          )}
          {ocupado && (
            <p role="status" className="text-sm font-medium">
              {tirarFundo ? "Tirando o fundo" : "Enviando"}... <span className="tabular-nums">{segundos}s</span>
              {enviando > 1 && <span className="text-zinc-400"> · faltam {enviando} fotos</span>}
            </p>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={tirarFundo} onChange={(e) => setTirarFundo(e.target.checked)} />
            Tirar fundo ao adicionar (fica branco; leva alguns segundos na primeira vez)
          </label>
          {erroFoto && <p className="text-sm text-red-400">{erroFoto}</p>}
          {peca && <p className="text-xs text-zinc-400">Foto removida só é apagada de vez quando você salvar.</p>}
        </div>

        {estado.erro && <p className="sm:col-span-2 text-sm text-red-400">{estado.erro}</p>}

        <div className="sm:col-span-2 flex gap-3">
          <button
            disabled={salvando || enviando > 0}
            className="rounded-md btn-marca px-5 py-2 font-medium disabled:opacity-60"
          >
            {salvando ? "Salvando..." : enviando > 0 ? "Aguarde as fotos..." : "Salvar"}
          </button>
        </div>
      </form>

      {vendo && (
        <dialog
          ref={(d) => {
            if (d && !d.open) d.showModal(); // fecha com Esc e fica no meio da tela
          }}
          onClose={() => setVendo(null)}
          onClick={() => setVendo(null)}
          className="m-auto max-h-[92vh] w-[min(92vw,40rem)] rounded-xl border border-zinc-700 bg-cartao p-3 text-zinc-100 backdrop:bg-black/80"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={fotoUrl(vendo)} alt="Foto da peça" className="mx-auto max-h-[75vh] w-full rounded-md bg-white object-contain" />
          <button type="button" autoFocus className="btn-marca mt-3 w-full rounded-md py-2 font-medium">
            Fechar
          </button>
        </dialog>
      )}

      {perguntarCategoria && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-cartao rounded-xl border border-zinc-800 shadow-xl p-5 w-full max-w-sm space-y-4">
            <h2 className="font-semibold text-base">Cadastrar nova categoria?</h2>
            <p className="text-sm text-zinc-300">
              <span className="font-medium">&ldquo;{categoriaNova.trim()}&rdquo;</span> ainda não está na lista. Quer cadastrar
              como categoria nova?
            </p>
            <div className="flex justify-end gap-2 text-sm">
              <button type="button" onClick={() => setPerguntarCategoria(false)} className="rounded-md border border-zinc-800 px-4 py-2">
                Cancelar
              </button>
              <button type="button" onClick={confirmarCategoria} className="rounded-md btn-marca px-4 py-2 font-medium">
                Sim, cadastrar
              </button>
            </div>
          </div>
        </div>
      )}

      {peca && (
        <form
          action={excluirPeca}
          onSubmit={(e) => {
            if (!confirm(`Excluir "${peca.nome}" e as fotos dela? Isso não pode ser desfeito.`)) e.preventDefault();
          }}
        >
          <input type="hidden" name="id" value={peca.id} />
          <button className="text-sm text-red-400 underline">Excluir peça</button>
        </form>
      )}
    </div>
  );
}
