import PecaForm from "@/components/PecaForm";
import { listarCategorias, listarValores, listarVeiculos } from "@/lib/pecas";
import { createClient } from "@/lib/supabase/server";

export default async function NovaPeca() {
  const supabase = await createClient();
  const [categorias, fabricantes, veiculos] = await Promise.all([
    listarCategorias(supabase),
    listarValores(supabase, "fabricante", { incluirOcultas: true }),
    listarVeiculos(supabase, { incluirOcultas: true }),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Nova peça</h1>
      <PecaForm categorias={categorias} fabricantes={fabricantes} veiculos={veiculos} />
    </div>
  );
}
