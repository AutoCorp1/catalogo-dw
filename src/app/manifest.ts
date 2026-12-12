import type { MetadataRoute } from "next";

/** Nome e ícone usados quando o site é instalado na tela inicial do celular. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DW Autopeças",
    short_name: "DW Peças",
    description: "Catálogo de peças da DW Autopeças",
    start_url: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#18181b",
    icons: [
      { src: "/icone-dw-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icone-dw-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icone-dw-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
