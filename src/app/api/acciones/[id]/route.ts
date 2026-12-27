import { NextRequest, NextResponse } from "next/server";
import { limpiarAjustes } from "@/lib/ajustes";
import { aparatoDe } from "@/lib/aparato";
import { citar } from "@/lib/avisos";
import { APP_POR_ID } from "@/lib/conexiones/catalogo";
import { ErrorPermiso } from "@/lib/conexiones/http";
import { limpiarCorto, notificar } from "@/lib/notificar";
import { conexionesVigentes } from "@/lib/conexiones/tokens";
import { ErrorIncierto, mensajeError } from "@/lib/herramientas/ciclo";
import { corredor } from "@/lib/herramientas/preparar";
import { buscarHerramienta } from "@/lib/movimientos/herramientas";
import { createClient } from "@/lib/supabase/server";
import { clienteServicio } from "@/lib/supabase/servicio";

/**
 * POST /api/acciones/[id]  { accion: "aprobar" | "descartar" }
 *
 * Tu decisión sobre algo que Atendel dejó en espera de tu aprobación (crear o mover una
 * cita, mandar un correo, crear una tarea…; src/lib/acciones.ts).
 * - Con tu sesión (RLS): solo lo de tu cuenta.
 * - Se "toma" primero: dos clics seguidos no lo hacen dos veces.
 * - Se hace con TU conexión de esa app, con lo que viste en el resumen; si la
 *   app ya no está conectada, no se hace.
 * - Nunca se dice que se hizo si la app no lo confirmó.
 */

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const error = (mensaje: string, status: number) => NextResponse.json({ error: mensaje }, { status });

/**
 * GET /api/acciones/[id]: lo que se ve en la ventana de aprobar (AprobarAccion.tsx). Va por aquí y no
 * directo a la base desde el navegador: la acción se guarda cifrada (cifrado-datos.ts).
 */
export async function GET(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  if (!UUID.test(params.id)) return error("No existe eso.", 404);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return error("Tu sesión terminó. Vuelve a entrar.", 401);
  const { data, error: e } = await supabase.from("acciones").select("resumen, motivo, estado, app, args, resultado").eq("id", params.id).eq("owner_id", user.id).maybeSingle();
  if (e) {
    console.error("[acciones] no se pudo leer", { code: e.code, message: e.message });
    return error("No se pudo leer.", 500);
  }
  if (!data) return error("No existe eso.", 404);
  return NextResponse.json({ accion: data }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  if (!UUID.test(params.id)) return error("No existe eso.", 404);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return error("Tu sesión terminó. Vuelve a entrar.", 401);
  let accion: unknown;
  try {
    accion = ((await req.json()) as { accion?: unknown }).accion;
  } catch {
    return error("No entendí qué hacer.", 400);
  }
  if (accion !== "aprobar" && accion !== "descartar") return error("No entendí qué hacer.", 400);

  const { data: fila } = await supabase.from("acciones").select("id, herramienta, app, args, estado, resumen").eq("id", params.id).eq("owner_id", user.id).maybeSingle();
  if (!fila) return error("No existe eso.", 404);
  if (fila.estado !== "esperando") return error("Eso ya se resolvió.", 409);
  const admin = clienteServicio();
  if (!admin) return error("Falta SUPABASE_SERVICE_ROLE_KEY en Vercel.", 503);

  // Se toma solo si sigue esperando: dos clics no lo hacen dos veces
  const { data: tomada } = await supabase
    .from("acciones")
    .update({ estado: accion === "descartar" ? "descartada" : "haciendo" })
    .eq("id", fila.id)
    .eq("owner_id", user.id)
    .eq("estado", "esperando")
    .select("id")
    .maybeSingle();
  if (!tomada) return error("Eso ya se resolvió.", 409);
  const ahora = () => new Date().toISOString();
  if (accion === "descartar") {
    await admin.from("acciones").update({ resuelto_en: ahora() }).eq("id", fila.id).eq("owner_id", user.id);
    return NextResponse.json({ estado: "descartada", mensaje: "Listo: no se hizo nada." });
  }

  const fallo = async (mensaje: string, status: number, incierto = false) => {
    const titulo = incierto ? "No sé si se hizo lo que aprobaste" : "No se pudo hacer lo que aprobaste";
    await admin.from("acciones").update({ estado: "error", resultado: mensaje.slice(0, 2000), resuelto_en: ahora() }).eq("id", fila.id).eq("owner_id", user.id);
    // Queda en el chat de Avisos; la notificación, solo a tus otros aparatos (en este ya lo estás viendo)
    await notificar(admin, user.id, {
      tipo: "accion_fallo",
      agente: "iris",
      chat: `${titulo}: ${citar(fila.resumen, 300)}.\n\n${citar(mensaje, 400)}`,
      corto: `${titulo}: ${limpiarCorto(fila.resumen, 160)}.`,
      excepto: aparatoDe(req),
    });
    return error(mensaje, status);
  };
  // Las de las apps y las que además le avisan al cliente por WhatsApp (src/lib/movimientos)
  const h = buscarHerramienta(String(fila.herramienta));
  if (!h?.hace || h.app !== fila.app) return fallo("Eso ya no se puede hacer desde aquí.", 409);
  const app = APP_POR_ID[h.app];
  const conexiones = await conexionesVigentes(supabase, user.id);
  if (!conexiones.some((c) => c.estado === "activa" && c.apps.includes(h.app)))
    return fallo(`${app?.nombre ?? "Esa app"} ya no está conectada. Conéctala en Tu negocio → Apps y vuelve a pedírselo a Atendel.`, 409);

  const { data: filaAjustes } = await supabase.from("ajustes_cuenta").select("datos").eq("owner_id", user.id).maybeSingle();
  const zona = limpiarAjustes(filaAjustes?.datos).zonaHoraria;
  const args = fila.args && typeof fila.args === "object" && !Array.isArray(fila.args) ? (fila.args as Record<string, unknown>) : {};
  try {
    const resultado = await corredor(supabase, user.id, zona)(h, args, AbortSignal.timeout(25_000));
    await admin.from("acciones").update({ estado: "hecha", resultado: resultado.slice(0, 2000), resuelto_en: ahora() }).eq("id", fila.id).eq("owner_id", user.id);
    return NextResponse.json({ estado: "hecha", mensaje: resultado.slice(0, 400) });
  } catch (e) {
    // Falta el permiso de hacer cosas (se pide la primera vez): no es un fallo, sigue en espera de tu aprobación
    if (e instanceof ErrorPermiso && e.enlace) {
      await admin.from("acciones").update({ estado: "esperando" }).eq("id", fila.id).eq("owner_id", user.id).eq("estado", "haciendo");
      return NextResponse.json(
        { error: `Para ${e.que}, Atendel necesita tu permiso en ${app?.nombre ?? "esa app"}. Se da una sola vez; luego vuelve a aprobarlo.`, permiso: { enlace: e.enlace } },
        { status: 403 },
      );
    }
    // Se quedó sin respuesta: no se sabe si se hizo (nunca «falló, intenta de nuevo»: podría repetirse)
    if (e instanceof ErrorIncierto) return fallo(e.paraPersona, 504, true);
    return fallo(mensajeError(e, app?.nombre ?? "la app").replace(/^No se pudo usar la herramienta: /, "").replace(/ Díselo a la persona tal cual\.$/, ""), 502);
  }
}
