import { NextRequest, NextResponse } from "next/server";
import { pasarLimite } from "@/lib/seguridad";
import { createClient } from "@/lib/supabase/server";

/**
 * Cambiar el nombre de una plática (el «⋯» del menú, ArmazonReal.tsx). Pasa por aquí y no va directo
 * a la base desde el navegador: el título se guarda cifrado (cifrado-datos.ts). Un grupo con nombre
 * lo guarda también en `tema`. Sesión del dueño (RLS) y, además, filtra por su owner_id.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ID = /^[0-9a-f-]{36}$/i;
const LARGO = 120;

const error = (mensaje: string, status: number) => NextResponse.json({ error: mensaje }, { status });

export async function PATCH(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return error("Tu sesión terminó. Vuelve a entrar.", 401);
  if (!(await pasarLimite(`renombrar:${user.id}`, 120, 3600, true))) return error("Vas muy rápido. Espera un momento.", 429);
  const cuerpo = (await req.json().catch(() => null)) as { id?: unknown; titulo?: unknown; grupo?: unknown } | null;
  const id = typeof cuerpo?.id === "string" ? cuerpo.id : "";
  const titulo = typeof cuerpo?.titulo === "string" ? [...cuerpo.titulo.trim()].slice(0, LARGO).join("") : "";
  if (!ID.test(id) || !titulo) return error("No se pudo cambiar el nombre. Intenta de nuevo.", 400);
  const cambio = cuerpo?.grupo === true ? { tema: titulo, titulo } : { titulo };
  const { error: e } = await supabase.from("conversaciones").update(cambio).eq("owner_id", user.id).eq("id", id);
  if (e) {
    console.error("[chats/renombrar] no se pudo guardar", { code: e.code, message: e.message });
    return error("No se pudo cambiar el nombre. Intenta de nuevo.", 500);
  }
  return NextResponse.json({ ok: true });
}
