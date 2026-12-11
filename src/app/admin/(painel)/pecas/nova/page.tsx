import PecaForm from "@/components/PecaForm";
import { listarValores } from "@/lib/pecas";
import { createClient } from "@/lib/supabase/server";

export default async function NovaPeca() {
  const supabase = await createClient();
  const [categorias, marcas] = await Promise.all([
    listarValores(supabase, "categoria", { incluirOcultas: true }),
    listarValores(supabase, "marca", { incluirOcultas: true }),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Nova peça</h1>
      <PecaForm categorias={categorias} marcas={marcas} />
    </div>
  );
}
