"use server";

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
