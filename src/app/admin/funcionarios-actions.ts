"use server";

import { createClient as clienteSolto } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { createClient, getAdmin } from "@/lib/supabase/server";

export type EstadoFuncionario = { erro?: string; ok?: string };

/** Cria (se preciso) a conta do funcionário e libera acesso só ao PDF. */
export async function adicionarFuncionario(_: EstadoFuncionario, formData: FormData): Promise<EstadoFuncionario> {
  if (!(await getAdmin())) return { erro: "Só o administrador pode fazer isso." };
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const senha = String(formData.get("senha") ?? "");
  if (!/^\S+@\S+\.\S+$/.test(email)) return { erro: "Digite um e-mail válido." };

  const supabase = await createClient();
  let { data: r } = await supabase.rpc("adicionar_funcionario_pdf", { p_email: email });

  let aviso = "";
  if (r === "nao_encontrado") {
    if (senha.length < 8) return { erro: "Conta nova: crie uma senha com pelo menos 8 caracteres." };
    // Cliente sem sessão guardada, para não deslogar o administrador.
    const solto = clienteSolto(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: cad, error } = await solto.auth.signUp({ email, password: senha });
    if (error) {
      return {
        erro: /disabled|not allowed/i.test(error.message)
          ? "O cadastro de contas está desligado no Supabase. Crie a conta lá (Authentication → Add user) e depois libere aqui."
          : /password/i.test(error.message)
            ? "Senha fraca. Use pelo menos 8 caracteres, misturando letras e números."
            : "Não foi possível criar a conta agora. Tente de novo.",
      };
    }
    if (!cad.session) aviso = " A pessoa vai receber um e-mail para confirmar a conta antes do primeiro acesso.";
    ({ data: r } = await supabase.rpc("adicionar_funcionario_pdf", { p_email: email }));
  }

  if (r === "ja_admin") return { erro: "Essa conta já é administrador (já gera PDF)." };
  if (r !== "ok") return { erro: "Não foi possível liberar o acesso. Tente de novo." };
  revalidatePath("/admin/funcionarios");
  return { ok: `Acesso ao PDF liberado para ${email}.${aviso}` };
}

/** Tira o acesso ao PDF (a conta continua existindo, mas não entra mais). */
export async function removerFuncionario(formData: FormData) {
  if (!(await getAdmin())) return;
  const supabase = await createClient();
  await supabase.from("funcionarios_pdf").delete().eq("user_id", String(formData.get("user_id") ?? ""));
  revalidatePath("/admin/funcionarios");
}
