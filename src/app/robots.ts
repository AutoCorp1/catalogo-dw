import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { urlBase } from "@/lib/pecas";

export default async function robots(): Promise<MetadataRoute.Robots> {
  return {
    // Áreas de funcionários ficam fora da busca.
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/conta", "/catalogo"] },
    sitemap: `${urlBase(await headers())}/sitemap.xml`,
  };
}
