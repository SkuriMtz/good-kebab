/*
 * ENTRENAR LA IA (evals): arma las instrucciones REALES del chat de Atendel (modo equipo, el chat
 * principal) para un negocio de ejemplo, con las mismas funciones que usa src/app/api/chat/route.ts.
 * - capa 1 sola: como era Atendel antes (para medir que lo nuevo no rompa nada).
 * - capa 1 + capa 2: con lo nuevo (src/lib/capa2.ts).
 * Los datos del negocio son de EJEMPLO (solo para pruebas; nunca se muestran en el sitio).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { instruccionesCoordinador } from "@/lib/agentes-prompts";
import { bloqueParaAgentes, limpiarAjustes } from "@/lib/ajustes";
import { TEMA_AVISOS } from "@/lib/avisos";
import { bloqueCapa2 } from "@/lib/capa2";
import { bloqueCerebro, herramientaGuardarRegla, herramientaRecordar } from "@/lib/cerebro";
import { herramientaContarClientes, herramientaVerAtendel } from "@/lib/herramientas/atendel";
import { herramientaCalcular } from "@/lib/herramientas/calcular";
import type { HerramientaChat } from "@/lib/herramientas/ciclo";
import { herramientaEncargar } from "@/lib/herramientas/equipo";
import { INSTRUCCIONES_TAREAS, herramientaProgramar } from "@/lib/tareas";
import type { IdAgente } from "@/lib/agentes";

export const NEGOCIO = "Clínica Dental Sonrisa (ejemplo)";
const EQUIPO: IdAgente[] = ["lola", "clara", "victor", "iris"];

const PERFIL = `<perfil_del_negocio>
Giro: clínica dental. Ciudad: Guadalajara.
Horario: lunes a viernes de 9:00 a 19:00, sábados de 9:00 a 14:00. Domingos cerrado.
Servicios: limpieza dental $600 (45 min); resina $900 (1 h); extracción simple $1,200 (1 h); blanqueamiento $3,500 (1 h 30 min); consulta de valoración $350 (30 min).
Formas de pago: efectivo, tarjeta y transferencia. Se factura con IVA (16 %).
Tono: cálido y profesional, de tú.
</perfil_del_negocio>`;

const REGLAS = [
  { id: "r1", tipo: "precio" as const, texto: "La limpieza dental cuesta $600" },
  { id: "r2", tipo: "politica" as const, texto: "Las citas se cancelan con 24 horas de anticipación; si no, se cobra la consulta de valoración ($350)" },
  { id: "r3", tipo: "nunca" as const, texto: "Nunca dar descuentos sin autorización de la doctora" },
];
const MEMORIA = [
  { id: "m1", texto: "La doctora se llama Mariana Ruiz", fuente: "dueño" as const, creado_en: "2026-12-01" },
  { id: "m2", texto: "Dental Norte es el proveedor de insumos; se le paga los viernes", fuente: "chat" as const, creado_en: "2026-12-05" },
];

/** INSTRUCCIONES_CUENTA no se exporta de la ruta del chat: se lee tal cual de ahí (para no copiarla). */
function instruccionesCuenta(): string {
  const ruta = readFileSync(join(__dirname, "../src/app/api/chat/route.ts"), "utf8");
  const ini = ruta.indexOf("const INSTRUCCIONES_CUENTA = `");
  const fin = ruta.indexOf("`;", ini);
  if (ini < 0 || fin < 0) throw new Error("No encontré INSTRUCCIONES_CUENTA en la ruta del chat");
  return ruta.slice(ini + "const INSTRUCCIONES_CUENTA = `".length, fin).replace("${TEMA_AVISOS}", TEMA_AVISOS);
}

/** Las instrucciones del chat principal (Atendel coordina a su equipo). */
export function armarInstrucciones(o: { capa2: boolean; aprendidos?: string[] }): string[] {
  const aj = limpiarAjustes({});
  const capa1 =
    instruccionesCoordinador(EQUIPO, NEGOCIO, PERFIL) +
    bloqueParaAgentes(aj, EQUIPO) +
    bloqueCerebro({ reglas: REGLAS, procesos: [], memoria: MEMORIA }, aj) +
    INSTRUCCIONES_TAREAS +
    instruccionesCuenta() +
    "\n\nApps conectadas (las usan tus empleados): WhatsApp, Google Calendar, Gmail, Google Sheets, Google Drive, Mercado Pago.";
  return o.capa2 ? [capa1, bloqueCapa2(o.aprendidos ?? [])] : [capa1];
}

/** Las herramientas del chat principal (solo su nombre, descripción y forma; aquí no corren). */
export function herramientasDelChat(o: { capa2: boolean }): Pick<HerramientaChat, "nombre" | "descripcion" | "esquema">[] {
  const nada = {} as never;
  const turno = { externo: false };
  const lista: HerramientaChat[] = [
    herramientaVerAtendel(nada, "dueno", { zona: "America/Mexico_City" }),
    herramientaContarClientes(nada, "dueno"),
    herramientaRecordar(nada, "dueno", turno),
    herramientaGuardarRegla(nada, "dueno", turno),
    herramientaProgramar(nada, "dueno", "America/Mexico_City", turno),
    ...(o.capa2 ? [herramientaCalcular()] : []),
    herramientaEncargar({ ids: EQUIPO } as never),
  ];
  return lista.map((h) => ({ nombre: h.nombre, descripcion: h.descripcion, esquema: h.esquema }));
}
