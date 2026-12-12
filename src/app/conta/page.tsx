import { redirect } from "next/navigation";
import { formatarTelefone } from "@/lib/pecas";
import { getMetadados, getUsuario } from "@/lib/supabase/server";
import FormContato from "./FormContato";
import FormSenha from "./FormSenha";

export const metadata = { title: "Meu contato" };

export default async function Conta() {
  const usuario = await getUsuario();
  if (!usuario) redirect("/admin/login");
  const meta = await getMetadados();
  const telefone = String(meta?.telefone ?? "");

  return (
    <div className="space-y-4 max-w-md">
      <div>
        <h1 className="text-xl font-bold">Meu contato</h1>
        <p className="text-sm text-zinc-400">
          Sai nos PDFs que você gerar com a conta <b className="break-all">{usuario.email}</b>. O telefone do site não muda.
        </p>
      </div>
      <FormContato nome={String(meta?.nome ?? "")} telefone={telefone ? formatarTelefone(telefone) : ""} />
      <FormSenha />
    </div>
  );
}
