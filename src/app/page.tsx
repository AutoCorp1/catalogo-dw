import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import BotaoPdf from "@/components/BotaoPdf";
import FaixaRolavel from "@/components/FaixaRolavel";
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
  const select = "rounded-md border border-zinc-800 px-3 py-2 w-full min-w-0";

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-zinc-800 bg-[radial-gradient(ellipse_at_top,#2a0503,#000_70%)] px-4 py-4 sm:px-5 sm:py-8 text-center">
        <Image src="/logo-dw-preta.jpg" alt="" width={600} height={243} priority className="mx-auto w-36 sm:w-80 mix-blend-screen" />
        <h1 className="mt-2 sm:mt-4 text-lg sm:text-2xl font-black italic uppercase tracking-tight">
          Peças para <span className="text-marca">seu carro</span>
        </h1>
        <div className="filete-prata mx-auto mt-2 sm:mt-3 h-1 w-32 rounded-full" />
        <form action="/" className="mx-auto mt-4 sm:mt-6 flex max-w-xl gap-2">
          {Array.from(paramsFiltros({ ...filtros, q: undefined }), ([nome, valor]) => (
            <input key={nome} type="hidden" name={nome} value={valor} />
          ))}
          <input
            key={filtros.q ?? ""}
            type="search"
            name="q"
            aria-label="Buscar peça"
            defaultValue={filtros.q}
            placeholder="Peça, código, modelo ou ano"
            className="min-w-0 flex-1 rounded-lg border border-zinc-700 px-4 py-3 focus:border-marca focus:outline-none"
          />
          <button className="btn-marca rounded-lg px-5 font-bold uppercase italic">Buscar</button>
        </form>
      </section>

      <FaixaRolavel rotulo="Categorias" selecionado={filtros.categoria}>
        {[undefined, ...categorias].map((c) => {
          const params = paramsFiltros({ ...filtros, categoria: c }).toString();
          const ativa = filtros.categoria === c;
          return (
            <Link
              key={c ?? ""}
              href={params ? `/?${params}` : "/"}
              aria-current={ativa ? "true" : undefined}
              className={`rounded-full border px-4 py-1.5 ${ativa ? "border-marca-escura bg-marca-escura/20 text-white font-semibold" : "border-zinc-700 bg-cartao hover:border-marca-escura"}`}
            >
              {c ?? "Todas"}
            </Link>
          );
        })}
      </FaixaRolavel>

      <form key={paramsFiltros(filtros).toString()} method="get" className="bg-cartao rounded-xl border border-zinc-800 p-4 grid gap-3 grid-cols-2 lg:grid-cols-4 lg:items-end">
        {filtros.q && <input type="hidden" name="q" value={filtros.q} />}
        {filtros.categoria && <input type="hidden" name="categoria" value={filtros.categoria} />}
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
            <button className="flex-1 rounded-md border border-marca-escura text-white px-4 py-2 text-sm font-medium hover:bg-marca-escura/30">
              Filtrar
            </button>
            {pdfParams.size > 0 && (
              <Link href="/" className="rounded-md border border-zinc-700 px-3 py-2 text-sm hover:bg-vazio">
                Limpar
              </Link>
            )}
          </div>
        </div>
      </form>

      <div className="flex items-center justify-between text-sm text-zinc-400">
        <span>
          {total} {total === 1 ? "peça encontrada" : "peças encontradas"}
        </span>
        {funcionario && (
          <BotaoPdf href={`/catalogo/pdf${pdfParams.size ? `?${pdfParams}` : ""}`} className="underline hover:text-white">
            PDF desta busca
          </BotaoPdf>
        )}
      </div>

      {etiquetas.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-zinc-400">Filtrando por:</span>
          {etiquetas.map((e) => (
            <Link
              key={e.campo}
              href={linkSem(e.campo)}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-campo px-3 py-1 hover:bg-vazio"
              title="Tirar este filtro"
            >
              {e.rotulo} <span aria-hidden className="text-zinc-400">✕</span>
              <span className="sr-only">tirar filtro</span>
            </Link>
          ))}
          <Link href="/" className="text-zinc-400 underline hover:text-white">
            Limpar tudo
          </Link>
        </div>
      )}

      {error && <p className="text-red-400">Não foi possível carregar o catálogo agora. Tente de novo em instantes.</p>}

      {pecas.length > 0 && (
        <ul className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {pecas.map((p) => (
            <Cartao key={p.id} p={p} whats={whats} base={base} admin={!!admin} />
          ))}
        </ul>
      )}

      {!error && total === 0 && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-800 bg-amber-950/40 px-4 py-3 text-sm text-amber-200">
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
              <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wide">Mais parecidas</h2>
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
      <li className="flex flex-col bg-cartao rounded-xl border border-zinc-800 overflow-hidden hover:border-marca transition-colors">
        <Link href={`/peca/${encodeURIComponent(p.codigo)}`} className="block flex-1">
          <div className="relative aspect-square bg-white">
            {p.fotos[0] ? (
              <Image
                src={fotoUrl(p.fotos[0], true)}
                alt={p.nome}
                fill
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-contain"
              />
            ) : (
              <div className="absolute inset-0 grid place-items-center text-xs text-zinc-400">Sem foto</div>
            )}
          </div>
          <div className="filete-prata h-0.5" />
          <div className="p-3 space-y-1">
            {p.categoria && (
              <p className="text-[11px] uppercase tracking-wide text-marca font-semibold">{p.categoria}</p>
            )}
            <p className="font-medium leading-snug line-clamp-2">{p.nome}</p>
            <p className="text-xs text-zinc-400">
              Cód. {p.codigo}
              {p.fabricante ? ` · ${p.fabricante}` : ""}
            </p>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 pt-1">
              <span className="text-lg font-black">{formataPreco(p.preco) ?? "Consulte"}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  p.estoque > 0 ? "bg-green-950 text-green-400" : "bg-vazio text-zinc-400"
                }`}
              >
                {textoEstoque(p.estoque)}
              </span>
            </div>
            {p.faltando.length > 0 && (
              <p className="text-[11px] text-zinc-400 italic">Não menciona: {p.faltando.join(", ")}</p>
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
            className="mx-3 mb-3 rounded-md border border-marca-escura py-2 text-center text-xs sm:text-sm font-bold text-white hover:bg-marca-escura/30"
          >
            Ver detalhes
          </Link>
        )}
        {admin && (
          <Link
            href={`/admin/pecas/${p.id}`}
            className="mx-3 mb-3 -mt-1 rounded-md border border-zinc-700 py-1.5 text-center text-xs font-medium text-zinc-300 hover:bg-vazio"
          >
            ✎ Editar
          </Link>
        )}
      </li>
  );
}
