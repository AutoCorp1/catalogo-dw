import Image from "next/image";
import Link from "next/link";
import { formataPreco, fotoUrl, lerFiltros, listarCategorias, pesquisar } from "@/lib/pecas";
import { createClient } from "@/lib/supabase/server";

// Página de teste do visual escuro. Não está ligada a nenhum menu do site.
export const metadata = { title: "Teste de tema", robots: { index: false, follow: false } };

const vermelho = "bg-gradient-to-b from-[#ff2a1f] to-[#b00000] text-white";
const prata = "bg-gradient-to-r from-[#f4f5f7] via-[#8d9299] to-[#f4f5f7]";

export default async function TesteTema() {
  const supabase = await createClient();
  const [categorias, { pecas }] = await Promise.all([
    listarCategorias(supabase),
    pesquisar(supabase, lerFiltros({}), { limite: 8 }),
  ]);

  return (
    <div className="space-y-8 text-zinc-100">
      <style>{`body { background: #000; }`}</style>

      <section className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-[radial-gradient(ellipse_at_top,#2a0503,#000_70%)] px-5 py-8 text-center">
        <Image src="/logo-dw-preta.jpg" alt="DW Autopeças" width={600} height={243} priority className="mx-auto w-full max-w-xs mix-blend-screen" />
        <h1 className="mt-4 text-2xl font-black italic uppercase tracking-tight">
          Peças para <span className="text-[#ff2a1f]">seu carro</span>
        </h1>
        <div className={`mx-auto mt-3 h-1 w-32 rounded-full ${prata}`} />
        <form action="/" className="mx-auto mt-6 flex max-w-xl gap-2">
          <input
            name="q"
            type="search"
            aria-label="Buscar peça"
            placeholder="Peça, código ou modelo"
            className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-[#101012]! px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-[#ff2a1f] focus:outline-none"
          />
          <button className={`rounded-lg px-5 font-bold uppercase italic ${vermelho}`}>Buscar</button>
        </form>
      </section>

      <nav aria-label="Categorias" className="flex flex-wrap gap-2">
        {categorias.map((c) => (
          <Link
            key={c}
            href={`/?categoria=${encodeURIComponent(c)}`}
            className="rounded-full border border-zinc-700 bg-[#101012] px-4 py-1.5 text-sm hover:border-[#ff2a1f] hover:text-white"
          >
            {c}
          </Link>
        ))}
      </nav>

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {pecas.map((p) => (
          <li key={p.id} className="flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#0f0f11] hover:border-[#ff2a1f]">
            <div className="relative aspect-square bg-white">
              {p.fotos[0] ? (
                <Image src={fotoUrl(p.fotos[0], true)} alt={p.nome} fill sizes="(min-width: 768px) 25vw, 50vw" className="object-contain" />
              ) : (
                <span className="grid h-full place-items-center text-sm text-zinc-500">Sem foto</span>
              )}
            </div>
            <div className={`h-0.5 ${prata}`} />
            <div className="flex flex-1 flex-col gap-1 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#ff5a4f]">{p.categoria}</p>
              <p className="font-semibold leading-snug">{p.nome}</p>
              <p className="text-xs text-zinc-500">Cód. {p.codigo}</p>
              <p className="mt-auto pt-2 text-lg font-black">{formataPreco(p.preco) ?? "Consulte"}</p>
              <Link href={`/peca/${encodeURIComponent(p.codigo)}`} className={`rounded-md py-2 text-center text-sm font-bold ${vermelho}`}>
                Ver detalhes
              </Link>
            </div>
          </li>
        ))}
      </ul>

      <section className="rounded-xl border border-zinc-800 p-4">
        <h2 className="mb-3 text-sm font-semibold text-zinc-400">Cores usadas</h2>
        <ul className="flex flex-wrap gap-4 text-xs">
          {[
            ["Preto", "#000000"],
            ["Grafite", "#0f0f11"],
            ["Vermelho", "#ff2a1f"],
            ["Vermelho escuro", "#b00000"],
            ["Prata", "#8d9299"],
            ["Branco", "#f4f5f7"],
          ].map(([nome, cor]) => (
            <li key={cor} className="flex items-center gap-2">
              <span className="h-8 w-8 rounded border border-zinc-600" style={{ background: cor }} />
              <span>
                {nome}
                <br />
                <span className="text-zinc-500">{cor}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
