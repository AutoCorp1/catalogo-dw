import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import BotaoPdf from "@/components/BotaoPdf";
import FiltroVeiculo from "@/components/FiltroVeiculo";
import IconeWhatsApp from "@/components/IconeWhatsApp";
import { createClient, getAdmin, getUsuario } from "@/lib/supabase/server";
import {
  type Filtros,
  POR_PAGINA,
  type PecaAchada,
  buscarParecidas,
  filtrosAtivos,
  formataPreco,
  fotoUrl,
  interpretarBusca,
  lerFiltros,
  linkWhatsApp,
  listarCategorias,
  listarValores,
  listarVeiculos,
  mensagemPeca,
  paramsFiltros,
  pesquisar,
  temWhatsApp,
  textoEstoque,
  urlBase,
} from "@/lib/pecas";

export default async function Home(props: PageProps<"/">) {
  const sp = await props.searchParams;
  const pagina = Math.max(1, Number(Array.isArray(sp.p) ? sp.p[0] : sp.p) || 1);

  const supabase = await createClient();
  const [categorias, fabricantes, veiculos] = await Promise.all([
    listarCategorias(supabase),
    listarValores(supabase, "fabricante"),
    listarVeiculos(supabase),
  ]);

  // Palavras conhecidas digitadas na busca viram filtro (etiqueta) e a URL é reescrita.
  const lidos = lerFiltros(sp);
  const { filtros, mudou } = interpretarBusca(lidos, {
    categorias,
    fabricantes,
    montadoras: veiculos.montadoras,
    modelosPorMontadora: veiculos.modelosPorMontadora,
  });
  if (mudou) {
    const s = paramsFiltros(filtros).toString();
    redirect(s ? `/?${s}` : "/");
  }

  const { pecas, total, erro: error } = await pesquisar(supabase, filtros, {
    limite: POR_PAGINA,
    pular: (pagina - 1) * POR_PAGINA,
  });
  // Nada encontrado: avisa e procura as mais parecidas.
  const parecidas = !error && total === 0 && pagina === 1 ? await buscarParecidas(supabase, filtros) : null;

  const linkSem = (campo: keyof Filtros) => {
    const s = paramsFiltros({ ...filtros, [campo]: campo === "disponivel" ? false : undefined }).toString();
    return s ? `/?${s}` : "/";
  };
  const etiquetas = [
    ...(filtros.q ? [{ campo: "q" as keyof Filtros, rotulo: `“${filtros.q}”` }] : []),
    ...filtrosAtivos(filtros).reverse(),
  ];
  const admin = await getAdmin();
  const funcionario = await getUsuario();
  // Botão de WhatsApp no cartão só para o público; funcionário vê "Ver detalhes".
  const whats = temWhatsApp() && !funcionario;
  const base = urlBase(await headers());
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
        {funcionario && (
          <BotaoPdf href={`/catalogo/pdf${pdfParams.size ? `?${pdfParams}` : ""}`} className="underline hover:text-zinc-900">
            PDF desta busca
          </BotaoPdf>
        )}
      </div>

      {etiquetas.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-zinc-600">Filtrando por:</span>
          {etiquetas.map((e) => (
            <Link
              key={e.campo}
              href={linkSem(e.campo)}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-400 bg-campo px-3 py-1 hover:bg-vazio"
              title="Tirar este filtro"
            >
              {e.rotulo} <span aria-hidden className="text-zinc-500">✕</span>
              <span className="sr-only">tirar filtro</span>
            </Link>
          ))}
          <Link href="/" className="text-zinc-600 underline hover:text-zinc-900">
            Limpar tudo
          </Link>
        </div>
      )}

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
                {`Nada combina com: ${parecidas.ignorados.join(" + ")}. Veja abaixo as mais parecidas.`}{" "}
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

function Cartao({ p, whats, base, admin }: { p: PecaAchada; whats: boolean; base: string; admin: boolean }) {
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
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  p.estoque > 0 ? "bg-green-100 text-green-800" : "bg-vazio text-zinc-600"
                }`}
              >
                {textoEstoque(p.estoque)}
              </span>
            </div>
            {p.faltando.length > 0 && (
              <p className="text-[11px] text-zinc-500 italic">Não menciona: {p.faltando.join(", ")}</p>
            )}
          </div>
        </Link>
        {whats && (
          <a
            href={linkWhatsApp(mensagemPeca(p, `${base}/peca/${encodeURIComponent(p.codigo)}`))}
            target="_blank"
            rel="noopener noreferrer"
            className="mx-3 mb-3 flex items-center justify-center gap-1.5 rounded-md bg-[#1fa855] hover:bg-[#178a45] text-white text-xs font-medium px-2 py-1.5 text-center"
          >
            <IconeWhatsApp className="h-3.5 w-3.5" />
            <span>Tenho interesse</span>
          </a>
        )}
        {!whats && (
          <Link
            href={`/peca/${encodeURIComponent(p.codigo)}`}
            className="mx-3 mb-3 rounded-md border border-zinc-400 py-2 text-center text-xs sm:text-sm font-medium text-zinc-800 hover:bg-vazio"
          >
            Ver detalhes
          </Link>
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
