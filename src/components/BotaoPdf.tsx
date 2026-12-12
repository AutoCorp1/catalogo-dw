"use client";

import { useRef, useState } from "react";

type Estado = { fase: "fechado" | "gerando" | "erro" } | { fase: "pronto"; arquivo: File; podeCompartilhar: boolean; abrirEm: string };

/**
 * Botão que gera o PDF e mostra "Salvar" e "Compartilhar" no próprio site
 * (o leitor de PDF do celular não oferece um botão claro para isso).
 */
export default function BotaoPdf({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [estado, setEstado] = useState<Estado>({ fase: "fechado" });
  const pedido = useRef<AbortController | null>(null);

  async function abrir() {
    pedido.current?.abort();
    const controle = new AbortController();
    pedido.current = controle;
    setEstado({ fase: "gerando" });
    try {
      const resposta = await fetch(href, { signal: controle.signal });
      // Sessão vencida redireciona para o login e devolve HTML, não PDF.
      if (!resposta.ok || !resposta.headers.get("content-type")?.includes("application/pdf")) throw new Error();
      const nome = resposta.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "catalogo.pdf";
      const arquivo = new File([await resposta.blob()], nome, { type: "application/pdf" });
      if (controle.signal.aborted) return;
      // Endereço único: alguns celulares reaproveitam o PDF antigo do mesmo link.
      const abrirEm = `${href}${href.includes("?") ? "&" : "?"}v=${Date.now()}`;
      setEstado({ fase: "pronto", arquivo, abrirEm, podeCompartilhar: navigator.canShare?.({ files: [arquivo] }) ?? false });
    } catch {
      if (!controle.signal.aborted) setEstado({ fase: "erro" });
    }
  }

  function fechar() {
    pedido.current?.abort();
    setEstado({ fase: "fechado" });
  }

  function salvar(arquivo: File) {
    const url = URL.createObjectURL(arquivo);
    const link = document.createElement("a");
    link.href = url;
    link.download = arquivo.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  async function compartilhar(arquivo: File) {
    try {
      await navigator.share({ files: [arquivo] });
    } catch {
      // usuário fechou a janela de compartilhar
    }
  }

  const acao = "block w-full rounded-md px-4 py-3 text-center text-base font-medium";

  return (
    <>
      <button type="button" onClick={abrir} className={className}>
        {children}
      </button>
      {estado.fase !== "fechado" && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-cartao w-full max-w-sm space-y-3 rounded-xl border border-zinc-300 p-5 text-left text-zinc-900 shadow-xl">
            {estado.fase === "gerando" && <p className="text-base">Gerando o PDF… pode levar alguns segundos.</p>}
            {estado.fase === "erro" && (
              <p className="text-base text-red-700">Não foi possível gerar o PDF. Entre de novo e tente outra vez.</p>
            )}
            {estado.fase === "pronto" && (
              <>
                <p className="text-base font-semibold">PDF pronto</p>
                <button type="button" onClick={() => salvar(estado.arquivo)} className={`${acao} bg-zinc-900 text-white`}>
                  Salvar no aparelho
                </button>
                {estado.podeCompartilhar && (
                  <button type="button" onClick={() => compartilhar(estado.arquivo)} className={`${acao} bg-[#1fa855] text-white`}>
                    Compartilhar (WhatsApp)
                  </button>
                )}
                <a href={estado.abrirEm} className={`${acao} border border-zinc-300`}>
                  Só abrir
                </a>
              </>
            )}
            <button type="button" onClick={fechar} className="block w-full py-2 text-center text-sm text-zinc-600 underline">
              Fechar
            </button>
          </div>
        </div>
      )}
    </>
  );
}
