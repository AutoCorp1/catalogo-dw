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
  whatsappFormatado,
} from "@/lib/pecas";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Não quebrar palavras com hífen (o padrão é hifenização em inglês).
Font.registerHyphenationCallback((palavra) => [palavra]);

const s = StyleSheet.create({
  pagina: { paddingTop: 36, paddingBottom: 40, paddingHorizontal: 28, fontSize: 9, fontFamily: "Helvetica", color: "#18181b" },
  topo: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", borderBottomWidth: 2, borderBottomColor: "#18181b", paddingBottom: 8, marginBottom: 12 },
  titulo: { fontSize: 18, fontFamily: "Helvetica-Bold" },
  sub: { fontSize: 9, color: "#52525b", marginTop: 2 },
  grade: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -4 },
  card: { width: "33.333%", padding: 4 },
  cardInterno: { flexDirection: "row", borderWidth: 1, borderColor: "#e4e4e7", borderRadius: 4, padding: 5, height: 92 },
  foto: { width: 74, height: 74, objectFit: "cover", borderRadius: 3, backgroundColor: "#f4f4f5" },
  semFoto: { width: 74, height: 74, borderRadius: 3, backgroundColor: "#f4f4f5", justifyContent: "center", alignItems: "center" },
  info: { flex: 1, marginLeft: 6, justifyContent: "space-between" },
  nome: { fontFamily: "Helvetica-Bold", fontSize: 8.5, maxLines: 2 },
  detalhe: { fontSize: 7.5, color: "#52525b", marginTop: 1, maxLines: 2 },
  preco: { fontFamily: "Helvetica-Bold", fontSize: 10 },
  rodape: { position: "absolute", bottom: 18, left: 28, right: 28, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: "#71717a" },
});

function descricaoFiltros(f: Filtros) {
  const veiculo = [f.montadora, f.modelo, f.ano].filter(Boolean).join(" ");
  const partes = [
    veiculo && `Veículo: ${veiculo}`,
    f.categoria && `Categoria: ${f.categoria}`,
    f.fabricante && `Fabricante: ${f.fabricante}`, f.q && `Busca: "${f.q}"`, f.disponivel && "Só com estoque"].filter(Boolean);
  return partes.length ? partes.join(" · ") : "Todas as peças";
}

function Catalogo({ pecas, filtros, origem }: { pecas: Peca[]; filtros: Filtros; origem: string }) {
  const data = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const whats = temWhatsApp() ? [nomeContato(), whatsappFormatado()].filter(Boolean).join(" · ") : null;

  return (
    <Document title="Catálogo DW Autopeças" author="DW Autopeças">
      <Page size="A4" style={s.pagina}>
        <View style={s.topo} fixed>
          <View>
            <Text style={s.titulo}>DW Autopeças · Catálogo</Text>
            <Text style={s.sub}>
              {descricaoFiltros(filtros)} · {pecas.length} {pecas.length === 1 ? "peça" : "peças"}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            {whats ? <Text style={{ fontSize: 10, fontFamily: "Helvetica-Bold" }}>WhatsApp {whats}</Text> : null}
            <Text style={s.sub}>Atualizado em {data}</Text>
          </View>
        </View>

        <View style={s.grade}>
          {pecas.map((p) => (
            <View key={p.id} style={s.card} wrap={false}>
              <View style={s.cardInterno}>
                {p.fotos[0] ? (
                  // eslint-disable-next-line jsx-a11y/alt-text
                  <Image src={new URL(fotoUrl(p.fotos[0], true), origem).toString()} style={s.foto} />
                ) : (
                  <View style={s.semFoto}>
                    <Text style={{ fontSize: 7, color: "#a1a1aa" }}>Sem foto</Text>
                  </View>
                )}
                <View style={s.info}>
                  <View>
                    <Text style={s.nome}>{p.nome}</Text>
                    <Text style={s.detalhe}>
                      Cód. {p.codigo}
                      {p.fabricante ? ` · ${p.fabricante}` : ""}
                    </Text>
                    {p.aplicacoes.length ? <Text style={s.detalhe}>{resumoAplicacoes(p.aplicacoes, 3)}</Text> : null}
                  </View>
                  <Text style={s.preco}>{formataPreco(p.preco) ?? "Consulte"}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>

        {pecas.length === 0 && <Text style={{ marginTop: 20, color: "#71717a" }}>Nenhuma peça encontrada com esses filtros.</Text>}

        <View style={s.rodape} fixed>
          <Text>Preços e estoque sujeitos a alteração. Confirme pelo WhatsApp.</Text>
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
