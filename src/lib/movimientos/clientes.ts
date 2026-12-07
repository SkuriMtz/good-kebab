import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hacerOEsperarDetalle, type OpcionesAcciones } from "../acciones";
import { herramientaPorNombre } from "../conexiones/registro";
import { corredor } from "../herramientas/preparar";
import { argsCliente, LIBRETAS } from "./apps";
import { anotarEnHojaAtendel, tieneHojas } from "./hojas";

/**
 * UN CLIENTE NUEVO, EN TODAS TUS LIBRETAS: tu CRM (HubSpot, Pipedrive, Zoho,
 * Kommo) y tus contactos de Google y de Outlook, los que tengas conectados.
 * En tus contactos se busca antes (si ya está, no se repite). Si no tienes
 * ninguna libreta pero sí Google Sheets o Excel, va a tu hoja «Clientes —
 * Atendel». Cada guardado pasa por «Crear y cambiar cosas en tus apps»
 * (src/lib/acciones.ts) con los datos ya limpios que da quien llama.
 * Regresa dónde quedó (los nombres de las apps), o [] si en ningún lado.
 */

export type DatosCliente = { nombre: string; telefono: string; correo: string; canal: string };

export async function guardarClienteEnTodas(
  admin: SupabaseClient,
  dueno: string,
  c: DatosCliente,
  o: { zona: string; autonomia: OpcionesAcciones["autonomia"]; origen: OpcionesAcciones["origen"]; agente: "lola" | "clara" | "victor" | "iris"; activas: Set<string> },
): Promise<string[]> {
  if (!c.nombre && !c.telefono && !c.correo) return [];
  const correr = corredor(admin, dueno, o.zona);
  const reglas: OpcionesAcciones = { autonomia: o.autonomia, origen: o.origen, externo: () => true, zona: o.zona, receta: true, callado: true };
  const libretas = LIBRETAS.filter((l) => o.activas.has(l.app));
  const quedo: string[] = [];

  if (!libretas.length) {
    if (!tieneHojas(o.activas)) return [];
    const hoy = new Intl.DateTimeFormat("es-MX", { timeZone: o.zona, dateStyle: "short" }).format(new Date());
    const ok = await anotarEnHojaAtendel(admin, dueno, "clientes", [[hoy, c.nombre, c.telefono ? `+${c.telefono.replace(/^\+/, "")}` : "", c.correo, c.canal]], { zona: o.zona, autonomia: o.autonomia, origen: o.origen, agente: o.agente }).catch(() => false);
    return ok ? ["tu hoja «Clientes — Atendel»"] : [];
  }

  for (const l of libretas) {
    try {
      // En tus contactos se busca antes: por teléfono o correo en Google; por nombre en Outlook
      if (l.buscar) {
        const b = herramientaPorNombre(l.buscar);
        const consulta = l.app === "google_contacts" ? c.telefono.replace(/\D/g, "").slice(-10) || c.correo : c.nombre;
        if (b && consulta) {
          const r = await correr(b, { consulta }, AbortSignal.timeout(15_000)).catch(() => null);
          if (r === null || !/^No hay contactos/.test(r)) continue;
        }
      }
      const h = herramientaPorNombre(l.crear);
      if (!h) continue;
      const args = argsCliente(l.app, { nombre: c.nombre, telefono: c.telefono.replace(/^\+/, ""), correo: c.correo, nota: `Llegó por ${c.canal} (lo guardó Atendel).`, canal: c.canal });
      const d = await hacerOEsperarDetalle(dueno, h, args, reglas, () => correr(h, args, AbortSignal.timeout(15_000)), o.agente);
      if (d.estado === "hecho") quedo.push(APPS_NOMBRE[l.app] ?? l.app);
    } catch (e) {
      console.error("Movimientos: el cliente no se guardó en", l.app, e instanceof Error ? e.message : e);
    }
  }
  return quedo;
}

const APPS_NOMBRE: Record<string, string> = {
  hubspot: "HubSpot",
  pipedrive: "Pipedrive",
  zoho_crm: "Zoho CRM",
  kommo: "Kommo",
  google_contacts: "tus Contactos de Google",
  outlook_contacts: "tus contactos de Outlook",
};
