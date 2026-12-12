import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { createClient, getUsuario } from "@/lib/supabase/server";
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
  nomeContato,
  resumoAplicacoes,
  temWhatsApp,
  textoEstoque,
  whatsappFormatado,
} from "@/lib/pecas";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Não quebrar palavras com hífen (o padrão é hifenização em inglês).
Font.registerHyphenationCallback((palavra) => [palavra]);

const COR = {
  marca: "#0f172a",
  acento: "#b45309",
  texto: "#18181b",
  apoio: "#52525b",
  suave: "#71717a",
  linha: "#e4e4e7",
};

const SEM_CATEGORIA = "Outras peças";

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
  destaque: { fontSize: 9, fontFamily: "Helvetica-Bold", color: COR.acento },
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

function Catalogo({ pecas, filtros, origem }: { pecas: Peca[]; filtros: Filtros; origem: string }) {
  const data = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const whats = temWhatsApp() ? [nomeContato(), whatsappFormatado()].filter(Boolean).join(" · ") : null;
  const secoes = agruparPorCategoria(pecas);

  return (
    <Document title="Catálogo DW Autopeças" author="DW Autopeças">
      <Page size="A4" style={s.pagina}>
        <View style={s.topo} fixed>
          <View>
            <Text style={s.marca}>DW Autopeças</Text>
            <Text style={s.sub}>
              Catálogo de peças · {descricaoFiltros(filtros)} · {pecas.length} {pecas.length === 1 ? "peça" : "peças"}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            {whats ? <Text style={s.destaque}>WhatsApp {whats}</Text> : null}
            <Text style={s.sub}>Atualizado em {data}</Text>
          </View>
        </View>

        {secoes.map((secao) => (
          <View key={secao.nome} style={s.secao}>
            <Text style={s.secaoTitulo} wrap={false}>
              {secao.nome} · {secao.itens.length} {secao.itens.length === 1 ? "peça" : "peças"}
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

        {pecas.length === 0 && <Text style={{ marginTop: 20, color: COR.suave }}>Nenhuma peça encontrada com esses filtros.</Text>}

        <View style={s.rodape} fixed>
          <View>
            <Text>Peças de reposição. Marcas citadas são apenas referência.</Text>
            <Text>Preços e estoque sujeitos a alteração. Confirme pelo WhatsApp.</Text>
          </View>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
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

  const pdf = await renderToBuffer(<Catalogo pecas={pecas} filtros={filtros} origem={url.origin} />);
  const nome = `catalogo-dw-autopecas-${new Date().toISOString().slice(0, 10)}.pdf`;

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${nome}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
