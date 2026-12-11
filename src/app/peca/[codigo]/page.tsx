import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import Galeria from "@/components/Galeria";
import IconeWhatsApp from "@/components/IconeWhatsApp";
import { createClient, getAdmin } from "@/lib/supabase/server";
import {
  COLUNAS,
  type Peca,
  formataPreco,
  fotoUrl,
  linkWhatsApp,
  mensagemPeca,
  temWhatsApp,
  textoEstoque,
  urlBase,
} from "@/lib/pecas";

const buscarPeca = cache(async (codigo: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("pecas")
    .select(COLUNAS)
    .eq("codigo", codigo)
    .eq("ativo", true)
    .maybeSingle();
  return data as Peca | null;
});

export async function generateMetadata(props: PageProps<"/peca/[codigo]">): Promise<Metadata> {
  const { codigo } = await props.params;
  const peca = await buscarPeca(decodeURIComponent(codigo));
  if (!peca) return { title: "Peça não encontrada" };
  return {
    title: `${peca.nome} (cód. ${peca.codigo})`,
    description: peca.descricao?.slice(0, 160) || [peca.marca, peca.aplicacao].filter(Boolean).join(" · ") || undefined,
    openGraph: peca.fotos[0] ? { images: [fotoUrl(peca.fotos[0])] } : undefined,
  };
}

export default async function PaginaPeca(props: PageProps<"/peca/[codigo]">) {
  const { codigo } = await props.params;
  const peca = await buscarPeca(decodeURIComponent(codigo));
  if (!peca) notFound();

  const url = `${urlBase(await headers())}/peca/${encodeURIComponent(peca.codigo)}`;
  const preco = formataPreco(peca.preco);
  const admin = await getAdmin();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="text-sm text-zinc-600 hover:text-zinc-900">
          ← Voltar ao catálogo
        </Link>
        {admin && (
          <Link
            href={`/admin/pecas/${peca.id}`}
            className="inline-flex items-center gap-1 rounded-md bg-zinc-900 text-white px-3 py-1.5 text-sm font-medium hover:bg-zinc-700"
          >
            ✎ Editar peça
          </Link>
        )}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Galeria fotos={peca.fotos.map((f) => fotoUrl(f))} alt={peca.nome} />

        <div className="space-y-4 min-w-0">
          <div>
            <h1 className="text-2xl font-bold leading-tight">{peca.nome}</h1>
            <p className="text-zinc-500 mt-1">Código {peca.codigo}</p>
          </div>

          <dl className="bg-cartao rounded-xl border border-zinc-300 divide-y divide-zinc-300 text-sm">
            {peca.categoria && (
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-zinc-500">Categoria</dt>
                <dd className="font-medium text-right">{peca.categoria}</dd>
              </div>
            )}
            {peca.marca && (
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-zinc-500">Marca</dt>
                <dd className="font-medium text-right">{peca.marca}</dd>
              </div>
            )}
            {peca.aplicacao && (
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-zinc-500">Aplicação</dt>
                <dd className="font-medium text-right">{peca.aplicacao}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-zinc-500">Estoque</dt>
              <dd className={`font-medium ${peca.estoque > 0 ? "text-green-700" : ""}`}>{textoEstoque(peca.estoque)}</dd>
            </div>
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-zinc-500">Preço</dt>
              <dd className="font-semibold text-lg">{preco ?? "Consulte no WhatsApp"}</dd>
            </div>
          </dl>

          {temWhatsApp() && (
          <a
            href={linkWhatsApp(mensagemPeca(peca, url))}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-[#1fa855] hover:bg-[#178a45] text-white font-semibold py-3.5 text-lg"
          >
            <IconeWhatsApp className="h-6 w-6" />
            Tenho interesse / Tirar dúvidas
          </a>
          )}

          {peca.descricao && (
            <section className="space-y-1">
              <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide">Descrição</h2>
              <p className="text-zinc-700 leading-relaxed whitespace-pre-line break-words">{peca.descricao}</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
