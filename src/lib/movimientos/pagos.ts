import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { limpiarAjustes } from "../ajustes";
import { citar } from "../avisos";
import { pedirJson } from "../conexiones/http";
import { desdeCentavos, type PagoEntrante } from "../conexiones/proveedores/comun-ventas";
import { pagosEntrantesConekta } from "../conexiones/proveedores/conekta";
import { pagosEntrantesOpenpay } from "../conexiones/proveedores/openpay";
import { pagosEntrantesPaypal } from "../conexiones/proveedores/paypal";
import { pagosEntrantesSquare } from "../conexiones/proveedores/square";
import type { Tokens } from "../nucleo-tipos";
import { pesos } from "../conexiones/proveedores/_escribe";
import { conexionesVigentes, obtenerToken } from "../conexiones/tokens";
import { limpiarCorto, nombreSeguro, notificar } from "../notificar";
import { appsActivas } from "./apps";
import { anotarEnHojaAtendel, tieneHojas } from "./hojas";
import { limpio } from "./leer";

/**
 * LOS PAGOS QUE ENTRAN (cada 10 minutos, /api/trabajo?que=pagos, migración 0044):
 * de las cuentas con Stripe, Mercado Pago, PayPal, Square, Conekta u Openpay conectado y «Que Atendel trabaje
 * aunque no estés» prendido:
 *  - Lee los pagos aprobados de las últimas 24 horas. Cada uno se revisa una
 *    sola vez (pagos_vistos); la primera vuelta solo guarda los que ya había.
 *  - Te avisa al momento («Entró un pago de $1,200 de Ana»), por WhatsApp y la app.
 *  - Lo anota en tu hoja «Pagos — Atendel» de Google Sheets (si la tienes
 *    conectada; la crea la primera vez y la reconoce por su nombre). Sigue
 *    «Crear y cambiar cosas en tus apps» (src/lib/acciones.ts).
 * Sin IA. Lo que viene del pago (nombre, concepto) es de fuera: va limpio y,
 * en la hoja, como texto (nunca fórmula: sheets_agregar_filas usa celdaSegura).
 */

/** Cuántos pagos se escriben uno por uno en el aviso (los demás, «y N más»; en la hoja van todos). */
const MAX_EN_AVISO = 10;
/** La marca de «esta app ya se revisó una vez» (no es un pago: así el primer pago real sí se avisa). */
const INICIO = "__inicio__";
/** Las apps de cobro que se revisan (y cómo leer lo que entró en cada una). */
const PROVEEDORES = [
  { proveedor: "stripe", app: "stripe", nombre: "Stripe", leer: (t: Tokens, senal: AbortSignal) => pagosRecientes("stripe", t.access_token, senal) },
  { proveedor: "mercadopago", app: "mercado_pago", nombre: "Mercado Pago", leer: (t: Tokens, senal: AbortSignal) => pagosRecientes("mercadopago", t.access_token, senal) },
  { proveedor: "paypal", app: "paypal", nombre: "PayPal", leer: (t: Tokens, senal: AbortSignal) => deApp("PayPal", pagosEntrantesPaypal(t, senal)) },
  { proveedor: "square", app: "square", nombre: "Square", leer: (t: Tokens, senal: AbortSignal) => deApp("Square", pagosEntrantesSquare(t, senal)) },
  { proveedor: "conekta", app: "conekta", nombre: "Conekta", leer: (t: Tokens, senal: AbortSignal) => deApp("Conekta", pagosEntrantesConekta(t, senal)) },
  { proveedor: "openpay", app: "openpay", nombre: "Openpay", leer: (t: Tokens, senal: AbortSignal) => deApp("Openpay", pagosEntrantesOpenpay(t, senal)) },
] as const;

/** Lo que dio la app, limpio (nombre, correo y concepto vienen de fuera). */
async function deApp(app: string, pagos: Promise<PagoEntrante[]>): Promise<PagoNuevo[]> {
  return (await pagos)
    .filter((x) => ID.test(x.id) && Number.isFinite(x.monto) && x.monto > 0)
    .map((x) => ({
      id: x.id,
      monto: Math.round(x.monto * 100) / 100,
      moneda: String(x.moneda).toUpperCase().slice(0, 3),
      quien: nombreSeguro(x.quien, ""),
      correo: limpioCorreo(x.correo),
      concepto: limpio(x.concepto, 80),
      fecha: x.fecha,
      app,
    }));
}

export type PagoNuevo = { id: string; monto: number; moneda: string; quien: string; correo: string; concepto: string; fecha: Date; app: string };

type CargoStripe = { id: string; amount?: number; currency?: string; created?: number; status?: string; paid?: boolean; refunded?: boolean; description?: string | null; receipt_email?: string | null; billing_details?: { name?: string | null; email?: string | null } | null };
type PagoMp = { id: number | string; date_created?: string; status?: string; transaction_amount?: number; currency_id?: string; description?: string | null; payer?: { email?: string | null; first_name?: string | null; last_name?: string | null } | null };

const ID = /^[A-Za-z0-9_-]{3,120}$/;

/** Los pagos aprobados de las últimas 24 horas en esa app (ya limpios). */
export async function pagosRecientes(proveedor: "stripe" | "mercadopago", token: string, senal: AbortSignal): Promise<PagoNuevo[]> {
  if (proveedor === "stripe") {
    const q = new URLSearchParams({ limit: "25", "created[gte]": String(Math.floor(Date.now() / 1000) - 86_400) });
    const d = await pedirJson<{ data?: CargoStripe[] }>(`https://api.stripe.com/v1/charges?${q}`, { token, senal, proveedor: "stripe" });
    return (d.data ?? [])
      .filter((c) => c.status === "succeeded" && c.paid !== false && !c.refunded && ID.test(String(c.id)))
      .map((c) => ({
        id: String(c.id),
        monto: desdeCentavos(c.amount ?? 0, c.currency),
        moneda: String(c.currency ?? "mxn").toUpperCase().slice(0, 3),
        quien: nombreSeguro(c.billing_details?.name, ""),
        correo: limpioCorreo(c.billing_details?.email ?? c.receipt_email),
        concepto: limpio(c.description, 80),
        fecha: new Date((c.created ?? 0) * 1000),
        app: "Stripe",
      }));
  }
  const q = new URLSearchParams({ sort: "date_created", criteria: "desc", range: "date_created", begin_date: "NOW-1DAYS", end_date: "NOW", limit: "25", status: "approved" });
  const d = await pedirJson<{ results?: PagoMp[] }>(`https://api.mercadopago.com/v1/payments/search?${q}`, { token, senal, proveedor: "mercadopago" });
  return (d.results ?? [])
    .filter((p) => p.status === "approved" && ID.test(String(p.id)))
    .map((p) => ({
      id: String(p.id),
      monto: Number(p.transaction_amount) || 0,
      moneda: String(p.currency_id ?? "MXN").toUpperCase().slice(0, 3),
      quien: nombreSeguro([p.payer?.first_name, p.payer?.last_name].filter(Boolean).join(" "), ""),
      correo: limpioCorreo(p.payer?.email),
      concepto: limpio(p.description, 80),
      fecha: new Date(String(p.date_created ?? "")),
      app: "Mercado Pago",
    }));
}

const limpioCorreo = (v: unknown) => (typeof v === "string" && /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}$/.test(v.trim()) ? v.trim().toLowerCase() : "");
const moneda = (p: PagoNuevo) => (/^[A-Z]{3}$/.test(p.moneda) && ["MXN", "USD", "EUR", "CAD", "COP", "ARS", "CLP", "PEN", "BRL"].includes(p.moneda) ? p.moneda : "MXN");

export async function revisarPagos(admin: SupabaseClient, tiempo = 40_000): Promise<{ cuentas: number; nuevos: number }> {
  const empezo = Date.now();
  const { data: cons } = await admin.from("conexiones").select("owner_id").eq("estado", "activa").overlaps("apps", PROVEEDORES.map((p) => p.app)).limit(500);
  const duenos = Array.from(new Set((cons ?? []).map((c) => String(c.owner_id)))).sort(() => Math.random() - 0.5);
  let cuentas = 0;
  let nuevos = 0;
  for (const dueno of duenos) {
    if (Date.now() - empezo > tiempo) break;
    try {
      nuevos += await pagosDe(admin, dueno);
      cuentas++;
    } catch (e) {
      console.error("Pagos que entran:", e instanceof Error ? e.message : e);
    }
  }
  return { cuentas, nuevos };
}

async function pagosDe(admin: SupabaseClient, dueno: string): Promise<number> {
  const { data: fila } = await admin.from("ajustes_cuenta").select("datos").eq("owner_id", dueno).maybeSingle();
  const aj = limpiarAjustes(fila?.datos);
  if (aj.trabajoAutonomo !== "activa") return 0;
  const conexiones = await conexionesVigentes(admin, dueno);
  const activas = appsActivas(conexiones);
  const senal = AbortSignal.timeout(15_000);
  // Lo viejo ya no hace falta (solo se leen las últimas 24 horas)
  await admin.from("pagos_vistos").delete().eq("owner_id", dueno).neq("pago_id", INICIO).lt("visto_en", new Date(Date.now() - 3 * 86_400_000).toISOString());

  const entraron: PagoNuevo[] = [];
  for (const p of PROVEEDORES) {
    if (!activas.has(p.app)) continue;
    let lista: PagoNuevo[];
    try {
      lista = await p.leer(await obtenerToken(admin, dueno, p.proveedor), senal);
    } catch {
      continue; // la app no respondió o no dio permiso: se intenta en la siguiente vuelta
    }
    const filasVistas = (ids: string[]) => ids.map((id) => ({ owner_id: dueno, proveedor: p.proveedor, pago_id: id }));
    // La primera vez solo se guarda lo que ya había (sin avisar ni anotar), con la marca de inicio
    const { data: marca } = await admin.from("pagos_vistos").select("pago_id").eq("owner_id", dueno).eq("proveedor", p.proveedor).eq("pago_id", INICIO).maybeSingle();
    if (!marca) {
      await admin.from("pagos_vistos").upsert(filasVistas([INICIO, ...lista.map((x) => x.id)]), { onConflict: "owner_id,proveedor,pago_id", ignoreDuplicates: true });
      continue;
    }
    if (!lista.length) continue;
    // Se apartan: solo los que de verdad son nuevos (si dos vueltas coinciden, cada pago sale una vez)
    const { data: apartados } = await admin
      .from("pagos_vistos")
      .upsert(filasVistas(lista.map((x) => x.id)), { onConflict: "owner_id,proveedor,pago_id", ignoreDuplicates: true })
      .select("pago_id");
    const ids = new Set((apartados ?? []).map((a) => String(a.pago_id)));
    entraron.push(...lista.filter((x) => ids.has(x.id)));
  }
  if (!entraron.length) return 0;
  const lista = entraron.sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
  const mas = lista.length - MAX_EN_AVISO;

  // 1. El aviso, al momento
  const renglon = (x: PagoNuevo) => `${pesos(x.monto, moneda(x))}${x.quien ? ` de ${x.quien}` : ""} por ${x.app}${x.concepto ? ` («${citar(x.concepto, 80)}»)` : ""}`;
  await notificar(admin, dueno, {
    tipo: "cobro_entro",
    agente: "iris",
    chat:
      lista.length === 1
        ? `Entró un pago: ${renglon(lista[0])}.`
        : `Entraron ${lista.length} pagos:\n${lista
            .slice(0, MAX_EN_AVISO)
            .map((x) => `- ${renglon(x)}`)
            .join("\n")}${mas > 0 ? `\n- y ${mas} más` : ""}`,
    corto: limpiarCorto(lista.length === 1 ? `Entró un pago de ${pesos(lista[0].monto, moneda(lista[0]))}${lista[0].quien ? ` de ${lista[0].quien}` : ""} por ${lista[0].app}.` : `Entraron ${lista.length} pagos por ${pesos(lista.reduce((n, x) => n + x.monto, 0))} en total.`, 280),
  }).catch(() => undefined);

  // 2. A tu hoja de pagos (si tienes Google Sheets)
  if (tieneHojas(activas)) {
    const fecha = new Intl.DateTimeFormat("es-MX", { timeZone: aj.zonaHoraria, dateStyle: "short", timeStyle: "short" });
    const filas = lista.map((x) => [Number.isNaN(x.fecha.getTime()) ? "" : fecha.format(x.fecha), x.quien, x.correo, x.concepto, x.monto, moneda(x), x.app, x.id]);
    await anotarEnHojaAtendel(admin, dueno, "pagos", filas, { zona: aj.zonaHoraria, autonomia: aj.autonomia }).catch((e) => console.error("Pagos que entran: la hoja", e instanceof Error ? e.message : e));
  }
  return lista.length;
}
