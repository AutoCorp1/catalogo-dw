import type { SupabaseClient } from "@supabase/supabase-js";

export const BUCKET = "pecas-fotos";
export const POR_PAGINA = 24;

export type Peca = {
  id: string;
  nome: string;
  codigo: string;
  categoria: string | null;
  marca: string | null;
  aplicacao: string | null;
  descricao: string | null;
  preco: number | null;
  estoque: number;
  fotos: string[];
  ativo: boolean;
};

export type Filtros = {
  q?: string;
  categoria?: string;
  marca?: string;
  disponivel?: boolean;
};

export const COLUNAS = "id,nome,codigo,categoria,marca,aplicacao,descricao,preco,estoque,fotos,ativo";

/** Minúsculas e sem acento, igual à coluna `busca` do banco. */
export function normaliza(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Lê os filtros da URL (?q=&categoria=&marca=&disponivel=1). */
export function lerFiltros(sp: Record<string, string | string[] | undefined>): Filtros {
  const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  return {
    q: um(sp.q),
    categoria: um(sp.categoria),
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

  // Cada palavra precisa aparecer em algum campo (nome, código, categoria, marca, aplicação ou descrição).
  for (const palavra of normaliza(f.q ?? "").split(/\s+/).filter(Boolean).slice(0, 6)) {
    const seguro = palavra.replace(/[%_\\]/g, (c) => `\\${c}`);
    query = query.ilike("busca", `%${seguro}%`);
  }
  if (f.categoria) query = query.eq("categoria", f.categoria);
  if (f.marca) query = query.eq("marca", f.marca);
  if (f.disponivel) query = query.gt("estoque", 0);

  return query.order("nome").order("codigo");
}

/** Valores já usados numa coluna (para os filtros e as sugestões do admin). */
export async function listarValores(
  supabase: SupabaseClient,
  coluna: "marca" | "categoria",
  opcoes?: { incluirOcultas?: boolean },
) {
  let query = supabase.from("pecas").select(coluna).not(coluna, "is", null);
  if (!opcoes?.incluirOcultas) query = query.eq("ativo", true);
  const { data } = await query;
  const valores = (data ?? []).map((r) => (r as Record<string, string>)[coluna]);
  return [...new Set(valores)].sort((a, b) => a.localeCompare(b, "pt-BR"));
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

/** Nome de quem atende no WhatsApp (ex.: "Rafael"). Opcional. */
export function nomeContato() {
  return (process.env.NEXT_PUBLIC_WHATSAPP_NOME ?? "").trim() || null;
}

/** (64) 99949-9576 a partir de 5564999499576. */
export function whatsappFormatado() {
  const n = (process.env.NEXT_PUBLIC_WHATSAPP ?? "").replace(/\D/g, "");
  const m = n.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : n;
}

export const MENSAGEM_GERAL = "Olá! Vim pelo catálogo de peças da DW Autopeças.";

/** Endereço do site a partir dos cabeçalhos da requisição. */
export function urlBase(h: Headers) {
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

export function mensagemPeca(p: Pick<Peca, "nome" | "codigo">, url: string) {
  return `Olá! Tenho interesse / uma dúvida sobre a peça ${p.nome} (cód. ${p.codigo}). ${url}`;
}

export function textoEstoque(estoque: number) {
  if (estoque <= 0) return "Sob consulta";
  return estoque === 1 ? "1 unidade" : `${estoque} unidades`;
}
