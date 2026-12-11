import { notFound } from "next/navigation";
import PecaForm from "@/components/PecaForm";
import { createClient } from "@/lib/supabase/server";
import { COLUNAS, type Peca, arrumaPeca, listarValores, listarVeiculos } from "@/lib/pecas";

export default async function EditarPeca(props: PageProps<"/admin/pecas/[id]">) {
  const { id } = await props.params;
  const supabase = await createClient();
  const [{ data }, categorias, fabricantes, veiculos] = await Promise.all([
    supabase.from("pecas").select(COLUNAS).eq("id", id).maybeSingle(),
    listarValores(supabase, "categoria", { incluirOcultas: true }),
    listarValores(supabase, "fabricante", { incluirOcultas: true }),
    listarVeiculos(supabase, { incluirOcultas: true }),
  ]);
  if (!data) notFound();

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Editar peça</h1>
      <PecaForm peca={arrumaPeca(data as Peca)} categorias={categorias} fabricantes={fabricantes} veiculos={veiculos} />
    </div>
  );
}
