import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hacerOEsperarDetalle, type OpcionesAcciones } from "../acciones";
import { ErrorArgs } from "../conexiones/http";
import { herramientaPorNombre } from "../conexiones/registro";
import { pasarLimite } from "../seguridad";
import type { Celda } from "../conexiones/hojas";
import { conexionesVigentes } from "../conexiones/tokens";
import { corredor } from "../herramientas/preparar";
import { appsActivas } from "./apps";

/**
 * LAS HOJAS DE ATENDEL en tu Google Sheets (o en Excel, si usas Microsoft): «Pagos — Atendel» (los pagos que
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
  pedidos: { nombre: "Pedidos — Atendel", pestana: "Pedidos", encabezados: ["Fecha", "Tienda", "Pedido", "Cliente", "Productos", "Total", "Moneda", "Estado de pago"] },
} as const;

export type TipoHoja = keyof typeof HOJAS;

/** Las apps de hojas de cálculo que sirven, en orden de preferencia. */
const APPS_HOJA = {
  google_sheets: { crear: "sheets_crear_hoja", agregar: "sheets_agregar_filas" },
  excel: { crear: "excel_crear_libro", agregar: "excel_agregar_filas" },
} as const;
type AppHoja = keyof typeof APPS_HOJA;

/** ¿Tiene alguna app de hojas (Google Sheets o Excel) conectada? */
export const tieneHojas = (activas: Set<string>) => activas.has("google_sheets") || activas.has("excel");

/** Lo que dice la app al crear la hoja: su id (y, en Excel, el nombre real del archivo, por si OneDrive le agregó un número). */
function hojaCreada(app: AppHoja, resultado: string, nombre: string): { id: string; nombre: string } | null {
  if (app === "google_sheets") {
    const id = /\/spreadsheets\/d\/([A-Za-z0-9_-]{10,200})/.exec(resultado)?.[1];
    return id ? { id, nombre } : null;
  }
  const id = /\(id ([A-Za-z0-9_!.=-]{5,400})\)/.exec(resultado)?.[1];
  const real = /creé «([^»]{1,150})»/.exec(resultado)?.[1];
  return id ? { id, nombre: real ?? `${nombre}.xlsx` } : null;
}

/** Agrega filas a la hoja de ese tipo (la crea si hace falta), en Google Sheets o en Excel. Regresa true si quedaron. */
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
  const def = HOJAS[tipo];
  const activas = appsActivas(await conexionesVigentes(admin, dueno).catch(() => []));

  let { data: hoja } = await admin.from("hojas_atendel").select("spreadsheet_id, nombre, app").eq("owner_id", dueno).eq("tipo", tipo).maybeSingle();
  // La que ya tienes, si su app sigue conectada; si no, una nueva en la app que sí tengas
  if (hoja && !activas.has(String(hoja.app))) hoja = null;
  const app: AppHoja | null = hoja ? (String(hoja.app) as AppHoja) : activas.has("google_sheets") ? "google_sheets" : activas.has("excel") ? "excel" : null;
  if (!app) return false;
  const crear = herramientaPorNombre(APPS_HOJA[app].crear);
  const agregar = herramientaPorNombre(APPS_HOJA[app].agregar);
  if (!crear || !agregar) return false;

  if (!hoja) {
    // Si crearla ya espera tu aprobación, no se pide otra vez
    const campo = app === "google_sheets" ? "titulo" : "nombre";
    // args va cifrado (cifrado-datos.ts): no se busca en la base, se compara ya descifrado
    const { data: esperando } = await admin.from("acciones").select("args").eq("owner_id", dueno).eq("estado", "esperando").eq("herramienta", crear.nombre).limit(500);
    if ((esperando ?? []).some((a) => (a.args as Record<string, unknown> | null)?.[campo] === def.nombre)) return false;
    // Una sola creación a la vez por cuenta y tipo (si el cron de pagos y un mensaje coinciden, no salen dos hojas)
    if (!(await pasarLimite(`hoja_crear:${dueno}:${tipo}`, 1, 120, false))) return false;
    const args = app === "google_sheets" ? { titulo: def.nombre, encabezados: [...def.encabezados], pestana: def.pestana } : { nombre: def.nombre, encabezados: [...def.encabezados] };
    const d = await hacerOEsperarDetalle(dueno, crear, args, reglas, () => correr(crear, args, AbortSignal.timeout(20_000)), agente);
    if (d.estado !== "hecho") return false;
    const nueva = hojaCreada(app, d.resultado, def.nombre);
    if (!nueva) return false;
    await admin.from("hojas_atendel").upsert({ owner_id: dueno, tipo, spreadsheet_id: nueva.id, nombre: nueva.nombre, app }, { onConflict: "owner_id,tipo" });
    hoja = { spreadsheet_id: nueva.id, nombre: nueva.nombre, app };
  }
  const args =
    app === "google_sheets"
      ? { spreadsheetId: String(hoja.spreadsheet_id), nombre_hoja: String(hoja.nombre), filas }
      : { id: String(hoja.spreadsheet_id), nombre_archivo: String(hoja.nombre), filas };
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
