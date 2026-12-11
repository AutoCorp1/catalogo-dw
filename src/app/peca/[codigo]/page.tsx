import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import Galeria from "@/components/Galeria";
import { createClient } from "@/lib/supabase/server";
import {
  type Peca,
  formataPreco,
  fotoUrl,
  linkWhatsApp,
  mensagemPeca,
  temWhatsApp,
  textoEstoque,
} from "@/lib/pecas";

const buscarPeca = cache(async (codigo: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("pecas")
    .select("id,nome,codigo,marca,aplicacao,preco,estoque,fotos,ativo")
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
    description: [peca.marca, peca.aplicacao].filter(Boolean).join(" · ") || undefined,
    openGraph: peca.fotos[0] ? { images: [fotoUrl(peca.fotos[0])] } : undefined,
  };
}

export default async function PaginaPeca(props: PageProps<"/peca/[codigo]">) {
  const { codigo } = await props.params;
  const peca = await buscarPeca(decodeURIComponent(codigo));
  if (!peca) notFound();

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const url = `${proto}://${host}/peca/${encodeURIComponent(peca.codigo)}`;
  const preco = formataPreco(peca.preco);

  return (
    <div className="space-y-4">
      <Link href="/" className="text-sm text-zinc-600 hover:text-zinc-900">
        ← Voltar ao catálogo
      </Link>
      <div className="grid gap-6 md:grid-cols-2">
        <Galeria fotos={peca.fotos.map((f) => fotoUrl(f))} alt={peca.nome} />

        <div className="space-y-4">
          <div>
            <h1 className="text-2xl font-bold leading-tight">{peca.nome}</h1>
            <p className="text-zinc-500 mt-1">Código {peca.codigo}</p>
          </div>

          <dl className="bg-white rounded-xl border border-zinc-200 divide-y divide-zinc-100 text-sm">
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
            <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
              <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.8h-.01a9.8 9.8 0 0 1-5-1.37l-.36-.21-3.72.97 1-3.63-.24-.37a9.8 9.8 0 0 1-1.5-5.2c0-5.42 4.41-9.83 9.84-9.83 2.63 0 5.1 1.03 6.96 2.88a9.78 9.78 0 0 1 2.88 6.96c0 5.42-4.41 9.83-9.84 9.83m8.37-18.2A11.76 11.76 0 0 0 12.05.13C5.5.13.17 5.46.17 12c0 2.1.55 4.13 1.59 5.93L.07 24l6.22-1.63a11.82 11.82 0 0 0 5.75 1.47h.01c6.55 0 11.88-5.33 11.88-11.88 0-3.17-1.24-6.16-3.48-8.4" />
            </svg>
            Chamar no WhatsApp
          </a>
          )}
        </div>
      </div>
    </div>
  );
}
