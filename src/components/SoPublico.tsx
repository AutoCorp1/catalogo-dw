"use client";

import { usePathname } from "next/navigation";

/** Mostra o conteúdo só nas páginas públicas (some dentro do /admin). */
export default function SoPublico({ children }: { children: React.ReactNode }) {
  const caminho = usePathname();
  if (caminho.startsWith("/admin")) return null;
  return <>{children}</>;
}
