"use server";

import { createClient as clienteSolto } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { createClient, getUsuario } from "@/lib/supabase/server";

export type EstadoContato = { erro?: string; ok?: string };

/** Grava nome e WhatsApp na própria conta (user_metadata). É o contato que sai nos PDFs. */
export async function salvarContato(_: EstadoContato, formData: FormData): Promise<EstadoContato> {
  if (!(await getUsuario())) return { erro: "Sessão expirada. Entre de novo." };

  const nome = String(formData.get("nome") ?? "").trim().slice(0, 40);
  let telefone = String(formData.get("telefone") ?? "").replace(/\D/g, "");
  if (telefone.length === 10 || telefone.length === 11) telefone = `55${telefone}`; // DDD + número
  if (!nome) return { erro: "Digite o seu nome." };
  if (!/^55\d{10,11}$/.test(telefone)) return { erro: "Digite o WhatsApp com DDD. Ex.: (64) 99999-9999." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ data: { nome, telefone } });
  if (error) return { erro: "Não foi possível salvar. Tente de novo." };
  revalidatePath("/conta");
  return { ok: "Salvo. Os próximos PDFs saem com este contato." };
}

export async function trocarSenha(_: EstadoContato, formData: FormData): Promise<EstadoContato> {
  const usuario = await getUsuario();
  if (!usuario?.email) return { erro: "Sessão expirada. Entre de novo." };

  const atual = String(formData.get("atual") ?? "");
  const nova = String(formData.get("nova") ?? "");
  const repetida = String(formData.get("repetida") ?? "");
  if (!atual) return { erro: "Digite a senha atual." };
  if (nova.length < 8) return { erro: "A senha nova precisa ter pelo menos 8 caracteres." };
  if (nova !== repetida) return { erro: "As duas senhas novas não são iguais." };

  // Confere a senha atual num cliente sem sessão guardada, para não mexer no login em uso.
  const solto = clienteSolto(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: erroAtual } = await solto.auth.signInWithPassword({ email: usuario.email, password: atual });
  if (erroAtual) return { erro: "Senha atual incorreta." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: nova });
  if (error) {
    return {
      erro: /different|same/i.test(error.message)
        ? "A senha nova precisa ser diferente da atual."
        : /password/i.test(error.message)
          ? "Senha fraca. Misture letras e números."
          : "Não foi possível trocar a senha. Tente de novo.",
    };
  }
  return { ok: "Senha trocada." };
}
