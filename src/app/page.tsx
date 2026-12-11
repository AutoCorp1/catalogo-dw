import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import IconeWhatsApp from "@/components/IconeWhatsApp";
import { createClient } from "@/lib/supabase/server";
import {
  POR_PAGINA,
  consultaPecas,
  formataPreco,
  fotoUrl,
  lerFiltros,
  linkWhatsApp,
  listarMarcas,
  mensagemPeca,
  temWhatsApp,
  textoEstoque,
  urlBase,
} from "@/lib/pecas";

export default async function Home(props: PageProps<"/">) {
  const sp = await props.searchParams;
  const filtros = lerFiltros(sp);
  const pagina = Math.max(1, Number(Array.isArray(sp.p) ? sp.p[0] : sp.p) || 1);
  const inicio = (pagina - 1) * POR_PAGINA;

  const supabase = await createClient();
  const [{ data: pecas, count, error }, marcas] = await Promise.all([
    consultaPecas(supabase, filtros, { contar: true }).range(inicio, inicio + POR_PAGINA - 1),
    listarMarcas(supabase),
  ]);

  const whats = temWhatsApp();
  const base = urlBase(await headers());
  const total = count ?? 0;
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));

  const linkPagina = (p: number) => {
    const params = new URLSearchParams();
    if (filtros.q) params.set("q", filtros.q);
    if (filtros.marca) params.set("marca", filtros.marca);
    if (filtros.disponivel) params.set("disponivel", "1");
    if (p > 1) params.set("p", String(p));
    const s = params.toString();
    return s ? `/?${s}` : "/";
  };

  const pdfParams = new URLSearchParams();
  if (filtros.q) pdfParams.set("q", filtros.q);
  if (filtros.marca) pdfParams.set("marca", filtros.marca);
  if (filtros.disponivel) pdfParams.set("disponivel", "1");

  return (
    <div className="space-y-6">
      <form method="get" className="bg-cartao rounded-xl border border-zinc-300 p-4 grid gap-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Buscar</span>
          <input
            type="search"
            name="q"
            defaultValue={filtros.q}
            placeholder="Peça, código ou modelo (ex.: porta azera)"
            className="rounded-md border border-zinc-300 px-3 py-2"
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Marca</span>
          <select name="marca" defaultValue={filtros.marca ?? ""} className="rounded-md border border-zinc-300 px-3 py-2">
            <option value="">Todas</option>
            {marcas.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm py-2">
          <input type="checkbox" name="disponivel" value="1" defaultChecked={filtros.disponivel} />
          Só com estoque
        </label>
        <button className="rounded-md bg-zinc-900 text-white px-4 py-2 text-sm font-medium hover:bg-zinc-700">
          Filtrar
        </button>
      </form>

      <div className="flex items-center justify-between text-sm text-zinc-600">
        <span>
          {total} {total === 1 ? "peça encontrada" : "peças encontradas"}
        </span>
        <a href={`/catalogo/pdf${pdfParams.size ? `?${pdfParams}` : ""}`} className="underline hover:text-zinc-900">
          PDF desta busca
        </a>
      </div>

      {error && <p className="text-red-700">Não foi possível carregar o catálogo agora. Tente de novo em instantes.</p>}

      <ul className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {(pecas ?? []).map((p) => (
          <li key={p.id} className="flex flex-col bg-cartao rounded-xl border border-zinc-300 overflow-hidden hover:shadow-md transition-shadow">
            <Link href={`/peca/${encodeURIComponent(p.codigo)}`} className="block flex-1">
              <div className="relative aspect-square bg-vazio">
                {p.fotos[0] ? (
                  <Image
                    src={fotoUrl(p.fotos[0], true)}
                    alt={p.nome}
                    fill
                    sizes="(max-width: 768px) 50vw, 25vw"
                    className="object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 grid place-items-center text-xs text-zinc-400">Sem foto</div>
                )}
              </div>
              <div className="p-3 space-y-1">
                <p className="font-medium leading-snug line-clamp-2">{p.nome}</p>
                <p className="text-xs text-zinc-500">
                  Cód. {p.codigo}
                  {p.marca ? ` · ${p.marca}` : ""}
                </p>
                {p.aplicacao && <p className="text-xs text-zinc-600 line-clamp-1">{p.aplicacao}</p>}
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 pt-1">
                  <span className="font-semibold">{formataPreco(p.preco) ?? "Consulte"}</span>
                  <span className={`text-xs ${p.estoque > 0 ? "text-green-700" : "text-zinc-500"}`}>
                    {textoEstoque(p.estoque)}
                  </span>
                </div>
              </div>
            </Link>
            {whats && (
              <a
                href={linkWhatsApp(mensagemPeca(p, `${base}/peca/${encodeURIComponent(p.codigo)}`))}
                target="_blank"
                rel="noopener noreferrer"
                className="mx-3 mb-3 flex items-center justify-center gap-1.5 rounded-md bg-[#1fa855] hover:bg-[#178a45] text-white text-sm font-medium px-2 py-2 text-center leading-tight"
              >
                <IconeWhatsApp className="h-4 w-4" />
                <span className="text-xs sm:text-sm">
                  Tenho interesse /<br />
                  Tirar dúvidas
                </span>
              </a>
            )}
          </li>
        ))}
      </ul>

      {!error && total === 0 && (
        <p className="text-center text-zinc-500 py-10">Nenhuma peça encontrada. Tente outra palavra ou limpe os filtros.</p>
      )}

      {paginas > 1 && (
        <nav className="flex items-center justify-center gap-3 text-sm">
          {pagina > 1 && (
            <Link href={linkPagina(pagina - 1)} className="rounded-md border px-3 py-1.5 bg-cartao">
              ← Anterior
            </Link>
          )}
          <span>
            Página {pagina} de {paginas}
          </span>
          {pagina < paginas && (
            <Link href={linkPagina(pagina + 1)} className="rounded-md border px-3 py-1.5 bg-cartao">
              Próxima →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
