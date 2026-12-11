import type { SupabaseClient } from "@supabase/supabase-js";

export const BUCKET = "pecas-fotos";
export const POR_PAGINA = 24;

export type Peca = {
  id: string;
  nome: string;
  codigo: string;
  marca: string | null;
  aplicacao: string | null;
  preco: number | null;
  estoque: number;
  fotos: string[];
  ativo: boolean;
};

export type Filtros = {
  q?: string;
  marca?: string;
  disponivel?: boolean;
};

const COLUNAS = "id,nome,codigo,marca,aplicacao,preco,estoque,fotos,ativo";

/** Minúsculas e sem acento, igual à coluna `busca` do banco. */
export function normaliza(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** Lê os filtros da URL (?q=&marca=&disponivel=1). */
export function lerFiltros(sp: Record<string, string | string[] | undefined>): Filtros {
  const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  return {
    q: um(sp.q),
    marca: um(sp.marca),
    disponivel: um(sp.disponivel) === "1",
  };
}

/** Monta a consulta de peças com busca e filtros. */
export function consultaPecas(supabase: SupabaseClient, f: Filtros, opcoes?: { contar?: boolean }) {
  let query = supabase
    .from("pecas")
    .select(COLUNAS, opcoes?.contar ? { count: "exact" } : undefined)
    .eq("ativo", true);

  // Cada palavra precisa aparecer em algum campo (nome, código, marca ou aplicação).
  for (const palavra of normaliza(f.q ?? "").split(/\s+/).filter(Boolean).slice(0, 6)) {
    const seguro = palavra.replace(/[%_\\]/g, (c) => `\\${c}`);
    query = query.ilike("busca", `%${seguro}%`);
  }
  if (f.marca) query = query.eq("marca", f.marca);
  if (f.disponivel) query = query.gt("estoque", 0);

  return query.order("nome").order("codigo");
}

export async function listarMarcas(supabase: SupabaseClient) {
  const { data } = await supabase.from("pecas").select("marca").eq("ativo", true).not("marca", "is", null);
  return [...new Set((data ?? []).map((r) => r.marca as string))].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** URL pública da foto. `thumb` usa a versão pequena gerada no envio. */
export function fotoUrl(caminho: string, thumb = false) {
  const p = thumb ? caminho.replace(/^fotos\//, "thumbs/") : caminho;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${p}`;
}

export function formataPreco(preco: number | null) {
  if (preco == null) return null;
  return preco.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** O botão só aparece quando NEXT_PUBLIC_WHATSAPP está configurado. */
export function temWhatsApp() {
  return (process.env.NEXT_PUBLIC_WHATSAPP ?? "").replace(/\D/g, "").length >= 10;
}

export function linkWhatsApp(mensagem: string) {
  const numero = (process.env.NEXT_PUBLIC_WHATSAPP ?? "").replace(/\D/g, "");
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
}

export function mensagemPeca(p: Pick<Peca, "nome" | "codigo">, url: string) {
  return `Olá! Tenho interesse na peça ${p.nome} (cód. ${p.codigo}). ${url}`;
}

export function textoEstoque(estoque: number) {
  if (estoque <= 0) return "Sob consulta";
  return estoque === 1 ? "1 unidade" : `${estoque} unidades`;
}
