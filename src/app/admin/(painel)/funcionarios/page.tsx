import { createClient } from "@/lib/supabase/server";
import { removerFuncionario } from "../../funcionarios-actions";
import NovoFuncionario from "./NovoFuncionario";

export const metadata = { title: "Funcionários" };

export default async function Funcionarios() {
  const supabase = await createClient();
  const { data } = await supabase.from("funcionarios_pdf").select("user_id,email,criado_em").order("email");
  const lista = data ?? [];

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-bold">Funcionários (só PDF)</h1>
        <p className="text-sm text-zinc-600">
          Entram pelo botão <b>Entrar</b> do site e podem gerar o PDF do catálogo. Não abrem o admin e não editam
          peças.
        </p>
      </div>

      <NovoFuncionario />

      <section className="bg-cartao rounded-xl border border-zinc-300 divide-y divide-zinc-300">
        {lista.length === 0 && <p className="p-4 text-sm text-zinc-500">Nenhum funcionário cadastrado ainda.</p>}
        {lista.map((f) => (
          <div key={f.user_id} className="flex items-center justify-between gap-3 p-3 text-sm">
            <span className="break-all">{f.email}</span>
            <form action={removerFuncionario}>
              <input type="hidden" name="user_id" value={f.user_id} />
              <button className="rounded-md border border-red-300 text-red-700 px-3 py-1 hover:bg-red-50">
                Tirar acesso
              </button>
            </form>
          </div>
        ))}
      </section>
    </div>
  );
}
