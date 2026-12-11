import type { Metadata } from "next";
import Link from "next/link";
import { Geist } from "next/font/google";
import IconeWhatsApp from "@/components/IconeWhatsApp";
import { getAdmin } from "@/lib/supabase/server";
import { MENSAGEM_GERAL, linkWhatsApp, nomeContato, temWhatsApp, whatsappFormatado } from "@/lib/pecas";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Catálogo de Peças | DW Autopeças", template: "%s | DW Autopeças" },
  description: "Catálogo de peças da DW Autopeças. Busque pela peça, código ou modelo e chame no WhatsApp.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // PDF do catálogo só aparece para funcionários logados.
  const funcionario = await getAdmin();

  return (
    <html lang="pt-BR" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-fundo text-zinc-900">
        <header className="bg-zinc-900 text-white">
          <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between gap-4">
            <Link href="/" className="font-bold text-lg tracking-tight">
              DW Autopeças <span className="font-normal text-zinc-400">· Catálogo</span>
            </Link>
            <div className="flex items-center gap-2">
              {temWhatsApp() && (
                <a
                  href={linkWhatsApp(MENSAGEM_GERAL)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm rounded-md bg-[#1fa855] hover:bg-[#178a45] px-3 py-1.5 font-medium"
                  title="Falar no WhatsApp"
                >
                  <IconeWhatsApp className="h-4 w-4" />
                  <span className="whitespace-nowrap">
                    {nomeContato() && <span className="font-semibold">{nomeContato()}</span>}
                    <span className={nomeContato() ? "hidden sm:inline" : ""}>
                      {nomeContato() ? " · " : ""}
                      {whatsappFormatado()}
                    </span>
                  </span>
                </a>
              )}
              {funcionario && (
                <a
                  href="/catalogo/pdf"
                  className="text-sm rounded-md border border-zinc-600 px-3 py-1.5 hover:bg-zinc-800"
                >
                  PDF
                </a>
              )}
            </div>
          </div>
        </header>
        <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
        <footer className="text-center text-xs text-zinc-500 py-6">DW Autopeças</footer>
      </body>
    </html>
  );
}
