import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { citar } from "../avisos";
import { nombreSeguro, notificar } from "../notificar";
import { explicaFallo } from "./cloud";

/**
 * Meta aceptó un mensaje y después avisó que NO lo entregó (31 dic: la respuesta de Aura se quedó en el
 * camino y el dueño no lo vio en ningún lado). Se marca, se avisa y, si contestaba a alguien que escribió
 * en las últimas 24 h, vuelve a la Bandeja con el motivo y lo que no llegó, para mandarlo de nuevo. Nada se
 * reintenta solo.
 */
export async function noSeEntrego(admin: SupabaseClient, dueno: string, s: { waId: string; error: string | null; codigo: number | null }, ahora = Date.now()): Promise<void> {
  const porQue = explicaFallo(s.codigo, s.error);
  const { data: fallido } = await admin
    .from("whatsapp_mensajes")
    .update({ estado: "error", motivo: porQue.slice(0, 300) })
    .eq("wa_id", s.waId)
    .eq("owner_id", dueno)
    .eq("direccion", "saliente")
    .neq("estado", "error")
    .select("telefono, nombre, texto")
    .maybeSingle();
  if (!fallido) return;
  // Solo el código de Meta: nada del cliente
  console.error("WhatsApp: Meta no entregó un mensaje", { codigo: s.codigo });

  const { data: ultimo } = await admin
    .from("whatsapp_mensajes")
    .select("id, estado, borrador, motivo")
    .eq("owner_id", dueno)
    .eq("telefono", fallido.telefono)
    .eq("direccion", "entrante")
    .gt("creado_en", new Date(ahora - 24 * 3_600_000).toISOString())
    .order("creado_en", { ascending: false })
    .limit(1)
    .maybeSingle();
  let enBandeja = false;
  if (ultimo && (ultimo.estado === "respondido" || ultimo.estado === "esperando_ok")) {
    const espera = ultimo.estado === "esperando_ok";
    const { data: vuelve } = await admin
      .from("whatsapp_mensajes")
      .update({
        estado: "error",
        motivo: notaNoLlego(porQue, espera && typeof ultimo.motivo === "string" ? ultimo.motivo : ""),
        // Lo que ya esperaba tu decisión se queda como estaba; si no, lo que no llegó
        borrador: espera ? (ultimo.borrador ?? null) : String(fallido.texto ?? "").slice(0, 4096),
      })
      .eq("id", ultimo.id)
      .eq("owner_id", dueno)
      .eq("estado", ultimo.estado)
      .select("id")
      .maybeSingle();
    enBandeja = Boolean(vuelve);
  }
  await notificar(admin, dueno, {
    tipo: "mensaje_no_llego",
    agente: "lola",
    chat: `No le llegó a ${citar(fallido.nombre, 80) || `+${fallido.telefono}`} el mensaje de WhatsApp que le mandamos. ${citar(porQue, 300)}${enBandeja ? " Lo dejé en [Bandeja › Para aprobar](/panel?vista=pendientes) para mandarlo de nuevo." : ""}`,
    corto: `A ${nombreSeguro(fallido.nombre, "un cliente")} no le llegó un mensaje de WhatsApp.`,
    ...(enBandeja ? { enlace: "/panel?vista=pendientes" } : {}),
  });
}

/** El motivo que ves en la Bandeja (300 letras). Si había una advertencia («Ojo…»), sigue al principio. */
export function notaNoLlego(porQue: string, antes: string): string {
  const aviso = `No le llegó mi respuesta. ${porQue}`.slice(0, 220);
  return (antes.startsWith("Ojo") ? `${antes.slice(0, 298 - aviso.length)} ${aviso}` : `${aviso} ${antes}`).trim().slice(0, 300);
}
