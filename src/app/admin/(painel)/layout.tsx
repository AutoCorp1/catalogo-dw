import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/supabase/server";
import { sair } from "../actions";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-300 pb-4">
        <nav className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
          <Link href="/admin" className="hover:underline">
            Peças
          </Link>
          <Link href="/admin/pecas/nova" className="hover:underline">
            + Nova peça
          </Link>
          <a href="/catalogo/pdf" className="hover:underline">
            PDF do catálogo
          </a>
          <Link href="/admin/funcionarios" className="hover:underline">
            Funcionários
          </Link>
        </nav>
        <form action={sair} className="flex items-center gap-3 text-sm text-zinc-600">
          <span>{admin.email}</span>
          <button className="rounded-md border border-zinc-300 px-3 py-1 hover:bg-vazio">Sair</button>
        </form>
      </div>
      {children}
    </div>
  );
}
