import { NextRequest, NextResponse } from "next/server";
import { pasarLimite } from "@/lib/seguridad";
import { createClient } from "@/lib/supabase/server";

/**
 * La Memoria de Tu negocio (Cerebro.tsx) pasa por aquí y no va directo a la base desde el
 * navegador: la memoria se guarda cifrada (cifrado-datos.ts) y solo el servidor la descifra.
 * GET: lo que recuerda Atendel · POST { texto }: agregar · DELETE ?id=: olvidar.
 * Sesión del dueño (RLS) y, además, cada consulta filtra por su owner_id.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COLUMNAS = "id, texto, fuente, creado_en";
const LARGO = 400;
const ID = /^[0-9a-f-]{36}$/i;

const error = (mensaje: string, status: number) => NextResponse.json({ error: mensaje }, { status });

async function sesion() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function GET() {
  const { supabase, user } = await sesion();
  if (!user) return error("Tu sesión terminó. Vuelve a entrar.", 401);
  const { data, error: e } = await supabase.from("memoria").select(COLUMNAS).eq("owner_id", user.id).order("creado_en", { ascending: false }).limit(500);
  if (e) {
    console.error("[memoria] no se pudo leer", { code: e.code, message: e.message });
    return error("No se pudo leer. Recarga la página.", 500);
  }
  return NextResponse.json({ lista: data ?? [] });
}

export async function POST(req: NextRequest) {
  const { supabase, user } = await sesion();
  if (!user) return error("Tu sesión terminó. Vuelve a entrar.", 401);
  if (!(await pasarLimite(`memoria:${user.id}`, 120, 3600, true))) return error("Vas muy rápido. Espera un momento.", 429);
  const cuerpo = (await req.json().catch(() => null)) as { texto?: unknown } | null;
  const texto = typeof cuerpo?.texto === "string" ? [...cuerpo.texto.trim()].slice(0, LARGO).join("") : "";
  if (!texto) return error("Escribe algo para recordar.", 400);
  const { data, error: e } = await supabase.from("memoria").insert({ owner_id: user.id, texto, fuente: "dueño" }).select(COLUMNAS).single();
  if (e || !data) {
    if (e?.code === "23514") return error("Llegaste al máximo. Borra algo para agregar más.", 409);
    console.error("[memoria] no se pudo guardar", { code: e?.code, message: e?.message });
    return error("No se pudo guardar. Intenta de nuevo.", 500);
  }
  return NextResponse.json({ recuerdo: data });
}

export async function DELETE(req: NextRequest) {
  const { supabase, user } = await sesion();
  if (!user) return error("Tu sesión terminó. Vuelve a entrar.", 401);
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!ID.test(id)) return error("No se encontró.", 400);
  const { error: e } = await supabase.from("memoria").delete().eq("owner_id", user.id).eq("id", id);
  if (e) {
    console.error("[memoria] no se pudo borrar", { code: e.code, message: e.message });
    return error("No se pudo borrar.", 500);
  }
  return NextResponse.json({ ok: true });
}
