import { NextResponse, after, type NextRequest } from "next/server";
import { limpiarAjustes } from "@/lib/ajustes";
import { cargarCuenta } from "@/lib/cuenta";
import { crearTareaDePlan, partesDe, rehacerPlan } from "@/lib/plan-accion";
import { pasarLimite } from "@/lib/seguridad";
import { createClient } from "@/lib/supabase/server";
import { clienteServicio } from "@/lib/supabase/servicio";
import { apartarTarea, ejecutarTarea } from "@/lib/tareas";
import { Gasto } from "@/lib/uso";

/**
 * Bandeja › Para revisar: el plan de Mira (tabla trabajos).
 * - { id, accion: "cambios", texto }: Mira lo rehace con lo que pides (sin ir al chat).
 * - { id, accion: "aprobar" }: Atendel lo hace ya (tarea de una vez, «de fuera»: lo que sale a otros espera).
 * Solo con sesión, solo planes tuyos (owner_id) y con tope de intentos.
 */
export const maxDuration = 300;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const error = (texto: string, status: number) => NextResponse.json({ error: texto }, { status });

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return error("Tu sesión terminó. Vuelve a entrar.", 401);

  const cuerpo = (await req.json().catch(() => null)) as { id?: unknown; accion?: unknown; texto?: unknown } | null;
  const id = typeof cuerpo?.id === "string" && UUID.test(cuerpo.id) ? cuerpo.id : null;
  const accion = cuerpo?.accion === "cambios" || cuerpo?.accion === "aprobar" ? cuerpo.accion : null;
  if (!id || !accion) return error("No entendí qué hacer con el plan.", 400);
  if (!(await pasarLimite(`bandeja_plan:${user.id}`, 20, 3600, false))) return error("Ya hiciste muchos cambios en esta hora. Espera un rato.", 429);

  const admin = clienteServicio();
  if (!admin) return error("No se pudo en este momento. Intenta de nuevo.", 503);
  const { data: fila, error: e } = await admin.from("trabajos").select("id, titulo, partes, revision").eq("owner_id", user.id).eq("id", id).maybeSingle();
  if (e) console.error("plan: no se pudo leer", e.code, e.message);
  if (!fila) return error("No encontré ese plan.", 404);
  const partes = partesDe(fila.partes);
  if (!partes.length) return error("Ese plan no trae pasos.", 400);
  const titulo = String(fila.titulo);

  if (accion === "aprobar") {
    if (fila.revision === "aprobado") return error("Ya lo aprobaste: Atendel ya lo está haciendo.", 409);
    const { data: filaAj } = await admin.from("ajustes_cuenta").select("datos").eq("owner_id", user.id).maybeSingle();
    const tarea = await crearTareaDePlan(admin, user.id, limpiarAjustes(filaAj?.datos).zonaHoraria, titulo, partes);
    if (!tarea) return error("No se pudo poner a trabajar el plan. Intenta de nuevo.", 500);
    await admin.from("trabajos").update({ revision: "aprobado", revisado_en: new Date().toISOString() }).eq("owner_id", user.id).eq("id", id);
    // Empieza ya (si el trabajo de cada 10 minutos la toma antes, apartarTarea evita hacerla dos veces)
    after(async () => {
      try {
        if (await apartarTarea(admin, tarea)) await ejecutarTarea(admin, tarea);
      } catch (x) {
        console.error("plan: no se pudo hacer", x instanceof Error ? x.message : "error");
      }
    });
    return NextResponse.json({ ok: true });
  }

  const pedido = typeof cuerpo?.texto === "string" ? cuerpo.texto.trim().slice(0, 1000) : "";
  if (pedido.length < 3) return error("Escribe qué le cambias al plan.", 400);
  const cuenta = await cargarCuenta(admin, user.id);
  const gasto = new Gasto();
  let nuevo: Awaited<ReturnType<typeof rehacerPlan>> = null;
  try {
    nuevo = await rehacerPlan({ negocio: cuenta.negocio, titulo, partes, pedido, gasto });
  } catch (x) {
    console.error("plan: la IA no rehízo el plan", x instanceof Error ? x.message : "error");
  } finally {
    if (gasto.costo > 0) await admin.from("trabajo_uso").insert({ owner_id: user.id, costo: Math.max(1, Math.min(Math.round(gasto.costo), 5_000_000)), entrada: gasto.entrada, salida: gasto.salida, modelo: gasto.modelo.slice(0, 60) });
  }
  if (!nuevo) return error("No pude rehacer el plan. Intenta otra vez.", 502);
  const { error: e2 } = await admin
    .from("trabajos")
    .update({ partes: nuevo.partes, ...(nuevo.resumen ? { detalle: nuevo.resumen } : {}), revision: "revisar", revisado_en: null })
    .eq("owner_id", user.id)
    .eq("id", id);
  if (e2) {
    console.error("plan: no se guardó el plan nuevo", e2.code, e2.message);
    return error("No se pudo guardar el plan nuevo. Intenta de nuevo.", 500);
  }
  return NextResponse.json({ partes: nuevo.partes, detalle: nuevo.resumen || null });
}
