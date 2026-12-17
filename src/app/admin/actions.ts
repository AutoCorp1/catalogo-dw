"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type Aplicacao, BUCKET, MAX_APLICACOES, anoValido, listarCategorias, listarValores, listarVeiculos, normaliza } from "@/lib/pecas";
import { createClient, getAdmin } from "@/lib/supabase/server";

export type Estado = { erro?: string };

export async function entrar(_: Estado, formData: FormData): Promise<Estado> {
  const email = String(formData.get("email") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");
  if (!email || !senha) return { erro: "Preencha e-mail e senha." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) return { erro: "E-mail ou senha incorretos." };

  const { data: papel } = await supabase.rpc("papel");
  if (papel === "admin") redirect("/admin");
  if (papel === "pdf") redirect("/");
  await supabase.auth.signOut();
  return { erro: "Esta conta ainda não tem acesso. Peça para o administrador liberar." };
}

export async function sair() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

function textoOuNull(v: FormDataEntryValue | null) {
  const s = String(v ?? "").trim();
  return s ? s : null;
}

function caminhosFotos(valor: FormDataEntryValue | null): string[] {
  try {
    const lista = JSON.parse(String(valor ?? "[]"));
    if (!Array.isArray(lista)) return [];
    return lista.filter((c): c is string => typeof c === "string" && /^fotos\/[\w-]+\.jpg$/.test(c)).slice(0, 10);
  } catch {
    return [];
  }
}

type Cliente = Awaited<ReturnType<typeof createClient>>;

/** Usa a grafia que já existe ("motor" x "Motor"), para o filtro não ficar com opções repetidas. */
function mesmaGrafia(existentes: string[], valor: string | null) {
  if (!valor) return null;
  return existentes.find((e) => normaliza(e) === normaliza(valor)) ?? valor;
}

async function grafiaExistente(supabase: Cliente, coluna: "fabricante", valor: string | null) {
  if (!valor) return null;
  return mesmaGrafia(await listarValores(supabase, coluna, { incluirOcultas: true }), valor);
}

/**
 * Categoria vem da tabela `categorias`. Escolhida na lista: precisa existir.
 * Nova ("__nova__"): só é cadastrada se o formulário confirmou (cadastrar_categoria=1).
 */
async function resolverCategoria(
  supabase: Cliente,
  formData: FormData,
): Promise<{ valor: string | null } | { erro: string }> {
  const escolhida = textoOuNull(formData.get("categoria"));
  if (!escolhida) return { valor: null };
  const existentes = await listarCategorias(supabase);

  if (escolhida !== "__nova__") {
    if (!existentes.includes(escolhida)) return { erro: "Categoria não cadastrada. Escolha uma da lista." };
    return { valor: escolhida };
  }

  const nova = textoOuNull(formData.get("categoria_nova"));
  if (!nova) return { erro: "Digite o nome da nova categoria." };
  const igual = existentes.find((e) => normaliza(e) === normaliza(nova));
  if (igual) return { valor: igual };
  if (formData.get("cadastrar_categoria") !== "1") return { erro: "Confirme o cadastro da nova categoria." };

  const { error } = await supabase.from("categorias").insert({ nome: nova.slice(0, 60) });
  if (error) return { erro: error.code === "23505" ? "Essa categoria já existe." : "Não foi possível cadastrar a categoria." };
  return { valor: nova.slice(0, 60) };
}

/** Lê e valida as aplicações enviadas pelo formulário (JSON). */
function lerAplicacoes(valor: FormDataEntryValue | null): { lista: Aplicacao[] } | { erro: string } {
  let bruto: unknown;
  try {
    bruto = JSON.parse(String(valor ?? "[]"));
  } catch {
    return { erro: "Aplicações inválidas." };
  }
  if (!Array.isArray(bruto)) return { erro: "Aplicações inválidas." };

  const lista: Aplicacao[] = [];
  for (const [i, item] of bruto.slice(0, MAX_APLICACOES).entries()) {
    const r = (item ?? {}) as Record<string, unknown>;
    const montadora = String(r.montadora ?? "").trim().slice(0, 60);
    const modelo = String(r.modelo ?? "").trim().slice(0, 80);
    const motor = String(r.motor ?? "").trim().slice(0, 60) || null;
    const deTxt = String(r.ano_de ?? "").trim();
    const ateTxt = String(r.ano_ate ?? "").trim();
    if (!montadora && !modelo && !motor && !deTxt && !ateTxt) continue; // linha vazia
    const n = i + 1;
    if (!montadora || !modelo) return { erro: `Aplicação ${n}: preencha montadora e modelo.` };
    const ano_de = deTxt ? anoValido(deTxt) : null;
    const ano_ate = ateTxt ? anoValido(ateTxt) : null;
    if ((deTxt && !ano_de) || (ateTxt && !ano_ate)) return { erro: `Aplicação ${n}: ano inválido (use 4 dígitos, ex.: 2016).` };
    if (ano_de && ano_ate && ano_de > ano_ate) return { erro: `Aplicação ${n}: o "ano de" é maior que o "ano até".` };
    lista.push({ montadora, modelo, motor, ano_de, ano_ate });
  }
  return { lista };
}

function todasVersoes(caminhos: string[]) {
  return caminhos.flatMap((c) => [c, c.replace(/^fotos\//, "thumbs/")]);
}

/** Mantém a largura dos códigos que já existem (01…20 → 21; 001…099 → 100). */
const formataCodigo = (n: number, largura: number) => String(n).padStart(largura, "0");

/** Próximo código numérico: maior código só de dígitos + 1. Códigos com letras (ex.: EX-03) são ignorados. */
async function proximoCodigo(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.from("pecas").select("codigo").filter("codigo", "match", "^[0-9]+$").limit(1000);
  const codigos = (data ?? []).map((p) => p.codigo as string);
  const maior = codigos.reduce((m, c) => Math.max(m, Number(c)), 0);
  const largura = Math.max(2, ...codigos.map((c) => c.length));
  return { numero: maior + 1, largura };
}

export async function salvarPeca(_: Estado, formData: FormData): Promise<Estado> {
  if (!(await getAdmin())) return { erro: "Sessão expirada. Entre de novo." };

  const id = textoOuNull(formData.get("id"));
  const nome = textoOuNull(formData.get("nome"));
  let codigo = textoOuNull(formData.get("codigo"));
  // Peça nova sem código: ele é gerado sozinho (próximo número da sequência).
  if (!nome || (!codigo && id)) return { erro: "Nome e código são obrigatórios." };
  if (!nome) return { erro: "O nome é obrigatório." };

  const precoTexto = String(formData.get("preco") ?? "").trim().replace(/\./g, "").replace(",", ".");
  const preco = precoTexto ? Number(precoTexto) : null;
  if (preco != null && (!Number.isFinite(preco) || preco < 0)) return { erro: "Preço inválido." };

  const estoque = Number(String(formData.get("estoque") ?? "0").trim() || 0);
  if (!Number.isInteger(estoque) || estoque < 0) return { erro: "Estoque precisa ser um número inteiro, 0 ou mais." };

  const aplic = lerAplicacoes(formData.get("aplicacoes"));
  if ("erro" in aplic) return { erro: aplic.erro };

  const fotos = caminhosFotos(formData.get("fotos"));
  const supabase = await createClient();
  const cat = await resolverCategoria(supabase, formData);
  if ("erro" in cat) return { erro: cat.erro };
  const dados = {
    nome,
    codigo,
    categoria: cat.valor,
    fabricante: await grafiaExistente(supabase, "fabricante", textoOuNull(formData.get("fabricante"))),
    descricao: textoOuNull(formData.get("descricao"))?.slice(0, 2000) ?? null,
    preco,
    estoque,
    fotos,
    ativo: true, // toda peça salva vai para o catálogo
  };

  let fotosRemovidas: string[] = [];
  let pecaId = id;

  if (id) {
    const { data: antiga } = await supabase.from("pecas").select("fotos").eq("id", id).maybeSingle();
    fotosRemovidas = (antiga?.fotos ?? []).filter((f: string) => !fotos.includes(f));
    const { error } = await supabase.from("pecas").update(dados).eq("id", id);
    if (error) return { erro: error.code === "23505" ? "Já existe uma peça com esse código." : "Não foi possível salvar." };
  } else {
    const automatico = !codigo;
    const inicio = automatico ? await proximoCodigo(supabase) : { numero: 0, largura: 2 };
    const { largura } = inicio;
    let numero = inicio.numero;
    if (automatico) codigo = formataCodigo(numero, largura);
    // Código digitado que já existe é erro; o automático tenta o número seguinte (duas pessoas cadastrando ao mesmo tempo).
    for (let tentativa = 0; ; tentativa++) {
      const { data, error } = await supabase.from("pecas").insert({ ...dados, codigo }).select("id").single();
      if (!error) {
        pecaId = data.id;
        break;
      }
      if (error.code !== "23505") return { erro: "Não foi possível salvar." };
      if (!automatico || tentativa >= 5) return { erro: "Já existe uma peça com esse código." };
      codigo = formataCodigo(++numero, largura);
    }
  }

  // Aplicações: troca a lista inteira pela que veio do formulário.
  const veiculos = await listarVeiculos(supabase, { incluirOcultas: true });
  const todosModelos = Object.values(veiculos.modelosPorMontadora).flat();
  const linhas = aplic.lista.map((a, ordem) => ({
    peca_id: pecaId,
    montadora: mesmaGrafia(veiculos.montadoras, a.montadora)!,
    modelo: mesmaGrafia(todosModelos, a.modelo)!,
    motor: mesmaGrafia(veiculos.motores, a.motor),
    ano_de: a.ano_de,
    ano_ate: a.ano_ate,
    ordem,
  }));
  const { error: erroApagar } = await supabase.from("aplicacoes").delete().eq("peca_id", pecaId!);
  const { error: erroInserir } = linhas.length ? await supabase.from("aplicacoes").insert(linhas) : { error: null };
  if (erroApagar || erroInserir) {
    revalidatePath("/", "layout");
    return { erro: "A peça foi salva, mas as aplicações não. Confira e salve de novo." };
  }

  if (fotosRemovidas.length) await supabase.storage.from(BUCKET).remove(todasVersoes(fotosRemovidas));

  revalidatePath("/", "layout");
  redirect("/admin?salvo=1");
}


export async function excluirPeca(formData: FormData) {
  if (!(await getAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const supabase = await createClient();
  const { data: peca } = await supabase.from("pecas").select("fotos").eq("id", id).maybeSingle();
  const { error } = await supabase.from("pecas").delete().eq("id", id);
  if (!error && peca?.fotos?.length) await supabase.storage.from(BUCKET).remove(todasVersoes(peca.fotos));
  revalidatePath("/", "layout");
  redirect("/admin");
}

export async function ajustarEstoque(formData: FormData) {
  if (!(await getAdmin())) redirect("/admin/login");
  const id = String(formData.get("id") ?? "");
  const estoque = Number(formData.get("estoque"));
  if (!id || !Number.isInteger(estoque) || estoque < 0) return;
  const supabase = await createClient();
  await supabase.from("pecas").update({ estoque }).eq("id", id);
  revalidatePath("/", "layout");
}
