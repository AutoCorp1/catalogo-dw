import { notFound } from "next/navigation";
import PecaForm from "@/components/PecaForm";
import { createClient } from "@/lib/supabase/server";
import type { Peca } from "@/lib/pecas";

export default async function EditarPeca(props: PageProps<"/admin/pecas/[id]">) {
  const { id } = await props.params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("pecas")
    .select("id,nome,codigo,marca,aplicacao,preco,estoque,fotos,ativo")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Editar peça</h1>
      <PecaForm peca={data as Peca} />
    </div>
  );
}
