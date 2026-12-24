import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sumarDias, telefonoLegible } from "./estadisticas";

/*
 * LA AGENDA DEL PANEL (/panel?vista=citas): las citas que Aura agendó,
 * confirmó o canceló por WhatsApp (citas_whatsapp). Esa tabla es solo del
 * servidor: se lee con el cliente de servicio y SIEMPRE por el owner_id de
 * quien entró. Solo lee.
 */

export type EstadoCitaAgenda = "por_confirmar" | "confirmada" | "cancelada";
export type CitaAgenda = {
  id: string;
  dia: string;
  hora: string;
  /** Su nombre de WhatsApp, o su número. */
  cliente: string;
  servicio: string;
  estado: EstadoCitaAgenda;
  /** Ya le llegó un recordatorio (el del día antes o el del mismo día). */
  recordada: boolean;
};
export type DatosAgenda = {
  hoy: string;
  /** El día que se ve (sin ?dia=: hoy, o el siguiente con citas en dos semanas). */
  dia: string;
  /** Cuántas citas (sin las canceladas) hay cada día de esa semana, de lunes a domingo. */
  semana: { dia: string; citas: number }[];
  /** Las del día (o las de esa persona con ?de=), en orden. */
  citas: CitaAgenda[];
};

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const COLUMNAS = "id, telefono, nombre, servicio, titulo, dia, hora, estado, confirmada_en, recordatorio, recordatorio_horas";
type Fila = {
  id: string;
  telefono: string;
  nombre: string | null;
  servicio: string | null;
  titulo: string;
  dia: string;
  hora: string;
  estado: "activa" | "cancelada";
  confirmada_en: string | null;
  recordatorio: string | null;
  recordatorio_horas: string | null;
};

/** El día de hoy en la zona del negocio («AAAA-MM-DD»); con una zona que no existe, la del centro de México. */
export function hoyEn(zona: string, ahora = new Date()): string {
  const dia = (z: string) => new Intl.DateTimeFormat("en-CA", { timeZone: z, year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
  try {
    return dia(zona);
  } catch {
    return dia("America/Mexico_City");
  }
}
const lunesDe = (d: string) => sumarDias(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));

export function citaAgenda(f: Fila): CitaAgenda {
  return {
    id: f.id,
    dia: f.dia,
    hora: f.hora,
    cliente: f.nombre?.trim().slice(0, 80) || telefonoLegible(f.telefono),
    servicio: (f.servicio?.trim() || f.titulo).slice(0, 120),
    estado: f.estado === "cancelada" ? "cancelada" : f.confirmada_en ? "confirmada" : "por_confirmar",
    recordada: f.recordatorio === "enviado" || f.recordatorio_horas === "enviado",
  };
}

const enOrden = (a: CitaAgenda, b: CitaAgenda) => a.dia.localeCompare(b.dia) || a.hora.localeCompare(b.hora);

/**
 * Lo que muestra la Agenda. `de`: las citas de esa persona (su nombre de
 * WhatsApp o su número con «+»), las más recientes primero. null si no se
 * pudo leer.
 */
export async function cargarAgenda(admin: SupabaseClient, dueno: string, o: { zona: string; dia?: string; de?: string; ahora?: Date }): Promise<DatosAgenda | null> {
  const hoy = hoyEn(o.zona, o.ahora);
  const fallo = (e: { code?: string; message?: string }) => {
    console.error("[agenda] no se pudieron leer las citas", { code: e.code, message: e.message });
    return null;
  };

  if (o.de) {
    const soloDigitos = o.de.replace(/[\s()-]/g, "");
    const numero = /^\+?\d{6,20}$/.test(soloDigitos) ? soloDigitos.replace("+", "") : null;
    // En México el mismo celular llega con o sin el «1» después del 52 (el número legible no lo trae)
    const mx = numero ? /^52(?:1)?(\d{10})$/.exec(numero) : null;
    const numeros = mx ? [`52${mx[1]}`, `521${mx[1]}`] : numero ? [numero] : [];
    const consulta = admin.from("citas_whatsapp").select(COLUMNAS).eq("owner_id", dueno);
    // El nombre se guarda cifrado (cifrado-datos.ts): no se busca en la base, se filtra ya descifrado
    const nombre = o.de.slice(0, 120);
    const { data, error } = await (numeros.length ? consulta.in("telefono", numeros) : consulta)
      .order("inicio", { ascending: false })
      .limit(numeros.length ? 50 : 1000);
    if (error) return fallo(error);
    const filas = ((data ?? []) as Fila[]).filter((f) => numeros.length || f.nombre === nombre).slice(0, 50);
    return { hoy, dia: hoy, semana: [], citas: filas.map(citaAgenda) };
  }

  let dia = o.dia && DIA.test(o.dia) ? o.dia : null;
  if (!dia) {
    // Hoy; si hoy no hay nada, el siguiente día con citas (en dos semanas)
    const { data, error } = await admin
      .from("citas_whatsapp")
      .select("dia")
      .eq("owner_id", dueno)
      .eq("estado", "activa")
      .gte("dia", hoy)
      .lte("dia", sumarDias(hoy, 13))
      .order("dia", { ascending: true })
      .limit(1);
    if (error) return fallo(error);
    dia = (data?.[0]?.dia as string | undefined) ?? hoy;
  }

  const lunes = lunesDe(dia);
  const { data, error } = await admin.from("citas_whatsapp").select(COLUMNAS).eq("owner_id", dueno).gte("dia", lunes).lte("dia", sumarDias(lunes, 6)).limit(1000);
  if (error) return fallo(error);
  const deLaSemana = ((data ?? []) as Fila[]).map(citaAgenda);
  const semana = Array.from({ length: 7 }, (_, i) => {
    const d = sumarDias(lunes, i);
    return { dia: d, citas: deLaSemana.filter((c) => c.dia === d && c.estado !== "cancelada").length };
  });
  return { hoy, dia, semana, citas: deLaSemana.filter((c) => c.dia === dia).sort(enOrden) };
}
