import type { TipoTarea } from "./tareas-tiempo";

/**
 * PLANTILLAS POR TIPO DE NEGOCIO (primeros pasos guiados): al elegir su giro,
 * Atendel le propone al dueño Reglas y Rutinas comunes en negocios como el
 * suyo. Nada se guarda solo: él marca cuáles quiere y llena los huecos «___»
 * (precios, horas, datos): aquí no se inventa ningún dato de su negocio.
 * Los textos son sugerencias en español natural, no datos del negocio.
 */

export const HUECO = "___";

export const GIROS = [
  { id: "consultorio", nombre: "Consultorio médico" },
  { id: "dentista", nombre: "Dentista" },
  { id: "estetica", nombre: "Estética o barbería" },
  { id: "spa", nombre: "Spa o masajes" },
  { id: "salud_mental", nombre: "Psicología o nutrición" },
  { id: "veterinaria", nombre: "Veterinaria" },
  { id: "otro", nombre: "Otro negocio con citas" },
] as const;
export type IdGiro = (typeof GIROS)[number]["id"];

export type TipoReglaPlantilla = "precio" | "politica" | "dato" | "nunca";
export type ReglaPlantilla = { tipo: TipoReglaPlantilla; texto: string };
export type RutinaPlantilla = { id: string; titulo: string; instruccion: string; tipo: Exclude<TipoTarea, "una_vez">; dias: number[]; dia_mes: number | null; hora: string };

/** Lo que vale para cualquier negocio con citas. */
const REGLAS_COMUNES: ReglaPlantilla[] = [
  { tipo: "politica", texto: `Para cancelar o cambiar una cita sin costo, hay que avisar con al menos ${HUECO} horas de anticipación.` },
  { tipo: "politica", texto: `Si alguien llega más de ${HUECO} minutos tarde, se le ofrece reagendar.` },
  { tipo: "nunca", texto: "Nunca dar un precio que no esté en estas Reglas o en mi lista de precios; si no lo sé, digo que lo confirmo." },
  { tipo: "dato", texto: `Formas de pago: ${HUECO}.` },
];

const ANTICIPO: ReglaPlantilla = { tipo: "politica", texto: `Para apartar una cita se pide un anticipo de $${HUECO}; si cancela a tiempo, se usa en otra cita.` };

const REGLAS_GIRO: Record<IdGiro, ReglaPlantilla[]> = {
  consultorio: [
    { tipo: "nunca", texto: "Nunca dar diagnósticos ni recomendar medicamentos por mensaje: eso se ve en consulta." },
    { tipo: "politica", texto: "Si un paciente describe una urgencia, pedirle que llame al 911 o vaya a urgencias, y avisarme de inmediato." },
    { tipo: "dato", texto: `Para la primera consulta hay que traer: ${HUECO}.` },
  ],
  dentista: [
    { tipo: "nunca", texto: "Nunca dar diagnósticos ni recetar por mensaje: primero hay que revisar al paciente." },
    { tipo: "politica", texto: "Si alguien tiene dolor fuerte, sangrado o una pieza rota, ofrecerle la primera cita disponible y avisarme." },
    ANTICIPO,
  ],
  estetica: [
    ANTICIPO,
    { tipo: "politica", texto: "Antes de un tinte o un tratamiento químico, preguntar si tiene alguna alergia." },
    { tipo: "nunca", texto: "Nunca prometer un resultado exacto (color, corte o tratamiento): eso se platica en la cita." },
  ],
  spa: [
    ANTICIPO,
    { tipo: "politica", texto: "Antes de un masaje, preguntar si está embarazada o tiene alguna lesión o condición médica." },
    { tipo: "dato", texto: `Pedir llegar ${HUECO} minutos antes de la cita.` },
  ],
  salud_mental: [
    { tipo: "nunca", texto: "Lo que cuenta un paciente es confidencial: nunca repetirlo ni compartirlo con nadie." },
    { tipo: "nunca", texto: "Nunca dar consejos de terapia, dietas ni diagnósticos por mensaje: eso se ve en la sesión." },
    { tipo: "politica", texto: "Si alguien escribe que está en crisis o en riesgo, pedirle que llame al 911 y avisarme de inmediato." },
    { tipo: "dato", texto: `Las sesiones duran ${HUECO} minutos.` },
  ],
  veterinaria: [
    { tipo: "nunca", texto: "Nunca dar diagnósticos ni medicar por mensaje: hay que revisar a la mascota." },
    { tipo: "politica", texto: "Si la mascota tiene una urgencia (no respira bien, sangra o comió algo tóxico), pedir que la traigan de inmediato y avisarme." },
    { tipo: "dato", texto: `Las urgencias fuera de horario se atienden en: ${HUECO}.` },
  ],
  otro: [],
};

/** Lo que preparan sale solo o requiere tu aprobación según «Automatización» (src/lib/acciones.ts lo decide). */
const CONFIRMAR: RutinaPlantilla = {
  id: "confirmar",
  titulo: "Confirmar las citas de mañana",
  instruccion: "Revisa mi agenda de mañana y prepara un mensaje para confirmar cada cita. Mándalos según lo que elegí en «Automatización»; los que no, déjalos en mi Bandeja para que los apruebe.",
  tipo: "diaria",
  dias: [],
  dia_mes: null,
  hora: "18:00",
};
/** El recordatorio de pago: sale solo únicamente con «Recordar pagos pendientes: Automático» (src/lib/acciones.ts revisa el texto). */
export const RECORDAR_PAGO: RutinaPlantilla = {
  id: "pago",
  titulo: "Recordatorio de pago",
  instruccion:
    "Revisa quién tiene un pago pendiente (anticipo o saldo) en mi agenda y en mis apps de pagos, y prepara un mensaje amable para recordárselo a cada uno. Mándalo según lo que elegí en «Recordar pagos pendientes»; si no, déjalo en mi Bandeja para que lo apruebe.",
  tipo: "semanal",
  dias: [5],
  dia_mes: null,
  hora: "10:00",
};
const REGRESAR: RutinaPlantilla = {
  id: "regresar",
  titulo: "Clientes que no han vuelto",
  instruccion: "Busca a los clientes que no han venido en los últimos 3 meses y prepara un mensaje para invitarlos a regresar. Mándalo según lo que elegí en «Automatización»; si no, déjalo en mi Bandeja para que lo apruebe.",
  tipo: "mensual",
  dias: [],
  dia_mes: 1,
  hora: "10:00",
};
const SEGUIMIENTO: RutinaPlantilla = {
  id: "seguimiento",
  titulo: "Pacientes sin cita de seguimiento",
  instruccion: "Busca a los pacientes que tuvieron cita el mes pasado y no tienen la siguiente agendada, y prepara un mensaje para invitarlos a agendar. Mándalo según lo que elegí en «Automatización»; si no, déjalo en mi Bandeja para que lo apruebe.",
  tipo: "mensual",
  dias: [],
  dia_mes: 1,
  hora: "10:00",
};

const RUTINAS_GIRO: Record<IdGiro, RutinaPlantilla> = {
  consultorio: SEGUIMIENTO,
  dentista: {
    id: "limpieza",
    titulo: "Recordatorio de limpieza",
    instruccion: "Busca a los pacientes cuya última limpieza fue hace más de 6 meses y prepara un mensaje para invitarlos a agendar. Mándalo según lo que elegí en «Automatización»; si no, déjalo en mi Bandeja para que lo apruebe.",
    tipo: "mensual",
    dias: [],
    dia_mes: 1,
    hora: "10:00",
  },
  estetica: REGRESAR,
  spa: REGRESAR,
  salud_mental: SEGUIMIENTO,
  veterinaria: {
    id: "vacunas",
    titulo: "Vacunas por tocar",
    instruccion: "Busca en mi agenda y en mis notas las mascotas con vacuna o desparasitación por tocar este mes y prepara un mensaje para sus dueños. Mándalo según lo que elegí en «Automatización»; si no, déjalo en mi Bandeja para que lo apruebe.",
    tipo: "mensual",
    dias: [],
    dia_mes: 1,
    hora: "10:00",
  },
  otro: REGRESAR,
};

export function plantillaDe(giro: IdGiro): { reglas: ReglaPlantilla[]; rutinas: RutinaPlantilla[] } {
  return { reglas: [...REGLAS_GIRO[giro], ...REGLAS_COMUNES], rutinas: [CONFIRMAR, RECORDAR_PAGO, RUTINAS_GIRO[giro]] };
}

/** ¿Le falta llenar algún hueco? (no se guarda una Regla con «___»). */
export const tieneHueco = (texto: string) => texto.includes(HUECO);
