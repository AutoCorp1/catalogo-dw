import { Document, Font, Image, Link, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { createClient, getMetadados, getUsuario } from "@/lib/supabase/server";
import {
  type Filtros,
  type Peca,
  formataPreco,
  fotoUrl,
  interpretarBusca,
  lerFiltros,
  listarValores,
  listarVeiculos,
  pesquisar,
  resumoAplicacoes,
  textoEstoque,
  type ContatoPdf,
  contatoPdf,
} from "@/lib/pecas";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Não quebrar palavras com hífen (o padrão é hifenização em inglês).
Font.registerHyphenationCallback((palavra) => [palavra]);

const COR = {
  marca: "#1c1c1c",
  acento: "#B60212",
  texto: "#18181b",
  apoio: "#52525b",
  suave: "#71717a",
  linha: "#e4e4e7",
};

const SEM_CATEGORIA = "Outras peças";
const ID_INDICE = "indice";
const idCategoria = (i: number) => `categoria-${i}`;

const s = StyleSheet.create({
  pagina: { paddingTop: 30, paddingBottom: 50, paddingHorizontal: 28, fontSize: 8.5, fontFamily: "Helvetica", color: COR.texto },
  topo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    borderBottomWidth: 3,
    borderBottomColor: COR.marca,
    paddingBottom: 8,
    marginBottom: 6,
  },
  marca: { fontSize: 16, fontFamily: "Helvetica-Bold", color: COR.marca },
  sub: { fontSize: 8, color: COR.apoio, marginTop: 2 },
  destaque: { fontSize: 9, fontFamily: "Helvetica-Bold", color: COR.marca },
  voltar: { fontSize: 8, color: COR.marca, marginTop: 3, textDecoration: "underline" },
  // Índice (primeira página)
  tituloIndice: { fontSize: 14, fontFamily: "Helvetica-Bold", color: COR.marca, marginTop: 14, marginBottom: 2 },
  subIndice: { fontSize: 8, color: COR.apoio, marginBottom: 10 },
  linhaIndice: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: COR.linha,
  },
  nomeIndice: { fontSize: 10, fontFamily: "Helvetica-Bold", color: COR.marca, textDecoration: "underline" },
  contagemIndice: { fontSize: 8.5, color: COR.apoio },
  // Seções
  secao: { marginTop: 12 },
  secaoTitulo: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: COR.marca,
    paddingBottom: 3,
    borderBottomWidth: 1,
    borderBottomColor: COR.marca,
  },
  cabecalho: {
    flexDirection: "row",
    paddingVertical: 3,
    borderBottomWidth: 0.5,
    borderBottomColor: COR.linha,
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: COR.apoio,
  },
  linha: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: COR.linha,
  },
  colFoto: { width: 40 },
  foto: { width: 32, height: 32, objectFit: "cover", borderRadius: 2, backgroundColor: "#f4f4f5" },
  colPeca: { width: 132, paddingRight: 6 },
  colFab: { width: 72, paddingRight: 6 },
  colAplic: { flex: 1, paddingRight: 6, color: COR.apoio, fontSize: 7.5 },
  colDisp: { width: 52, paddingRight: 4, fontSize: 7.5, color: COR.apoio },
  colPreco: { width: 62, textAlign: "right", fontFamily: "Helvetica-Bold" },
  nome: { fontFamily: "Helvetica-Bold", fontSize: 8.5 },
  detalhe: { fontSize: 7.5, color: COR.apoio, marginTop: 1 },
  rodape: {
    position: "absolute",
    bottom: 18,
    left: 28,
    right: 28,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: COR.suave,
  },
});

function descricaoFiltros(f: Filtros) {
  const veiculo = [f.montadora, f.modelo, f.ano].filter(Boolean).join(" ");
  const partes = [
    veiculo && `Veículo: ${veiculo}`,
    f.categoria && `Categoria: ${f.categoria}`,
    f.fabricante && `Fabricante: ${f.fabricante}`,
    f.q && `Busca: "${f.q}"`,
    f.disponivel && "Só com estoque",
  ].filter(Boolean);
  return partes.length ? partes.join(" · ") : "Todas as peças";
}

/** Agrupa por categoria, em ordem alfabética; peças sem categoria ficam por último. */
function agruparPorCategoria(pecas: Peca[]) {
  const mapa = new Map<string, Peca[]>();
  for (const p of pecas) {
    const nome = p.categoria?.trim() || SEM_CATEGORIA;
    mapa.set(nome, [...(mapa.get(nome) ?? []), p]);
  }
  return [...mapa.entries()]
    .sort(([a], [b]) => {
      if (a === SEM_CATEGORIA) return 1;
      if (b === SEM_CATEGORIA) return -1;
      return a.localeCompare(b, "pt-BR");
    })
    .map(([nome, itens]) => ({
      nome,
      itens: [...itens].sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR")),
    }));
}

const plural = (n: number) => (n === 1 ? "peça" : "peças");

function Topo({
  filtros,
  total,
  data,
  whats,
  origem,
}: {
  filtros: Filtros;
  total: number;
  data: string;
  whats: ContatoPdf | null;
  origem: string;
}) {
  return (
    <View style={s.topo} fixed>
      <View>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <Image src={`${origem}/logo-dw.png`} style={{ width: 36, height: 36, marginRight: 8 }} />
          <Text style={s.marca}>DW Autopeças</Text>
        </View>
        <Text style={s.sub}>
          Catálogo de peças · {descricaoFiltros(filtros)} · {total} {plural(total)}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        {whats ? (
          <Link src={whats.link} style={s.destaque}>
            WhatsApp {whats.texto}
          </Link>
        ) : null}
        <Text style={s.sub}>Atualizado em {data}</Text>
        <Link src={`#${ID_INDICE}`} style={{ textDecoration: "none" }}>
          <Text style={s.voltar}>Voltar ao índice</Text>
        </Link>
      </View>
    </View>
  );
}

function Rodape() {
  return (
    <View style={s.rodape} fixed>
      <View>
        <Text>Peças de reposição. Marcas citadas são apenas referência.</Text>
        <Text>Preços e estoque sujeitos a alteração. Confirme pelo WhatsApp.</Text>
      </View>
      <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
    </View>
  );
}

function Catalogo({ pecas, filtros, origem, whats }: { pecas: Peca[]; filtros: Filtros; origem: string; whats: ContatoPdf | null }) {
  const data = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const secoes = agruparPorCategoria(pecas);

  return (
    <Document title="Catálogo DW Autopeças" author="DW Autopeças">
      <Page size="A4" style={s.pagina}>
        <Topo filtros={filtros} total={pecas.length} data={data} whats={whats} origem={origem} />

        <View id={ID_INDICE}>
          <Text style={s.tituloIndice}>Índice</Text>
          <Text style={s.subIndice}>
            {secoes.length} {secoes.length === 1 ? "categoria" : "categorias"} · toque no nome para ir até a seção
          </Text>
          {secoes.map((secao, i) => (
            <View key={secao.nome} style={s.linhaIndice} wrap={false}>
              <Link src={`#${idCategoria(i)}`}>
                <Text style={s.nomeIndice}>{secao.nome}</Text>
              </Link>
              <Text style={s.contagemIndice}>
                {secao.itens.length} {plural(secao.itens.length)}
              </Text>
            </View>
          ))}
          {pecas.length === 0 && <Text style={{ marginTop: 20, color: COR.suave }}>Nenhuma peça encontrada com esses filtros.</Text>}
        </View>

        <Rodape />
      </Page>

      <Page size="A4" style={s.pagina}>
        <Topo filtros={filtros} total={pecas.length} data={data} whats={whats} origem={origem} />

        {secoes.map((secao, i) => (
          <View key={secao.nome} id={idCategoria(i)} style={s.secao}>
            <Text style={s.secaoTitulo} wrap={false}>
              {secao.nome} · {secao.itens.length} {plural(secao.itens.length)}
            </Text>
            <View style={s.cabecalho} wrap={false}>
              <View style={s.colFoto} />
              <Text style={s.colPeca}>Peça</Text>
              <Text style={s.colFab}>Fabricante</Text>
              <Text style={s.colAplic}>Aplicação</Text>
              <Text style={s.colDisp}>Disponibilidade</Text>
              <Text style={s.colPreco}>Preço</Text>
            </View>
            {secao.itens.map((p) => (
              <View key={p.id} style={s.linha} wrap={false}>
                <View style={s.colFoto}>
                  {p.fotos[0] ? (
                    // eslint-disable-next-line jsx-a11y/alt-text
                    <Image src={new URL(fotoUrl(p.fotos[0], true), origem).toString()} style={s.foto} />
                  ) : null}
                </View>
                <View style={s.colPeca}>
                  <Text style={s.nome}>{p.nome}</Text>
                  <Text style={s.detalhe}>Cód. {p.codigo}</Text>
                </View>
                <Text style={s.colFab}>{p.fabricante ?? "—"}</Text>
                <Text style={s.colAplic}>{p.aplicacoes.length ? resumoAplicacoes(p.aplicacoes, 4) : "—"}</Text>
                <Text style={s.colDisp}>{textoEstoque(p.estoque)}</Text>
                <Text style={s.colPreco}>{formataPreco(p.preco) ?? "Consulte"}</Text>
              </View>
            ))}
          </View>
        ))}

        <Rodape />
      </Page>
    </Document>
  );
}

export async function GET(request: Request) {
  // PDF é só para funcionários (contas do admin).
  if (!(await getUsuario())) {
    return Response.redirect(new URL("/admin/login", request.url), 303);
  }
  const url = new URL(request.url);
  const lidos = lerFiltros(Object.fromEntries(url.searchParams));

  const supabase = await createClient();
  const [categorias, fabricantes, veiculos] = await Promise.all([
    listarValores(supabase, "categoria"),
    listarValores(supabase, "fabricante"),
    listarVeiculos(supabase),
  ]);
  const { filtros } = interpretarBusca(lidos, {
    categorias,
    fabricantes,
    montadoras: veiculos.montadoras,
    modelosPorMontadora: veiculos.modelosPorMontadora,
  });
  const { pecas, erro } = await pesquisar(supabase, filtros, { limite: 1000 });
  if (erro) return new Response("Não foi possível gerar o catálogo agora.", { status: 500 });

  const pdf = await renderToBuffer(<Catalogo pecas={pecas} filtros={filtros} origem={url.origin} whats={contatoPdf(await getMetadados())} />);
  const nome = `catalogo-dw-autopecas-${new Date().toISOString().slice(0, 10)}.pdf`;

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${nome}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
