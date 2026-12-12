import { Document, Font, Image, Link, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { createClient, getMetadados, getUsuario } from "@/lib/supabase/server";
import {
  type Peca,
  fotoUrl,
  interpretarBusca,
  lerFiltros,
  listarValores,
  listarVeiculos,
  pesquisar,
  type ContatoPdf,
  contatoPdf,
} from "@/lib/pecas";
import { COR, MarcaDagua, estiloContato, logoPdf } from "@/lib/pdfTema";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Não quebrar palavras com hífen (o padrão é hifenização em inglês).
Font.registerHyphenationCallback((palavra) => [palavra]);

const SEM_CATEGORIA = "Outras peças";
const ID_INDICE = "indice";
const idCategoria = (i: number) => `categoria-${i}`;
const plural = (n: number) => (n === 1 ? "peça" : "peças");

const s = StyleSheet.create({
  pagina: { paddingTop: 30, paddingBottom: 40, paddingHorizontal: 28, fontFamily: "Helvetica", color: COR.texto, backgroundColor: COR.fundo },
  topo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    borderBottomWidth: 3,
    borderBottomColor: COR.prata,
    paddingBottom: 8,
    marginBottom: 12,
  },
  sub: { fontSize: 8, color: COR.apoio, marginTop: 2 },
  destaque: estiloContato,
  voltar: { fontSize: 8, color: COR.texto, marginTop: 5, textDecoration: "underline" },
  // Índice (primeira página)
  tituloIndice: { fontSize: 14, fontFamily: "Helvetica-Bold", color: COR.texto, marginTop: 14, marginBottom: 2 },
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
  nomeIndice: { fontSize: 10, fontFamily: "Helvetica-Bold", color: COR.texto, textDecoration: "underline" },
  contagemIndice: { fontSize: 8.5, color: COR.apoio },
  // Seções
  secao: { marginTop: 10 },
  secaoTitulo: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: COR.vermelhoClaro,
    paddingBottom: 3,
    borderBottomWidth: 1,
    borderBottomColor: COR.prata,
    marginBottom: 6,
  },
  grade: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -5 },
  card: { width: "25%", padding: 5 },
  caixa: { borderWidth: 0.5, borderColor: COR.linha, borderRadius: 4, padding: 4, alignItems: "center", backgroundColor: COR.cartao },
  foto: { width: "100%", height: 110, objectFit: "contain", backgroundColor: "#ffffff" },
  nome: { fontFamily: "Helvetica-Bold", fontSize: 8, textAlign: "center", marginTop: 4, maxLines: 2 },
  rodape: {
    position: "absolute",
    bottom: 16,
    left: 28,
    right: 28,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: COR.suave,
  },
});

/** Agrupa por categoria (em ordem alfabética; sem categoria por último), peças por nome. */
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

function Topo({ total, data, whats, origem }: { total: number; data: string; whats: ContatoPdf | null; origem: string }) {
  return (
    <View style={s.topo} fixed>
      <View>
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <Image src={logoPdf(origem)} style={{ width: 104, height: 42, marginBottom: 2 }} />
        <Text style={s.sub}>
          Fotos das peças · {total} {plural(total)} · {data}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        {whats ? (
          <Link src={whats.link} style={s.destaque}>
            WhatsApp {whats.texto}
          </Link>
        ) : null}
        <Link src={`#${ID_INDICE}`} style={{ textDecoration: "none" }}>
          <Text style={s.voltar}>Voltar ao índice</Text>
        </Link>
      </View>
    </View>
  );
}

function Cartao({ p, origem }: { p: Peca; origem: string }) {
  return (
    <View style={s.card} wrap={false}>
      <View style={s.caixa}>
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <Image src={new URL(fotoUrl(p.fotos[0], true), origem).toString()} style={s.foto} />
        <Text style={s.nome}>{p.nome}</Text>
      </View>
    </View>
  );
}

function Rodape() {
  return (
    <View style={s.rodape} fixed>
      <Text>Consulte preço e disponibilidade pelo WhatsApp.</Text>
      <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
    </View>
  );
}

function Fotos({ pecas, origem, whats }: { pecas: Peca[]; origem: string; whats: ContatoPdf | null }) {
  const data = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const secoes = agruparPorCategoria(pecas);

  return (
    <Document title="Fotos das peças · DW Autopeças" author="DW Autopeças">
      <Page size="A4" style={s.pagina}>
        <MarcaDagua origem={origem} />
        <Topo total={pecas.length} data={data} whats={whats} origem={origem} />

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
          {pecas.length === 0 && <Text style={{ marginTop: 20, color: COR.suave }}>Nenhuma peça com foto com esses filtros.</Text>}
        </View>

        <Rodape />
      </Page>

      <Page size="A4" style={s.pagina}>
        <MarcaDagua origem={origem} />
        <Topo total={pecas.length} data={data} whats={whats} origem={origem} />

        {secoes.map((secao, i) => (
          <View key={secao.nome} id={idCategoria(i)} style={s.secao}>
            {/* título e primeira fileira andam juntos, para o título não ficar sozinho no fim da página */}
            <View wrap={false}>
              <Text style={s.secaoTitulo}>
                {secao.nome} · {secao.itens.length} {plural(secao.itens.length)}
              </Text>
              <View style={s.grade}>
                {secao.itens.slice(0, 4).map((p) => (
                  <Cartao key={p.id} p={p} origem={origem} />
                ))}
              </View>
            </View>
            <View style={s.grade}>
              {secao.itens.slice(4).map((p) => (
                <Cartao key={p.id} p={p} origem={origem} />
              ))}
            </View>
          </View>
        ))}

        <Rodape />
      </Page>
    </Document>
  );
}

export async function GET(request: Request) {
  // Só funcionários logados (o proxy também barra esta rota).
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

  // Só peças com foto: sem foto não há o que mostrar neste catálogo.
  const comFoto = pecas.filter((p) => p.fotos.length > 0);
  const pdf = await renderToBuffer(<Fotos pecas={comFoto} origem={url.origin} whats={contatoPdf(await getMetadados())} />);
  const nome = `fotos-dw-autopecas-${new Date().toISOString().slice(0, 10)}.pdf`;

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${nome}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
