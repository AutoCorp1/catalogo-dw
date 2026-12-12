import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Geist } from "next/font/google";
import BotaoPdf from "@/components/BotaoPdf";
import IconeWhatsApp from "@/components/IconeWhatsApp";
import SoPublico from "@/components/SoPublico";
import { getUsuario } from "@/lib/supabase/server";
import { sair } from "./admin/actions";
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
  // Funcionários logados veem PDF (e o admin, se for admin). O público vê só "Entrar".
  const usuario = await getUsuario();

  return (
    <html lang="pt-BR" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-fundo text-zinc-900">
        <header className="bg-zinc-900 text-white">
          <div className="mx-auto max-w-6xl px-4 py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/logo-dw.png"
                alt="DW Autopeças"
                width={40}
                height={40}
                className="h-10 w-10 rounded bg-white object-contain"
              />
              <span className="leading-tight">
                <span className="block font-bold text-base tracking-tight">DW Autopeças</span>
                <span className="block text-xs text-zinc-400">Catálogo de peças</span>
              </span>
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              {usuario ? (
                <>
                  <BotaoPdf href="/catalogo/pdf" className={botaoTopo}>
                    PDF
                  </BotaoPdf>
                  <BotaoPdf href="/catalogo/fotos/pdf" className={botaoTopo}>
                    Fotos
                  </BotaoPdf>
                  {usuario.papel === "admin" && (
                    <>
                      <Link
                        href="/admin/pecas/nova"
                        className="text-sm rounded-md bg-white text-zinc-900 font-semibold px-3 py-1.5 hover:bg-zinc-200"
                      >
                        + Cadastrar peça
                      </Link>
                      <Link href="/admin" className={botaoTopo}>
                        Admin
                      </Link>
                    </>
                  )}
                  <Link href="/conta" className={botaoTopo}>
                    Meu contato
                  </Link>
                  <form action={sair}>
                    <button className={botaoTopo}>Sair</button>
                  </form>
                </>
              ) : (
                <Link href="/admin/login" className={botaoTopo}>
                  Entrar
                </Link>
              )}
            </div>
          </div>
        </header>
        <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
        {temWhatsApp() && !usuario && (
          <SoPublico>
            <a
              href={linkWhatsApp(MENSAGEM_GERAL)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Falar no WhatsApp${nomeContato() ? ` com ${nomeContato()}` : ""}`}
              title={`Falar no WhatsApp · ${whatsappFormatado()}`}
              className="fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-[#1fa855] text-white shadow-lg hover:bg-[#178a45]"
            >
              <IconeWhatsApp className="h-7 w-7" />
            </a>
          </SoPublico>
        )}
        <footer className="text-center text-xs text-zinc-500 py-6">DW Autopeças</footer>
      </body>
    </html>
  );
}

const botaoTopo = "text-sm rounded-md border border-zinc-600 px-3 py-1.5 hover:bg-zinc-800";
