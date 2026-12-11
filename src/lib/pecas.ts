import type { SupabaseClient } from "@supabase/supabase-js";

export const BUCKET = "pecas-fotos";
export const POR_PAGINA = 24;
export const MAX_APLICACOES = 30;

/** Um veículo em que a peça serve. Anos vazios = sem limite. */
export type Aplicacao = {
  montadora: string;
  modelo: string;
  ano_de: number | null;
  ano_ate: number | null;
  motor: string | null;
  ordem?: number;
};

export type Peca = {
  id: string;
  nome: string;
  codigo: string;
  categoria: string | null;
  fabricante: string | null;
  descricao: string | null;
  preco: number | null;
  estoque: number;
  fotos: string[];
  ativo: boolean;
  aplicacoes: Aplicacao[];
};

export type Filtros = {
  q?: string;
  categoria?: string;
  fabricante?: string;
  montadora?: string;
  modelo?: string;
  ano?: number;
  disponivel?: boolean;
};

export const COLUNAS =
  "id,nome,codigo,categoria,fabricante,descricao,preco,estoque,fotos,ativo,aplicacoes(montadora,modelo,ano_de,ano_ate,motor,ordem)";

/** Minúsculas e sem acento, igual à coluna `busca` do banco. */
export function normaliza(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

const ANO_MIN = 1950;
const ANO_MAX = 2100;

export function anoValido(v: unknown): number | null {
  const n = Number(String(v ?? "").trim());
  return Number.isInteger(n) && n >= ANO_MIN && n <= ANO_MAX ? n : null;
}

/** Lê os filtros da URL (?q=&categoria=&fabricante=&montadora=&modelo=&ano=&disponivel=1). */
export function lerFiltros(sp: Record<string, string | string[] | undefined>): Filtros {
  const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  return {
    q: um(sp.q),
    categoria: um(sp.categoria),
    fabricante: um(sp.fabricante),
    montadora: um(sp.montadora),
    modelo: um(sp.modelo),
    ano: anoValido(um(sp.ano)) ?? undefined,
    disponivel: um(sp.disponivel) === "1",
  };
}

/** Parâmetros de URL dos filtros ativos (para paginação e PDF). */
export function paramsFiltros(f: Filtros) {
  const params = new URLSearchParams();
  if (f.q) params.set("q", f.q);
  if (f.categoria) params.set("categoria", f.categoria);
  if (f.fabricante) params.set("fabricante", f.fabricante);
  if (f.montadora) params.set("montadora", f.montadora);
  if (f.modelo) params.set("modelo", f.modelo);
  if (f.ano) params.set("ano", String(f.ano));
  if (f.disponivel) params.set("disponivel", "1");
  return params;
}

/** Monta a consulta de peças com busca e filtros. */
export function consultaPecas(supabase: SupabaseClient, f: Filtros, opcoes?: { contar?: boolean }) {
  // Um ano escrito na busca ("onix 2016") vira filtro de ano.
  const palavras = normaliza(f.q ?? "").split(/\s+/).filter(Boolean).slice(0, 6);
  let ano = f.ano;
  const texto = palavras.filter((p) => {
    if (!ano && /^\d{4}$/.test(p) && anoValido(p)) {
      ano = Number(p);
      return false;
    }
    return true;
  });

  // `f` (aplicacoes!inner) só serve para filtrar: montadora, modelo e ano valem para a MESMA aplicação.
  const filtraVeiculo = Boolean(f.montadora || f.modelo || ano);
  const colunas = filtraVeiculo ? `${COLUNAS},f:aplicacoes!inner()` : COLUNAS;

  let query = supabase
    .from("pecas")
    .select(colunas, opcoes?.contar ? { count: "exact" } : undefined)
    .eq("ativo", true);

  // Cada palavra precisa aparecer em algum campo (nome, código, categoria, fabricante, descrição ou aplicações).
  for (const palavra of texto) {
    const seguro = palavra.replace(/[%_\\]/g, (c) => `\\${c}`);
    query = query.ilike("busca", `%${seguro}%`);
  }
  if (f.categoria) query = query.eq("categoria", f.categoria);
  if (f.fabricante) query = query.eq("fabricante", f.fabricante);
  if (f.montadora) query = query.eq("f.montadora", f.montadora);
  if (f.modelo) query = query.eq("f.modelo", f.modelo);
  if (ano) {
    query = query.or(`and(or(ano_de.is.null,ano_de.lte.${ano}),or(ano_ate.is.null,ano_ate.gte.${ano}))`, {
      referencedTable: "f",
    });
  }
  if (f.disponivel) query = query.gt("estoque", 0);

  return query.order("nome").order("codigo");
}

/** Ajusta o que vem do banco: aplicações em ordem. */
export function arrumaPeca<T extends { aplicacoes?: Aplicacao[] | null }>(p: T): T & { aplicacoes: Aplicacao[] } {
  const aplicacoes = [...(p.aplicacoes ?? [])].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
  return { ...p, aplicacoes };
}

/** Valores já usados numa coluna (para os filtros e as sugestões do admin). */
export async function listarValores(
  supabase: SupabaseClient,
  coluna: "fabricante" | "categoria",
  opcoes?: { incluirOcultas?: boolean },
) {
  let query = supabase.from("pecas").select(coluna).not(coluna, "is", null);
  if (!opcoes?.incluirOcultas) query = query.eq("ativo", true);
  const { data } = await query;
  const valores = (data ?? []).map((r) => (r as Record<string, string>)[coluna]);
  return [...new Set(valores)].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/**
 * Montadoras e modelos cadastrados. No site só conta peça ativa
 * (com `incluirOcultas` o admin vê tudo, para as sugestões).
 */
export async function listarVeiculos(supabase: SupabaseClient, opcoes?: { incluirOcultas?: boolean }) {
  const { data } = opcoes?.incluirOcultas
    ? await supabase.from("aplicacoes").select("montadora,modelo,motor")
    : await supabase.from("aplicacoes").select("montadora,modelo,motor,pecas!inner(ativo)").eq("pecas.ativo", true);
  const linhas = (data ?? []) as { montadora: string; modelo: string; motor: string | null }[];
  const ordena = (a: string, b: string) => a.localeCompare(b, "pt-BR");
  const montadoras = [...new Set(linhas.map((l) => l.montadora))].sort(ordena);
  const modelosPorMontadora: Record<string, string[]> = {};
  for (const m of montadoras) {
    modelosPorMontadora[m] = [...new Set(linhas.filter((l) => l.montadora === m).map((l) => l.modelo))].sort(ordena);
  }
  const motores = [...new Set(linhas.map((l) => l.motor).filter((m): m is string => !!m))].sort(ordena);
  return { montadoras, modelosPorMontadora, motores };
}

export function textoAnos(a: Pick<Aplicacao, "ano_de" | "ano_ate">) {
  if (a.ano_de && a.ano_ate) return a.ano_de === a.ano_ate ? `${a.ano_de}` : `${a.ano_de}–${a.ano_ate}`;
  if (a.ano_de) return `${a.ano_de} em diante`;
  if (a.ano_ate) return `até ${a.ano_ate}`;
  return "";
}

/** "Onix 1.0 12V 2013–2019" (sem a montadora). */
export function textoAplicacao(a: Aplicacao) {
  return [a.modelo, a.motor, textoAnos(a)].filter(Boolean).join(" ");
}

/** Resumo curto para cartões: "Onix 2013–2019, Prisma +2". */
export function resumoAplicacoes(aplicacoes: Aplicacao[], max = 2) {
  if (!aplicacoes.length) return "";
  const primeiros = aplicacoes.slice(0, max).map(textoAplicacao).join(", ");
  const resto = aplicacoes.length - max;
  return resto > 0 ? `${primeiros} +${resto}` : primeiros;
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

/** "Chevrolet Onix 1.0 2000–2023". */
export function linhaAplicacao(a: Aplicacao) {
  return [a.montadora, a.modelo, a.motor, textoAnos(a)].filter(Boolean).join(" ");
}

/**
 * Parte automática da descrição, montada a partir das aplicações
 * (muda sozinha quando as aplicações são editadas).
 */
export function textoAplicacoesDescricao(aplicacoes: Aplicacao[]) {
  const validas = aplicacoes.filter((a) => a.montadora.trim() && a.modelo.trim());
  if (!validas.length) return "";
  return ["Aplicação:", ...validas.map(linhaAplicacao)].join("\n");
}

/** Anos para escolher em lista, do mais novo para o mais antigo. */
export function listaAnos() {
  const ultimo = new Date().getFullYear() + 1;
  return Array.from({ length: ultimo - 1970 + 1 }, (_, i) => ultimo - i);
}

/** Montadoras sempre disponíveis na lista do cadastro (as já cadastradas entram junto). */
export const MONTADORAS_COMUNS = [
  "Audi", "BMW", "BYD", "Caoa Chery", "Chery", "Chevrolet", "Citroën", "Dodge", "Fiat", "Ford",
  "Honda", "Hyundai", "JAC", "Jeep", "Kia", "Land Rover", "Mercedes-Benz", "Mitsubishi", "Nissan",
  "Peugeot", "Ram", "Renault", "Subaru", "Suzuki", "Toyota", "Troller", "Volkswagen", "Volvo",
];

const ehAno = (p: string) => /^\d{4}$/.test(p) && anoValido(p) != null;

/**
 * Quando a busca não acha nada: tenta de novo tirando um filtro por vez
 * (ano → só com estoque → fabricante → modelo → montadora → categoria).
 * Se ainda não achar e houver texto, faz busca aproximada (tolera erro de digitação).
 */
export async function buscarParecidas(
  supabase: SupabaseClient,
  f: Filtros,
  limite = 8,
): Promise<{ pecas: Peca[]; ignorados: string[]; aproximada: boolean } | null> {
  const palavras = (f.q ?? "").split(/\s+/).filter(Boolean);
  const anoNoTexto = palavras.find(ehAno);
  const ano = f.ano ?? (anoNoTexto ? Number(anoNoTexto) : undefined);

  const passos: { rotulo: string; tira: (x: Filtros) => Filtros }[] = [];
  if (ano) {
    passos.push({
      rotulo: `ano ${ano}`,
      tira: (x) => ({ ...x, ano: undefined, q: palavras.filter((p) => !ehAno(p)).join(" ") || undefined }),
    });
  }
  if (f.disponivel) passos.push({ rotulo: "só com estoque", tira: (x) => ({ ...x, disponivel: false }) });
  if (f.fabricante) passos.push({ rotulo: `fabricante ${f.fabricante}`, tira: (x) => ({ ...x, fabricante: undefined }) });
  if (f.modelo) passos.push({ rotulo: `modelo ${f.modelo}`, tira: (x) => ({ ...x, modelo: undefined }) });
  if (f.montadora) passos.push({ rotulo: `montadora ${f.montadora}`, tira: (x) => ({ ...x, montadora: undefined }) });
  if (f.categoria) passos.push({ rotulo: `categoria ${f.categoria}`, tira: (x) => ({ ...x, categoria: undefined }) });

  let atual = f;
  const ignorados: string[] = [];
  for (const passo of passos) {
    atual = passo.tira(atual);
    ignorados.push(passo.rotulo);
    const { data } = await consultaPecas(supabase, atual).limit(limite);
    if (data?.length) {
      return { pecas: (data as unknown as Peca[]).map(arrumaPeca), ignorados, aproximada: false };
    }
  }

  const texto = palavras.filter((p) => !ehAno(p)).join(" ");
  if (!texto) return null;
  const { data: notas } = await supabase.rpc("pecas_parecidas", { termo: texto, limite });
  const ids = ((notas ?? []) as { id: string }[]).map((n) => n.id);
  if (!ids.length) return null;
  const { data } = await supabase.from("pecas").select(COLUNAS).in("id", ids);
  const pecas = ((data ?? []) as unknown as Peca[])
    .map(arrumaPeca)
    .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  return pecas.length ? { pecas, ignorados, aproximada: true } : null;
}
