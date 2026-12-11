import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { COLUNAS, type Peca, arrumaPeca, formataPreco, fotoUrl, normaliza, resumoAplicacoes } from "@/lib/pecas";
import { ajustarEstoque } from "../actions";

export default async function Admin(props: PageProps<"/admin">) {
  const sp = await props.searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  const salvo = sp.salvo === "1";

  const supabase = await createClient();
  let query = supabase.from("pecas").select(COLUNAS).order("nome");
  for (const palavra of normaliza(q).split(/\s+/).filter(Boolean).slice(0, 6)) {
    query = query.ilike("busca", `%${palavra.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  }
  const { data, error } = await query.limit(500);
  const pecas = ((data ?? []) as Peca[]).map(arrumaPeca);

  return (
    <div className="space-y-4">
      {salvo && <p className="rounded-md bg-green-50 border border-green-200 text-green-800 px-3 py-2 text-sm">Peça salva.</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">Peças cadastradas</h1>
        <Link href="/admin/pecas/nova" className="rounded-md bg-green-700 hover:bg-green-800 text-white px-4 py-2 text-sm font-semibold">
          + Cadastrar peça
        </Link>
      </div>
      <form method="get" className="flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Buscar por nome, código, montadora, modelo ou motor"
          className="flex-1 rounded-md border border-zinc-300 px-3 py-2 text-sm"
        />
        <button className="rounded-md bg-zinc-900 text-white px-4 text-sm">Buscar</button>
      </form>

      {error && <p className="text-red-700 text-sm">Erro ao carregar as peças.</p>}
      <p className="text-sm text-zinc-600">{pecas.length} peças</p>

      <div className="overflow-x-auto bg-cartao rounded-xl border border-zinc-300">
        <table className="w-full text-sm">
          <thead className="bg-vazio text-left text-zinc-600">
            <tr>
              <th className="p-2 w-14"></th>
              <th className="p-2">Peça</th>
              <th className="p-2">Aplicações</th>
              <th className="p-2 text-right">Preço</th>
              <th className="p-2">Estoque</th>
              <th className="p-2 sticky right-0 bg-vazio"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-300">
            {pecas.map((p) => (
              <tr key={p.id} className={p.ativo ? "" : "opacity-50"}>
                <td className="p-2">
                  <div className="relative h-12 w-12 rounded bg-vazio overflow-hidden">
                    {p.fotos[0] && <Image src={fotoUrl(p.fotos[0], true)} alt="" fill sizes="48px" className="object-cover" />}
                  </div>
                </td>
                <td className="p-2">
                  <Link href={`/admin/pecas/${p.id}`} className="font-medium hover:underline">
                    {p.nome}
                  </Link>
                  <div className="text-xs text-zinc-500">
                    {p.codigo}
                    {!p.ativo && " · oculta"}
                  </div>
                </td>
                <td className="p-2 text-zinc-600">
                  {resumoAplicacoes(p.aplicacoes, 3) || "-"}
                </td>
                <td className="p-2 text-right whitespace-nowrap">{formataPreco(p.preco) ?? "-"}</td>
                <td className="p-2">
                  <form action={ajustarEstoque} className="flex gap-1">
                    <input type="hidden" name="id" value={p.id} />
                    <input
                      type="number"
                      name="estoque"
                      min={0}
                      step={1}
                      defaultValue={p.estoque}
                      aria-label={`Estoque de ${p.nome}`}
                      className="w-16 rounded border border-zinc-300 px-2 py-1"
                    />
                    <button className="rounded border border-zinc-300 px-2 hover:bg-vazio" title="Salvar estoque">
                      OK
                    </button>
                  </form>
                </td>
                <td className="p-2 text-right sticky right-0 bg-cartao">
                  <Link
                    href={`/admin/pecas/${p.id}`}
                    className="inline-flex items-center gap-1 rounded-md bg-zinc-900 text-white px-3 py-1.5 text-xs font-medium hover:bg-zinc-700 whitespace-nowrap"
                  >
                    ✎ Editar
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {pecas.length === 0 && !error && (
          <p className="text-center text-zinc-500 py-8">
            Nenhuma peça.{" "}
            <Link href="/admin/pecas/nova" className="underline">
              Cadastrar a primeira
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
