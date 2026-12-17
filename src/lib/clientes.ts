import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { telefonoLegible } from "./estadisticas";
import { dejoDeVenir, ritmoDe } from "./movimientos/regreso";
import { PLANTILLAS_CLIENTES } from "./whatsapp/escribir-primero";
import { estaConElDueno } from "./whatsapp/casos";

/*
 * CLIENTES (/panel?vista=clientes, 17 dic): la ficha de cada cliente con lo que
 * WhatsApp no te dice (la plática se ve en tu WhatsApp): cada cuánto viene, su
 * próxima cita, sus visitas y si hay que traerlo de vuelta. Sale de las citas que
 * agendó Aura (citas_whatsapp), de quién escribió (clientes_whatsapp) y de los
 * «te extrañamos» que salieron. Tablas del servidor: cliente de servicio y SIEMPRE
 * por el owner_id de quien entró. Solo lee. Nada se inventa.
 */

const DIA_MS = 86_400_000;
const MAX_CLIENTES = 500;
const MAX_VISITAS = 12;

export type VisitaCliente = { dia: string; hora: string; servicio: string | null };
export type EstadoCliente = "al_dia" | "traer_de_vuelta" | "nuevo";
export type FichaCliente = {
  /** Solo dígitos (para wa.me). */
  telefono: string;
  legible: string;
  nombre: string | null;
  /** El día que lo conocimos (primera cita o primer mensaje), AAAA-MM-DD. */
  desde: string | null;
  /** Las pasadas, de la más nueva a la más vieja (máximo 12). */
  visitas: VisitaCliente[];
  totalVisitas: number;
  proxima: VisitaCliente | null;
  /** Cada cuántos días viene (la mediana) y cuántos lleva sin venir. */
  cadaDias: number | null;
  diasSinVenir: number | null;
  estado: EstadoCliente;
  /** La última vez que le salió un «te extrañamos» (ISO). */
  extranamosEn: string | null;
  /** Capa 2 (CRM, src/lib/whatsapp/casos.ts): lo que trae (el carro, la mascota…), del caso más nuevo. */
  queTrae: string | null;
  /** Cada plática guardada sola: qué pidió y cómo quedó (la más nueva primero, máximo 10). */
  casos: CasoFicha[];
  /** Pase a humano vigente: lo atiendes tú y Aura no le contesta. */
  conElDueno: { desde: string; resumen: string | null } | null;
};

export type CasoFicha = { fecha: string; queTrae: string | null; pidio: string | null; quedo: string | null; estado: string; monto: number | null };
const MAX_CASOS = 10;

type FilaCita = { telefono: string; nombre: string | null; servicio: string | null; dia: string; hora: string; inicio: string };

/** En México el mismo celular llega con o sin el «1» después del 52: una sola llave. */
export function llaveTelefono(t: string): string {
  const mx = /^521(\d{10})$/.exec(t);
  return mx ? `52${mx[1]}` : t;
}

const iso = (t: number) => new Date(t).toISOString();
const DIGITOS = /^[0-9]{6,20}$/;

export async function cargarClientes(admin: SupabaseClient, dueno: string, ahora = Date.now()): Promise<FichaCliente[] | null> {
  const plantillas = [PLANTILLAS_CLIENTES.extranamos.nombre, PLANTILLAS_CLIENTES.regreso.nombre];
  const [citas, escribieron, regresos, casos] = await Promise.all([
    admin
      .from("citas_whatsapp")
      .select("telefono, nombre, servicio, dia, hora, inicio")
      .eq("owner_id", dueno)
      .eq("estado", "activa")
      .gte("inicio", iso(ahora - 2 * 365 * DIA_MS))
      .order("inicio", { ascending: false })
      .limit(5000),
    admin.from("clientes_whatsapp").select("telefono, guardado_en").eq("owner_id", dueno).limit(5000),
    admin
      .from("whatsapp_mensajes")
      .select("telefono, creado_en")
      .eq("owner_id", dueno)
      .eq("direccion", "saliente")
      .in("plantilla", plantillas)
      .gte("creado_en", iso(ahora - 365 * DIA_MS))
      .order("creado_en", { ascending: false })
      .limit(2000),
    admin
      .from("clientes_casos")
      .select("telefono, nombre, que_trae, pidio, quedo, estado, monto, abierto_en, actualizado_en, con_el_dueno_desde, resumen_dueno")
      .eq("owner_id", dueno)
      .gte("actualizado_en", iso(ahora - 2 * 365 * DIA_MS))
      .order("abierto_en", { ascending: false })
      .limit(3000),
  ]);
  if (citas.error) {
    console.error("clientes: no se pudieron leer las citas", citas.error.code, citas.error.message);
    return null;
  }
  if (escribieron.error) console.error("clientes: no se pudo leer quién escribió", escribieron.error.code, escribieron.error.message);
  if (regresos.error) console.error("clientes: no se pudieron leer los «te extrañamos»", regresos.error.code, regresos.error.message);
  if (casos.error) console.error("clientes: no se pudieron leer los casos", casos.error.code, casos.error.message);

  type FilaCaso = {
    telefono: string;
    nombre: string | null;
    que_trae: string | null;
    pidio: string | null;
    quedo: string | null;
    estado: string;
    monto: number | string | null;
    abierto_en: string;
    actualizado_en: string;
    con_el_dueno_desde: string | null;
    resumen_dueno: string | null;
  };
  type Junta = { telefono: string; nombre: string | null; pasadas: FilaCita[]; futuras: FilaCita[]; primerMensaje: string | null; extranamosEn: string | null; casos: FilaCaso[] };
  const por = new Map<string, Junta>();
  const de = (t: string) => {
    const k = llaveTelefono(t);
    let j = por.get(k);
    if (!j) {
      j = { telefono: k, nombre: null, pasadas: [], futuras: [], primerMensaje: null, extranamosEn: null, casos: [] };
      por.set(k, j);
    }
    return j;
  };

  for (const c of (citas.data ?? []) as FilaCita[]) {
    if (!DIGITOS.test(c.telefono)) continue;
    const j = de(c.telefono);
    if (!j.nombre && c.nombre) j.nombre = c.nombre.slice(0, 80);
    (Date.parse(c.inicio) <= ahora ? j.pasadas : j.futuras).push(c);
  }
  for (const e of (escribieron.data ?? []) as { telefono: string; guardado_en: string }[]) {
    if (!DIGITOS.test(e.telefono)) continue;
    const j = de(e.telefono);
    if (!j.primerMensaje || e.guardado_en < j.primerMensaje) j.primerMensaje = e.guardado_en;
  }
  for (const m of (regresos.data ?? []) as { telefono: string; creado_en: string }[]) {
    const j = por.get(llaveTelefono(m.telefono));
    if (j && !j.extranamosEn) j.extranamosEn = m.creado_en;
  }
  // Capa 2 (CRM): cada plática guardada sola como caso (ya vienen del más nuevo al más viejo)
  for (const c of (casos.data ?? []) as FilaCaso[]) {
    if (!DIGITOS.test(c.telefono)) continue;
    const j = de(c.telefono);
    if (!j.nombre && c.nombre) j.nombre = c.nombre.slice(0, 80);
    j.casos.push(c);
  }
  const casoFicha = (c: FilaCaso): CasoFicha => {
    const monto = c.monto == null ? null : Number(c.monto);
    return { fecha: c.abierto_en, queTrae: c.que_trae, pidio: c.pidio, quedo: c.quedo, estado: c.estado, monto: monto != null && Number.isFinite(monto) ? monto : null };
  };

  const visita = (c: FilaCita): VisitaCliente => ({ dia: c.dia, hora: c.hora, servicio: c.servicio ? c.servicio.slice(0, 80) : null });
  const fichas = [...por.values()].map((j): FichaCliente & { actividad: number } => {
    const pasadas = j.pasadas.sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio));
    const futuras = j.futuras.sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
    const ritmo = ritmoDe(pasadas.map((c) => Date.parse(c.inicio)), ahora);
    const proxima = futuras[0] ? visita(futuras[0]) : null;
    const estado: EstadoCliente = !pasadas.length ? "nuevo" : ritmo && dejoDeVenir(ritmo) && !proxima ? "traer_de_vuelta" : "al_dia";
    const primeraCita = pasadas.length ? pasadas[pasadas.length - 1].dia : futuras[0]?.dia ?? null;
    const primerMensaje = j.primerMensaje ? j.primerMensaje.slice(0, 10) : null;

    const actividad = Math.max(
      futuras[0] ? Date.parse(futuras[0].inicio) : 0,
      pasadas[0] ? Date.parse(pasadas[0].inicio) : 0,
      j.primerMensaje ? Date.parse(j.primerMensaje) : 0,
      j.casos[0] ? Date.parse(j.casos[0].actualizado_en) : 0,
    );
    const nuevoCaso = j.casos[0] ?? null;
    const conElDueno =
      nuevoCaso && estaConElDueno({ estado: nuevoCaso.estado as "con_el_dueno", con_el_dueno_desde: nuevoCaso.con_el_dueno_desde, actualizado_en: nuevoCaso.actualizado_en }, ahora)
        ? { desde: String(nuevoCaso.con_el_dueno_desde), resumen: nuevoCaso.resumen_dueno }
        : null;
    const primerCaso = j.casos.length ? j.casos[j.casos.length - 1].abierto_en.slice(0, 10) : null;
    const desde = [primeraCita, primerMensaje, primerCaso].filter((x): x is string => Boolean(x)).sort()[0] ?? null;
    return {
      telefono: j.telefono,
      legible: telefonoLegible(j.telefono),
      nombre: j.nombre,
      desde,
      visitas: pasadas.slice(0, MAX_VISITAS).map(visita),
      totalVisitas: pasadas.length,
      proxima,
      cadaDias: ritmo?.cada ?? null,
      diasSinVenir: ritmo?.diasSinVenir ?? (pasadas[0] ? Math.floor((ahora - Date.parse(pasadas[0].inicio)) / DIA_MS) : null),
      estado,
      extranamosEn: j.extranamosEn,
      queTrae: j.casos.find((c) => c.que_trae)?.que_trae ?? null,
      casos: j.casos.slice(0, MAX_CASOS).map(casoFicha),
      conElDueno,
      actividad,
    };
  });
  // Los que se movieron hace poco primero
  return fichas
    .sort((a, b) => b.actividad - a.actividad)
    .slice(0, MAX_CLIENTES)
    .map(({ actividad: _actividad, ...f }) => f);
}
