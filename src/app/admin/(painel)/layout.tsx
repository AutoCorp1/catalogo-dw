import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/supabase/server";

// Cadastrar peça, PDF e Sair já ficam no topo do site; aqui só o que é do admin.
export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");

  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-2 border-b border-zinc-300 pb-3 text-sm font-medium">
        <Link href="/admin" className="rounded-md border border-zinc-300 bg-cartao px-3 py-1.5 hover:bg-vazio">
          Peças
        </Link>
        <Link href="/admin/funcionarios" className="rounded-md border border-zinc-300 bg-cartao px-3 py-1.5 hover:bg-vazio">
          Funcionários
        </Link>
      </nav>
      {children}
    </div>
  );
}
