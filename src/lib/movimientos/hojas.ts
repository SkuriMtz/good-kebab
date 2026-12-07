import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hacerOEsperarDetalle, type OpcionesAcciones } from "../acciones";
import { ErrorArgs } from "../conexiones/http";
import { herramientaPorNombre } from "../conexiones/registro";
import { pasarLimite } from "../seguridad";
import type { Celda } from "../conexiones/hojas";
import { corredor } from "../herramientas/preparar";

/**
 * LAS HOJAS DE ATENDEL en tu Google Sheets: «Pagos — Atendel» (los pagos que
 * entran) y «Clientes — Atendel» (tus clientes nuevos, si no tienes CRM ni
 * contactos conectados). La primera vez la crea con sus encabezados y la
 * recuerda (tabla hojas_atendel, migración 0044); luego solo agrega filas al
 * final. Si la borras o le cambias el nombre, la siguiente vez crea otra.
 * Todo pasa por «Crear y cambiar cosas en tus apps» (src/lib/acciones.ts) y
 * cada celda por celdaSegura (nunca una fórmula que saque datos).
 */

export const HOJAS = {
  pagos: { nombre: "Pagos — Atendel", pestana: "Pagos", encabezados: ["Fecha", "Quién pagó", "Correo", "Concepto", "Monto", "Moneda", "App", "Id del pago"] },
  clientes: { nombre: "Clientes — Atendel", pestana: "Clientes", encabezados: ["Fecha", "Nombre", "Teléfono", "Correo", "Cómo llegó"] },
} as const;

export type TipoHoja = keyof typeof HOJAS;

/** Agrega filas a la hoja de ese tipo (la crea si hace falta). Regresa true si quedaron. */
export async function anotarEnHojaAtendel(
  admin: SupabaseClient,
  dueno: string,
  tipo: TipoHoja,
  filas: Celda[][],
  o: { zona: string; autonomia: OpcionesAcciones["autonomia"]; origen?: OpcionesAcciones["origen"]; agente?: "lola" | "clara" | "victor" | "iris" },
): Promise<boolean> {
  if (!filas.length) return false;
  const correr = corredor(admin, dueno, o.zona);
  const reglas: OpcionesAcciones = { autonomia: o.autonomia, origen: o.origen ?? "trabajo", externo: () => true, zona: o.zona, receta: true, callado: true };
  const agente = o.agente ?? "iris";
  const crear = herramientaPorNombre("sheets_crear_hoja");
  const agregar = herramientaPorNombre("sheets_agregar_filas");
  if (!crear || !agregar) return false;
  const def = HOJAS[tipo];

  let { data: hoja } = await admin.from("hojas_atendel").select("spreadsheet_id, nombre").eq("owner_id", dueno).eq("tipo", tipo).maybeSingle();
  if (!hoja) {
    // Si crearla ya espera tu aprobación, no se pide otra vez
    const { count: esperando } = await admin.from("acciones").select("id", { count: "exact", head: true }).eq("owner_id", dueno).eq("estado", "esperando").eq("herramienta", crear.nombre).eq("args->>titulo", def.nombre);
    if ((esperando ?? 0) > 0) return false;
    // Una sola creación a la vez por cuenta y tipo (si el cron de pagos y un mensaje coinciden, no salen dos hojas)
    if (!(await pasarLimite(`hoja_crear:${dueno}:${tipo}`, 1, 120, false))) return false;
    const args = { titulo: def.nombre, encabezados: [...def.encabezados], pestana: def.pestana };
    const d = await hacerOEsperarDetalle(dueno, crear, args, reglas, () => correr(crear, args, AbortSignal.timeout(20_000)), agente);
    if (d.estado !== "hecho") return false;
    const id = /\/spreadsheets\/d\/([A-Za-z0-9_-]{10,200})/.exec(d.resultado)?.[1];
    if (!id) return false;
    await admin.from("hojas_atendel").upsert({ owner_id: dueno, tipo, spreadsheet_id: id, nombre: def.nombre }, { onConflict: "owner_id,tipo" });
    hoja = { spreadsheet_id: id, nombre: def.nombre };
  }
  const args = { spreadsheetId: String(hoja.spreadsheet_id), nombre_hoja: String(hoja.nombre), filas };
  try {
    const d = await hacerOEsperarDetalle(dueno, agregar, args, reglas, () => correr(agregar, args, AbortSignal.timeout(20_000)), agente);
    return d.estado === "hecho";
  } catch (e) {
    // La borraste (404) o le cambiaste el nombre («No lo hice: … se llama …»): la próxima vez se crea otra
    const borrada = (e as { status?: unknown })?.status === 404 || (e instanceof ErrorArgs && /^No lo hice: /.test(e.message));
    if (borrada) await admin.from("hojas_atendel").delete().eq("owner_id", dueno).eq("tipo", tipo);
    throw e;
  }
}
