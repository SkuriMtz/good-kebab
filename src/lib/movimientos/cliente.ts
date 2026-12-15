import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { obtenerToken } from "../conexiones/tokens";
import { crearPlantillaRecordatorio, estadoPlantillaRecordatorio, mandarBotones, mandarRecordatorioPlantilla, mandarTexto, NUMERO, textoRecordatorio } from "../whatsapp/cloud";

/**
 * LE ESCRIBE AL CLIENTE por el WhatsApp del negocio (la confirmación de su cita,
 * su link de pago, el recordatorio del día antes). Solo a quien le escribió al
 * negocio en las últimas 24 horas: WhatsApp no deja escribirle libre a nadie más
 * (y así Atendel nunca le escribe a un número que no llegó solo). Lo que sale se
 * guarda en whatsapp_mensajes, como lo que contesta Aura.
 */

/** Las 24 horas de WhatsApp, con 5 minutos de margen. */
const VENTANA_MS = 24 * 3_600_000 - 5 * 60_000;

export type EnvioCliente = { ok: true } | { ok: false; error: string; fueraDeVentana?: boolean };

/** ¿Ese cliente le escribió al negocio en las últimas 24 horas? */
export async function dentroDeVentana(admin: SupabaseClient, dueno: string, telefono: string, ahora = Date.now()): Promise<boolean> {
  const { data } = await admin
    .from("whatsapp_mensajes")
    .select("creado_en")
    .eq("owner_id", dueno)
    .eq("telefono", telefono)
    .eq("direccion", "entrante")
    .order("creado_en", { ascending: false })
    .limit(1)
    .maybeSingle();
  return Boolean(data?.creado_en) && ahora - new Date(String(data!.creado_en)).getTime() < VENTANA_MS;
}

/** `botones`: para contestar de un toque (los recordatorios: «Confirmo» o «Cambiar cita»). */
export async function mandarAlCliente(
  admin: SupabaseClient,
  dueno: string,
  c: { telefono: string; nombre?: string | null; texto: string; botones?: { id: string; titulo: string }[] },
): Promise<EnvioCliente> {
  if (!NUMERO.test(c.telefono)) return { ok: false, error: "El número del cliente no es válido." };
  const texto = c.texto.trim().slice(0, 1500);
  if (!texto) return { ok: false, error: "El mensaje está vacío." };
  if (!(await dentroDeVentana(admin, dueno, c.telefono)))
    return { ok: false, fueraDeVentana: true, error: "WhatsApp solo deja escribirle libre a un cliente en las 24 horas después de su último mensaje." };
  const { data: numero } = await admin.from("whatsapp_numeros").select("phone_number_id").eq("owner_id", dueno).order("creado_en", { ascending: false }).limit(1).maybeSingle();
  if (!numero?.phone_number_id) return { ok: false, error: "Tu número de WhatsApp ya no está conectado." };
  let token: string;
  try {
    token = (await obtenerToken(admin, dueno, "meta")).access_token;
  } catch {
    return { ok: false, error: "No pude usar tu conexión con Meta (vuelve a conectarla)." };
  }
  const envio = c.botones?.length
    ? await mandarBotones({ token, phoneNumberId: String(numero.phone_number_id), a: c.telefono, texto, botones: c.botones })
    : await mandarTexto({ token, phoneNumberId: String(numero.phone_number_id), a: c.telefono, texto });
  if (!envio.ok) return { ok: false, error: envio.error };
  const { error } = await admin
    .from("whatsapp_mensajes")
    .insert({ owner_id: dueno, telefono: c.telefono, nombre: c.nombre ?? null, direccion: "saliente", texto, wa_id: envio.waId, estado: "enviado", autor: "lola" });
  if (error) console.error("Movimientos: no se guardó lo que salió", { code: error.code, message: error.message });
  return { ok: true };
}

/**
 * El recordatorio con la PLANTILLA del negocio (cuando ya pasaron las 24 horas). Si la plantilla
 * no existe, se la pide a Meta (una vez) y por ahora no sale; si Meta la está revisando o la
 * rechazó, tampoco: quien llama le avisa al dueño para que se la recuerde él.
 */
export async function recordarConPlantilla(
  admin: SupabaseClient,
  dueno: string,
  c: { telefono: string; nombre?: string | null; variables: [string, string, string, string] },
): Promise<EnvioCliente & { plantilla?: "pedida" | "en_revision" | "rechazada" }> {
  if (!NUMERO.test(c.telefono)) return { ok: false, error: "El número del cliente no es válido." };
  const { data: numero } = await admin.from("whatsapp_numeros").select("phone_number_id, waba_id").eq("owner_id", dueno).order("creado_en", { ascending: false }).limit(1).maybeSingle();
  if (!numero?.phone_number_id || !numero.waba_id) return { ok: false, error: "No encontré tu cuenta de WhatsApp Business (vuelve a conectar Meta)." };
  let token: string;
  try {
    token = (await obtenerToken(admin, dueno, "meta")).access_token;
  } catch {
    return { ok: false, error: "No pude usar tu conexión con Meta (vuelve a conectarla)." };
  }
  const estado = await estadoPlantillaRecordatorio(token, String(numero.waba_id));
  if (estado === "no_existe") {
    const pedida = await crearPlantillaRecordatorio(token, String(numero.waba_id));
    return pedida
      ? { ok: false, plantilla: "pedida", error: "Le pedí a Meta aprobar el mensaje de recordatorio (tarda de minutos a un día); en cuanto lo apruebe, los recordatorios salen solos." }
      : { ok: false, error: "No pude pedirle a Meta el mensaje de recordatorio (revisa que tu conexión con Meta tenga el permiso de WhatsApp Business)." };
  }
  if (estado === "en_revision") return { ok: false, plantilla: "en_revision", error: "Meta todavía está revisando el mensaje de recordatorio." };
  if (estado === "rechazada") return { ok: false, plantilla: "rechazada", error: "Meta no aprobó el mensaje de recordatorio." };
  if (estado !== "aprobada") return { ok: false, error: "Meta no respondió." };
  const envio = await mandarRecordatorioPlantilla({ token, phoneNumberId: String(numero.phone_number_id), a: c.telefono, variables: c.variables });
  if (!envio.ok) return { ok: false, error: envio.error };
  const { error } = await admin
    .from("whatsapp_mensajes")
    .insert({ owner_id: dueno, telefono: c.telefono, nombre: c.nombre ?? null, direccion: "saliente", texto: textoRecordatorio(c.variables).slice(0, 4096), wa_id: envio.waId, estado: "enviado", autor: "lola" });
  if (error) console.error("Movimientos: no se guardó el recordatorio", { code: error.code, message: error.message });
  return { ok: true };
}

/** Si el negocio todavía no tiene la plantilla de recordatorios, se la pide a Meta (así, para el día antes, ya está aprobada). */
export async function pedirPlantillaSiFalta(admin: SupabaseClient, dueno: string): Promise<void> {
  const { data: numero } = await admin.from("whatsapp_numeros").select("waba_id").eq("owner_id", dueno).order("creado_en", { ascending: false }).limit(1).maybeSingle();
  if (!numero?.waba_id) return;
  const token = (await obtenerToken(admin, dueno, "meta")).access_token;
  if ((await estadoPlantillaRecordatorio(token, String(numero.waba_id))) === "no_existe") await crearPlantillaRecordatorio(token, String(numero.waba_id));
}
