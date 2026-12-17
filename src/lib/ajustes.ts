import { AGENTE_POR_ID, IDS_AGENTES, type IdAgente } from "./agentes";
import { ID_VOZ } from "./voces-atendel";

/**
 * AJUSTES DE LA CUENTA (tabla ajustes_cuenta, un jsonb por cuenta)
 *
 * Lo que se elige en la ventana de Ajustes y no tiene otra tabla. Todo lo que
 * llega del navegador pasa por `limpiarAjustes`: solo campos conocidos, con
 * valores permitidos y textos recortados. `bloqueParaAgentes` lo convierte en
 * las instrucciones que el chat (/api/chat) le da a los agentes.
 */

export const ACENTOS = ["azul", "morado", "rosa", "rojo", "ambar", "verde", "turquesa", "grafito"] as const;
export type Acento = (typeof ACENTOS)[number];
export const LETRAS = ["chica", "normal", "grande"] as const;
export type Letra = (typeof LETRAS)[number];
/** Apariencia, como la de Claude: la letra del panel y la de las respuestas, el ancho de la conversación y el movimiento. */
export const FUENTES = ["geist", "inter", "dm-sans", "manrope", "plex", "nunito", "grotesk", "atkinson", "sistema"] as const;
export type Fuente = (typeof FUENTES)[number];
/** "sans": la misma letra de la interfaz. */
export const RESPUESTAS = ["sans", "source-serif", "newsreader", "lora", "literata", "merriweather", "fraunces", "atkinson"] as const;
export type LetraRespuestas = (typeof RESPUESTAS)[number];
/** Cómo se llama cada letra en Apariencia (y la variable con que se pinta). */
export const NOMBRE_FUENTE: Record<Fuente, string> = {
  geist: "Predeterminada · Geist",
  inter: "Inter",
  "dm-sans": "DM Sans",
  manrope: "Manrope",
  plex: "IBM Plex Sans",
  nunito: "Nunito",
  grotesk: "Space Grotesk",
  atkinson: "Atkinson Hyperlegible (más fácil de leer)",
  sistema: "La de tu equipo (sistema)",
};
export const NOMBRE_RESPUESTAS: Record<LetraRespuestas, string> = {
  sans: "La misma de la interfaz",
  "source-serif": "Source Serif",
  newsreader: "Newsreader",
  lora: "Lora",
  literata: "Literata",
  merriweather: "Merriweather",
  fraunces: "Fraunces",
  atkinson: "Atkinson Hyperlegible (más fácil de leer)",
};
export const ANCHOS = ["angosto", "normal", "ancho"] as const;
export type AnchoChat = (typeof ANCHOS)[number];
export const MOVIMIENTOS = ["sistema", "reducido"] as const;
export type Movimiento = (typeof MOVIMIENTOS)[number];
/** El espacio entre renglones de las respuestas. */
export const INTERLINEADOS = ["compacto", "normal", "amplio"] as const;
export type Interlineado = (typeof INTERLINEADOS)[number];
/** Qué tan juntas van las cosas: renglones del menú y mensajes. */
export const DENSIDADES = ["compacta", "normal", "espaciosa"] as const;
export type Densidad = (typeof DENSIDADES)[number];
export const CONTRASTES = ["normal", "alto"] as const;
export type Contraste = (typeof CONTRASTES)[number];
export const ENLACES = ["normal", "subrayados"] as const;
export type Enlaces = (typeof ENLACES)[number];
export const HORAS = ["mostrar", "ocultar"] as const;
export type Horas = (typeof HORAS)[number];
/** La revisión diaria: cada día, a esa hora, tus agentes revisan solos su parte y te dejan lo que falta (lo hace la base de datos, migración 0015). */
export const REVISIONES = ["activa", "apagada"] as const;
export type RevisionDiaria = (typeof REVISIONES)[number];
/**
 * Atendel es tu socio: qué hace SOLO (y te avisa después) y qué te pregunta
 * antes: TODO lo que manda o hace por ti tiene aquí su interruptor (9 que tú
 * eliges, por grupo) y 1 va con candado:
 * - `alerta`: se puede hacer automático, pero antes Ajustes te muestra una
 *   advertencia que tienes que confirmar (lo de dinero). Empieza «Con
 *   aprobación», y si lo cambias te llega aviso a tus otros aparatos.
 * - `fijo`: SIEMPRE te pregunta y no se puede cambiar (lo que tus Reglas no
 *   cubren). limpiarAjustes lo fuerza, aunque llegue otra cosa.
 * - `con`: no sale en Ajustes; va con otra (los precios y promociones, con
 *   «Contestar a clientes»). Si alguna de las dos estaba en «Con aprobación», se
 *   quedan las dos así (lo más cuidadoso).
 * El seguimiento empieza preguntando: le escribe a gente que no lo pidió.
 */
export const AUTONOMIA = [
  { id: "preguntas", grupo: "Con tus clientes", titulo: "Contestar preguntas", texto: "Horarios, servicios y cómo llegar: lo que está en tu perfil y tus Reglas.", inicio: "solo", fijo: false, alerta: false, con: null },
  { id: "precios", grupo: "Con tus clientes", titulo: "Dar precios y promociones", texto: "Solo si coinciden con tus Reglas.", inicio: "solo", fijo: false, alerta: false, con: null },
  { id: "citas", grupo: "Con tus clientes", titulo: "Agendar, confirmar, recordar y mover citas", texto: "Cuando un cliente la pide por WhatsApp: en tu calendario, dentro de tu horario, y se la confirma y recuerda.", inicio: "solo", fijo: false, alerta: false, con: null },
  { id: "seguimiento", grupo: "Con tus clientes", titulo: "Dar seguimiento a clientes", texto: "Después de su visita o a quien preguntó y no agendó.", inicio: "pregunta", fijo: false, alerta: false, con: null },
  { id: "pagos", grupo: "Con tus clientes", titulo: "Recordar pagos pendientes", texto: "Un anticipo o un saldo que te deben. Solo lo recuerda: no cobra nada.", inicio: "pregunta", fijo: false, alerta: false, con: null },
  { id: "correos", grupo: "Correo y apps", titulo: "Mandar correos por ti", texto: "Desde tu Gmail u Outlook. Responder un correo recibido siempre requiere aprobación.", inicio: "pregunta", fijo: false, alerta: false, con: null },
  { id: "apps", grupo: "Correo y apps", titulo: "Crear y cambiar cosas en tus apps", texto: "Tareas, notas, tarjetas y registros; y guardar a tus clientes nuevos en tus contactos o tu CRM.", inicio: "solo", fijo: false, alerta: false, con: null },
  { id: "equipo", grupo: "Con tu gente", titulo: "Mensajes a tu equipo", texto: "Por WhatsApp a las personas de tu negocio, con un archivo si hace falta.", inicio: "pregunta", fijo: false, alerta: false, con: null },
  { id: "dinero", grupo: "Dinero", titulo: "Dinero: cobros, descuentos y reembolsos", texto: "Lo que mueve dinero o no se puede deshacer: mandarle a un cliente su link de pago, cobrar, reembolsar o cancelar con cargo.", inicio: "pregunta", fijo: false, alerta: true, con: null },
  { id: "masivos", grupo: "Siempre requiere aprobación", titulo: "Mensajes a varios clientes a la vez", texto: "Avisos, promociones o pedir reseñas por WhatsApp a más de un cliente.", inicio: "pregunta", fijo: true, alerta: false, con: null },
  { id: "nuevo", grupo: "Siempre requiere aprobación", titulo: "Lo que tus Reglas y Procesos no cubren", texto: "Algo nuevo o que no sabe cómo hacer.", inicio: "pregunta", fijo: true, alerta: false, con: null },
] as const satisfies readonly { id: string; grupo: string; titulo: string; texto: string; inicio: "solo" | "pregunta"; fijo: boolean; alerta: boolean; con: string | null }[];
export type IdAutonomia = (typeof AUTONOMIA)[number]["id"];
export const MODOS_AUTONOMIA = ["solo", "pregunta"] as const;
export type ModoAutonomia = (typeof MODOS_AUTONOMIA)[number];
/** Las que tú eliges en Ajustes (9; la de dinero, con advertencia). */
export const AUTONOMIA_ELEGIBLE = AUTONOMIA.filter((x) => !x.fijo && !x.con);
/** Los grupos de «Qué te pregunta antes», en orden. */
export const GRUPOS_AUTONOMIA = [...new Set(AUTONOMIA_ELEGIBLE.map((x) => x.grupo))];
/** Las que siempre te preguntan, con candado (1). */
export const AUTONOMIA_FIJA = AUTONOMIA.filter((x) => x.fijo);

/** Cambiar una: también cambian las que van con ella (`con`). */
export function cambiarAutonomia(actual: Record<IdAutonomia, ModoAutonomia>, id: IdAutonomia, modo: ModoAutonomia): Record<IdAutonomia, ModoAutonomia> {
  const r = { ...actual, [id]: modo };
  for (const x of AUTONOMIA) if (x.con === id) r[x.id] = modo;
  return r;
}

/** Lo guardado → autonomía válida: las fijas siempre preguntan y las que van juntas quedan iguales. */
function limpiarAutonomia(a: Record<string, unknown>, base: Record<IdAutonomia, ModoAutonomia>): Record<IdAutonomia, ModoAutonomia> {
  const r = Object.fromEntries(AUTONOMIA.map((x) => [x.id, x.fijo ? "pregunta" : uno(a[x.id], MODOS_AUTONOMIA, base[x.id])])) as Record<IdAutonomia, ModoAutonomia>;
  // Hoy ninguna va junta con otra (cada cosa tiene su interruptor); si vuelve a haber, quedan iguales
  for (const x of AUTONOMIA) {
    const con = x.con as IdAutonomia | null;
    if (!con) continue;
    const modo: ModoAutonomia = r[x.id] === "pregunta" || r[con] === "pregunta" ? "pregunta" : "solo";
    r[x.id] = modo;
    r[con] = modo;
  }
  return r;
}

export const HORAS_REVISION = ["06:00", "07:00", "08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00", "21:00", "22:00"] as const;
export type HoraRevision = (typeof HORAS_REVISION)[number];

/**
 * El idioma de todo: el panel (TraduccionPanel lo traduce con /api/traducir)
 * y las respuestas de tus agentes (también lo que dejan listo para tus
 * clientes). `es`: cómo se le dice al agente en sus instrucciones.
 */
export const IDIOMAS = [
  { id: "es-MX", nombre: "Español (México)", es: "español de México" },
  { id: "es-ES", nombre: "Español (España)", es: "español de España" },
  { id: "es-419", nombre: "Español (Latinoamérica)", es: "español neutro de Latinoamérica" },
  { id: "en-US", nombre: "English (US)", es: "inglés de Estados Unidos" },
  { id: "en-GB", nombre: "English (UK)", es: "inglés británico" },
  { id: "pt-BR", nombre: "Português (Brasil)", es: "portugués de Brasil" },
  { id: "pt-PT", nombre: "Português (Portugal)", es: "portugués de Portugal" },
  { id: "fr-FR", nombre: "Français", es: "francés" },
  { id: "fr-CA", nombre: "Français (Canada)", es: "francés de Canadá" },
  { id: "de-DE", nombre: "Deutsch", es: "alemán" },
  { id: "it-IT", nombre: "Italiano", es: "italiano" },
  { id: "nl-NL", nombre: "Nederlands", es: "neerlandés" },
  { id: "ca-ES", nombre: "Català", es: "catalán" },
  { id: "eu-ES", nombre: "Euskara", es: "euskera" },
  { id: "gl-ES", nombre: "Galego", es: "gallego" },
  { id: "pl-PL", nombre: "Polski", es: "polaco" },
  { id: "cs-CZ", nombre: "Čeština", es: "checo" },
  { id: "sk-SK", nombre: "Slovenčina", es: "eslovaco" },
  { id: "hu-HU", nombre: "Magyar", es: "húngaro" },
  { id: "ro-RO", nombre: "Română", es: "rumano" },
  { id: "bg-BG", nombre: "Български", es: "búlgaro" },
  { id: "hr-HR", nombre: "Hrvatski", es: "croata" },
  { id: "sr-RS", nombre: "Srpski", es: "serbio" },
  { id: "sl-SI", nombre: "Slovenščina", es: "esloveno" },
  { id: "el-GR", nombre: "Ελληνικά", es: "griego" },
  { id: "sv-SE", nombre: "Svenska", es: "sueco" },
  { id: "nb-NO", nombre: "Norsk", es: "noruego" },
  { id: "da-DK", nombre: "Dansk", es: "danés" },
  { id: "fi-FI", nombre: "Suomi", es: "finés" },
  { id: "is-IS", nombre: "Íslenska", es: "islandés" },
  { id: "et-EE", nombre: "Eesti", es: "estonio" },
  { id: "lv-LV", nombre: "Latviešu", es: "letón" },
  { id: "lt-LT", nombre: "Lietuvių", es: "lituano" },
  { id: "uk-UA", nombre: "Українська", es: "ucraniano" },
  { id: "ru-RU", nombre: "Русский", es: "ruso" },
  { id: "tr-TR", nombre: "Türkçe", es: "turco" },
  { id: "ar", nombre: "العربية", es: "árabe" },
  { id: "he-IL", nombre: "עברית", es: "hebreo" },
  { id: "fa-IR", nombre: "فارسی", es: "persa" },
  { id: "hi-IN", nombre: "हिन्दी", es: "hindi" },
  { id: "bn-BD", nombre: "বাংলা", es: "bengalí" },
  { id: "ur-PK", nombre: "اردو", es: "urdu" },
  { id: "ta-IN", nombre: "தமிழ்", es: "tamil" },
  { id: "id-ID", nombre: "Bahasa Indonesia", es: "indonesio" },
  { id: "ms-MY", nombre: "Bahasa Melayu", es: "malayo" },
  { id: "fil-PH", nombre: "Filipino", es: "filipino" },
  { id: "vi-VN", nombre: "Tiếng Việt", es: "vietnamita" },
  { id: "th-TH", nombre: "ไทย", es: "tailandés" },
  { id: "zh-CN", nombre: "中文（简体）", es: "chino simplificado" },
  { id: "zh-TW", nombre: "中文（繁體）", es: "chino tradicional" },
  { id: "ja-JP", nombre: "日本語", es: "japonés" },
  { id: "ko-KR", nombre: "한국어", es: "coreano" },
  { id: "sw-KE", nombre: "Kiswahili", es: "suajili" },
  { id: "af-ZA", nombre: "Afrikaans", es: "afrikáans" },
  { id: "gn-PY", nombre: "Avañe'ẽ (guaraní)", es: "guaraní" },
  { id: "nah-MX", nombre: "Náhuatl", es: "náhuatl" },
  { id: "yua-MX", nombre: "Maaya t'aan (maya)", es: "maya yucateco" },
] as const;
export type IdIdioma = (typeof IDIOMAS)[number]["id"];

export const ZONAS_HORARIAS = [
  { id: "America/Mexico_City", nombre: "Centro (CDMX, Guadalajara, Monterrey)" },
  { id: "America/Cancun", nombre: "Sureste (Quintana Roo)" },
  { id: "America/Mazatlan", nombre: "Pacífico (Sinaloa, Nayarit, BCS)" },
  { id: "America/Hermosillo", nombre: "Sonora" },
  { id: "America/Tijuana", nombre: "Noroeste (Baja California)" },
] as const;

/** Catálogo c_RegimenFiscal del SAT (los más comunes en un negocio chico). */
export const REGIMENES_FISCALES = [
  { id: "626", nombre: "626 · Régimen Simplificado de Confianza" },
  { id: "612", nombre: "612 · Personas Físicas con Actividades Empresariales y Profesionales" },
  { id: "625", nombre: "625 · Actividades Empresariales por Plataformas Tecnológicas" },
  { id: "606", nombre: "606 · Arrendamiento" },
  { id: "601", nombre: "601 · General de Ley Personas Morales" },
  { id: "603", nombre: "603 · Personas Morales con Fines no Lucrativos" },
  { id: "616", nombre: "616 · Sin obligaciones fiscales" },
] as const;

/** Catálogo c_UsoCFDI del SAT (los que aplican a una suscripción). */
export const USOS_CFDI = [
  { id: "G03", nombre: "G03 · Gastos en general" },
  { id: "S01", nombre: "S01 · Sin efectos fiscales" },
] as const;

/**
 * Cuánto te avisa Atendel fuera del panel (src/lib/notificar.ts), en cada
 * lugar: todo, lo importante (urgente e importante), solo lo urgente o nada.
 * El chat «Avisos de Atendel» siempre lo tiene todo.
 */
export const MODOS_AVISO = ["todo", "importante", "urgente", "nada"] as const;
export type ModoAviso = (typeof MODOS_AVISO)[number];
export const NOMBRE_MODO_AVISO: Record<ModoAviso, string> = { todo: "Todo", importante: "Lo importante", urgente: "Solo lo urgente", nada: "Nada" };

/**
 * De qué te avisa (Ajustes › Avisos): los avisos de src/lib/notificar.ts,
 * juntos por tema en 18 interruptores. Todo viene prendido; lo que apagues ya
 * no te llega al celular ni por WhatsApp, pero en el chat «Avisos de Atendel»
 * siempre queda. Los de seguridad, «Cambió tu plan», el resumen del día y el
 * informe de la semana (con su propio interruptor) no están aquí.
 */
export const GRUPOS_AVISO = [
  { id: "cliente_escribe", tema: "Clientes", titulo: "Un cliente te escribió o espera respuesta", tipos: ["cliente_te_toca", "cliente_espera_ok", "cliente_sin_respuesta", "mensaje_nuevo"] },
  { id: "cliente_molesto", tema: "Clientes", titulo: "Un cliente necesita que lo atiendas tú", tipos: ["cliente_molesto"] },
  { id: "aura_contesto", tema: "Clientes", titulo: "Aura atendió por ti", texto: "Por WhatsApp, Telegram, Messenger, Instagram, Mercado Libre o tus reseñas.", tipos: ["lola_contesto", "contesto_solo"] },
  { id: "resenas", tema: "Clientes", titulo: "Reseñas nuevas", texto: "Las malas, al momento; las demás, junto.", tipos: ["resena_mala", "resena_nueva"] },
  { id: "citas_cambios", tema: "Agenda", titulo: "Citas nuevas o que cambiaron", tipos: ["cita_nueva", "cita_cambio"] },
  { id: "citas_chocan", tema: "Agenda", titulo: "Dos citas chocan", tipos: ["citas_chocan"] },
  { id: "cita_pronto", tema: "Agenda", titulo: "Tu próxima cita y tu agenda de mañana", tipos: ["cita_pronto", "agenda_manana"] },
  { id: "correos", tema: "Correo", titulo: "Correos importantes", texto: "Los que necesitan algo de ti, las respuestas listas para aprobar y los que siguen sin respuesta.", tipos: ["correo_importante", "correo_respuesta_lista", "correo_sin_respuesta"] },
  { id: "no_llego", tema: "Correo", titulo: "Lo que no llegó o no se pudo hacer", texto: "Un correo o mensaje que no llegó, correos que no pude revisar o algo que aprobaste y no se pudo hacer.", tipos: ["correo_rebote", "correo_sin_revisar", "mensaje_no_llego", "accion_fallo"] },
  { id: "pago_entro", tema: "Dinero", titulo: "Entró un pago", tipos: ["pago_entro", "cobro_entro"] },
  { id: "dinero_problema", tema: "Dinero", titulo: "Problemas de dinero", texto: "Un pago que falló, una disputa o reembolso, o una factura que vence.", tipos: ["pago_fallido", "disputa_reembolso", "factura_vencida"] },
  { id: "pedidos", tema: "Dinero", titulo: "Pedidos", texto: "Uno nuevo en tu tienda o uno que espera.", tipos: ["pedido_pendiente", "pedido_nuevo"] },
  { id: "espera_ok", tema: "Tu Bandeja", titulo: "Algo requiere tu aprobación", texto: "También cuando sigue esperando o hay algo para revisar.", tipos: ["accion_espera_ok", "accion_sigue_esperando", "oficina_espera"] },
  {
    id: "hizo_solo",
    tema: "Tu Bandeja",
    titulo: "Lo que hice por mi cuenta",
    texto: "Lo que hice solo entre tus apps (citas, links de pago, clientes nuevos, pendientes) y la revisión del día.",
    tipos: ["hizo_solo", "revision_dia", "movio_cita", "movio_pago", "movio_no_pudo", "movio_cliente", "movio_pendiente", "formulario_nuevo"],
  },
  { id: "rutinas", tema: "Tu Bandeja", titulo: "Tus rutinas", texto: "Cuando una termina o no se pudo hacer, y tus tareas atrasadas.", tipos: ["tarea_termino", "tarea_fallo", "tareas_atrasadas"] },
  {
    id: "apps",
    tema: "Apps y uso",
    titulo: "Problemas con tus apps o tu WhatsApp",
    texto: "Una app que se desconectó, falla o necesita permisos, tu WhatsApp que ya no llega, o un problema que no puedo arreglar solo.",
    tipos: ["app_desconectada", "app_permisos", "app_conectada", "app_falla", "whatsapp_reconectar", "whatsapp_sin_mensajes", "whatsapp_avisos_problema", "error_encontrado"],
  },
  { id: "automatizaciones", tema: "Apps y uso", titulo: "Avisos de tus automatizaciones", texto: "Lo que te mandan Zapier, Make o n8n.", tipos: ["puente_aviso"] },
  { id: "limite", tema: "Apps y uso", titulo: "Tu límite de uso", texto: "Cuando vas en el 80 % de tu semana o se pausa el trabajo por su cuenta.", tipos: ["uso_80", "limite_trabajo"] },
  {
    id: "afuera",
    tema: "Tu negocio",
    titulo: "Lo que pasa afuera y puede afectarte",
    texto: "Solo por WhatsApp: clima fuerte, calles cerradas, cortes, días festivos, reglas nuevas o noticias de tu giro.",
    tipos: ["afecta_negocio"],
  },
] as const satisfies readonly { id: string; tema: string; titulo: string; texto?: string; tipos: readonly string[] }[];
export type IdGrupoAviso = (typeof GRUPOS_AVISO)[number]["id"];
const IDS_GRUPO_AVISO: readonly string[] = GRUPOS_AVISO.map((g) => g.id);
const GRUPO_DE_TIPO = new Map<string, IdGrupoAviso>(GRUPOS_AVISO.flatMap((g) => g.tipos.map((t) => [t, g.id] as const)));
/** Si ese tipo de aviso está apagado (los que no están en ningún grupo nunca se apagan). */
export function avisoApagado(av: Avisos, tipo: string): boolean {
  const g = GRUPO_DE_TIPO.get(tipo);
  return g !== undefined && av.apagados.includes(g);
}

export type Avisos = {
  /** Los grupos de avisos que apagaste (vacío: todo prendido). */
  apagados: IdGrupoAviso[];
  /** Notificaciones de la app (en los aparatos donde las activaste). */
  app: ModoAviso;
  /** WhatsApp a tu número (cuando lo conectes). */
  whatsapp: ModoAviso;
  correo: boolean;
  /** Horas de silencio: lo que llegue espera a que terminen. */
  silencio: boolean;
  desde: string;
  hasta: string;
  /** Lo urgente sí puede avisar en las horas de silencio. */
  urgentePasa: boolean;
  /** En la pantalla bloqueada solo dice «Tienes un aviso de Atendel». */
  discretos: boolean;
  /** Resumen del día (src/lib/informe.ts), a esa hora. */
  resumen: boolean;
  horaResumen: string;
  /** Llenar huecos (src/lib/movimientos/huecos.ts): cada tarde te propone a quién ofrecerle los horarios libres de mañana. */
  huecos: boolean;
  /** Traer de vuelta (src/lib/movimientos/regreso.ts, capa 2): a quien dejó de venir, «te extrañamos» y un horario que le acomode. */
  regreso: boolean;
  /** «Te extrañamos» sale solo (uno por cliente, hasta 5 al día), sin esperar tu OK. Lo eligió el dueño (17 dic). */
  regresoSolo: boolean;
  /** Informe de la semana: qué día (1 = lunes … 7 = domingo) y a qué hora. */
  informe: boolean;
  diaInforme: number;
  horaInforme: string;
};

/** Los días para el informe de la semana (1 = lunes … 7 = domingo, como la base). */
export const DIAS_INFORME = [
  { id: "1", nombre: "Lunes" },
  { id: "2", nombre: "Martes" },
  { id: "3", nombre: "Miércoles" },
  { id: "4", nombre: "Jueves" },
  { id: "5", nombre: "Viernes" },
  { id: "6", nombre: "Sábado" },
  { id: "7", nombre: "Domingo" },
] as const;

export type DatosCfdi = { rfc: string; razonSocial: string; regimen: string; codigoPostal: string; uso: string; correo: string };

export type AjustesCuenta = {
  /** Cómo quiere el dueño que Atendel le diga («Caro», «Don Luis»); "" = por su nombre. */
  apodo: string;
  /** Cómo quiere que le escriban a sus clientes, con sus palabras (como las instrucciones de una IA). */
  instrucciones: string;
  firma: string;
  /** Su huella de voz: cómo escribe el dueño (la aprende de sus correos o la escribe él). Describe un estilo, no son órdenes. */
  voz: string;
  reglas: Partial<Record<IdAgente, string>>;
  zonaHoraria: string;
  revisionDiaria: RevisionDiaria;
  horaRevision: HoraRevision;
  /** Después de la revisión, la IA trabaja por su cuenta (borradores y plan del día, a la Oficina). */
  trabajoAutonomo: RevisionDiaria;
  /** Qué hace solo y qué te pregunta antes (AUTONOMIA). */
  autonomia: Record<IdAutonomia, ModoAutonomia>;
  acento: Acento;
  letra: Letra;
  fuente: Fuente;
  respuestas: LetraRespuestas;
  ancho: AnchoChat;
  movimiento: Movimiento;
  idioma: IdIdioma;
  /** La voz de Atendel en el modo plática (una de las 4 de Apariencia; "" = la de siempre). */
  vozAtendel: string;
  interlineado: Interlineado;
  densidad: Densidad;
  contraste: Contraste;
  enlaces: Enlaces;
  horas: Horas;
  avisos: Avisos;
  cfdi: DatosCfdi;
};

/** Lo de Apariencia que se ve en todo el panel en cuanto cambia. */
export const CLAVES_APARIENCIA = ["acento", "letra", "fuente", "respuestas", "ancho", "movimiento", "idioma", "interlineado", "densidad", "contraste", "enlaces", "horas"] as const;
export type Apariencia = Pick<AjustesCuenta, (typeof CLAVES_APARIENCIA)[number]>;
/** Solo lo de Apariencia, de unos ajustes. */
/** Lo que se elige en Apariencia (tema aparte): lo demás se quitó para que sea simple y va como viene. */
const APARIENCIA_ELEGIBLE: readonly (typeof CLAVES_APARIENCIA)[number][] = ["acento", "fuente", "idioma"];
export const aparienciaDe = (a: AjustesCuenta): Apariencia =>
  Object.fromEntries(CLAVES_APARIENCIA.map((k) => [k, APARIENCIA_ELEGIBLE.includes(k) ? a[k] : AJUSTES_INICIALES[k]])) as Apariencia;

export const MAX_INSTRUCCIONES = 1500;
export const MAX_FIRMA = 80;
export const MAX_APODO = 40;
export const MAX_VOZ = 1200;
export const MAX_REGLAS = 600;

export const AJUSTES_INICIALES: AjustesCuenta = {
  apodo: "",
  instrucciones: "",
  firma: "",
  voz: "",
  reglas: {},
  zonaHoraria: "America/Mexico_City",
  revisionDiaria: "activa",
  horaRevision: "08:00",
  trabajoAutonomo: "activa",
  autonomia: Object.fromEntries(AUTONOMIA.map((x) => [x.id, x.inicio])) as Record<IdAutonomia, ModoAutonomia>,
  acento: "azul",
  letra: "normal",
  fuente: "geist",
  respuestas: "sans",
  ancho: "normal",
  movimiento: "sistema",
  idioma: "es-MX",
  vozAtendel: "",
  interlineado: "normal",
  densidad: "normal",
  contraste: "normal",
  enlaces: "normal",
  horas: "mostrar",
  avisos: {
    apagados: [],
    app: "todo",
    whatsapp: "importante",
    correo: false,
    silencio: true,
    desde: "22:00",
    hasta: "08:00",
    urgentePasa: false,
    discretos: false,
    // El resumen de la noche, prendido (lo pidió el dueño el 7 dic): lo que hizo solo y lo que espera
    resumen: true,
    horaResumen: "20:00",
    huecos: true,
    regreso: true,
    regresoSolo: true,
    informe: true,
    diaInforme: 1,
    horaInforme: "09:00",
  },
  cfdi: { rfc: "", razonSocial: "", regimen: "", codigoPostal: "", uso: "G03", correo: "" },
};

const texto = (v: unknown, max: number) =>
  typeof v === "string"
    ? v
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
        .trim()
        .slice(0, max)
    : "";
const uno = <T extends string>(v: unknown, permitidos: readonly T[], si: T): T => (typeof v === "string" && (permitidos as readonly string[]).includes(v) ? (v as T) : si);
const si = (v: unknown, base: boolean) => (typeof v === "boolean" ? v : base);
const hora = (v: unknown, base: string) => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : base);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Lo que llega (del navegador o de la tabla) → ajustes válidos, con lo de fábrica en lo que falte. */
export function limpiarAjustes(entrada: unknown): AjustesCuenta {
  const a = obj(entrada);
  const b = AJUSTES_INICIALES;
  const av = obj(a.avisos);
  const cf = obj(a.cfdi);
  const re = obj(a.reglas);
  const reglas: Partial<Record<IdAgente, string>> = {};
  for (const id of IDS_AGENTES) {
    const r = texto(re[id], MAX_REGLAS);
    if (r) reglas[id] = r;
  }
  return {
    apodo: texto(a.apodo, MAX_APODO),
    instrucciones: texto(a.instrucciones, MAX_INSTRUCCIONES),
    firma: texto(a.firma, MAX_FIRMA),
    voz: texto(a.voz, MAX_VOZ),
    reglas,
    zonaHoraria: uno(
      a.zonaHoraria,
      ZONAS_HORARIAS.map((z) => z.id),
      b.zonaHoraria,
    ),
    revisionDiaria: uno(a.revisionDiaria, REVISIONES, b.revisionDiaria),
    horaRevision: uno(a.horaRevision, HORAS_REVISION, b.horaRevision),
    trabajoAutonomo: uno(a.trabajoAutonomo, REVISIONES, b.trabajoAutonomo),
    autonomia: limpiarAutonomia(obj(a.autonomia), b.autonomia),
    acento: uno(a.acento, ACENTOS, b.acento),
    letra: uno(a.letra, LETRAS, b.letra),
    fuente: uno(a.fuente, FUENTES, b.fuente),
    // "serif" era la única serif antes de que hubiera varias
    respuestas: uno(a.respuestas === "serif" ? "source-serif" : a.respuestas, RESPUESTAS, b.respuestas),
    ancho: uno(a.ancho, ANCHOS, b.ancho),
    movimiento: uno(a.movimiento, MOVIMIENTOS, b.movimiento),
    interlineado: uno(a.interlineado, INTERLINEADOS, b.interlineado),
    densidad: uno(a.densidad, DENSIDADES, b.densidad),
    contraste: uno(a.contraste, CONTRASTES, b.contraste),
    enlaces: uno(a.enlaces, ENLACES, b.enlaces),
    horas: uno(a.horas, HORAS, b.horas),
    idioma: uno(
      a.idioma,
      IDIOMAS.map((i) => i.id),
      b.idioma,
    ),
    // Solo la forma de un id de ElevenLabs; que esté en la lista lo revisa el servidor al usarla
    vozAtendel: typeof a.vozAtendel === "string" && ID_VOZ.test(a.vozAtendel) ? a.vozAtendel : b.vozAtendel,
    avisos: {
      apagados: Array.isArray(av.apagados) ? [...new Set(av.apagados.filter((x): x is IdGrupoAviso => typeof x === "string" && IDS_GRUPO_AVISO.includes(x)))] : b.avisos.apagados,
      app: uno(av.app, MODOS_AVISO, b.avisos.app),
      whatsapp: uno(av.whatsapp, MODOS_AVISO, b.avisos.whatsapp),
      correo: si(av.correo, b.avisos.correo),
      silencio: si(av.silencio, b.avisos.silencio),
      desde: hora(av.desde, b.avisos.desde),
      hasta: hora(av.hasta, b.avisos.hasta),
      urgentePasa: si(av.urgentePasa, b.avisos.urgentePasa),
      discretos: si(av.discretos, b.avisos.discretos),
      resumen: si(av.resumen, b.avisos.resumen),
      horaResumen: hora(av.horaResumen, b.avisos.horaResumen),
      huecos: si(av.huecos, b.avisos.huecos),
      regreso: si(av.regreso, b.avisos.regreso),
      regresoSolo: si(av.regresoSolo, b.avisos.regresoSolo),
      informe: si(av.informe, b.avisos.informe),
      diaInforme: typeof av.diaInforme === "number" && Number.isInteger(av.diaInforme) && av.diaInforme >= 1 && av.diaInforme <= 7 ? av.diaInforme : b.avisos.diaInforme,
      horaInforme: hora(av.horaInforme, b.avisos.horaInforme),
    },
    cfdi: {
      rfc: texto(cf.rfc, 13)
        .toUpperCase()
        .replace(/[^A-ZÑ&0-9]/g, ""),
      razonSocial: texto(cf.razonSocial, 254),
      regimen: uno(
        cf.regimen,
        REGIMENES_FISCALES.map((r) => r.id),
        "" as string,
      ),
      codigoPostal: texto(cf.codigoPostal, 5).replace(/\D/g, ""),
      uso: uno(
        cf.uso,
        USOS_CFDI.map((u) => u.id),
        b.cfdi.uso,
      ),
      correo: texto(cf.correo, 254),
    },
  };
}

/** RFC de persona física (13) o moral (12), con el formato del SAT. */
export const rfcValido = (rfc: string) => /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(rfc);

/** Las preferencias de la cuenta, como instrucciones para los agentes de esta conversación. */
export function bloqueParaAgentes(a: AjustesCuenta, agentes: readonly IdAgente[]): string {
  const zona = ZONAS_HORARIAS.find((z) => z.id === a.zonaHoraria)?.nombre ?? "Centro";
  const idioma = IDIOMAS.find((i) => i.id === a.idioma);
  const lineas = [
    idioma && idioma.id !== "es-MX"
      ? `- Idioma: contesta SIEMPRE en ${idioma.es} (${idioma.nombre}), también los mensajes que dejes listos para sus clientes, aunque estas instrucciones estén en español. Si el dueño te escribe en otro idioma, contéstale en ${idioma.es} de todos modos, salvo que te pida cambiar.`
      : null,
    a.apodo ? `- Cuando le hables al dueño, dile «${a.apodo}» (así pidió que le digas).` : null,
    a.instrucciones ? `- Cómo escribirles a sus clientes (con sus palabras): «${a.instrucciones}»` : null,
    a.firma ? `- Si escribes un mensaje para que el dueño lo mande a un cliente, fírmalo como: «${a.firma}».` : null,
    `- Zona horaria del negocio: ${zona} (${a.zonaHoraria}). Las horas que menciones van en esa zona.`,
    a.revisionDiaria === "activa"
      ? `- Revisión diaria: prendida, todos los días a las ${a.horaRevision}. Trabajo por su cuenta en sus apps conectadas: ${a.trabajoAutonomo === "activa" ? "prendido" : "apagado (lo puede prender en Ajustes > Qué hace solo)"}.`
      : "- Revisión diaria: apagada (la puede prender en Ajustes > Qué hace solo).",
    ...agentes.filter((id) => a.reglas[id]).map((id) => `- Reglas del dueño para ${AGENTE_POR_ID[id].nombre}: «${a.reglas[id]}»`),
  ].filter(Boolean);
  return `\n\nPREFERENCIAS DEL DUEÑO (las eligió en Ajustes; síguelas, salvo que pidan algo inseguro o que vaya contra tus reglas de solo lectura):\n${lineas.join("\n")}`;
}
