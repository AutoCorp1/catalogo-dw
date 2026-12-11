import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import FiltroVeiculo from "@/components/FiltroVeiculo";
import IconeWhatsApp from "@/components/IconeWhatsApp";
import { createClient, getAdmin } from "@/lib/supabase/server";
import {
  POR_PAGINA,
  type Peca,
  arrumaPeca,
  buscarParecidas,
  consultaPecas,
  formataPreco,
  fotoUrl,
  lerFiltros,
  linkWhatsApp,
  listarValores,
  listarVeiculos,
  mensagemPeca,
  paramsFiltros,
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
  const [{ data, count, error }, categorias, fabricantes, veiculos] = await Promise.all([
    consultaPecas(supabase, filtros, { contar: true }).range(inicio, inicio + POR_PAGINA - 1),
    listarValores(supabase, "categoria"),
    listarValores(supabase, "fabricante"),
    listarVeiculos(supabase),
  ]);
  const pecas = ((data ?? []) as unknown as Peca[]).map(arrumaPeca);
  // Nada encontrado: procura as mais parecidas.
  const parecidas = !error && (count ?? 0) === 0 ? await buscarParecidas(supabase, filtros) : null;

  const whats = temWhatsApp();
  const admin = await getAdmin();
  const base = urlBase(await headers());
  const total = count ?? 0;
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));

  const linkPagina = (p: number) => {
    const params = paramsFiltros(filtros);
    if (p > 1) params.set("p", String(p));
    const s = params.toString();
    return s ? `/?${s}` : "/";
  };

  const pdfParams = paramsFiltros(filtros);
  const select = "rounded-md border border-zinc-300 px-3 py-2 w-full min-w-0";

  return (
    <div className="space-y-6">
      <form method="get" className="bg-cartao rounded-xl border border-zinc-300 p-4 grid gap-3 grid-cols-2 lg:grid-cols-4 lg:items-end">
        <label className="grid gap-1 text-sm col-span-2">
          <span className="font-medium">Buscar</span>
          <input
            type="search"
            name="q"
            defaultValue={filtros.q}
            placeholder="Peça, código, modelo ou ano (ex.: cabeçote onix 2016)"
            className="rounded-md border border-zinc-300 px-3 py-2"
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Categoria</span>
          <select name="categoria" defaultValue={filtros.categoria ?? ""} className={select}>
            <option value="">Todas</option>
            {categorias.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Fabricante</span>
          <select name="fabricante" defaultValue={filtros.fabricante ?? ""} className={select}>
            <option value="">Todos</option>
            {fabricantes.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <FiltroVeiculo
          montadoras={veiculos.montadoras}
          modelosPorMontadora={veiculos.modelosPorMontadora}
          montadora={filtros.montadora}
          modelo={filtros.modelo}
          ano={filtros.ano}
        />
        <div className="flex flex-col gap-2 lg:gap-1">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="disponivel" value="1" defaultChecked={filtros.disponivel} />
            Só com estoque
          </label>
          <div className="flex gap-2">
            <button className="flex-1 rounded-md bg-zinc-900 text-white px-4 py-2 text-sm font-medium hover:bg-zinc-700">
              Filtrar
            </button>
            {pdfParams.size > 0 && (
              <Link href="/" className="rounded-md border border-zinc-400 px-3 py-2 text-sm hover:bg-vazio">
                Limpar
              </Link>
            )}
          </div>
        </div>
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

      {pecas.length > 0 && (
        <ul className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {pecas.map((p) => (
            <Cartao key={p.id} p={p} whats={whats} base={base} admin={!!admin} />
          ))}
        </ul>
      )}

      {!error && total === 0 && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <p className="font-medium">Não encontramos peças com essas informações.</p>
            {parecidas ? (
              <p>
                {parecidas.aproximada
                  ? "Veja abaixo as mais parecidas com o que foi digitado."
                  : `Veja abaixo o que encontramos sem: ${parecidas.ignorados.join(", ")}.`}{" "}
                Se não for nenhuma delas, chame no WhatsApp que a gente procura para você.
              </p>
            ) : (
              <p>Tente outra palavra, limpe os filtros ou chame no WhatsApp que a gente procura para você.</p>
            )}
          </div>
          {parecidas && (
            <>
              <h2 className="text-sm font-semibold text-zinc-600 uppercase tracking-wide">Mais parecidas</h2>
              <ul className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {parecidas.pecas.map((p) => (
                  <Cartao key={p.id} p={p} whats={whats} base={base} admin={!!admin} />
                ))}
              </ul>
            </>
          )}
        </div>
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

function Cartao({ p, whats, base, admin }: { p: Peca; whats: boolean; base: string; admin: boolean }) {
  return (
      <li className="flex flex-col bg-cartao rounded-xl border border-zinc-300 overflow-hidden hover:shadow-md transition-shadow">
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
            {p.categoria && (
              <p className="text-[11px] uppercase tracking-wide text-zinc-500 font-medium">{p.categoria}</p>
            )}
            <p className="font-medium leading-snug line-clamp-2">{p.nome}</p>
            <p className="text-xs text-zinc-500">
              Cód. {p.codigo}
              {p.fabricante ? ` · ${p.fabricante}` : ""}
            </p>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 pt-1">
              <span className="font-semibold">{formataPreco(p.preco) ?? "Consulte"}</span>
              <span className={`text-xs ${p.estoque > 0 ? "text-green-700" : "text-zinc-500"}`}>
                {textoEstoque(p.estoque)}
              </span>
            </div>
          </div>
        </Link>
        <Link
          href={`/peca/${encodeURIComponent(p.codigo)}`}
          className="mx-3 mb-2 rounded-md border border-zinc-400 py-2 text-center text-xs sm:text-sm font-medium text-zinc-800 hover:bg-vazio"
        >
          Ver mais informações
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
        {admin && (
          <Link
            href={`/admin/pecas/${p.id}`}
            className="mx-3 mb-3 -mt-1 rounded-md border border-zinc-400 py-1.5 text-center text-xs font-medium text-zinc-700 hover:bg-vazio"
          >
            ✎ Editar
          </Link>
        )}
      </li>
  );
}
