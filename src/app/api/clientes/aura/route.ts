import { NextResponse, type NextRequest } from "next/server";
import { pasarLimite } from "@/lib/seguridad";
import { createClient } from "@/lib/supabase/server";
import { clienteServicio } from "@/lib/supabase/servicio";
import { regresarAAura } from "@/lib/whatsapp/casos";

/**
 * Clientes › ficha: «Que Aura lo vuelva a atender» (capa 2, pase a humano). El cliente que te pasó
 * Aura para que lo decidieras vuelve con ella. Solo con sesión, solo tus clientes (owner_id) y con tope.
 */
const TELEFONO = /^[0-9]{6,20}$/;
const error = (texto: string, status: number) => NextResponse.json({ error: texto }, { status });

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return error("Tu sesión terminó. Vuelve a entrar.", 401);
  const cuerpo = (await req.json().catch(() => null)) as { telefono?: unknown } | null;
  const telefono = typeof cuerpo?.telefono === "string" && TELEFONO.test(cuerpo.telefono) ? cuerpo.telefono : null;
  if (!telefono) return error("No entendí de qué cliente.", 400);
  if (!(await pasarLimite(`clientes_aura:${user.id}`, 30, 3600, false))) return error("Ya lo intentaste muchas veces en esta hora. Espera un rato.", 429);
  const admin = clienteServicio();
  if (!admin) return error("No se pudo en este momento. Intenta de nuevo.", 503);
  // En México el mismo celular llega con o sin el «1» después del 52: se prueban los dos
  const mx = /^52(\d{10})$/.exec(telefono);
  const variantes = mx ? [telefono, `521${mx[1]}`] : [telefono];
  let listo = false;
  for (const t of variantes) if (await regresarAAura(admin, user.id, t)) listo = true;
  if (!listo) return error("Ese cliente ya lo estaba atendiendo Aura.", 409);
  return NextResponse.json({ ok: true, mensaje: "Listo: Aura lo vuelve a atender." });
}
