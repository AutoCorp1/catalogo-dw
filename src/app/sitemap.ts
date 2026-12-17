import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { urlBase } from "@/lib/pecas";
import { createClient } from "@/lib/supabase/server";

/** Mapa do site para o Google: a página inicial e cada peça do catálogo. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = urlBase(await headers());
  const supabase = await createClient(); // lê cookies: o mapa é montado a cada pedido
  const { data } = await supabase.from("pecas").select("codigo").eq("ativo", true).order("codigo").limit(5000);

  return [
    { url: `${base}/` },
    ...(data ?? []).map((p) => ({ url: `${base}/peca/${encodeURIComponent(p.codigo)}` })),
  ];
}
