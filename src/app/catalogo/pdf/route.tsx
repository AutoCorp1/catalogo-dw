import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { type Filtros, type Peca, consultaPecas, formataPreco, fotoUrl, lerFiltros } from "@/lib/pecas";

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
  cardInterno: { flexDirection: "row", borderWidth: 1, borderColor: "#e4e4e7", borderRadius: 4, padding: 5, height: 86 },
  foto: { width: 74, height: 74, objectFit: "cover", borderRadius: 3, backgroundColor: "#f4f4f5" },
  semFoto: { width: 74, height: 74, borderRadius: 3, backgroundColor: "#f4f4f5", justifyContent: "center", alignItems: "center" },
  info: { flex: 1, marginLeft: 6, justifyContent: "space-between" },
  nome: { fontFamily: "Helvetica-Bold", fontSize: 8.5, maxLines: 2 },
  detalhe: { fontSize: 7.5, color: "#52525b", marginTop: 1, maxLines: 2 },
  preco: { fontFamily: "Helvetica-Bold", fontSize: 10 },
  rodape: { position: "absolute", bottom: 18, left: 28, right: 28, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: "#71717a" },
});

function descricaoFiltros(f: Filtros) {
  const partes = [f.marca && `Marca: ${f.marca}`, f.q && `Busca: "${f.q}"`, f.disponivel && "Só com estoque"].filter(Boolean);
  return partes.length ? partes.join(" · ") : "Todas as peças";
}

function whatsappFormatado() {
  const n = (process.env.NEXT_PUBLIC_WHATSAPP ?? "").replace(/\D/g, "");
  const m = n.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : n;
}

function Catalogo({ pecas, filtros }: { pecas: Peca[]; filtros: Filtros }) {
  const data = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const whats = whatsappFormatado();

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
                  <Image src={fotoUrl(p.fotos[0], true)} style={s.foto} />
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
                      {p.marca ? ` · ${p.marca}` : ""}
                    </Text>
                    {p.aplicacao ? <Text style={s.detalhe}>{p.aplicacao}</Text> : null}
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
  const url = new URL(request.url);
  const filtros = lerFiltros(Object.fromEntries(url.searchParams));

  const supabase = await createClient();
  const { data, error } = await consultaPecas(supabase, filtros).limit(1000);
  if (error) return new Response("Não foi possível gerar o catálogo agora.", { status: 500 });

  const pdf = await renderToBuffer(<Catalogo pecas={(data ?? []) as Peca[]} filtros={filtros} />);
  const nome = `catalogo-dw-autopecas-${new Date().toISOString().slice(0, 10)}.pdf`;

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${nome}"`,
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
    },
  });
}
