import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Lo que se ve al abrir una plática (Chat.tsx): sus mensajes y las tarjetitas del equipo (encargos).
 * Pasa por aquí y no va directo a la base desde el navegador: ese texto se guarda cifrado
 * (cifrado-datos.ts) y solo el servidor lo descifra. Sesión del dueño (RLS) y, además, cada consulta
 * filtra por su owner_id.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ID = /^[0-9a-f-]{36}$/i;

const error = (mensaje: string, status: number) => NextResponse.json({ error: mensaje }, { status });

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return error("Tu sesión terminó. Vuelve a entrar.", 401);
  const c = req.nextUrl.searchParams.get("c") ?? "";
  if (!ID.test(c)) return error("No encontré esa conversación.", 400);

  const [mensajes, encargos] = await Promise.all([
    supabase.from("mensajes").select("id, rol, contenido, agente, creado_en").eq("owner_id", user.id).eq("conversacion_id", c).order("creado_en", { ascending: true }).limit(2000),
    supabase
      .from("encargos")
      .select("id, agente, titulo, estado, resultado, posicion, mensaje_id, creado_en")
      .eq("owner_id", user.id)
      .eq("conversacion_id", c)
      .order("creado_en", { ascending: true })
      .limit(200),
  ]);
  if (mensajes.error) {
    console.error("[chat/historial] no se pudo leer", { code: mensajes.error.code, message: mensajes.error.message });
    return error("No se pudo abrir la conversación.", 500);
  }
  // Si la tabla de encargos falla, la plática se ve igual, sin las tarjetitas
  return NextResponse.json({ mensajes: mensajes.data ?? [], encargos: encargos.error ? [] : (encargos.data ?? []) });
}
