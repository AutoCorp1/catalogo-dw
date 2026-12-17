import Image from "next/image";
import IconeWhatsApp from "@/components/IconeWhatsApp";
import SoPublico from "@/components/SoPublico";
import { LOJA } from "@/lib/loja";
import { MENSAGEM_GERAL, linkWhatsApp, temWhatsApp } from "@/lib/pecas";

const titulo = "text-xs font-bold uppercase tracking-wide text-white";
const link = "hover:text-white underline-offset-2 hover:underline";

/** Rodapé com os dados da loja e o mapa. Dentro do /admin fica só a linha final. */
export default function Rodape() {
  return (
    <footer className="mt-8 bg-cartao text-sm text-zinc-400">
      <div className="filete-prata h-0.5" />
      <SoPublico>
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr]">
          <div className="space-y-3">
            <Image src="/logo-dw-preta.jpg" alt="DW Autopeças" width={600} height={243} className="w-44 h-auto mix-blend-screen" />
            <p>{LOJA.chamada}</p>
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              <li>
                <a href={LOJA.instagram} target="_blank" rel="noopener noreferrer" className={link}>
                  Instagram
                </a>
              </li>
              <li>
                <a href={LOJA.mercadoLivre} target="_blank" rel="noopener noreferrer" className={link}>
                  Mercado Livre
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className={titulo}>Onde estamos</h2>
              <address className="not-italic">
                {LOJA.rua}
                <br />
                {LOJA.cidade}
              </address>
            </div>
            <div className="space-y-1">
              <h2 className={titulo}>Horário</h2>
              <ul>
                {LOJA.horarios.map((h) => (
                  <li key={h.dias} className="flex justify-between gap-4 max-w-56">
                    <span>{h.dias}</span>
                    <span className="text-zinc-200">{h.hora}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <h2 className={titulo}>Contato</h2>
              <p>
                <a href={`tel:+55${LOJA.telefone.replace(/\D/g, "")}`} className={link}>
                  {LOJA.telefone}
                </a>
              </p>
              {temWhatsApp() && (
                <a
                  href={linkWhatsApp(MENSAGEM_GERAL)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-md bg-[#1fa855] px-3 py-2 font-medium text-white hover:bg-[#178a45]"
                >
                  <IconeWhatsApp className="h-4 w-4" />
                  Chamar no WhatsApp
                </a>
              )}
            </div>
          </div>

          <div className="space-y-2 sm:col-span-2 lg:col-span-1">
            <iframe
              src={LOJA.mapaEmbutido}
              title="Mapa com a localização da DW Autopeças"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-64 w-full rounded-xl border border-zinc-800"
            />
            <a
              href={LOJA.rotas}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-md border border-marca-escura py-2 text-center font-medium text-white hover:bg-marca-escura/30"
            >
              Como chegar
            </a>
          </div>
        </div>
      </SoPublico>

      <p className="border-t border-zinc-800 px-4 pt-4 pb-24 sm:pb-6 text-center text-xs">
        DW Autopeças ·{" "}
        {/* A licença AGPL exige oferecer o código a quem usa o site. */}
        <a href="https://github.com/AutoCorp1/catalogo-dw" target="_blank" rel="noopener noreferrer" className={`underline ${link}`}>
          Código-fonte (AGPL-3.0)
        </a>
      </p>
    </footer>
  );
}
