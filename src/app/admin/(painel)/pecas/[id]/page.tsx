import { notFound } from "next/navigation";
import PecaForm from "@/components/PecaForm";
import { createClient } from "@/lib/supabase/server";
import { COLUNAS, type Peca, listarValores } from "@/lib/pecas";

export default async function EditarPeca(props: PageProps<"/admin/pecas/[id]">) {
  const { id } = await props.params;
  const supabase = await createClient();
  const [{ data }, categorias, marcas] = await Promise.all([
    supabase.from("pecas").select(COLUNAS).eq("id", id).maybeSingle(),
    listarValores(supabase, "categoria", { incluirOcultas: true }),
    listarValores(supabase, "marca", { incluirOcultas: true }),
  ]);
  if (!data) notFound();

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Editar peça</h1>
      <PecaForm peca={data as Peca} categorias={categorias} marcas={marcas} />
    </div>
  );
}
