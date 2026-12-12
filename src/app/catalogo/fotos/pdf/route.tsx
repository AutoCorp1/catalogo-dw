import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { createClient, getUsuario } from "@/lib/supabase/server";
import {
  type Peca,
  fotoUrl,
  interpretarBusca,
  lerFiltros,
  listarValores,
  listarVeiculos,
  nomeContato,
  pesquisar,
  temWhatsApp,
  whatsappFormatado,
} from "@/lib/pecas";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Não quebrar palavras com hífen (o padrão é hifenização em inglês).
Font.registerHyphenationCallback((palavra) => [palavra]);

const COR = {
  marca: "#0f172a",
  acento: "#b45309",
  apoio: "#52525b",
  suave: "#71717a",
  linha: "#e4e4e7",
};

const s = StyleSheet.create({
  pagina: { paddingTop: 30, paddingBottom: 40, paddingHorizontal: 28, fontFamily: "Helvetica", color: "#18181b" },
  topo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    borderBottomWidth: 3,
    borderBottomColor: COR.marca,
    paddingBottom: 8,
    marginBottom: 12,
  },
  marca: { fontSize: 16, fontFamily: "Helvetica-Bold", color: COR.marca },
  sub: { fontSize: 8, color: COR.apoio, marginTop: 2 },
  destaque: { fontSize: 9, fontFamily: "Helvetica-Bold", color: COR.acento },
  grade: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -5 },
  card: { width: "25%", padding: 5 },
  caixa: { borderWidth: 0.5, borderColor: COR.linha, borderRadius: 4, padding: 4, alignItems: "center" },
  foto: { width: "100%", height: 110, objectFit: "contain" },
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

/** Ordena por categoria (sem categoria por último) e depois pelo nome. */
function ordenar(pecas: Peca[]) {
  return [...pecas].sort((a, b) => {
    const ca = a.categoria?.trim() ?? "";
    const cb = b.categoria?.trim() ?? "";
    if (ca !== cb) {
      if (!ca) return 1;
      if (!cb) return -1;
      return ca.localeCompare(cb, "pt-BR");
    }
    return a.nome.localeCompare(b.nome, "pt-BR");
  });
}

function Fotos({ pecas, origem }: { pecas: Peca[]; origem: string }) {
  const data = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const whats = temWhatsApp() ? [nomeContato(), whatsappFormatado()].filter(Boolean).join(" · ") : null;

  return (
    <Document title="Fotos das peças · DW Autopeças" author="DW Autopeças">
      <Page size="A4" style={s.pagina}>
        <View style={s.topo} fixed>
          <View>
            <Text style={s.marca}>DW Autopeças</Text>
            <Text style={s.sub}>
              Fotos das peças · {pecas.length} {pecas.length === 1 ? "peça" : "peças"} · {data}
            </Text>
          </View>
          {whats ? <Text style={s.destaque}>WhatsApp {whats}</Text> : null}
        </View>

        <View style={s.grade}>
          {pecas.map((p) => (
            <View key={p.id} style={s.card} wrap={false}>
              <View style={s.caixa}>
                {/* eslint-disable-next-line jsx-a11y/alt-text */}
                <Image src={new URL(fotoUrl(p.fotos[0], true), origem).toString()} style={s.foto} />
                <Text style={s.nome}>{p.nome}</Text>
              </View>
            </View>
          ))}
        </View>

        {pecas.length === 0 && <Text style={{ marginTop: 20, color: COR.suave }}>Nenhuma peça com foto com esses filtros.</Text>}

        <View style={s.rodape} fixed>
          <Text>Consulte preço e disponibilidade pelo WhatsApp.</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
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
  const comFoto = ordenar(pecas.filter((p) => p.fotos.length > 0));
  const pdf = await renderToBuffer(<Fotos pecas={comFoto} origem={url.origin} />);
  const nome = `fotos-dw-autopecas-${new Date().toISOString().slice(0, 10)}.pdf`;

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${nome}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
