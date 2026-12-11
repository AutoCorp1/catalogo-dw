import type { Metadata } from "next";
import Link from "next/link";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Catálogo de Peças | DW Autopeças", template: "%s | DW Autopeças" },
  description: "Catálogo de peças da DW Autopeças. Busque pela peça, código ou modelo e chame no WhatsApp.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-zinc-50 text-zinc-900">
        <header className="bg-zinc-900 text-white">
          <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between gap-4">
            <Link href="/" className="font-bold text-lg tracking-tight">
              DW Autopeças <span className="font-normal text-zinc-400">· Catálogo</span>
            </Link>
            <a
              href="/catalogo/pdf"
              className="text-sm rounded-md border border-zinc-600 px-3 py-1.5 hover:bg-zinc-800"
            >
              Baixar PDF
            </a>
          </div>
        </header>
        <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
        <footer className="text-center text-xs text-zinc-500 py-6">DW Autopeças</footer>
      </body>
    </html>
  );
}
