import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { conCifrado, idDelPase } from "../cifrado-datos";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config";

/**
 * Cliente de Supabase para usar en el servidor (API routes, Server
 * Components). Lee la sesión del usuario desde las cookies, así que
 * cada petición sabe EXACTAMENTE quién la está haciendo — eso es lo
 * que RLS usa (auth.uid()) para decidir qué filas puede tocar.
 *
 * IMPORTANTE: nunca uses la "service role key" (la clave que se salta
 * RLS) en código que responde a peticiones de usuarios. Esa clave solo
 * se usa en tareas internas de servidor que tú controlas por completo.
 * Los datos de los clientes se guardan cifrados y se leen descifrados solos (`cifrado-datos.ts`).
 */
export async function createClient() {
  const cookieStore = await cookies();

  const cliente = createServerClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(
          cookiesToSet: { name: string; value: string; options: CookieOptions }[]
        ) {
          try {
            // En producción, la cookie de sesión solo viaja por HTTPS
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(
                name,
                value,
                process.env.NODE_ENV === "production" ? { ...options, secure: true, sameSite: options.sameSite ?? "lax" } : options
              )
            );
          } catch {
            // Se puede ignorar si se llama desde un Server Component;
            // el middleware ya se encarga de refrescar la sesión.
          }
        },
      },
    }
  );
  // De quién es lo que se guarda sin owner_id (la base pone el de la sesión): el id de su pase
  return conCifrado(cliente, async () => idDelPase((await cliente.auth.getSession()).data.session?.access_token));
}
