import { Image } from "@react-pdf/renderer";

// Visual dos PDFs: grafite, vermelho e prata, com a logo em marca d'água.
export const COR = {
  fundo: "#2b2d31",
  cartao: "#36383e",
  linha: "#4a4d54",
  texto: "#f4f5f7",
  apoio: "#c3c7ce",
  suave: "#9aa0aa",
  prata: "#b9bec6",
  vermelho: "#b60212",
  vermelhoClaro: "#ff6b73",
};

/** Logo sem fundo (public/logo-dw-marca.png). */
export const logoPdf = (origem: string) => `${origem}/logo-dw-marca.png`;

/** Fica atrás do conteúdo: tem que ser o primeiro item da página. */
export function MarcaDagua({ origem }: { origem: string }) {
  return (
    // eslint-disable-next-line jsx-a11y/alt-text
    <Image fixed src={logoPdf(origem)} style={{ position: "absolute", left: 57, top: 323, width: 481, height: 195, opacity: 0.1 }} />
  );
}

/** Botão do WhatsApp no topo. */
export const estiloContato = {
  fontSize: 9,
  fontFamily: "Helvetica-Bold",
  color: "#ffffff",
  backgroundColor: COR.vermelho,
  textDecoration: "none",
  borderRadius: 11,
  paddingVertical: 5,
  paddingHorizontal: 10,
} as const;
