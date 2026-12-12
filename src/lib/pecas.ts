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

/** Categorias cadastradas na tabela `categorias` (lista oficial, em ordem alfabética). */
export async function listarCategorias(supabase: SupabaseClient): Promise<string[]> {
  const { data } = await supabase.from("categorias").select("nome").order("nome");
  return (data ?? []).map((r) => r.nome as string);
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
  // Imagens que ficam no próprio site (ex.: /exemplos/EX-01.jpg).
  if (caminho.startsWith("/")) return caminho;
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
  return formatarTelefone(process.env.NEXT_PUBLIC_WHATSAPP ?? "");
}

export function formatarTelefone(numero: string) {
  const n = numero.replace(/\D/g, "");
  const m = n.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : n;
}

export type ContatoPdf = { texto: string; link: string };

/** Contato impresso no PDF: o da conta logada; sem cadastro, o contato fixo do site. */
export function contatoPdf(meta: Record<string, unknown> | undefined): ContatoPdf | null {
  let nome = String(meta?.nome ?? "").trim() || null;
  let numero = String(meta?.telefone ?? "").replace(/\D/g, "");
  if (numero.length < 10) {
    if (!temWhatsApp()) return null;
    nome = nomeContato();
    numero = (process.env.NEXT_PUBLIC_WHATSAPP ?? "").replace(/\D/g, "");
  }
  return {
    texto: [nome, formatarTelefone(numero)].filter(Boolean).join(" · "),
    link: `https://wa.me/${numero}?text=${encodeURIComponent(MENSAGEM_GERAL)}`,
  };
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

/** Siglas e nomes curtos de montadoras que as pessoas digitam (já sem acento/maiúscula). */
export const APELIDOS_MONTADORA: Record<string, string> = {
  vw: "volkswagen",
  volks: "volkswagen",
  gm: "chevrolet",
  chevy: "chevrolet",
  mercedes: "mercedes-benz",
  "mercedes benz": "mercedes-benz",
  mb: "mercedes-benz",
  caoa: "caoa chery",
  "land-rover": "land rover",
};

const ehAno = (p: string) => /^\d{4}$/.test(p) && anoValido(p) != null;

/** Palavras que não ajudam a achar peça. */
const PALAVRAS_VAZIAS = new Set(["de", "da", "do", "das", "dos", "para", "pra", "pro", "com", "e", "a", "o", "p/", "c/", "no", "na"]);

/** O que o catálogo já conhece (para reconhecer palavras digitadas). */
export type Conhecidos = {
  categorias: string[];
  fabricantes: string[];
  montadoras: string[];
  modelosPorMontadora: Record<string, string[]>;
};

/**
 * Lê o texto da busca: palavras conhecidas (ano, montadora, modelo, categoria, fabricante)
 * viram filtro e SUBSTITUEM o que estava na lista (a última ação vale).
 * O resto continua como texto livre, que só ordena o resultado.
 */
export function interpretarBusca(f: Filtros, k: Conhecidos): { filtros: Filtros; mudou: boolean } {
  const originais = (f.q ?? "").split(/\s+/).filter(Boolean);
  if (!originais.length) return { filtros: f, mudou: false };
  const norm = originais.map(normaliza);

  const mapa = (valores: string[]) => new Map(valores.map((v) => [normaliza(v), v]));
  const categorias = mapa(k.categorias);
  const fabricantes = mapa(k.fabricantes);
  const montadoras = mapa(k.montadoras);
  const modelos = mapa(Object.values(k.modelosPorMontadora).flat());
  const acha = (m: Map<string, string>, t: string) =>
    m.get(t) ?? (t.length > 3 && t.endsWith("s") ? m.get(t.slice(0, -1)) : undefined); // plural simples

  const novo: Filtros = { ...f };
  const sobra: string[] = [];
  let mudou = false;
  let montadoraDoTexto = false;
  let modeloDoTexto = false;

  for (let i = 0; i < norm.length; ) {
    let usou = 0;
    for (let n = Math.min(3, norm.length - i); n >= 1 && !usou; n--) {
      const t = norm.slice(i, i + n).join(" ");
      if (n === 1 && ehAno(t)) {
        novo.ano = Number(t);
        usou = 1;
        break;
      }
      const montadora = acha(montadoras, APELIDOS_MONTADORA[t] ?? t);
      if (montadora) {
        novo.montadora = montadora;
        montadoraDoTexto = true;
        usou = n;
        break;
      }
      const modelo = acha(modelos, t);
      if (modelo) {
        novo.modelo = modelo;
        modeloDoTexto = true;
        usou = n;
        break;
      }
      const categoria = acha(categorias, t);
      if (categoria) {
        novo.categoria = categoria;
        usou = n;
        break;
      }
      const fabricante = acha(fabricantes, t);
      if (fabricante) {
        novo.fabricante = fabricante;
        usou = n;
        break;
      }
    }
    if (usou) {
      mudou = true;
      i += usou;
    } else {
      sobra.push(originais[i]);
      i += 1;
    }
  }

  // Modelo e montadora precisam combinar. Se não combinam, vale o que veio do texto (a última ação).
  if (novo.modelo) {
    const donas = Object.entries(k.modelosPorMontadora)
      .filter(([, ms]) => ms.includes(novo.modelo!))
      .map(([m]) => m);
    const unica = donas.length === 1 ? donas[0] : undefined;
    if (!novo.montadora) novo.montadora = unica;
    else if (!donas.includes(novo.montadora)) {
      if (montadoraDoTexto && !modeloDoTexto) novo.modelo = undefined;
      else novo.montadora = unica;
    }
  }

  novo.q = sobra.join(" ") || undefined;
  return { filtros: novo, mudou };
}

/** Palavras livres da busca, prontas para o banco (sem acento, sem anos, sem palavras vazias). */
export function palavrasLivres(q?: string) {
  return [...new Set(normaliza(q ?? "").split(/\s+/))]
    .filter((p) => p && !ehAno(p) && !PALAVRAS_VAZIAS.has(p))
    .slice(0, 8);
}

export type PecaAchada = Peca & { faltando: string[] };

/** Busca do catálogo: filtros cortam, palavras ordenam. */
export async function pesquisar(
  supabase: SupabaseClient,
  f: Filtros,
  opcoes?: { limite?: number; pular?: number },
): Promise<{ pecas: PecaAchada[]; total: number; erro: boolean }> {
  const { data, error } = await supabase.rpc("buscar_pecas", {
    palavras: palavrasLivres(f.q),
    f_categoria: f.categoria ?? null,
    f_fabricante: f.fabricante ?? null,
    f_montadora: f.montadora ?? null,
    f_modelo: f.modelo ?? null,
    f_ano: f.ano ?? null,
    f_disponivel: !!f.disponivel,
    limite: opcoes?.limite ?? POR_PAGINA,
    pular: opcoes?.pular ?? 0,
  });
  if (error) return { pecas: [], total: 0, erro: true };
  const linhas = (data ?? []) as { id: string; faltando: string[]; total: number }[];
  if (!linhas.length) return { pecas: [], total: 0, erro: false };

  const ids = linhas.map((l) => l.id);
  const { data: pecas, error: erro2 } = await supabase.from("pecas").select(COLUNAS).in("id", ids);
  if (erro2) return { pecas: [], total: 0, erro: true };
  const porId = new Map(((pecas ?? []) as unknown as Peca[]).map((p) => [p.id, arrumaPeca(p)]));
  return {
    pecas: linhas.filter((l) => porId.has(l.id)).map((l) => ({ ...porId.get(l.id)!, faltando: l.faltando ?? [] })),
    total: Number(linhas[0].total),
    erro: false,
  };
}

/** Filtros ativos com rótulo, na ordem em que são afrouxados quando nada é encontrado. */
export function filtrosAtivos(f: Filtros): { campo: keyof Filtros; rotulo: string }[] {
  const lista: { campo: keyof Filtros; rotulo: string }[] = [];
  if (f.ano) lista.push({ campo: "ano", rotulo: `Ano ${f.ano}` });
  if (f.disponivel) lista.push({ campo: "disponivel", rotulo: "Só com estoque" });
  if (f.fabricante) lista.push({ campo: "fabricante", rotulo: f.fabricante });
  if (f.modelo) lista.push({ campo: "modelo", rotulo: f.modelo });
  if (f.montadora) lista.push({ campo: "montadora", rotulo: f.montadora });
  if (f.categoria) lista.push({ campo: "categoria", rotulo: f.categoria });
  return lista;
}

/**
 * Quando nada é encontrado: tira um filtro por vez (ano → estoque → fabricante → modelo → montadora → categoria)
 * até achar algo. Se ainda assim não achar e houver texto, faz busca aproximada só pelo texto.
 */
export async function buscarParecidas(
  supabase: SupabaseClient,
  f: Filtros,
  limite = 8,
): Promise<{ pecas: PecaAchada[]; ignorados: string[] } | null> {
  let atual: Filtros = { ...f };
  const ignorados: string[] = [];
  for (const { campo, rotulo } of filtrosAtivos(f)) {
    atual = { ...atual, [campo]: campo === "disponivel" ? false : undefined };
    ignorados.push(rotulo);
    const r = await pesquisar(supabase, atual, { limite });
    if (r.pecas.length) return { pecas: r.pecas, ignorados };
  }

  const texto = palavrasLivres(f.q).join(" ");
  if (!texto) return null;
  const { data: notas } = await supabase.rpc("pecas_parecidas", { termo: texto, limite });
  const ids = ((notas ?? []) as { id: string }[]).map((n) => n.id);
  if (!ids.length) return null;
  const { data } = await supabase.from("pecas").select(COLUNAS).in("id", ids);
  const pecas = ((data ?? []) as unknown as Peca[])
    .map((p) => ({ ...arrumaPeca(p), faltando: [] }))
    .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  return pecas.length ? { pecas, ignorados: [...ignorados, `"${f.q}"`] } : null;
}
