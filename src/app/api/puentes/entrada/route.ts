import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { clienteServicio } from "@/lib/supabase/servicio";
import { huellaClave, nuevaClave } from "@/lib/puentes-entrada";
import { pasarLimite, registrarEvento } from "@/lib/seguridad";

/**
 * POST /api/puentes/entrada → { direccion }
 *
 * Crea (o cambia) la dirección secreta a la que tus automatizaciones de Zapier, Make o n8n le
 * mandan avisos a Atendel. Se ve UNA sola vez: en la base solo queda su huella. Crear otra
 * deja sin servir la anterior. DELETE la quita.
 */

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión terminó. Vuelve a entrar." }, { status: 401 });
  if (!(await pasarLimite(`puente_crear:${user.id}`, 10, 3600, false))) return NextResponse.json({ error: "Ya creaste varias direcciones en la última hora. Intenta más tarde." }, { status: 429 });
  const admin = clienteServicio();
  if (!admin) return NextResponse.json({ error: "No se pudo crear la dirección. Intenta de nuevo." }, { status: 503 });
  const clave = nuevaClave();
  const { error } = await admin.from("puentes_entrada").upsert({ owner_id: user.id, clave_hash: huellaClave(clave), creado_en: new Date().toISOString() }, { onConflict: "owner_id" });
  if (error) {
    console.error("Puentes: no se guardó la dirección", { code: error.code, message: error.message });
    return NextResponse.json({ error: "No se pudo crear la dirección. Intenta de nuevo." }, { status: 500 });
  }
  await registrarEvento("puente_entrada_nueva", req);
  return NextResponse.json({ direccion: `${new URL(req.url).origin}/api/puentes/entrada/${clave}` }, { headers: { "Cache-Control": "no-store" } });
}

/** DELETE /api/puentes/entrada → la dirección deja de servir. */
export async function DELETE(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tu sesión terminó. Vuelve a entrar." }, { status: 401 });
  const admin = clienteServicio();
  if (!admin) return NextResponse.json({ error: "No se pudo quitar la dirección. Intenta de nuevo." }, { status: 503 });
  const { error } = await admin.from("puentes_entrada").delete().eq("owner_id", user.id);
  if (error) return NextResponse.json({ error: "No se pudo quitar la dirección. Intenta de nuevo." }, { status: 500 });
  await registrarEvento("puente_entrada_quitada", req);
  return NextResponse.json({ ok: true });
}
