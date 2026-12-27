import { NextRequest, NextResponse } from "next/server";
import { negociosDe } from "@/lib/pendientes";
import { createClient } from "@/lib/supabase/server";

/**
 * El historial de correos que Altair resumió (la vista Correo, Panel.tsx). Pasa por aquí y no va
 * directo a la base desde el navegador: el remitente, el asunto, el resumen y la acción se guardan
 * cifrados (cifrado-datos.ts). ?de= busca a ese remitente entre los últimos 500 (ya descifrados).
 * Sesión del dueño (RLS) y, además, solo los negocios de esa persona.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const error = (mensaje: string, status: number) => NextResponse.json({ error: mensaje }, { status });

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return error("Tu sesión terminó. Vuelve a entrar.", 401);
  const de = (req.nextUrl.searchParams.get("de") ?? "").trim().slice(0, 200).toLowerCase();
  const ids = await negociosDe(supabase, user.id);
  if (!ids.length) return NextResponse.json({ lista: [] });
  const { data, error: e } = await supabase
    .from("resumenes_correo")
    .select("id, remitente, asunto, resumen, accion_sugerida, creado_en")
    .in("negocio_id", ids)
    .order("creado_en", { ascending: false })
    .limit(de ? 500 : 30);
  if (e) {
    console.error("[correos/resumenes] no se pudo leer", { code: e.code, message: e.message });
    return error("No se pudo leer.", 500);
  }
  const lista = (data ?? []).filter((r) => !de || String(r.remitente ?? "").toLowerCase().includes(de)).slice(0, 30);
  return NextResponse.json({ lista }, { headers: { "Cache-Control": "no-store" } });
}
