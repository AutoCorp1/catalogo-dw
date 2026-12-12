import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Chamado de um Server Component: o proxy já renova a sessão.
          }
        },
      },
    },
  );
}

/** Retorna o usuário logado se ele for admin; senão, null. */
export async function getAdmin() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return null;
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) return null;
  return { id: data.claims.sub as string, email: data.claims.email as string | undefined };
}

export type Papel = "admin" | "pdf";

/** Dados que a própria conta guardou (nome e telefone). Busca no servidor, para não vir desatualizado. */
export async function getMetadados() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.user_metadata;
}

/** Usuário logado com o papel dele ('admin' edita tudo; 'pdf' só gera PDF). Null se não tiver acesso. */
export async function getUsuario() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return null;
  const { data: papel } = await supabase.rpc("papel");
  if (papel !== "admin" && papel !== "pdf") return null;
  return { id: data.claims.sub as string, email: data.claims.email as string | undefined, papel: papel as Papel };
}
