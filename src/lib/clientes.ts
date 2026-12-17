import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { telefonoLegible } from "./estadisticas";
import { dejoDeVenir, ritmoDe } from "./movimientos/regreso";
import { PLANTILLAS_CLIENTES } from "./whatsapp/escribir-primero";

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
};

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
  const [citas, escribieron, regresos] = await Promise.all([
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
  ]);
  if (citas.error) {
    console.error("clientes: no se pudieron leer las citas", citas.error.code, citas.error.message);
    return null;
  }
  if (escribieron.error) console.error("clientes: no se pudo leer quién escribió", escribieron.error.code, escribieron.error.message);
  if (regresos.error) console.error("clientes: no se pudieron leer los «te extrañamos»", regresos.error.code, regresos.error.message);

  type Junta = { telefono: string; nombre: string | null; pasadas: FilaCita[]; futuras: FilaCita[]; primerMensaje: string | null; extranamosEn: string | null };
  const por = new Map<string, Junta>();
  const de = (t: string) => {
    const k = llaveTelefono(t);
    let j = por.get(k);
    if (!j) {
      j = { telefono: k, nombre: null, pasadas: [], futuras: [], primerMensaje: null, extranamosEn: null };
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

  const visita = (c: FilaCita): VisitaCliente => ({ dia: c.dia, hora: c.hora, servicio: c.servicio ? c.servicio.slice(0, 80) : null });
  const fichas = [...por.values()].map((j): FichaCliente & { actividad: number } => {
    const pasadas = j.pasadas.sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio));
    const futuras = j.futuras.sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
    const ritmo = ritmoDe(pasadas.map((c) => Date.parse(c.inicio)), ahora);
    const proxima = futuras[0] ? visita(futuras[0]) : null;
    const estado: EstadoCliente = !pasadas.length ? "nuevo" : ritmo && dejoDeVenir(ritmo) && !proxima ? "traer_de_vuelta" : "al_dia";
    const primeraCita = pasadas.length ? pasadas[pasadas.length - 1].dia : futuras[0]?.dia ?? null;
    const primerMensaje = j.primerMensaje ? j.primerMensaje.slice(0, 10) : null;
    const desde = [primeraCita, primerMensaje].filter((x): x is string => Boolean(x)).sort()[0] ?? null;
    const actividad = Math.max(
      futuras[0] ? Date.parse(futuras[0].inicio) : 0,
      pasadas[0] ? Date.parse(pasadas[0].inicio) : 0,
      j.primerMensaje ? Date.parse(j.primerMensaje) : 0,
    );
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
      actividad,
    };
  });
  // Los que se movieron hace poco primero
  return fichas
    .sort((a, b) => b.actividad - a.actividad)
    .slice(0, MAX_CLIENTES)
    .map(({ actividad: _actividad, ...f }) => f);
}
