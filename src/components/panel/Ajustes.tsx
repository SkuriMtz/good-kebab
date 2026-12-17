"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { SesionesActivas } from "./SesionesActivas";
import { useRouter } from "next/navigation";
import { legalesCompletos } from "@/lib/legal";
import { Icono, type NombreIcono } from "@/components/base/Iconos";
import { Marca } from "@/components/Logo";
import { AGENTES_INFO, type IdAgente } from "@/lib/agentes";
import {
  ACENTOS,
  FUENTES,
  GRUPOS_AVISO,
  IDIOMAS,
  MAX_APODO,
  MAX_FIRMA,
  MAX_VOZ,
  NOMBRE_FUENTE,
  MAX_INSTRUCCIONES,
  MAX_REGLAS,
  REGIMENES_FISCALES,
  USOS_CFDI,
  ZONAS_HORARIAS,
  HORAS_REVISION,
  AUTONOMIA_ELEGIBLE,
  AUTONOMIA_FIJA,
  GRUPOS_AUTONOMIA,
  cambiarAutonomia,
  type HoraRevision,
  type ModoAutonomia,
  rfcValido,
  type Acento,
  type Fuente,
  type AjustesCuenta,
  aparienciaDe,
  type Apariencia,
  type Avisos,
  type DatosCfdi,
  MODOS_AVISO,
  NOMBRE_MODO_AVISO,
  DIAS_INFORME,
  type ModoAviso,
} from "@/lib/ajustes";
import { activarAvisos, alCambiarInstalacion, apagarAvisos, esIOS, estaInstalada, estadoAparato, instalar, puedeInstalar, type EstadoAparato } from "@/lib/avisos-aparato";
import { mostrarWhatsapp, normalizarWhatsapp, type ContactoEquipo } from "@/lib/equipo";
import { MAX_DOCUMENTOS_POR_PLAN, MAX_MB_DOCUMENTOS_POR_PLAN, espacioDe, formatoPeso, type CampoPerfil, type IdApp } from "@/lib/nucleo-tipos";
import { EVENTO_TEMA, ponerTema, preferenciaActual, type PreferenciaTema } from "@/lib/tema";
import { AvatarAgente } from "./Mensajes";
import { APP_POR_ID, esIdApp } from "@/lib/conexiones/catalogo";
import { enlaceDarPermiso, queHaceAlEscribir, tieneEscritura } from "@/lib/conexiones/permisos-google";
import { LOGO_APP } from "@/lib/conexiones/logos";
import { nombresDeVoces, type GeneroVoz } from "@/lib/voces-atendel";
import { Enlace, Modal, claseBoton } from "./Piezas";
import { useFuenteNegocio } from "./negocio/fuente";
import { cuandoReinicia, pctDe, type EstadoUso } from "@/lib/uso-estado";

/**
 * AJUSTES: una ventana (no una página) que se abre con el engrane del pie del
 * menú o con cualquier enlace a ?vista=ajustes. A la izquierda, un buscador y
 * las partes; a la derecha, cada ajuste en un renglón (qué es a la izquierda,
 * el control a la derecha), con las medidas de los ajustes de Claude.
 *
 * Todo se guarda de verdad en la cuenta real: el perfil del negocio
 * (perfil_negocio), el equipo (agentes_elegidos), el nombre (la sesión) y lo
 * demás en ajustes_cuenta (src/lib/ajustes.ts), que el chat les pasa a los
 * agentes. Lo que todavía no existe (invitar personas, cobros, avisos por
 * WhatsApp) dice «Muy pronto». En /pruebalo nada se guarda.
 */

export const IDS_AJUSTE = ["atendel", "autonomia", "capacidades", "apariencia", "negocio", "agentes", "permisos", "conexiones", "equipo", "notificaciones", "uso", "plan", "privacidad", "cuenta", "ayuda"] as const;
export type IdAjuste = (typeof IDS_AJUSTE)[number];
/** Secciones que ya no se muestran (lo suyo vive en Tu negocio o todavía no funciona): más simple. */
const OCULTAS: readonly string[] = ["negocio", "agentes"];
export const esIdAjuste = (v: unknown): v is IdAjuste => typeof v === "string" && (IDS_AJUSTE as readonly string[]).includes(v) && !OCULTAS.includes(v);
/**
 * Ajustes en 6 partes: Cuenta, Apariencia, Qué hace solo, Avisos, Personas de
 * tu negocio y Privacidad y seguridad. Las demás ya no se ven solas: su
 * contenido vive en otra parte (nada se borró) y sus enlaces viejos llevan ahí.
 */
const UNIDAS: Partial<Record<IdAjuste, IdAjuste>> = { capacidades: "autonomia", conexiones: "permisos" };
/** La parte que se ve para un id (las unidas llevan a donde viven ahora); null si no es de Ajustes. */
export const parteVisible = (v: unknown): IdAjuste | null => (esIdAjuste(v) ? (UNIDAS[v] ?? v) : null);
/** Los idiomas que se ofrecen (los demás siguen funcionando si alguien ya los tenía). */
const IDIOMAS_VISIBLES: readonly string[] = ["es-MX", "es-419", "en-US", "pt-BR"];
/** Los temas de «Tipos de aviso», en el orden de la lista, y el título de su grupo. */
const TEMAS_AVISO = [...new Set(GRUPOS_AVISO.map((g) => g.tema))];
const TITULO_TEMA_AVISO: Record<string, string> = {
  Clientes: "Avisos de clientes",
  Agenda: "Avisos de tu agenda",
  Correo: "Avisos de correo",
  Dinero: "Avisos de dinero",
  "Tu Bandeja": "Avisos de tu Bandeja",
  "Apps y uso": "Avisos de apps y uso",
};

/** Los campos del perfil del negocio que se editan aquí (los demás, en Tu negocio). */
export const CAMPOS_AJUSTES: { id: CampoPerfil; etiqueta: string; texto: string; ejemplo: string }[] = [
  { id: "a_que_se_dedica", etiqueta: "A qué te dedicas", texto: "En dos o tres líneas, como se lo dirías a un cliente nuevo.", ejemplo: "Atendemos con cita y también vendemos en el local." },
  { id: "servicios_y_precios", etiqueta: "Servicios y precios", texto: "Uno por renglón, con su precio.", ejemplo: "Servicio básico · $350" },
  { id: "horarios", etiqueta: "Horario", texto: "Los días y horas en que atiendes.", ejemplo: "Lunes a viernes de 10:00 a 19:00" },
  { id: "ubicacion", etiqueta: "Ubicación", texto: "Dirección y cómo llegar.", ejemplo: "Calle, número, colonia y ciudad" },
  { id: "formas_de_pago", etiqueta: "Formas de pago", texto: "Cómo te pueden pagar.", ejemplo: "Efectivo, transferencia y tarjeta" },
];

export type DatosAjustes = {
  /** Nombre completo. */
  nombre: string;
  correo: string;
  negocio: string;
  /** El plan y su uso (como Claude: sesión de 5 horas y semana, en porcentaje). */
  plan: { id: string; nombre: string; uso: EstadoUso; agentes: readonly IdAgente[] };
  /** Tu equipo del negocio (a quién se le pueden mandar cosas por WhatsApp). */
  contactos: ContactoEquipo[];
  gmail: boolean;
  /** Las apps conectadas (IdApp). */
  conectadas: string[];
  /** Las conectadas que solo pueden leer: falta el permiso de hacer cosas (Gmail, Calendar, Tareas). */
  sinEscritura?: string[];
  ajustes: AjustesCuenta;
  /** En /pruebalo, el perfil de ejemplo (en la cuenta real se lee de /api/negocio/perfil). */
  perfil?: Partial<Record<CampoPerfil, string>>;
  hrefs: { agentes: string; apps: string; documentos: string; negocio: string; /** Tus Rutinas (antes Tareas). */ rutinas?: string };
  /** Cerrar sesión (cuenta real) o salir de la demostración. */
  salir: { etiqueta: string; texto: string; href?: string; alSalir?: () => void | Promise<void> };
  /** Solo en la cuenta real: cerrar la sesión en todos los dispositivos. */
  salirDeTodo?: () => Promise<void>;
  /** Solo en la cuenta real: borra la cuenta y todo lo suyo. Devuelve un error, o null si se borró (el armazón cierra la sesión y va a «/»). */
  borrarCuenta?: () => Promise<string | null>;
  /** Solo en la cuenta real: cómo se guarda cada cosa (devuelven un error o null). Sin esto, nada se guarda. */
  guardar?: {
    ajustes: (a: AjustesCuenta) => Promise<string | null>;
    perfil: (cambios: Partial<Record<CampoPerfil, string>>) => Promise<string | null>;
    nombre: (nombre: string) => Promise<string | null>;
    contactos: { agregar: (c: Omit<ContactoEquipo, "id">) => Promise<ContactoEquipo | string>; quitar: (id: string) => Promise<string | null> };
  };
  /** En /pruebalo: los datos son de ejemplo. */
  demo?: boolean;
};

/** Lo que vive en el armazón y se cambia desde aquí. */
export type PreferenciasPanel = {
  menuCompacto: boolean;
  alCambiarMenu: (compacto: boolean) => void;
  infoAlAbrir: boolean;
  alCambiarInfo: (abierta: boolean) => void;
  verEntrada: () => void;
  /** El acento, la letra, el ancho y lo demás de Apariencia se ven en todo el panel. */
  alCambiarApariencia: (a: Apariencia) => void;
};

type Parte = { id: IdAjuste; etiqueta: string; icono: NombreIcono | "marca"; claves: string; grupo: number; sub: string };

/**
 * Lo que hay dentro de cada parte, para el buscador: el renglón (su título,
 * tal cual sale) y otras palabras con que alguien lo buscaría. Al elegirlo se
 * abre esa parte y el renglón se marca un momento.
 */
type Opcion = { parte: IdAjuste; titulo: string; claves?: string };
const TODAS_LAS_OPCIONES: Opcion[] = [
  { parte: "atendel", titulo: "Tus instrucciones", claves: "como escriben trato tono estilo forma de hablar ia prompt clientes" },
  { parte: "atendel", titulo: "Tu forma de escribir", claves: "huella de voz estilo como escribo correos enviados aprender tono" },
  { parte: "atendel", titulo: "Firma", claves: "nombre mensajes despedida" },
  { parte: "atendel", titulo: "Perfil del negocio", claves: "datos negocio horario servicios precios ubicacion formas de pago" },
  { parte: "atendel", titulo: "Reglas", claves: "reglas siempre nunca politicas lo que no debe" },
  { parte: "atendel", titulo: "Documentos", claves: "archivos pdf docx subir" },
  { parte: "autonomia", titulo: "Tu visto bueno antes de enviar", claves: "aprobar aprobacion enviar revisar" },
  { parte: "apariencia", titulo: "Tema", claves: "oscuro claro sistema modo noche dia" },
  { parte: "apariencia", titulo: "Color", claves: "acento azul morado rosa rojo ambar verde turquesa grafito gris botones" },
  { parte: "apariencia", titulo: "Tipo de letra", claves: `fuente tipografia tipo de letra panel ${FUENTES.map((f) => NOMBRE_FUENTE[f]).join(" ")}` },
  { parte: "apariencia", titulo: "Voz de Atendel", claves: "voz hablar platica voces escuchar" },
  { parte: "apariencia", titulo: "Idioma", claves: `idioma lenguaje traducir language respuestas panel ${IDIOMAS.map((i) => `${i.es} ${i.nombre}`).join(" ")}` },
  { parte: "autonomia", titulo: "Que Atendel trabaje aunque no estés", claves: "revision diaria hora automatico todos los dias trabajo autonomo solo aunque no estes correo whatsapp por su cuenta" },
  { parte: "autonomia", titulo: "Tus rutinas", claves: "rutinas tareas automatizaciones programar cada semana mes recordatorio" },
  { parte: "capacidades", titulo: "Modelo: lo elige Atendel", claves: "modelo rapido avanzado inteligencia" },
  { parte: "capacidades", titulo: "Modo plática", claves: "voz hablar platica microfono escuchar" },
  { parte: "autonomia", titulo: "Automático o con aprobación", claves: "que hace solo socio autonomia solo pregunta permiso aprobar visto bueno" },
  { parte: "privacidad", titulo: "En tus apps", claves: "permisos leer escribir mandar agendar dar permiso google gmail calendar acceso" },
  { parte: "permisos", titulo: "Notificaciones de este aparato", claves: "permiso notificaciones bloqueadas navegador avisos" },
  { parte: "permisos", titulo: "Micrófono", claves: "permiso microfono voz platica hablar" },
  { parte: "conexiones", titulo: "Conectar una app", claves: "apps conectar gmail google calendar whatsapp outlook drive integraciones" },
  { parte: "privacidad", titulo: "Política de acceso a tus cuentas", claves: "acceso cuentas conectadas tokens cifrado google" },
  { parte: "notificaciones", titulo: "Avisos en este aparato", claves: "activar notificaciones celular push prueba" },
  { parte: "notificaciones", titulo: "Instalar Atendel", claves: "app pantalla de inicio icono instalar" },
  { parte: "notificaciones", titulo: "En la app", claves: "que tanto todo importante urgente nada" },
  { parte: "notificaciones", titulo: "Tipos de aviso", claves: "apagar prender tipos de avisos clientes citas correos pagos rutinas apps resenas" },
  { parte: "notificaciones", titulo: "Horas de silencio", claves: "noche no molestar dormir horario" },
  { parte: "notificaciones", titulo: "Informe de la semana", claves: "informe semanal reporte lunes resumen" },
  { parte: "notificaciones", titulo: "Resumen del día", claves: "resumen diario reporte hoy" },
  { parte: "equipo", titulo: "Invitar personas", claves: "invitar empleados acceso" },
  { parte: "equipo", titulo: "Roles", claves: "permisos" },
  { parte: "equipo", titulo: "Agenda por persona", claves: "agenda calendario empleados" },
  { parte: "uso", titulo: "Sesión actual", claves: "sesion limite 5 horas reinicia porcentaje usado uso" },
  { parte: "uso", titulo: "Esta semana", claves: "semana semanal limite reinicia lunes porcentaje usado uso" },
  { parte: "uso", titulo: "Documentos", claves: "documentos archivos limite guardados" },
  { parte: "uso", titulo: "Espacio de tus documentos", claves: "espacio megas mb gb almacenamiento archivos peso" },
  { parte: "uso", titulo: "Si llegas al límite", claves: "limite se acaba mensajes reinicio" },
  { parte: "uso", titulo: "No contamos mensajes", claves: "como se mide uso mensajes tokens" },
  { parte: "uso", titulo: "Rápido o Avanzado", claves: "modelo rapido avanzado haiku opus gasta" },
  { parte: "plan", titulo: "Tu plan", claves: "plan max one free cambiar" },
  { parte: "plan", titulo: "Forma de pago", claves: "tarjeta pagar cobro" },
  { parte: "plan", titulo: "Facturas", claves: "facturas recibos" },
  { parte: "plan", titulo: "RFC", claves: "rfc sat cfdi" },
  { parte: "plan", titulo: "Nombre o razón social", claves: "razon social cfdi" },
  { parte: "plan", titulo: "Régimen fiscal", claves: "regimen sat cfdi" },
  { parte: "plan", titulo: "Código postal", claves: "cp cfdi" },
  { parte: "plan", titulo: "Uso del CFDI", claves: "uso cfdi g03" },
  { parte: "plan", titulo: "Correo para facturas", claves: "correo facturas cfdi" },
  { parte: "privacidad", titulo: "Aviso de privacidad", claves: "privacidad aviso" },
  { parte: "privacidad", titulo: "Exportar tus datos", claves: "descargar exportar copia datos" },
  { parte: "privacidad", titulo: "Borrar tu cuenta", claves: "eliminar borrar cuenta datos" },
  { parte: "privacidad", titulo: "Contraseñas y llaves", claves: "contrasena llaves seguridad tokens" },
  { parte: "cuenta", titulo: "Foto de perfil", claves: "foto avatar imagen" },
  { parte: "cuenta", titulo: "Nombre completo", claves: "nombre perfil" },
  { parte: "cuenta", titulo: "¿Cómo quieres que te diga Atendel?", claves: "apodo nombre como te dice llamar saludo" },
  { parte: "cuenta", titulo: "¿A qué se dedica tu negocio?", claves: "giro negocio trabajo industria dedica" },
  { parte: "cuenta", titulo: "Correo", claves: "email correo electronico" },
  { parte: "cuenta", titulo: "Zona horaria", claves: "hora horario zona" },
  { parte: "ayuda", titulo: "Escríbenos", claves: "contacto soporte ayuda dudas problema correo comentarios sugerencia mejorar idea" },
  { parte: "ayuda", titulo: "Cómo se usa Atendel", claves: "tutorial guia aprender como funciona" },
  { parte: "ayuda", titulo: "Posibles preguntas", claves: "preguntas dudas faq" },
  { parte: "privacidad", titulo: "Dónde iniciaste sesión", claves: "sesiones dispositivos aparatos ubicacion donde entre cerrar sesion en todos lados" },
];
/** Lo que ya no se ve en Ajustes (sigue en el código, para cuando vuelva). */
const ESCONDIDAS = new Set([
  "atendel:Tu forma de escribir",
  "autonomia:Tu visto bueno antes de enviar",
  "apariencia:Voz de Atendel",
  "capacidades:Modelo: lo elige Atendel",
  "capacidades:Modo plática",
  "equipo:Invitar personas",
  "equipo:Roles",
  "equipo:Agenda por persona",
]);
const OPCIONES: Opcion[] = TODAS_LAS_OPCIONES.filter((o) => !ESCONDIDAS.has(`${o.parte}:${o.titulo}`)).map((o) => ({ ...o, parte: UNIDAS[o.parte] ?? o.parte }));
/** Lo de Tu negocio, arriba de Ajustes: llevan a su pestaña (Apps ya está como «Integraciones»). */
const NEGOCIO_EN_AJUSTES: { id: string; etiqueta: string; icono: NombreIcono; href: (negocio: string) => string }[] = [
  { id: "perfil", etiqueta: "Perfil del negocio", icono: "documento", href: (n) => `${n}&tab=perfil` },
  { id: "reglas", etiqueta: "Reglas", icono: "escudo", href: (n) => `${n}&tab=reglas` },
  { id: "como-va", etiqueta: "Cómo va", icono: "grafica", href: (n) => `${n}&tab=como-va` },
  { id: "equipo", etiqueta: "Tu equipo", icono: "agentes", href: (n) => n.replace("vista=negocio", "vista=equipo") },
];
const PARTES: Parte[] = [
  { id: "cuenta", etiqueta: "Cuenta", icono: "persona", claves: "perfil nombre apodo como te dice correo zona horaria sesion salir negocio dedica", grupo: 0, sub: "Tu perfil, tu zona horaria y tu sesión." },
  { id: "plan", etiqueta: "Facturación", icono: "facturacion", claves: "plan max one free pago tarjeta facturas cfdi rfc sat regimen", grupo: 0, sub: "Tu plan, la forma de pago y tus datos para el CFDI." },
  { id: "uso", etiqueta: "Uso", icono: "grafica", claves: "uso limite sesion semana reinicia documentos espacio rapido avanzado", grupo: 0, sub: "Cuánto has usado y cuándo se reinicia." },
  { id: "apariencia", etiqueta: "Apariencia", icono: "sol", claves: "tema oscuro claro colores acento letra idioma", grupo: 1, sub: "Tema, color, letra e idioma." },
  {
    id: "atendel",
    etiqueta: "Personalización",
    icono: "controles",
    claves: "instrucciones como escriben clientes trato tono estilo firma perfil negocio horario precios servicios documentos reglas",
    grupo: 1,
    sub: "Cómo le escribe a tus clientes y lo que sabe de tu negocio.",
  },
  {
    id: "autonomia",
    etiqueta: "Autonomía",
    icono: "rayo",
    claves: "que hace solo socio autonomia solo pregunta permiso aprobar visto bueno confianza revision diaria hora trabajo por su cuenta aunque no estes rutinas tareas",
    grupo: 1,
    sub: "Que trabaje aunque no estés, tus rutinas y qué requiere tu aprobación.",
  },
  { id: "notificaciones", etiqueta: "Notificaciones", icono: "campana", claves: "avisos notificaciones celular telefono app instalar aparato whatsapp silencio noche prueba informe semana resumen", grupo: 1, sub: "Cuánto te llega, horas de silencio, tus aparatos y el informe de la semana." },
  {
    id: "permisos",
    etiqueta: "Integraciones",
    icono: "enlace",
    claves: "apps conectar permisos leer escribir hacer quitar acceso hojas sheets excel notificaciones microfono navegador",
    grupo: 2,
    sub: "Lo que puede hacer en cada app, tus hojas de Atendel y los permisos de este aparato.",
  },
  { id: "equipo", etiqueta: "Equipo", icono: "usuarios", claves: "equipo personas empleados whatsapp contactos telefono gente", grupo: 2, sub: "Los contactos de tu gente." },
  { id: "privacidad", etiqueta: "Privacidad y seguridad", icono: "escudo", claves: "aviso borrar exportar datos seguridad privacidad cerrar sesion todos lados contrasenas permisos apps leer escribir dar permiso quitar acceso", grupo: 2, sub: "Tus datos, tus sesiones, lo que puede hacer en tus apps y borrar tu cuenta." },
  { id: "ayuda", etiqueta: "Ayuda", icono: "ayuda", claves: "ayuda soporte contacto escribenos dudas preguntas tutorial comentarios terminos", grupo: 3, sub: "Cómo se usa, posibles preguntas y cómo escribirnos." },
];

/** Con qué letra se ve cada opción en su desplegable (las variables las pone el armazón del panel). */
const LETRA_FUENTE: Record<Fuente, string> = {
  geist: "var(--font-geist-sans), sans-serif",
  inter: "var(--font-inter), sans-serif",
  "dm-sans": "var(--font-dm-sans), sans-serif",
  manrope: "var(--font-manrope), sans-serif",
  plex: "var(--font-plex), sans-serif",
  nunito: "var(--font-nunito), sans-serif",
  grotesk: "var(--font-grotesk), sans-serif",
  atkinson: "var(--font-atkinson), sans-serif",
  sistema: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
};
const COLOR_ACENTO: Record<Acento, { nombre: string; color: string }> = {
  azul: { nombre: "Azul", color: "#3d7bff" },
  morado: { nombre: "Morado", color: "#8052ff" },
  rosa: { nombre: "Rosa", color: "#e0408f" },
  rojo: { nombre: "Rojo", color: "#e5484d" },
  ambar: { nombre: "Ámbar", color: "#e09a12" },
  verde: { nombre: "Verde", color: "#1fa77e" },
  turquesa: { nombre: "Turquesa", color: "#14a5b8" },
  grafito: { nombre: "Grafito", color: "#8b8d98" },
};

/** Al abrir, el foco va al contenido (no a la X, que en celular saldría con el anillo azul). React no pasa `autofocus` como atributo: así sí. */
const AUTOFOCO = { autofocus: "" } as unknown as Record<string, never>;

const sinAcentos = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
const numero = new Intl.NumberFormat("es-MX");

/* ---------- Piezas ---------- */

/** Un renglón: qué es (con una línea de ayuda) a la izquierda y el control a la derecha. `hija`: depende del de arriba (va con sangría). */
function Fila({ titulo, texto, children, hija = false, apilada = false, ancla }: { titulo: ReactNode; texto?: ReactNode; children?: ReactNode; hija?: boolean; apilada?: boolean; /** Con qué la encuentra el buscador (si el título no es solo texto). */ ancla?: string }) {
  return (
    <div className="pc-aj-fila" data-hija={hija ? "" : undefined} data-apilada={apilada ? "" : undefined} data-fila={ancla ?? (typeof titulo === "string" ? titulo : undefined)}>
      <div className="pc-aj-fila__texto">
        <p className="pc-aj-fila__titulo">{titulo}</p>
        {texto ? <p className="pc-aj-fila__sub">{texto}</p> : null}
      </div>
      {children ? <div className="pc-aj-fila__control">{children}</div> : null}
    </div>
  );
}

function Grupo({ titulo, texto, children }: { titulo?: string; texto?: string; children: ReactNode }) {
  return (
    <section className="pc-aj-grupo">
      {titulo ? <h3 className="pc-aj-grupo__titulo">{titulo}</h3> : null}
      {texto ? <p className="pc-aj-grupo__texto">{texto}</p> : null}
      {children}
    </section>
  );
}

function Interruptor({ activo, alCambiar, etiqueta, deshabilitado = false }: { activo: boolean; alCambiar?: (v: boolean) => void; etiqueta: string; deshabilitado?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={activo} aria-label={etiqueta} className="pc-aj-switch" disabled={deshabilitado} onClick={() => alCambiar?.(!activo)}>
      <span className="pc-aj-switch__bola" />
    </button>
  );
}

function Segmentos<T extends string>({ opciones, activa, alElegir, etiqueta }: { opciones: { id: T; etiqueta: string }[]; activa: T; alElegir: (id: T) => void; etiqueta: string }) {
  return (
    <div className="pc-aj-seg" role="radiogroup" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === activa} className="pc-aj-seg__op" onClick={() => alElegir(o.id)}>
          {o.etiqueta}
        </button>
      ))}
    </div>
  );
}

/**
 * LA VOZ DE ATENDEL: 4 voces (2 de mujer y 2 de hombre) con su nombre en el
 * idioma del panel. Al tocar una se escoge y se oye su muestra (no cuenta en
 * tu límite de uso). Sin voz en el servidor, no se muestra.
 */
function ElegirVoz({ valor, idioma, alElegir }: { valor: string; idioma: string; alElegir: (id: string) => void }) {
  type Voz = { id: string; genero: GeneroVoz; lugar: number };
  const [estado, setEstado] = useState<"cargando" | "oculto" | { voces: Voz[] } | { error: string }>("cargando");
  const [sonando, setSonando] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const audio = useRef<{ ctx: AudioContext | null; fuente: AudioBufferSourceNode | null; vez: number }>({ ctx: null, fuente: null, vez: 0 });

  useEffect(() => {
    let vivo = true;
    fetch("/api/platica/voces")
      .then(async (r) => {
        // Sin voz en el servidor, o en la demo (sin cuenta): no se muestra
        if (r.status === 503 || r.status === 401) return "oculto" as const;
        const j = (await r.json().catch(() => ({}))) as { voces?: Voz[]; error?: string };
        return r.ok ? { voces: j.voces ?? [] } : { error: j.error ?? "No pude traer las voces." };
      })
      .catch(() => ({ error: "No pude traer las voces." }))
      .then((x) => {
        if (vivo) setEstado(x);
      });
    const a = audio.current;
    return () => {
      vivo = false;
      try {
        a.fuente?.stop();
      } catch {
        /* ya había terminado */
      }
      void a.ctx?.close().catch(() => undefined);
    };
  }, []);

  if (estado === "oculto") return null;
  const nombres = nombresDeVoces(idioma);
  const voces = typeof estado === "object" && "voces" in estado ? estado.voces : [];
  const elegida = voces.some((v) => v.id === valor) ? valor : voces[0]?.id;

  async function probar(id: string) {
    alElegir(id);
    setAviso(null);
    const a = audio.current;
    const vez = ++a.vez;
    try {
      a.fuente?.stop();
    } catch {
      /* ya había terminado */
    }
    // El audio arranca con el toque (en iPhone solo así)
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    a.ctx ??= new Ctx();
    void a.ctx.resume().catch(() => undefined);
    setSonando(id);
    try {
      const r = await fetch("/api/platica/muestra", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ voz: id, idioma }) });
      if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as { error?: string };
        if (vez === a.vez) {
          setAviso(j.error ?? "No pude poner la muestra.");
          setSonando(null);
        }
        return;
      }
      const datos = await a.ctx.decodeAudioData(await r.arrayBuffer());
      if (vez !== a.vez) return;
      const fuente = a.ctx.createBufferSource();
      fuente.buffer = datos;
      fuente.connect(a.ctx.destination);
      fuente.onended = () => setSonando((s) => (s === id ? null : s));
      a.fuente = fuente;
      fuente.start();
    } catch {
      if (vez === a.vez) {
        setAviso("No pude poner la muestra.");
        setSonando(null);
      }
    }
  }

  return (
    <Fila titulo="Voz de Atendel" texto="Cómo te habla Atendel en el modo plática. Toca una para escucharla." apilada>
      {estado === "cargando" ? (
        <p className="pc-aj-voces__nota">Cargando las voces…</p>
      ) : "error" in estado ? (
        <p className="pc-aj-voces__nota">{estado.error}</p>
      ) : (
        <>
          <div className="pc-aj-voces" role="radiogroup" aria-label="Voz de Atendel">
            {voces.map((v) => (
              <button key={v.id} type="button" role="radio" aria-checked={v.id === elegida} className="pc-aj-voz" data-sonando={sonando === v.id ? "" : undefined} onClick={() => void probar(v.id)}>
                <span className="pc-aj-voz__onda" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="pc-aj-voz__nombre" translate="no">
                  {nombres[v.lugar]}
                </span>
                <span className="pc-aj-voz__genero">{v.genero === "mujer" ? "Mujer" : "Hombre"}</span>
              </button>
            ))}
          </div>
          {aviso ? (
            <p className="pc-aj-voces__nota" role="status">
              {aviso}
            </p>
          ) : null}
        </>
      )}
    </Fila>
  );
}

function Campo({ valor, alCambiar, etiqueta, ejemplo, max, tipo = "text", ancho = "normal", deshabilitado = false, invalido = false }: { valor: string; alCambiar: (v: string) => void; etiqueta: string; ejemplo?: string; max?: number; tipo?: string; ancho?: "normal" | "chico"; deshabilitado?: boolean; invalido?: boolean }) {
  return (
    <input
      type={tipo}
      className="pc-aj-campo"
      data-ancho={ancho}
      aria-label={etiqueta}
      aria-invalid={invalido || undefined}
      value={valor}
      placeholder={ejemplo}
      maxLength={max}
      disabled={deshabilitado}
      onChange={(e) => alCambiar(e.target.value)}
    />
  );
}

function Area({ valor, alCambiar, etiqueta, ejemplo, max, filas = 3 }: { valor: string; alCambiar: (v: string) => void; etiqueta: string; ejemplo?: string; max: number; filas?: number }) {
  return <textarea className="pc-aj-area" aria-label={etiqueta} value={valor} placeholder={ejemplo} maxLength={max} rows={filas} onChange={(e) => alCambiar(e.target.value)} />;
}

/**
 * La huella de voz: cómo escribes tú. Atendel la aprende de tus correos
 * enviados (Gmail) o de textos tuyos que pegues, y te la deja aquí para que la
 * revises: lo que redacta a tu nombre sale con tu estilo.
 */
function HuellaVoz({ valor, alCambiar }: { valor: string; alCambiar: (v: string) => void }) {
  const [estado, setEstado] = useState<{ tono: "ok" | "error"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [pegar, setPegar] = useState(false);
  const [ejemplos, setEjemplos] = useState("");
  async function aprender(conEjemplos: boolean) {
    setOcupado(true);
    setEstado({ tono: "ok", texto: "Leyendo cómo escribes… tarda unos segundos." });
    try {
      const r = await fetch("/api/voz", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(conEjemplos ? { ejemplos } : {}) });
      const d = (await r.json().catch(() => ({}))) as { voz?: string; error?: string };
      if (r.ok && d.voz) {
        alCambiar(d.voz);
        setPegar(false);
        setEjemplos("");
        setEstado({ tono: "ok", texto: "Listo. Revísala y cambia lo que no suene a ti." });
      } else setEstado({ tono: "error", texto: d.error ?? "No se pudo aprender ahora. Intenta en un rato." });
    } catch {
      setEstado({ tono: "error", texto: "Sin conexión. Intenta de nuevo." });
    } finally {
      setOcupado(false);
    }
  }
  return (
    <>
      <textarea
        className="pc-aj-area"
        aria-label="Tu forma de escribir"
        value={valor}
        placeholder={"- Trato de tú, cálido y directo\n- Saluda con «¡Hola!» y el nombre\n- Mensajes cortos, sin emojis\n- Se despide con «Saludos»"}
        maxLength={MAX_VOZ}
        rows={6}
        onChange={(e) => alCambiar(e.target.value)}
      />
      <span className="pc-aj-cuenta">
        {valor.length.toLocaleString("es-MX")} / {MAX_VOZ.toLocaleString("es-MX")}
      </span>
      {pegar ? (
        <textarea
          className="pc-aj-area"
          aria-label="Textos tuyos para aprender"
          value={ejemplos}
          placeholder="Pega aquí 2 o 3 correos o mensajes que hayas escrito tú (sepáralos con una línea de ---)."
          maxLength={15_000}
          rows={6}
          onChange={(e) => setEjemplos(e.target.value)}
        />
      ) : null}
      <div className="pc-aj-acciones">
        {pegar ? (
          <>
            <button type="button" className={claseBoton("borde", true)} disabled={ocupado || ejemplos.trim().length < 80} onClick={() => aprender(true)}>
              Aprender de estos textos
            </button>
            <button type="button" className={claseBoton("borde", true)} disabled={ocupado} onClick={() => setPegar(false)}>
              Cancelar
            </button>
          </>
        ) : (
          <>
            <button type="button" className={claseBoton("borde", true)} disabled={ocupado} onClick={() => aprender(false)}>
              Aprender de mis correos enviados
            </button>
            <button type="button" className={claseBoton("borde", true)} disabled={ocupado} onClick={() => setPegar(true)}>
              Pegar textos míos
            </button>
          </>
        )}
      </div>
      {estado ? (
        <p className={`pc-aj-nota${estado.tono === "error" ? " pc-aj-nota--error" : ""}`} role={estado.tono === "error" ? "alert" : "status"}>
          {estado.texto}
        </p>
      ) : null}
    </>
  );
}

function Selector({ valor, alCambiar, etiqueta, opciones, vacio }: { valor: string; alCambiar: (v: string) => void; etiqueta: string; opciones: readonly { id: string; nombre: string }[]; vacio?: string }) {
  return (
    <span className="pc-aj-select">
      <select aria-label={etiqueta} value={valor} onChange={(e) => alCambiar(e.target.value)}>
        {vacio ? <option value="">{vacio}</option> : null}
        {opciones.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nombre}
          </option>
        ))}
      </select>
      <Icono nombre="chevron" tam={14} />
    </span>
  );
}

const Pronto = () => <span className="pc-aj-pronto">Muy pronto</span>;
const Estado = ({ tono, children }: { tono: "exito" | "neutro"; children: ReactNode }) => <span className={`pc-estado pc-estado--${tono}`}>{children}</span>;
const Valor = ({ children }: { children: ReactNode }) => <span className="pc-aj-valor">{children}</span>;

/** Un desplegable sencillo, como los de Claude: el valor y una flechita, sin caja. `letra`: el valor se ve en esa letra (como "Anthropic Serif" en Claude). */
function Desplegable<T extends string>({
  valor,
  alCambiar,
  etiqueta,
  opciones,
  letra,
  sinTraducir = false,
}: {
  valor: T;
  alCambiar: (v: T) => void;
  etiqueta: string;
  opciones: readonly { id: T; nombre: string; letra?: string }[];
  letra?: string;
  /** Las opciones no se traducen (la lista de idiomas: cada uno en su idioma). */
  sinTraducir?: boolean;
}) {
  return (
    <span className="pc-aj-desp" style={letra ? ({ "--pc-desp-letra": letra } as CSSProperties) : undefined}>
      <select aria-label={etiqueta} value={valor} onChange={(e) => alCambiar(e.target.value as T)} translate={sinTraducir ? "no" : undefined}>
        {opciones.map((o) => (
          <option key={o.id} value={o.id} style={o.letra ? { fontFamily: o.letra } : undefined}>
            {o.nombre}
          </option>
        ))}
      </select>
      <Icono nombre="chevron" tam={16} />
    </span>
  );
}

/** Qué tan cerca está del límite: el color de la barra se va poniendo más fuerte. */
type NivelUso = "azul" | "ambar" | "naranja" | "rojo" | "lleno";
const nivelDe = (pct: number): NivelUso => (pct >= 100 ? "lleno" : pct >= 90 ? "rojo" : pct >= 80 ? "naranja" : pct >= 60 ? "ambar" : "azul");
/** El porcentaje usado, sin decir 100 si todavía queda algo ni 0 si ya se usó algo. */
const porcentaje = (usados: number, total: number) => {
  if (total <= 0) return 0;
  const p = Math.round((usados / total) * 100);
  if (usados >= total) return 100;
  return Math.min(99, Math.max(usados > 0 ? 1 : 0, p));
};

/** Un renglón de límite como en Claude: el nombre y cuándo se reinicia, la barra larga y "% usado". */
function BarraLimite({ titulo, detalle, usados, total, aviso }: { titulo: string; detalle: string; usados: number; total: number; aviso?: string | null }) {
  const pct = porcentaje(usados, total);
  const nivel = nivelDe(pct);
  return (
    <div className="pc-aj-limite" data-nivel={nivel} data-fila={titulo}>
      <div className="pc-aj-limite__textos">
        <span className="pc-aj-limite__titulo">{titulo}</span>
        <span className="pc-aj-limite__detalle">{detalle}</span>
      </div>
      <div className="pc-aj-limite__barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={titulo} aria-valuetext={`${pct} % usado`}>
        <span className="pc-aj-limite__lleno" style={{ "--v": pct / 100 } as CSSProperties} />
      </div>
      <span className="pc-aj-limite__pct">{pct} % usado</span>
      {aviso ? (
        <p className="pc-aj-limite__aviso" role={nivel === "lleno" || nivel === "rojo" ? "alert" : undefined}>
          {aviso}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Ajustes > Uso, como el de Claude: "Límites de tu plan" con una barra por
 * límite (la sesión de 5 horas, la semana y los documentos). Solo números
 * de verdad: los del plan y los de la cuenta. La barra pasa de azul a ámbar
 * (60 %), naranja (80 %) y rojo (90 %); al llenarse brilla y avisa qué pasa.
 * En tu cuenta, "Actualizar" vuelve a leer lo usado sin recargar la página.
 */
/* ---------- Notificaciones: avisos en este aparato ---------- */

const TEXTO_MODO: Record<ModoAviso, string> = {
  todo: "Lo urgente y lo importante, al momento; lo demás, junto (máximo una notificación cada 3 horas).",
  importante: "Lo urgente y lo importante, al momento.",
  urgente: "Solo lo que no puede esperar: clientes y cosas que requieren tu aprobación.",
  nada: "Ninguna notificación: todo queda en el chat «Avisos de Atendel».",
};

const TEXTO_APARATO: Record<EstadoAparato, string> = {
  cargando: "Revisando…",
  activo: "Activas en este aparato.",
  apagado: "Actívalas para que te avise aunque no tengas Atendel abierto.",
  bloqueado: "Las bloqueaste en este navegador. Permite las notificaciones de este sitio en la configuración del navegador y vuelve a abrir esta parte.",
  "instalar-ios": "En iPhone y iPad primero hay que instalar Atendel (abajo te digo cómo) y abrirlo desde su ícono.",
  "sin-soporte": "Este navegador no puede mostrar notificaciones. Prueba con Chrome, Edge, Firefox o Safari.",
};

type AparatoAvisos = { id: string; aparato: string; endpoint: string; creado_en: string; usado_en: string | null };
const fechaCorta = (iso: string) => new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short" });

function AvisosEsteAparato({ demo }: { demo: boolean }) {
  const [estado, setEstado] = useState<EstadoAparato>("cargando");
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [aparatos, setAparatos] = useState<AparatoAvisos[]>([]);
  const [mensaje, setMensaje] = useState<{ tono: "ok" | "error"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [instalable, setInstalable] = useState(false);
  const [instalada, setInstalada] = useState(true);
  const [ios, setIos] = useState(false);

  const leer = useCallback(async () => {
    const e = await estadoAparato();
    setEstado(e.estado);
    setEndpoint(e.endpoint);
    if (demo) return;
    try {
      const r = await fetch("/api/avisos/push", { cache: "no-store" });
      const j = r.ok ? ((await r.json()) as { aparatos?: AparatoAvisos[] }) : null;
      setAparatos(Array.isArray(j?.aparatos) ? j.aparatos : []);
    } catch {
      setAparatos([]);
    }
  }, [demo]);

  useEffect(() => {
    void leer();
  }, [leer]);
  useEffect(() => {
    const f = () => {
      setInstalable(puedeInstalar());
      setInstalada(estaInstalada());
      setIos(esIOS());
    };
    f();
    return alCambiarInstalacion(f);
  }, []);

  async function hacer(paso: () => Promise<{ tono: "ok" | "error"; texto: string } | null>) {
    if (demo) return setMensaje({ tono: "error", texto: "En la demostración no se activan avisos." });
    setOcupado(true);
    setMensaje(null);
    try {
      setMensaje(await paso());
    } finally {
      setOcupado(false);
      await leer();
    }
  }
  const activar = () => hacer(async () => {
    const e = await activarAvisos();
    return e ? { tono: "error", texto: e } : { tono: "ok", texto: "Listo: los avisos quedaron activos en este aparato. Te mandé uno para que veas cómo llegan." };
  });
  const apagar = () => hacer(async () => {
    const e = await apagarAvisos();
    return e ? { tono: "error", texto: e } : { tono: "ok", texto: "Apagaste los avisos en este aparato." };
  });
  const probar = () => hacer(async () => {
    const r = await fetch("/api/avisos/prueba", { method: "POST" });
    const j = (await r.json().catch(() => null)) as { resultado?: string; error?: string } | null;
    if (!r.ok) return { tono: "error", texto: j?.error ?? "No se pudo mandar la prueba." };
    if (j?.resultado === "enviado") return { tono: "ok", texto: "Te mandé un aviso de prueba: debe llegarte en unos segundos." };
    if (j?.resultado === "omitido") return { tono: "error", texto: "No hay aparatos con los avisos activos." };
    return { tono: "error", texto: "No se pudo entregar la prueba. Revisa que las notificaciones de este sitio estén permitidas." };
  });
  const quitar = (a: AparatoAvisos) => hacer(async () => {
    // Si es este aparato, también se apaga aquí
    if (a.endpoint === endpoint) {
      const e = await apagarAvisos();
      return e ? { tono: "error", texto: e } : { tono: "ok", texto: `Quitaste ${a.aparato}.` };
    }
    const r = await fetch("/api/avisos/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: a.id }) });
    return r.ok ? { tono: "ok", texto: `Quitaste ${a.aparato}: ya no le llegan avisos.` } : { tono: "error", texto: "No pudimos quitar ese aparato. Intenta de nuevo." };
  });
  async function alInstalar() {
    if (await instalar()) setMensaje({ tono: "ok", texto: "Listo: Atendel quedó instalada. Ábrela desde su ícono." });
  }

  const textoInstalar = instalable
    ? "Tenla como app: con su ícono y a pantalla completa."
    : ios
      ? "En Safari, toca Compartir (el cuadro con la flecha) y luego «Agregar a inicio». Después ábrela desde su ícono."
      : "Desde el menú del navegador: «Instalar app» o «Agregar a la pantalla de inicio».";

  return (
    <>
      <Grupo titulo="En este aparato">
        <Fila titulo="Avisos en este aparato" texto={TEXTO_APARATO[estado]}>
          {estado === "activo" ? (
            <>
              <button type="button" className={claseBoton("borde", true)} disabled={ocupado} onClick={probar}>
                Mandar prueba
              </button>
              <button type="button" className={claseBoton("fantasma", true)} disabled={ocupado} onClick={apagar}>
                Apagar
              </button>
            </>
          ) : estado === "apagado" ? (
            <button type="button" className={claseBoton("principal", true)} disabled={ocupado} onClick={activar}>
              Activar avisos
            </button>
          ) : null}
        </Fila>
        {!instalada ? (
          <Fila titulo="Instalar Atendel" texto={textoInstalar}>
            {instalable ? (
              <button type="button" className={claseBoton("borde", true)} onClick={alInstalar}>
                Instalar
              </button>
            ) : null}
          </Fila>
        ) : null}
        {mensaje ? (
          <p className={`pc-aj-nota${mensaje.tono === "error" ? " pc-aj-nota--error" : ""}`} role={mensaje.tono === "error" ? "alert" : "status"}>
            {mensaje.texto}
          </p>
        ) : null}
      </Grupo>
      {aparatos.length ? (
        <Grupo titulo="Tus aparatos" texto="Donde activaste los avisos. Si ves uno que no conoces, quítalo.">
          {aparatos.map((a) => (
            <Fila
              key={a.id}
              titulo={a.endpoint === endpoint ? `${a.aparato} (este)` : a.aparato}
              ancla={a.aparato}
              texto={`Activado el ${fechaCorta(a.creado_en)}${a.usado_en ? ` · último aviso el ${fechaCorta(a.usado_en)}` : ""}`}
            >
              <button type="button" className={claseBoton("borde", true)} disabled={ocupado} onClick={() => quitar(a)}>
                Quitar
              </button>
            </Fila>
          ))}
        </Grupo>
      ) : null}
    </>
  );
}

/* ---------- Notificaciones: tu WhatsApp para avisos ---------- */

type EstadoWhatsapp = { disponible: boolean; estado: "sin_conectar" | "esperando" | "conectado" | "pausado"; numero: string | null; motivo: string | null };

function AvisosWhatsapp({ demo, modo, alCambiarModo }: { demo: boolean; modo: ModoAviso; alCambiarModo: (m: ModoAviso) => void }) {
  const [info, setInfo] = useState<EstadoWhatsapp | null>(null);
  const [enlace, setEnlace] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<{ tono: "ok" | "error"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const leer = useCallback(async () => {
    if (demo) return setInfo({ disponible: false, estado: "sin_conectar", numero: null, motivo: null });
    try {
      const r = await fetch("/api/avisos/whatsapp", { cache: "no-store" });
      setInfo(r.ok ? ((await r.json()) as EstadoWhatsapp) : null);
    } catch {
      setInfo(null);
    }
  }, [demo]);
  useEffect(() => {
    void leer();
  }, [leer]);
  // Mientras espera tu mensaje, revisa cada 4 segundos (hasta 15 minutos)
  useEffect(() => {
    if (!enlace || info?.estado === "conectado") return;
    const fin = Date.now() + 15 * 60_000;
    const t = window.setInterval(() => {
      if (Date.now() > fin) {
        window.clearInterval(t);
        setEnlace(null);
        setMensaje({ tono: "error", texto: "No llegó tu mensaje y el código ya venció. Vuelve a intentarlo." });
        return;
      }
      void leer();
    }, 4000);
    return () => window.clearInterval(t);
  }, [enlace, info?.estado, leer]);
  useEffect(() => {
    if (enlace && info?.estado === "conectado") {
      setEnlace(null);
      setMensaje({ tono: "ok", texto: "Listo: tu WhatsApp quedó conectado. Ahí te llegará lo importante." });
    }
  }, [enlace, info?.estado]);

  async function pedir(accion: "conectar" | "pausar" | "activar" | "quitar") {
    setOcupado(true);
    setMensaje(null);
    try {
      const r = await fetch("/api/avisos/whatsapp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion }) });
      const j = (await r.json().catch(() => null)) as { enlace?: string; error?: string } | null;
      if (!r.ok) return setMensaje({ tono: "error", texto: j?.error ?? "No se pudo. Intenta de nuevo." });
      if (accion === "conectar" && j?.enlace && /^https:\/\/wa\.me\/\d+\?text=/.test(j.enlace)) setEnlace(j.enlace);
      if (accion === "quitar") setMensaje({ tono: "ok", texto: "Quitaste tu WhatsApp: ya no te llegan avisos por ahí." });
      await leer();
    } finally {
      setOcupado(false);
    }
  }

  let fila: ReactNode;
  if (!info) fila = <Fila titulo="Avisos por WhatsApp" texto="Revisando…" />;
  else if (!info.disponible)
    fila = (
      <Fila titulo="Avisos por WhatsApp" texto="Muy pronto: cuando el número de WhatsApp de Atendel esté listo, aquí conectas el tuyo.">
        <Pronto />
      </Fila>
    );
  else if (info.estado === "conectado" || info.estado === "pausado")
    fila = (
      <>
        <Fila titulo="Avisos por WhatsApp" texto={info.estado === "conectado" ? `Conectado: ${info.numero ?? ""}.` : `En pausa${info.motivo ? `: ${info.motivo}` : "."}`}>
          {info.estado === "conectado" ? (
            <button type="button" className={claseBoton("borde", true)} disabled={ocupado} onClick={() => pedir("pausar")}>
              Pausar
            </button>
          ) : (
            <button type="button" className={claseBoton("principal", true)} disabled={ocupado} onClick={() => pedir("activar")}>
              Volver a activar
            </button>
          )}
          <button type="button" className={claseBoton("fantasma", true)} disabled={ocupado} onClick={() => pedir("quitar")}>
            Quitar
          </button>
        </Fila>
        <Fila titulo="¿Qué tanto por WhatsApp?" texto={`${TEXTO_MODO[modo]} Máximo 20 al día: lo demás te llega junto.`} hija>
          <Desplegable valor={modo} alCambiar={alCambiarModo} etiqueta="Qué tanto te aviso por WhatsApp" opciones={MODOS_AVISO.map((id) => ({ id, nombre: NOMBRE_MODO_AVISO[id] }))} />
        </Fila>
      </>
    );
  else
    fila = (
      <Fila
        titulo="Avisos por WhatsApp"
        texto={enlace ? "Se abre WhatsApp con un mensaje listo para el número de Atendel: solo mándalo tal cual. El código vence en 15 minutos." : "A tu número, desde el número de Atendel. Se conecta con un mensaje listo: no tienes que escribir tu número."}
      >
        {enlace ? (
          <a className={claseBoton("principal", true)} href={enlace} target="_blank" rel="noopener noreferrer">
            Abrir WhatsApp
          </a>
        ) : (
          <button type="button" className={claseBoton("principal", true)} disabled={ocupado} onClick={() => pedir("conectar")}>
            Conectar mi WhatsApp
          </button>
        )}
      </Fila>
    );

  return (
    <Grupo titulo="Tu WhatsApp">
      {fila}
      {mensaje ? (
        <p className={`pc-aj-nota${mensaje.tono === "error" ? " pc-aj-nota--error" : ""}`} role={mensaje.tono === "error" ? "alert" : "status"}>
          {mensaje.texto}
        </p>
      ) : null}
    </Grupo>
  );
}

function LimitesUso({ datos }: { datos: DatosAjustes }) {
  const fuente = useFuenteNegocio();
  const router = useRouter();
  const [documentos, setDocumentos] = useState<number | null>(null);
  const [espacio, setEspacio] = useState(0);
  const [actualizando, iniciar] = useTransition();
  const [leido, setLeido] = useState<Date | null>(null);
  const pedido = useRef(false);
  const [vuelta, setVuelta] = useState(0);
  // Las horas de reinicio se escriben ya en el navegador (con su reloj), sin diferencias con el servidor
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);

  useEffect(() => {
    let vivo = true;
    fuente
      .listarDocumentos()
      .then((l) => {
        if (!vivo) return;
        setDocumentos(l.length);
        setEspacio(l.reduce((t, d) => t + espacioDe(d), 0));
      })
      .catch(() => vivo && setDocumentos(null));
    return () => {
      vivo = false;
    };
  }, [fuente, vuelta]);
  useEffect(() => {
    if (actualizando || !pedido.current) return;
    pedido.current = false;
    setLeido(new Date());
  }, [actualizando]);

  const plan = datos.plan;
  const { sesion, semana, zona } = plan.uso;
  const pctSesion = pctDe(sesion);
  const pctSemana = pctDe(semana);
  const detalleSesion = !montado ? "" : sesion.reinicia ? `Se reinicia ${cuandoReinicia(sesion.reinicia, zona)}` : "Empieza con tu siguiente mensaje";
  const detalleSemana = !montado || !semana.reinicia ? "" : `Se reinicia ${cuandoReinicia(semana.reinicia, zona)}`;
  const avisoDe = (pct: number, cual: "sesion" | "semana", reinicia: string | null) =>
    !montado || pct < 80
      ? null
      : pct >= 100
        ? `Llegaste al límite ${cual === "sesion" ? "de esta sesión" : "de esta semana"}. Tu equipo vuelve a contestar ${reinicia ? cuandoReinicia(reinicia, zona) : "pronto"}.`
        : `Ya usaste el ${pct} % ${cual === "sesion" ? "de esta sesión" : "de esta semana"}.`;
  const maxDocumentos = MAX_DOCUMENTOS_POR_PLAN[plan.id as keyof typeof MAX_DOCUMENTOS_POR_PLAN] ?? null;
  const maxEspacio = (MAX_MB_DOCUMENTOS_POR_PLAN[plan.id as keyof typeof MAX_MB_DOCUMENTOS_POR_PLAN] ?? 0) * 1024 * 1024;
  const pctEspacio = porcentaje(espacio, maxEspacio);
  const avisoEspacio = pctEspacio >= 100 ? "Ya no hay espacio: borra algún documento para subir otro." : pctEspacio >= 80 ? `Te quedan ${formatoPeso(Math.max(0, maxEspacio - espacio))}.` : null;
  const n = (v: number) => v.toLocaleString("es-MX");
  const pctDocumentos = documentos !== null && maxDocumentos ? porcentaje(documentos, maxDocumentos) : 0;
  const quedanDocumentos = documentos !== null && maxDocumentos ? Math.max(0, maxDocumentos - documentos) : 0;
  const avisoDocumentos =
    pctDocumentos >= 100 ? "Llegaste al límite: borra alguno para subir otro." : pctDocumentos >= 80 ? `${quedanDocumentos === 1 ? "Te queda 1 documento" : `Te quedan ${n(quedanDocumentos)} documentos`}.` : null;

  return (
    <section className="pc-aj-grupo pc-aj-limites">
      <h3 className="pc-aj-limites__titulo">
        Límites de tu plan <span>{plan.nombre.replace(/^Atendel\s+/, "")}</span>
      </h3>
      <BarraLimite titulo="Sesión actual" detalle={detalleSesion} usados={sesion.usado} total={sesion.limite} aviso={avisoDe(pctSesion, "sesion", sesion.reinicia)} />
      <h4 className="pc-aj-limites__sub">Límite semanal</h4>
      <BarraLimite titulo="Esta semana" detalle={detalleSemana} usados={semana.usado} total={semana.limite} aviso={avisoDe(pctSemana, "semana", semana.reinicia)} />
      {plan.uso.trabajo ? (
        <>
          <h4 className="pc-aj-limites__sub">Trabajo por su cuenta</h4>
          <BarraLimite
            titulo="Esta semana, por su cuenta"
            detalle={!montado || !plan.uso.trabajo.reinicia ? "Aparte del chat" : `Aparte del chat · se reinicia ${cuandoReinicia(plan.uso.trabajo.reinicia, zona)}`}
            usados={plan.uso.trabajo.usado}
            total={plan.uso.trabajo.limite}
            aviso={
              !montado || pctDe(plan.uso.trabajo) < 100
                ? null
                : `Llegó a su límite de la semana: vuelve a trabajar por su cuenta ${plan.uso.trabajo.reinicia ? cuandoReinicia(plan.uso.trabajo.reinicia, zona) : "pronto"}. El chat no se ve afectado.`
            }
          />
        </>
      ) : null}
      {documentos !== null && maxDocumentos ? <h4 className="pc-aj-limites__sub">Lo que guardas</h4> : null}
      {documentos !== null && maxDocumentos ? (
        <BarraLimite titulo="Documentos" detalle={`${n(documentos)} de ${n(maxDocumentos)} que puedes guardar`} usados={documentos} total={maxDocumentos} aviso={avisoDocumentos} />
      ) : null}
      {documentos !== null && maxEspacio ? (
        <BarraLimite titulo="Espacio de tus documentos" detalle={`${formatoPeso(espacio)} de ${formatoPeso(maxEspacio)}`} usados={espacio} total={maxEspacio} aviso={avisoEspacio} />
      ) : null}
      {datos.demo ? null : (
        <div className="pc-aj-limites__pie">
          <span>{leido ? `Actualizado a las ${leido.toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" })}` : "Lo que llevas hasta ahora"}</span>
          <button
            type="button"
            className="pc-aj-limites__recargar"
            aria-label="Actualizar lo usado"
            title="Actualizar"
            disabled={actualizando}
            data-girando={actualizando ? "" : undefined}
            onClick={() => {
              pedido.current = true;
              setVuelta((v) => v + 1);
              iniciar(() => router.refresh());
            }}
          >
            <Icono nombre="recargar" tam={16} />
          </button>
        </div>
      )}
    </section>
  );
}

/** El tema con tres íconos, como en Claude: como el sistema, claro u oscuro. */
function TemaIconos() {
  const [actual, setActual] = useState<PreferenciaTema>("oscuro");
  useEffect(() => {
    const leer = () => setActual(preferenciaActual());
    leer();
    window.addEventListener(EVENTO_TEMA, leer);
    return () => window.removeEventListener(EVENTO_TEMA, leer);
  }, []);
  const opciones: { id: PreferenciaTema; nombre: string; icono: NombreIcono }[] = [
    { id: "sistema", nombre: "Como el sistema", icono: "monitor" },
    { id: "claro", nombre: "Claro", icono: "sol" },
    { id: "oscuro", nombre: "Oscuro", icono: "luna" },
  ];
  return (
    <div className="pc-aj-tema" role="radiogroup" aria-label="Tema">
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={actual === o.id}
          aria-label={o.nombre}
          title={o.nombre}
          className="pc-aj-tema__op"
          onClick={() => {
            setActual(o.id);
            ponerTema(o.id);
          }}
        >
          <Icono nombre={o.icono} tam={18} />
        </button>
      ))}
    </div>
  );
}

/** Guarda solo, un momento después del último cambio. */
function useGuardadoDiferido<T>(valor: T, guardar: ((v: T) => Promise<string | null>) | undefined, alEstado: (e: EstadoGuardado) => void, espera = 700) {
  const primero = useRef(true);
  useEffect(() => {
    if (primero.current) {
      primero.current = false;
      return;
    }
    if (!guardar) return;
    alEstado("guardando");
    const t = window.setTimeout(async () => {
      const e = await guardar(valor);
      alEstado(e ? { error: e } : "guardado");
    }, espera);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando cambia el valor
  }, [valor]);
}

type EstadoGuardado = "listo" | "guardando" | "guardado" | { error: string };

/* ---------- La ventana ---------- */

type EstadoPermiso = "permitido" | "bloqueado" | "pendiente" | "sin";

/** Lo que dice el navegador de un permiso (notificaciones o micrófono), y se actualiza si cambia. */
function usePermiso(tipo: "notificaciones" | "microfono") {
  const [estado, setEstado] = useState<EstadoPermiso | null>(null);
  const leer = useCallback(async () => {
    try {
      if (tipo === "notificaciones") {
        if (!("Notification" in window)) return setEstado("sin");
        const p = Notification.permission;
        return setEstado(p === "granted" ? "permitido" : p === "denied" ? "bloqueado" : "pendiente");
      }
      if (!navigator.mediaDevices?.getUserMedia) return setEstado("sin");
      const p = await navigator.permissions?.query({ name: "microphone" as PermissionName });
      setEstado(!p ? "pendiente" : p.state === "granted" ? "permitido" : p.state === "denied" ? "bloqueado" : "pendiente");
      if (p) p.onchange = () => setEstado(p.state === "granted" ? "permitido" : p.state === "denied" ? "bloqueado" : "pendiente");
    } catch {
      setEstado("pendiente");
    }
  }, [tipo]);
  useEffect(() => {
    void leer();
  }, [leer]);
  return [estado, leer] as const;
}

/** Un permiso de este aparato: cómo está y qué hacer (permitirlo, o dónde cambiarlo si está bloqueado). */
function PermisoAparato({ tipo, alIr }: { tipo: "notificaciones" | "microfono"; alIr: () => void }) {
  const [estado, releer] = usePermiso(tipo);
  const [pidiendo, setPidiendo] = useState(false);
  const titulo = tipo === "notificaciones" ? "Notificaciones" : "Micrófono";
  const para = tipo === "notificaciones" ? "Para avisarte aunque no tengas Atendel abierto." : "Para hablar con Atendel en el modo plática.";
  async function pedirMicrofono() {
    setPidiendo(true);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
    } catch {
      /* dijo que no: queda bloqueado */
    }
    setPidiendo(false);
    void releer();
  }
  const texto =
    estado === "bloqueado"
      ? `${para} Está bloqueado: cámbialo en los permisos del sitio de tu navegador (el candadito junto a la dirección).`
      : estado === "sin"
        ? `${para} Este navegador no lo permite.`
        : para;
  return (
    <Fila titulo={titulo} texto={texto}>
      {estado === "permitido" ? (
        <Estado tono="exito">Permitido</Estado>
      ) : estado === "bloqueado" ? (
        <span className="pc-estado pc-estado--error">Bloqueado</span>
      ) : estado === "sin" ? (
        <Estado tono="neutro">No disponible</Estado>
      ) : estado === "pendiente" ? (
        tipo === "notificaciones" ? (
          <button type="button" className={claseBoton("borde", true)} onClick={alIr}>
            Activar
          </button>
        ) : (
          <button type="button" className={claseBoton("borde", true)} onClick={pedirMicrofono} disabled={pidiendo}>
            {pidiendo ? "Pidiendo…" : "Permitir"}
          </button>
        )
      ) : null}
    </Fila>
  );
}

export function VentanaAjustes({
  abierta,
  seccion,
  alElegir,
  alCerrar,
  datos,
  preferencias,
  directo = false,
}: {
  abierta: boolean;
  seccion: IdAjuste;
  /** Se abrió en una parte (un enlace a ?vista=ajustes&seccion=…): en celular, directo a esa pantalla. */
  directo?: boolean;
  alElegir: (s: IdAjuste) => void;
  alCerrar: () => void;
  datos: DatosAjustes;
  preferencias: PreferenciasPanel;
}) {
  const [busqueda, setBusqueda] = useState("");
  /** Qué hace solo: la advertencia antes de hacer automático lo de dinero (se tiene que confirmar). */
  const [avisoDinero, setAvisoDinero] = useState(false);
  /** En celular (como ChatGPT): la lista de Ajustes o la pantalla de una parte, con «‹» para regresar. */
  const [pantalla, setPantalla] = useState<"lista" | "parte">("lista");
  useEffect(() => {
    if (abierta) setPantalla(directo ? "parte" : "lista");
  }, [abierta, directo]);
  /** El renglón que se eligió en el buscador: se busca, se centra y se marca un momento. */
  const [resaltar, setResaltar] = useState<{ titulo: string; n: number } | null>(null);
  const [saliendo, setSaliendo] = useState(false);
  const [borrando, setBorrando] = useState<"cerrado" | "abierto" | "borrando">("cerrado");
  const [palabraBorrar, setPalabraBorrar] = useState("");
  const [errorBorrar, setErrorBorrar] = useState<string | null>(null);
  const [estado, setEstado] = useState<EstadoGuardado>("listo");
  const [ajustes, setAjustes] = useState<AjustesCuenta>(datos.ajustes);
  const [nombre, setNombre] = useState(datos.nombre);
  const [perfil, setPerfil] = useState<Partial<Record<CampoPerfil, string>> | null>(datos.perfil ?? null);
  const [cambiosPerfil, setCambiosPerfil] = useState<Partial<Record<CampoPerfil, string>>>({});
  const guardar = datos.guardar;
  const [contactos, setContactos] = useState<ContactoEquipo[]>(datos.contactos);
  const [nuevo, setNuevo] = useState({ nombre: "", rol: "", whatsapp: "" });
  const [avisoContacto, setAvisoContacto] = useState<string | null>(null);

  async function agregarContacto() {
    const whatsapp = normalizarWhatsapp(nuevo.whatsapp);
    if (!nuevo.nombre.trim()) return setAvisoContacto("Escribe el nombre.");
    if (!whatsapp) return setAvisoContacto("Revisa el WhatsApp: 10 dígitos si es de México, o con + y la lada del país.");
    if (contactos.some((c) => c.whatsapp === whatsapp)) return setAvisoContacto("Ese número ya está en tu equipo.");
    setAvisoContacto(null);
    const c = { nombre: nuevo.nombre.trim().slice(0, 80), rol: nuevo.rol.trim().slice(0, 60), whatsapp };
    if (!guardar) {
      setContactos((l) => [...l, { ...c, id: `demo-${Date.now()}` }]);
      setNuevo({ nombre: "", rol: "", whatsapp: "" });
      return;
    }
    setEstado("guardando");
    const r = await guardar.contactos.agregar(c);
    if (typeof r === "string") {
      setEstado({ error: r });
      return;
    }
    setContactos((l) => [...l, r]);
    setNuevo({ nombre: "", rol: "", whatsapp: "" });
    setEstado("guardado");
  }
  async function quitarContacto(id: string) {
    const antes = contactos;
    setContactos((l) => l.filter((c) => c.id !== id));
    if (!guardar) return;
    setEstado("guardando");
    const e = await guardar.contactos.quitar(id);
    if (e) {
      setContactos(antes);
      setEstado({ error: e });
    } else setEstado("guardado");
  }

  useEffect(() => {
    if (!abierta) setBusqueda("");
  }, [abierta]);

  // Lo que se guarda solo: ajustes, nombre y perfil (el equipo se guarda al momento)
  useGuardadoDiferido(ajustes, guardar?.ajustes, setEstado);
  useGuardadoDiferido(nombre.trim(), guardar ? (n) => (n ? guardar.nombre(n) : Promise.resolve("Escribe tu nombre.")) : undefined, setEstado, 900);
  useGuardadoDiferido(cambiosPerfil, guardar ? (c) => (Object.keys(c).length ? guardar.perfil(c) : Promise.resolve(null)) : undefined, setEstado, 900);

  // Lo de Apariencia se ve en todo el panel en cuanto cambia
  const { alCambiarApariencia } = preferencias;
  useEffect(() => {
    alCambiarApariencia(aparienciaDe(ajustes));
  }, [ajustes, alCambiarApariencia]);

  // El perfil del negocio se lee la primera vez que se abre "Mi negocio" (cuenta real)
  useEffect(() => {
    if (!abierta || (seccion !== "negocio" && seccion !== "cuenta") || perfil || !guardar) return;
    let vivo = true;
    fetch("/api/negocio/perfil", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((p: Partial<Record<CampoPerfil, string>>) => vivo && setPerfil(p))
      .catch(() => vivo && setPerfil({}));
    return () => {
      vivo = false;
    };
  }, [abierta, seccion, perfil, guardar]);

  const cambiar = useCallback(<K extends keyof AjustesCuenta>(k: K, v: AjustesCuenta[K]) => setAjustes((a) => ({ ...a, [k]: v })), []);
  const cambiarAviso = <K extends keyof Avisos>(k: K, v: Avisos[K]) => setAjustes((a) => ({ ...a, avisos: { ...a.avisos, [k]: v } }));
  const cambiarCfdi = <K extends keyof DatosCfdi>(k: K, v: DatosCfdi[K]) => setAjustes((a) => ({ ...a, cfdi: { ...a.cfdi, [k]: v } }));
  const cambiarPerfil = (c: CampoPerfil, v: string) => {
    setPerfil((p) => ({ ...(p ?? {}), [c]: v }));
    setCambiosPerfil((x) => ({ ...x, [c]: v }));
  };

  const partes = useMemo(() => {
    const q = sinAcentos(busqueda.trim());
    return q ? PARTES.filter((p) => sinAcentos(`${p.etiqueta} ${p.claves} ${p.sub}`).includes(q)) : PARTES;
  }, [busqueda]);
  // Lo de adentro de cada parte: primero lo que empieza con lo que se escribió
  const opciones = useMemo(() => {
    const q = sinAcentos(busqueda.trim());
    if (q.length < 2) return [];
    const palabras = q.split(/\s+/).filter(Boolean);
    return OPCIONES.map((o) => {
      const t = sinAcentos(o.titulo);
      const todo = `${t} ${sinAcentos(o.claves ?? "")}`;
      // Primero lo que empieza igual, luego lo que lo contiene, luego si están todas las palabras
      const peso = t.startsWith(q) ? 0 : t.includes(q) ? 1 : palabras.every((w) => todo.includes(w)) ? 2 : 3;
      return { o, peso };
    })
      .filter((x) => x.peso < 3)
      .sort((a, b) => a.peso - b.peso)
      .slice(0, 12)
      .map((x) => x.o);
  }, [busqueda]);
  useEffect(() => {
    if (!resaltar) return;
    // Cuando ya se pintó la parte: el renglón al centro y marcado un momento
    const t = window.setTimeout(() => {
      const fila = [...document.querySelectorAll<HTMLElement>(".pc-aj__contenido [data-fila]")].find((f) => f.dataset.fila === resaltar.titulo);
      if (!fila) return;
      fila.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      fila.removeAttribute("data-resaltada");
      void fila.offsetWidth;
      fila.setAttribute("data-resaltada", "");
      fila.querySelector<HTMLElement>("input, textarea, select, button")?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(t);
  }, [resaltar, seccion]);
  const parte = PARTES.find((p) => p.id === seccion) ?? PARTES[0];
  const conectada = (app: string) => (app === "gmail" && datos.gmail) || datos.conectadas.includes(app);

  const tuyas = [...new Set([...(datos.gmail ? ["gmail"] : []), ...datos.conectadas])].filter((id): id is IdApp => esIdApp(id));
  // Qué puede ver y hacer en cada app conectada (con «Dar permiso» si falta): vive en Privacidad y seguridad
  const grupoApps = (
        <Grupo titulo="Lo que puede hacer en tus apps" texto="Atendel solo entra a las apps que tú conectas. Al conectarlas puede leer; para hacer cosas por ti (mandar, agendar) te pide permiso aparte, una sola vez.">
          {tuyas.length ? (
            tuyas.map((id) => {
              const falta = datos.sinEscritura?.includes(id) ?? false;
              const hace = queHaceAlEscribir(id);
              return (
                <Fila
                  key={id}
                  ancla={id === tuyas[0] ? "En tus apps" : undefined}
                  titulo={
                    <span className="pc-aj-app">
                      {/* eslint-disable-next-line @next/next/no-img-element -- logo chico y fijo */}
                      <img className="pc-aj-app__logo" src={LOGO_APP[id]} alt="" width={20} height={20} loading="lazy" decoding="async" />
                      {APP_POR_ID[id].nombre}
                    </span>
                  }
                  texto={falta && hace ? `Puede leer. Para ${hace}, falta tu permiso.` : tieneEscritura(id) && hace ? `Puede leer y ${hace}.` : "Puede leer y hacer lo que tú le permitas."}
                >
                  {falta && !datos.demo ? (
                    <Enlace href={enlaceDarPermiso(id)} className={claseBoton("principal", true)}>
                      Dar permiso
                    </Enlace>
                  ) : falta ? (
                    <Estado tono="neutro">Solo leer</Estado>
                  ) : (
                    <Estado tono="exito">{tieneEscritura(id) ? "Leer y hacer" : "Conectada"}</Estado>
                  )}
                </Fila>
              );
            })
          ) : (
            <Fila ancla="En tus apps" titulo="Todavía no conectas ninguna app" texto="Cuando conectes una, aquí ves qué puede leer y qué puede hacer." />
          )}
          <Fila titulo="Quitar el acceso" texto="Desconecta una app cuando quieras: Atendel deja de entrar en ese momento.">
            <Enlace href={datos.hrefs.apps} className={claseBoton("borde", true)}>
              Ver apps
            </Enlace>
          </Fila>
        </Grupo>
  );
  const contenidoDe = (seccion: IdAjuste): ReactNode => {
  let contenido: ReactNode;
  if (seccion === "atendel") {
    contenido = (
      <>
        <Grupo titulo="Cómo le escribe a tus clientes">
          <Fila titulo="Tus instrucciones" texto="Escríbelo con tus palabras, como se lo explicarías a alguien nuevo. Tus agentes lo siguen en cada mensaje." apilada>
            <Area
              etiqueta="Cómo quieres que le escriban a tus clientes"
              valor={ajustes.instrucciones}
              alCambiar={(v) => cambiar("instrucciones", v)}
              ejemplo={"Ej.: Háblales de tú y con calidez. Mensajes cortos, sin emojis. Si preguntan precio, dáselo y ofrece agendar. Despídete con «Gracias por escribirnos»."}
              max={MAX_INSTRUCCIONES}
              filas={5}
            />
            <span className="pc-aj-cuenta">
              {ajustes.instrucciones.length.toLocaleString("es-MX")} / {MAX_INSTRUCCIONES.toLocaleString("es-MX")}
            </span>
          </Fila>
          <Fila titulo="Firma" texto="Con qué nombre firman los mensajes para tus clientes.">
            <Campo etiqueta="Firma" valor={ajustes.firma} alCambiar={(v) => cambiar("firma", v)} ejemplo={datos.negocio} max={MAX_FIRMA} />
          </Fila>
          <Fila
            titulo="En WhatsApp y tus apps"
            texto="Aura contesta sola lo que marcaste como «Automático» en Autonomía, siempre con tus Reglas. Lo demás te lo deja en tu Bandeja para aprobar. Nunca dice que algo salió si no salió."
          >
            <button type="button" className={claseBoton("borde", true)} onClick={() => alElegir("autonomia")}>
              Autonomía
            </button>
          </Fila>
        </Grupo>
        <Grupo titulo="Lo que sabe de tu negocio" texto="Con tu horario y tus precios puede agendar y dar precios solo. Si faltan, te pregunta antes.">
          <Fila titulo="Perfil del negocio" texto="A qué te dedicas, horario, servicios con su precio (uno por renglón, con $), ubicación y formas de pago.">
            <Enlace href={`${datos.hrefs.negocio}&tab=perfil`} className={claseBoton("borde", true)}>
              Editar
            </Enlace>
          </Fila>
          <Fila titulo="Reglas" texto="Lo que siempre o nunca debe hacer. Las sigue en cada respuesta, también cuando trabaja solo.">
            <Enlace href={`${datos.hrefs.negocio}&tab=reglas`} className={claseBoton("borde", true)}>
              Ver reglas
            </Enlace>
          </Fila>
          <Fila titulo="Documentos" texto="Listas de precios, políticas, menús: tus agentes los consultan.">
            <Enlace href={datos.hrefs.documentos} className={claseBoton("borde", true)}>
              Ver documentos
            </Enlace>
          </Fila>
        </Grupo>
      </>
    );
  } else if (seccion === "autonomia") {
    // Un solo interruptor para todo lo que hace sin que estés: la revisión diaria y el trabajo por su cuenta
    const trabajaSolo = ajustes.revisionDiaria === "activa" && ajustes.trabajoAutonomo === "activa";
    contenido = (
      <>
        <Grupo titulo="Cuando no estás">
          <Fila
            titulo="Que Atendel trabaje aunque no estés"
            texto="Cada día, a la hora que elijas, revisa todo; además contesta tu WhatsApp, revisa tu correo cada 10 minutos y te deja en tu Bandeja lo que encontró y el plan del día. Lo que es para un cliente sigue lo que elijas abajo. Tiene su propio límite, aparte del chat."
          >
            <Interruptor
              etiqueta="Que Atendel trabaje aunque no estés"
              activo={trabajaSolo}
              alCambiar={(v) => setAjustes((a) => ({ ...a, revisionDiaria: v ? "activa" : "apagada", trabajoAutonomo: v ? "activa" : "apagada" }))}
            />
          </Fila>
          {trabajaSolo ? (
            <Fila titulo="A qué hora revisa todo" texto="En la zona horaria de tu cuenta." hija>
              <Selector etiqueta="Hora de la revisión diaria" valor={ajustes.horaRevision} alCambiar={(v) => cambiar("horaRevision", v as HoraRevision)} opciones={HORAS_REVISION.map((h) => ({ id: h, nombre: h }))} />
            </Fila>
          ) : null}
          <Fila titulo="Tus rutinas" texto="Lo que Atendel hace a su hora: «cada lunes revisa mis ventas», «el último día del mes hazme un reporte». Se las pides en el chat.">
            {datos.hrefs.rutinas ? (
              <Enlace href={datos.hrefs.rutinas} className={claseBoton("borde", true)}>
                Ver tus rutinas
              </Enlace>
            ) : null}
          </Fila>
        </Grupo>
        {/* Un grupo por tema, con el mismo diseño que lo demás de Ajustes */}
        {GRUPOS_AUTONOMIA.map((grupo, n) => (
          <Grupo
            key={grupo}
            titulo={grupo}
            texto={
              n === 0
                ? "Esto es para lo que Atendel hace por su cuenta, sin que se lo pidas. Lo que tú le pides en el chat o en tus Rutinas lo hace al momento, menos lo de dinero, los mensajes a varios clientes y lo nuevo, que siempre esperan tu aprobación."
                : AUTONOMIA_ELEGIBLE.some((x) => x.grupo === grupo && x.alerta)
                  ? "Empieza con tu aprobación. Si lo haces automático, primero te pedimos confirmarlo."
                  : undefined
            }
          >
            {AUTONOMIA_ELEGIBLE.filter((x) => x.grupo === grupo).map((x) => (
              <Fila key={x.id} ancla={x.id === "preguntas" ? "Automático o con aprobación" : undefined} titulo={x.titulo} texto={x.texto}>
                <Segmentos<ModoAutonomia>
                  etiqueta={x.titulo}
                  opciones={[
                    { id: "solo", etiqueta: "Automático" },
                    { id: "pregunta", etiqueta: "Con aprobación" },
                  ]}
                  activa={ajustes.autonomia[x.id]}
                  alElegir={(v) =>
                    // Lo de dinero no se hace automático de un clic: primero sale la advertencia
                    x.alerta && v === "solo" && ajustes.autonomia[x.id] !== "solo" ? setAvisoDinero(true) : cambiar("autonomia", cambiarAutonomia(ajustes.autonomia, x.id, v))
                  }
                />
              </Fila>
            ))}
          </Grupo>
        ))}
        <Modal
          abierto={avisoDinero}
          alCerrar={() => setAvisoDinero(false)}
          titulo="¿Que lo de dinero sea automático?"
          descripcion="Atendel podrá contestarles solo a tus clientes sobre cobros, descuentos y reembolsos, sin preguntarte antes."
          pie={
            <>
              <button type="button" className={claseBoton("borde", true)} onClick={() => setAvisoDinero(false)}>
                Cancelar
              </button>
              <button
                type="button"
                className={claseBoton("principal", true)}
                onClick={() => {
                  cambiar("autonomia", cambiarAutonomia(ajustes.autonomia, "dinero", "solo"));
                  setAvisoDinero(false);
                }}
              >
                Sí, hacerlo automático
              </button>
            </>
          }
        >
          <p className="pc-modal__texto">Siempre sigue tus Reglas, pero un error aquí puede costarte dinero: revisa antes que tus precios, descuentos y reembolsos estén en ellas.</p>
          <p className="pc-modal__texto">Al confirmar, autorizas el cambio. Te avisamos en tus otros aparatos y lo puedes regresar cuando quieras.</p>
        </Modal>
        <Grupo titulo="Siempre requiere aprobación" texto="Esto no se puede cambiar: antes de hacerlo, Atendel siempre te pregunta.">
          {AUTONOMIA_FIJA.map((x) => (
            <Fila key={x.id} titulo={x.titulo} texto={x.texto}>
              <span className="pc-aj-fijo">
                <Icono nombre="candado" tam={13} />
                Con aprobación
              </span>
            </Fila>
          ))}
        </Grupo>
      </>
    );
  } else if (seccion === "capacidades") {
    contenido = (
      <>
        <Grupo titulo="En el chat">
          <Fila titulo="Modelo: lo elige Atendel" texto="Para el día a día usa Rápido. Para lo pesado (analizar, comparar, Excel, reportes, contratos) usa Avanzado, si tu plan lo trae y te queda límite. En la plática con voz, siempre Rápido.">
            <button type="button" className={claseBoton("borde", true)} onClick={() => alElegir("uso")}>
              Ver mi uso
            </button>
          </Fila>
          <Fila titulo="Modo plática" texto="Le hablas y te contesta con voz: toca «Platicar con Atendel» en la barra del chat. La voz la eliges en Apariencia.">
            <button type="button" className={claseBoton("borde", true)} onClick={() => alElegir("apariencia")}>
              Elegir voz
            </button>
          </Fila>
        </Grupo>
      </>
    );
  } else if (seccion === "apariencia") {
    // Como la de Claude: renglones con su raya, el nombre a la izquierda y el control a la derecha
    contenido = (
      <>
        <Grupo titulo="General">
          <Fila titulo="Tema">
            <TemaIconos />
          </Fila>
          <Fila titulo="Color">
            <div className="pc-aj-colores" role="radiogroup" aria-label="Color">
              {ACENTOS.map((a) => (
                <button
                  key={a}
                  type="button"
                  role="radio"
                  aria-checked={ajustes.acento === a}
                  aria-label={COLOR_ACENTO[a].nombre}
                  title={COLOR_ACENTO[a].nombre}
                  className="pc-aj-color"
                  style={{ background: COLOR_ACENTO[a].color }}
                  onClick={() => cambiar("acento", a)}
                />
              ))}
            </div>
          </Fila>
          <Fila titulo="Idioma" texto="Todo el panel y las respuestas de tus agentes (también lo que escriben a tus clientes). La primera vez tarda unos segundos en traducirse.">
            <Desplegable
              etiqueta="Idioma"
              valor={ajustes.idioma}
              alCambiar={(v) => cambiar("idioma", v)}
              opciones={IDIOMAS.filter((i) => IDIOMAS_VISIBLES.includes(i.id) || i.id === ajustes.idioma)}
              sinTraducir
            />
          </Fila>
        </Grupo>
        <Grupo titulo="Letra">
          <Fila titulo="Tipo de letra">
            <Desplegable
              etiqueta="Tipo de letra"
              valor={ajustes.fuente}
              alCambiar={(v) => cambiar("fuente", v)}
              letra="var(--pc-sans)"
              opciones={FUENTES.map((f) => ({ id: f, nombre: NOMBRE_FUENTE[f], letra: LETRA_FUENTE[f] }))}
            />
          </Fila>
        </Grupo>
      </>
    );
  } else if (seccion === "negocio") {
    contenido = (
      <>
        <Grupo>
          <Fila titulo="Nombre del negocio">
            <Valor>{datos.negocio}</Valor>
          </Fila>
          {perfil === null ? (
            <p className="pc-aj-cargando">Cargando tu perfil…</p>
          ) : (
            CAMPOS_AJUSTES.map((c) => (
              <Fila key={c.id} titulo={c.etiqueta} texto={c.texto} apilada>
                <Area etiqueta={c.etiqueta} valor={perfil[c.id] ?? ""} alCambiar={(v) => cambiarPerfil(c.id, v)} ejemplo={c.ejemplo} max={2000} />
              </Fila>
            ))
          )}
        </Grupo>
        <Grupo>
          <Fila titulo="Más de tu negocio" texto="Políticas, preguntas frecuentes, el tono y tus documentos.">
            <Enlace href={datos.hrefs.negocio} className={claseBoton("borde", true)}>
              Ir a Tu negocio
            </Enlace>
          </Fila>
        </Grupo>
      </>
    );
  } else if (seccion === "agentes") {
    contenido = (
      <>
        <p className="pc-aj-nota">Atendel ve lo que pasa, te avisa y le pasa cada tarea al agente que le toca. Los cuatro trabajan para ti en todos los planes; aquí les dejas sus reglas.</p>
        <Grupo>
          {AGENTES_INFO.map((a) => (
            <div key={a.id} className="pc-aj-bloque">
              <Fila
                ancla={a.nombre}
                titulo={
                  <span className="pc-aj-agente">
                    <AvatarAgente agente={a.id} tam={26} />
                    {a.nombre} · {a.area}
                  </span>
                }
                texto={a.lema}
              />
              <Fila titulo={`Reglas para ${a.nombre}`} texto="Lo que siempre debe tomar en cuenta." hija apilada>
                <Area
                  etiqueta={`Reglas para ${a.nombre}`}
                  valor={ajustes.reglas[a.id] ?? ""}
                  alCambiar={(v) => cambiar("reglas", { ...ajustes.reglas, [a.id]: v })}
                  ejemplo={a.id === "lola" ? "Ej.: Confirma las citas un día antes. No des precios por mensaje." : a.id === "clara" ? "Ej.: Lo de proveedores no es urgente." : a.id === "victor" ? "Ej.: A quien no viene en 2 meses, mándale un saludo." : "Ej.: Los reportes, en pesos y por semana."}
                  max={MAX_REGLAS}
                />
              </Fila>
            </div>
          ))}
        </Grupo>
        <Grupo>
          <Fila titulo="Todo de tus agentes" texto="Qué hace cada uno y con qué apps trabaja.">
            <Enlace href={datos.hrefs.agentes} className={claseBoton("borde", true)}>
              Ir a Agentes
            </Enlace>
          </Fila>
        </Grupo>
      </>
    );
  } else if (seccion === "permisos") {
    const solos = AUTONOMIA_ELEGIBLE.filter((x) => ajustes.autonomia[x.id] === "solo").length;
    const preguntas = AUTONOMIA_ELEGIBLE.length - solos;
    contenido = (
      <>
        {grupoApps}
        <Grupo titulo="Conectar">
          <Fila titulo="Conectar una app" texto="Correo, agenda, WhatsApp, pagos, tiendas, reservas y más, cada una con tu propia cuenta.">
            <Enlace href={datos.hrefs.apps} className={claseBoton("borde", true)}>
              Ver apps
            </Enlace>
          </Fila>
          <Fila
            titulo="Tus hojas de Atendel"
            texto="Si conectas Google Sheets o Excel, Atendel anota ahí los pagos que entran, tus clientes nuevos y tus pedidos, en hojas llamadas «Pagos — Atendel», «Clientes — Atendel» y «Pedidos — Atendel»."
          />
        </Grupo>
        <Grupo titulo="Lo que hace sin preguntarte">
          <Fila
            titulo="Autonomía"
            texto={`De las ${AUTONOMIA_ELEGIBLE.length} cosas que eliges, ${solos === 1 ? "1 es automática" : `${solos} son automáticas`} y ${preguntas === 1 ? "1 te la pregunta" : `${preguntas} te las pregunta`} antes. Lo de dinero y lo que tus Reglas no cubren siempre te lo pregunta.`}
          >
            <button type="button" className={claseBoton("borde", true)} onClick={() => alElegir("autonomia")}>
              Cambiar
            </button>
          </Fila>
        </Grupo>
        <Grupo titulo="En este aparato">
          <PermisoAparato tipo="notificaciones" alIr={() => alElegir("notificaciones")} />
          <PermisoAparato tipo="microfono" alIr={() => alElegir("notificaciones")} />
        </Grupo>
        {legalesCompletos() ? (
          <Grupo>
            <Fila titulo="Política de acceso a tus cuentas" texto="Qué ve Atendel en tus apps, cómo lo cuida y cómo lo quitas.">
              <a href="/acceso-a-tus-datos" target="_blank" rel="noopener" className={claseBoton("borde", true)}>
                Leer
              </a>
            </Fila>
          </Grupo>
        ) : null}
      </>
    );
  } else if (seccion === "conexiones") {
    contenido = (
      <>
        <Grupo titulo="Tus apps">
          {tuyas.length ? (
            tuyas.map((id) => (
              <Fila
                key={id}
                titulo={
                  <span className="pc-aj-app">
                    {/* eslint-disable-next-line @next/next/no-img-element -- logo chico y fijo */}
                    <img className="pc-aj-app__logo" src={LOGO_APP[id]} alt="" width={20} height={20} loading="lazy" decoding="async" />
                    {APP_POR_ID[id].nombre}
                  </span>
                }
              >
                <Estado tono="exito">Conectada</Estado>
                <Enlace href={`${datos.hrefs.apps}&app=${id}`} className={claseBoton("borde", true)}>
                  Ver
                </Enlace>
              </Fila>
            ))
          ) : (
            <Fila titulo="Todavía no conectas ninguna app" texto="Conecta tu correo, tu agenda o tu WhatsApp para que Atendel trabaje con ellos." />
          )}
        </Grupo>
        <Grupo>
          <Fila titulo="Conectar una app" texto="Correo, agenda, WhatsApp, pagos, tiendas, notas y más, cada una con tu propia cuenta. Puedes quitarla cuando quieras.">
            <Enlace href={datos.hrefs.apps} className={claseBoton("borde", true)}>
              Ver apps
            </Enlace>
          </Fila>
          <Fila titulo="Qué hace con ellas" texto="Lee lo que pasa y, con tu permiso, hace cosas por ti: contestar, agendar, crear tareas. Lo que hace solo y lo que te pregunta lo eliges en Autonomía.">
            <button type="button" className={claseBoton("borde", true)} onClick={() => alElegir("autonomia")}>
              Elegir
            </button>
          </Fila>
        </Grupo>
      </>
    );
  } else if (seccion === "equipo") {
    contenido = (
      <>
        <Grupo titulo="Tu gente" texto="Las personas de tu negocio. Tus agentes les pueden mandar cosas por WhatsApp (una presentación, un aviso), siempre con tu visto bueno. No entran al panel.">
          <div className="pc-aj-tabla" role="table" aria-label="Equipo">
            <div className="pc-aj-tabla__fila pc-aj-tabla__fila--equipo pc-aj-tabla__fila--cabeza" role="row">
              <span role="columnheader">Nombre</span>
              <span role="columnheader">Puesto</span>
              <span role="columnheader">WhatsApp</span>
              <span role="columnheader" className="pc-aj-sr">Quitar</span>
            </div>
            <div className="pc-aj-tabla__fila pc-aj-tabla__fila--equipo" role="row">
              <span role="cell" className="pc-aj-tabla__nombre">
                <span className="pc-aj-avatar pc-aj-avatar--chico" aria-hidden="true">
                  {(nombre.trim()[0] ?? "A").toUpperCase()}
                </span>
                {nombre || "Tú"} <span className="pc-aj-tabla__tu">(tú)</span>
              </span>
              <span role="cell">Dueño</span>
              <span role="cell" className="pc-aj-tabla__tu">—</span>
              <span role="cell" />
            </div>
            {contactos.map((c) => (
              <div key={c.id} className="pc-aj-tabla__fila pc-aj-tabla__fila--equipo" role="row">
                <span role="cell" className="pc-aj-tabla__nombre">
                  <span className="pc-aj-avatar pc-aj-avatar--chico pc-aj-avatar--gris" aria-hidden="true">
                    {(c.nombre.trim()[0] ?? "?").toUpperCase()}
                  </span>
                  {c.nombre}
                </span>
                <span role="cell">{c.rol || "—"}</span>
                <span role="cell" className="cifras">
                  {mostrarWhatsapp(c.whatsapp)}
                </span>
                <span role="cell">
                  <button type="button" className="pc-icono" aria-label={`Quitar a ${c.nombre}`} title="Quitar" onClick={() => quitarContacto(c.id)}>
                    <Icono nombre="basura" tam={16} />
                  </button>
                </span>
              </div>
            ))}
          </div>
          <form
            className="pc-aj-nuevo"
            onSubmit={(e) => {
              e.preventDefault();
              agregarContacto();
            }}
          >
            <Campo etiqueta="Nombre" valor={nuevo.nombre} alCambiar={(v) => setNuevo((n) => ({ ...n, nombre: v }))} ejemplo="Nombre" max={80} />
            <Campo etiqueta="Puesto" valor={nuevo.rol} alCambiar={(v) => setNuevo((n) => ({ ...n, rol: v }))} ejemplo="Puesto (opcional)" max={60} ancho="chico" />
            <Campo tipo="tel" etiqueta="WhatsApp" valor={nuevo.whatsapp} alCambiar={(v) => setNuevo((n) => ({ ...n, whatsapp: v }))} ejemplo="55 1234 5678" max={20} />
            <button type="submit" className={claseBoton("borde", true)} disabled={!nuevo.nombre.trim() || !nuevo.whatsapp.trim()}>
              <Icono nombre="mas" tam={16} />
              Agregar
            </button>
          </form>
          {avisoContacto ? <p className="pc-aj-nota pc-aj-nota--error">{avisoContacto}</p> : null}
        </Grupo>
      </>
    );
  } else if (seccion === "notificaciones") {
    const av = ajustes.avisos;
    contenido = (
      <>
        <p className="pc-aj-nota">El chat «Avisos de Atendel» siempre tiene todo. Aquí eliges qué más te llega como notificación a tu celular o tu compu.</p>
        <AvisosEsteAparato demo={!guardar} />
        <AvisosWhatsapp demo={!guardar} modo={av.whatsapp} alCambiarModo={(v) => cambiarAviso("whatsapp", v)} />
        <Grupo titulo="Qué tanto te aviso">
          <Fila titulo="En la app" texto={TEXTO_MODO[av.app]}>
            <Desplegable valor={av.app} alCambiar={(v) => cambiarAviso("app", v)} etiqueta="Qué tanto te aviso en la app" opciones={MODOS_AVISO.map((id) => ({ id, nombre: NOMBRE_MODO_AVISO[id] }))} />
          </Fila>
          <Fila titulo="Avisos discretos" texto="En la pantalla bloqueada solo dice «Tienes un aviso nuevo», sin detalles.">
            <Interruptor etiqueta="Avisos discretos" activo={av.discretos} alCambiar={(v) => cambiarAviso("discretos", v)} />
          </Fila>
        </Grupo>
        {/* Tipos de aviso: un grupo por tema, con el mismo diseño que lo demás de Ajustes */}
        {TEMAS_AVISO.map((tema, n) => (
          <Grupo
            key={tema}
            titulo={TITULO_TEMA_AVISO[tema] ?? tema}
            texto={n === 0 ? "Tipos de aviso: todo viene prendido. Apaga lo que no quieras que te llegue al celular o por WhatsApp; en el chat «Avisos de Atendel» siempre queda todo." : undefined}
          >
            {GRUPOS_AVISO.filter((g) => g.tema === tema).map((g, k) => (
              <Fila key={g.id} titulo={g.titulo} texto={"texto" in g ? g.texto : undefined} ancla={n === 0 && k === 0 ? "Tipos de aviso" : undefined}>
                <Interruptor
                  etiqueta={g.titulo}
                  activo={!av.apagados.includes(g.id)}
                  alCambiar={(v) =>
                    setAjustes((a) => ({ ...a, avisos: { ...a.avisos, apagados: v ? a.avisos.apagados.filter((x) => x !== g.id) : [...a.avisos.apagados.filter((x) => x !== g.id), g.id] } }))
                  }
                />
              </Fila>
            ))}
          </Grupo>
        ))}
        <Grupo titulo="Avisos de seguridad">
          <Fila titulo="Siempre te llegan" texto="Entradas desde un aparato nuevo, cambios en tu cuenta o en tu plan, intentos de conectar tu WhatsApp y mensajes que intentaban darme órdenes.">
            <span className="pc-aj-fijo">
              <Icono nombre="candado" tam={13} />
              Siempre llegan
            </span>
          </Fila>
        </Grupo>
        <Grupo titulo="Horas de silencio">
          <Fila titulo="No molestar en la noche" texto="Lo que llegue en ese rato te lo mando junto cuando terminen.">
            <Interruptor etiqueta="No molestar en la noche" activo={av.silencio} alCambiar={(v) => cambiarAviso("silencio", v)} />
          </Fila>
          <Fila titulo="Horario" texto="En la zona horaria de tu cuenta." hija>
            <span className="pc-aj-horas">
              <Campo tipo="time" etiqueta="Desde" valor={av.desde} alCambiar={(v) => cambiarAviso("desde", v)} ancho="chico" deshabilitado={!av.silencio} />
              <span>a</span>
              <Campo tipo="time" etiqueta="Hasta" valor={av.hasta} alCambiar={(v) => cambiarAviso("hasta", v)} ancho="chico" deshabilitado={!av.silencio} />
            </span>
          </Fila>
          <Fila titulo="Lo urgente sí me puede avisar" texto="Un cliente que espera respuesta o algo que requiere tu aprobación." hija>
            <Interruptor etiqueta="Lo urgente sí me puede avisar" activo={av.urgentePasa} alCambiar={(v) => cambiarAviso("urgentePasa", v)} deshabilitado={!av.silencio} />
          </Fila>
        </Grupo>
        <Grupo titulo="Informes">
          <Fila titulo="Informe de la semana" texto="Lo que pasó en la semana (clientes, correos, lo que hice y lo que requiere tu aprobación) y lo que te recomiendo.">
            <Interruptor etiqueta="Informe de la semana" activo={av.informe} alCambiar={(v) => cambiarAviso("informe", v)} />
          </Fila>
          <Fila titulo="Cuándo" texto="En la zona horaria de tu cuenta." hija>
            <span className="pc-aj-horas">
              <Desplegable valor={String(av.diaInforme)} alCambiar={(v) => cambiarAviso("diaInforme", Number(v))} etiqueta="Día del informe de la semana" opciones={DIAS_INFORME} />
              <Campo tipo="time" etiqueta="Hora del informe de la semana" valor={av.horaInforme} alCambiar={(v) => cambiarAviso("horaInforme", v)} ancho="chico" deshabilitado={!av.informe} />
            </span>
          </Fila>
          <Fila titulo="Resumen del día" texto="Lo que pasó hoy, en un solo aviso. Si no pasó nada, no te lo mando.">
            <Interruptor etiqueta="Resumen del día" activo={av.resumen} alCambiar={(v) => cambiarAviso("resumen", v)} />
          </Fila>
          <Fila titulo="A qué hora" texto="En la zona horaria de tu cuenta." hija>
            <Campo tipo="time" etiqueta="Hora del resumen del día" valor={av.horaResumen} alCambiar={(v) => cambiarAviso("horaResumen", v)} ancho="chico" deshabilitado={!av.resumen} />
          </Fila>
          <Fila titulo="Llenar huecos de mañana" texto="Cada tarde veo qué horarios de mañana siguen libres en tu calendario y te propongo a quién ofrecérselos por WhatsApp. Nada sale sin tu aprobación.">
            <Interruptor etiqueta="Llenar huecos de mañana" activo={av.huecos} alCambiar={(v) => cambiarAviso("huecos", v)} />
          </Fila>
          <Fila titulo="Traer de vuelta a quien dejó de venir" texto="Si un cliente deja de venir con su ritmo de siempre, le escribo «te extrañamos» por WhatsApp y, si contesta, le busco un horario que le acomode.">
            <Interruptor etiqueta="Traer de vuelta a quien dejó de venir" activo={av.regreso} alCambiar={(v) => cambiarAviso("regreso", v)} />
          </Fila>
          <Fila titulo="Que el «te extrañamos» salga solo" texto="Uno por cliente, hasta 5 al día, y te aviso a quién le escribí. Apagado, te lo propongo primero para que lo apruebes.">
            <Interruptor etiqueta="Que el «te extrañamos» salga solo" activo={av.regreso && av.regresoSolo} deshabilitado={!av.regreso} alCambiar={(v) => cambiarAviso("regresoSolo", v)} />
          </Fila>
        </Grupo>
      </>
    );
  } else if (seccion === "uso") {
    contenido = (
      <>
        <LimitesUso datos={datos} />
        <Grupo titulo="Cómo se mide">
          <Fila
            titulo="No contamos mensajes"
            texto="Medimos cuánto trabaja tu equipo en cada respuesta. Un mensaje corto gasta poco; uno largo, una conversación larga, muchos documentos o las apps que consulta gastan más."
          />
          <Fila titulo="Rápido o Avanzado" texto="Atendel elige el modelo según lo que le pides. Rápido es para el día a día y gasta muy poco; Avanzado es para lo pesado (Excel, análisis) y gasta unas 40 veces más por mensaje." />
          <Fila titulo="Sesión de 5 horas" texto="Empieza con tu primer mensaje y se reinicia 5 horas después. Además hay un límite por semana, que se reinicia el lunes." />
          <Fila titulo="Si llegas al límite" texto="Tu equipo deja de contestar en el chat hasta que se reinicie. Lo que ya leyó y tus datos se quedan." />
        </Grupo>
      </>
    );
  } else if (seccion === "plan") {
    const c = ajustes.cfdi;
    const rfcMal = c.rfc.length > 0 && !rfcValido(c.rfc);
    contenido = (
      <>
        <Grupo>
          <Fila titulo="Tu plan" texto="El plan no se cambia desde el panel: escríbenos y lo hacemos contigo.">
            <Valor>{datos.plan.nombre}</Valor>
            <Enlace href="/precios" className={claseBoton("borde", true)}>
              Ver los planes
            </Enlace>
          </Fila>
        </Grupo>
        <Grupo titulo="Pago">
          <Fila titulo="Forma de pago" texto="Todavía no se cobra desde el panel: Free no cuesta y One y Max abren por etapas.">
            <Pronto />
          </Fila>
          <Fila titulo="Facturas" texto="Aquí aparecerán tus facturas, con su PDF y su XML.">
            <Valor>Todavía no hay facturas</Valor>
          </Fila>
        </Grupo>
        <Grupo titulo="Datos para tu CFDI" texto="Tu factura saldrá con estos datos, tal como están en tu Constancia de Situación Fiscal.">
          <Fila titulo="RFC" texto={rfcMal ? "Revisa el RFC: 12 caracteres si es empresa, 13 si es persona." : "De 12 o 13 caracteres."}>
            <Campo etiqueta="RFC" valor={c.rfc} alCambiar={(v) => cambiarCfdi("rfc", v.toUpperCase().replace(/[^A-ZÑ&0-9]/g, ""))} ejemplo="XAXX010101000" max={13} invalido={rfcMal} />
          </Fila>
          <Fila titulo="Nombre o razón social" texto="Sin el régimen de capital (sin S.A. de C.V.).">
            <Campo etiqueta="Nombre o razón social" valor={c.razonSocial} alCambiar={(v) => cambiarCfdi("razonSocial", v)} max={254} />
          </Fila>
          <Fila titulo="Régimen fiscal">
            <Selector etiqueta="Régimen fiscal" valor={c.regimen} alCambiar={(v) => cambiarCfdi("regimen", v)} opciones={REGIMENES_FISCALES} vacio="Elige tu régimen" />
          </Fila>
          <Fila titulo="Código postal" texto="El de tu domicilio fiscal.">
            <Campo etiqueta="Código postal" valor={c.codigoPostal} alCambiar={(v) => cambiarCfdi("codigoPostal", v.replace(/\D/g, ""))} ejemplo="06000" max={5} ancho="chico" />
          </Fila>
          <Fila titulo="Uso del CFDI">
            <Selector etiqueta="Uso del CFDI" valor={c.uso} alCambiar={(v) => cambiarCfdi("uso", v)} opciones={USOS_CFDI} />
          </Fila>
          <Fila titulo="Correo para facturas" texto="A dónde mandamos el PDF y el XML.">
            <Campo tipo="email" etiqueta="Correo para facturas" valor={c.correo} alCambiar={(v) => cambiarCfdi("correo", v)} ejemplo={datos.correo} max={254} />
          </Fila>
        </Grupo>
      </>
    );
  } else if (seccion === "privacidad") {
    contenido = (
      <>
        <Grupo titulo="Tus datos">
          {legalesCompletos() ? (
            <Fila titulo="Aviso de privacidad" texto="Cómo cuidamos y usamos tus datos.">
              <a href="/privacidad" target="_blank" rel="noopener" className={claseBoton("borde", true)}>
                Ver aviso
              </a>
            </Fila>
          ) : (
            <Fila titulo="Aviso de privacidad" texto="Cómo cuidamos y usamos tus datos. Lo publicamos pronto; si tienes dudas, escríbenos.">
              <Enlace href="/contacto" className={claseBoton("borde", true)}>
                Escríbenos
              </Enlace>
            </Fila>
          )}
          <Fila titulo="Exportar tus datos" texto="Un archivo con tu perfil, ajustes, conversaciones y documentos.">
            {datos.demo ? (
              <button type="button" className={claseBoton("borde", true)} disabled>
                En tu cuenta
              </button>
            ) : (
              <a href="/api/cuenta/exportar" download className={claseBoton("borde", true)}>
                Exportar
              </a>
            )}
          </Fila>
          <Fila titulo="Borrar tu cuenta" texto="Borramos tu cuenta con todo lo que tiene.">
            <button
              type="button"
              className={`${claseBoton("borde", true)} pc-aj-peligro`}
              aria-expanded={borrando !== "cerrado"}
              disabled={borrando === "borrando"}
              onClick={() => {
                setBorrando("abierto");
                setPalabraBorrar("");
                setErrorBorrar(null);
              }}
            >
              Borrar mi cuenta
            </button>
          </Fila>
          {borrando !== "cerrado" ? (
            <div className="pc-aj-nota pc-aj-borrar" role="group" aria-label="Confirmar que borras tu cuenta">
              <p>
                Se borran tus conversaciones, tus documentos, tus apps conectadas y todo lo demás que tiene tu cuenta.
                <br />
                No se puede deshacer.
              </p>
              {datos.demo ? (
                <p className="pc-aj-nota--error">Son datos de ejemplo: aquí no se borra nada. En tu cuenta real sí se borra.</p>
              ) : (
                <>
                  <Campo etiqueta="Escribe BORRAR para confirmar" valor={palabraBorrar} alCambiar={setPalabraBorrar} max={20} ejemplo="Escribe BORRAR" deshabilitado={borrando === "borrando"} />
                  {errorBorrar ? (
                    <p className="pc-aj-nota--error" role="alert">
                      {errorBorrar}
                    </p>
                  ) : null}
                  <div className="pc-aj-borrar__botones">
                    <button type="button" className={claseBoton("fantasma", true)} disabled={borrando === "borrando"} onClick={() => setBorrando("cerrado")}>
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className={`${claseBoton("principal", true)} pc-boton--peligro`}
                      disabled={palabraBorrar !== "BORRAR" || borrando === "borrando" || !datos.borrarCuenta}
                      onClick={async () => {
                        setBorrando("borrando");
                        setErrorBorrar(null);
                        const e = (await datos.borrarCuenta?.()) ?? "No se pudo borrar tu cuenta. Intenta de nuevo.";
                        if (e) {
                          setErrorBorrar(e);
                          setBorrando("abierto");
                        }
                      }}
                    >
                      {borrando === "borrando" ? "Borrando…" : "Borrar mi cuenta y mis datos"}
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : null}
        </Grupo>
        <Grupo titulo="Dónde iniciaste sesión" texto="Las sesiones abiertas con tu cuenta. La ubicación es aproximada.">
          <SesionesActivas demo={Boolean(datos.demo)} zona={ajustes.zonaHoraria} />
          <Fila titulo="Cerrar sesión en todos los dispositivos" texto="Cierra todas las sesiones de esta lista, también la de este dispositivo.">
            <button
              type="button"
              className={claseBoton("borde", true)}
              disabled={saliendo || !datos.salirDeTodo}
              onClick={async () => {
                setSaliendo(true);
                await datos.salirDeTodo?.();
              }}
            >
              {saliendo ? "Cerrando…" : "Cerrar sesión en todos"}
            </button>
          </Fila>
        </Grupo>
        {grupoApps}
        <Grupo titulo="Seguridad">
          <Fila ancla="Política de acceso a tus cuentas" titulo="Tus cuentas conectadas, cifradas" texto="Atendel nunca guarda las contraseñas de tus apps. Los permisos que le das se guardan cifrados y los quitas cuando quieras.">
            {legalesCompletos() ? (
              <a href="/acceso-a-tus-datos" target="_blank" rel="noopener" className={claseBoton("borde", true)}>
                Ver política
              </a>
            ) : null}
          </Fila>
          <Fila titulo="Contraseñas y llaves" texto="Atendel nunca te las pide en el chat. Si alguien lo hace a nombre de Atendel, no las des." />
          <Fila titulo="Cada cuenta ve solo lo suyo" texto="Nadie más puede leer tus conversaciones ni tus números." />
        </Grupo>
      </>
    );
  } else if (seccion === "ayuda") {
    contenido = (
      <>
        <Grupo titulo="Aprender">
          <Fila titulo="Cómo se usa Atendel" texto="Los primeros pasos y lo que hace cada agente.">
            <a href="/como-se-usa" target="_blank" rel="noopener" className={claseBoton("borde", true)}>
              Ver
            </a>
          </Fila>
          <Fila titulo="Lo que hace en cada app" texto="Qué lee y qué puede hacer en cada app que conectes.">
            <a href="/apps" target="_blank" rel="noopener" className={claseBoton("borde", true)}>
              Ver apps
            </a>
          </Fila>
          <Fila titulo="Posibles preguntas" texto="Planes, datos, apps y cómo trabaja tu equipo.">
            <a href="/preguntas" target="_blank" rel="noopener" className={claseBoton("borde", true)}>
              Ver
            </a>
          </Fila>
          <Fila titulo="Pregúntale en el chat" texto="También le puedes preguntar a Atendel cómo se hace algo: «¿cómo conecto mi WhatsApp?»." />
        </Grupo>
        <Grupo titulo="Contacto">
          <Fila titulo="Escríbenos" texto="Una duda, algo que no funciona o una idea para mejorar: te contestamos por correo.">
            <Enlace href="/contacto" className={claseBoton("borde", true)}>
              Escribir
            </Enlace>
          </Fila>
        </Grupo>
        {legalesCompletos() ? (
          <Grupo titulo="Lo legal">
            <Fila titulo="Términos" texto="Las condiciones para usar Atendel.">
              <a href="/terminos" target="_blank" rel="noopener" className={claseBoton("borde", true)}>
                Leer
              </a>
            </Fila>
            <Fila titulo="Reembolsos" texto="Cuándo y cómo te regresamos tu pago.">
              <a href="/reembolsos" target="_blank" rel="noopener" className={claseBoton("borde", true)}>
                Leer
              </a>
            </Fila>
          </Grupo>
        ) : null}
      </>
    );
  } else {
    contenido = (
      <>
        <Grupo titulo="Perfil">
          <Fila titulo="Foto de perfil" texto="Por ahora, la inicial de tu nombre.">
            <span className="pc-aj-avatar" aria-hidden="true">
              {(nombre.trim()[0] ?? "A").toUpperCase()}
            </span>
          </Fila>
          <Fila titulo="Nombre completo">
            <Campo etiqueta="Nombre completo" valor={nombre} alCambiar={setNombre} max={80} />
          </Fila>
          <Fila titulo="¿Cómo quieres que te diga Atendel?" texto="Si lo dejas vacío, te dice por tu nombre.">
            <Campo etiqueta="Cómo quieres que te diga Atendel" valor={ajustes.apodo} alCambiar={(v) => cambiar("apodo", v)} ejemplo={nombre.trim().split(/\s+/)[0] || "Caro"} max={MAX_APODO} />
          </Fila>
          <Fila titulo="¿A qué se dedica tu negocio?" texto="En dos o tres líneas. Atendel lo lee antes de contestar." apilada>
            {perfil === null && guardar ? (
              <p className="pc-aj-cargando">Cargando…</p>
            ) : (
              <Area etiqueta="A qué se dedica tu negocio" valor={perfil?.a_que_se_dedica ?? ""} alCambiar={(v) => cambiarPerfil("a_que_se_dedica", v)} ejemplo="Ej.: Estudio de uñas con cita; también vendemos productos en el local." max={2000} filas={3} />
            )}
          </Fila>
          <Fila titulo="Correo" texto={datos.demo ? "Un correo de ejemplo: no es de nadie." : "Con el que entras a Atendel."}>
            <Valor>{datos.correo}</Valor>
          </Fila>
          <Fila titulo="Zona horaria" texto="Para tus citas y las horas que mencionan tus agentes.">
            <Selector etiqueta="Zona horaria" valor={ajustes.zonaHoraria} alCambiar={(v) => cambiar("zonaHoraria", v)} opciones={ZONAS_HORARIAS} />
          </Fila>
        </Grupo>
        <Grupo titulo="Sesión">
          <Fila titulo={datos.salir.etiqueta} texto={datos.salir.texto}>
            {datos.salir.href ? (
              <Enlace href={datos.salir.href} className={claseBoton("borde", true)}>
                <Icono nombre="cerrar-sesion" tam={16} />
                {datos.salir.etiqueta}
              </Enlace>
            ) : (
              <button
                type="button"
                className={claseBoton("borde", true)}
                disabled={saliendo}
                onClick={async () => {
                  setSaliendo(true);
                  await datos.salir.alSalir?.();
                }}
              >
                <Icono nombre="cerrar-sesion" tam={16} />
                {datos.salir.etiqueta}
              </button>
            )}
          </Fila>
        </Grupo>
      </>
    );
  }
  return contenido;
  };
  const contenido = contenidoDe(seccion);

  const textoEstado = datos.demo ? "Ejemplo: no se guarda" : estado === "guardando" ? "Guardando…" : estado === "guardado" ? "Guardado" : typeof estado === "object" ? estado.error : "";
  return (
    <Modal
      abierto={abierta}
      alCerrar={alCerrar}
      titulo={
        <>
          {/* Celular: en una parte, «‹» regresa a la lista y el título es el de la parte (como ChatGPT) */}
          <button type="button" className="pc-icono pc-aj__atras" onClick={() => setPantalla("lista")} aria-label="Regresar a Ajustes">
            <Icono nombre="chevron-izquierda" tam={20} />
          </button>
          <span className="pc-aj__nombre-ajustes">Tu negocio y ajustes</span>
          <span className="pc-aj__nombre-parte">{parte.etiqueta}</span>
          {textoEstado ? (
            <span className="pc-aj__estado" data-error={typeof estado === "object" ? "" : undefined} aria-live="polite">
              {textoEstado}
            </span>
          ) : null}
        </>
      }
      ancho="ancho"
      className={`pc-ajustes pc-ajustes--${pantalla}`}
    >
      <div
        className="pc-aj"
        onClickCapture={(e) => {
          const a = (e.target as HTMLElement).closest("a");
          if (a && !a.hasAttribute("download") && a.target !== "_blank" && (a.getAttribute("href") ?? "").startsWith("/")) alCerrar();
        }}
      >
        <nav className="pc-aj__nav" aria-label="Partes de Ajustes">
          <label className="pc-aj__buscar">
            <Icono nombre="buscar" tam={16} />
            <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar" aria-label="Buscar en Ajustes" />
          </label>
          <ul className="pc-aj__lista">
            {/* Arriba, lo de Tu negocio (17 dic: el engrane es «Tu negocio y ajustes»); al buscar, solo Ajustes */}
            {!busqueda.trim() ? (
              <>
                <li className="pc-aj__seccion-buscar">Tu negocio</li>
                {NEGOCIO_EN_AJUSTES.map((n, i) => (
                  <li key={n.id} data-inicio={i === 0 ? "" : undefined} data-fin={i === NEGOCIO_EN_AJUSTES.length - 1 ? "" : undefined}>
                    <Enlace href={n.href(datos.hrefs.negocio)} className="pc-aj__parte">
                      <Icono nombre={n.icono} tam={18} />
                      {n.etiqueta}
                      <Icono nombre="chevron-derecha" tam={16} className="pc-aj__flecha" />
                    </Enlace>
                  </li>
                ))}
                <li className="pc-aj__seccion-buscar" data-corte="">
                  Ajustes
                </li>
              </>
            ) : null}
            {partes.map((p, i) => (
              <li
                key={p.id}
                data-corte={i > 0 && partes[i - 1].grupo !== p.grupo ? "" : undefined}
                data-inicio={i === 0 || partes[i - 1].grupo !== p.grupo ? "" : undefined}
                data-fin={i === partes.length - 1 || partes[i + 1].grupo !== p.grupo ? "" : undefined}
              >
                {p.id === "permisos" ? (
                  // Integraciones: directo a tus apps (Tu negocio › Apps)
                  <Enlace href={datos.hrefs.apps} className="pc-aj__parte">
                    <Icono nombre={p.icono as NombreIcono} tam={18} />
                    {p.etiqueta}
                    <Icono nombre="chevron-derecha" tam={16} className="pc-aj__flecha" />
                  </Enlace>
                ) : (
                  <button
                    type="button"
                    className="pc-aj__parte"
                    aria-current={p.id === seccion ? "page" : undefined}
                    onClick={() => {
                      alElegir(p.id);
                      setPantalla("parte");
                    }}
                  >
                    {p.icono === "marca" ? <Marca className="pc-aj__marca" /> : <Icono nombre={p.icono} tam={18} />}
                    {p.etiqueta}
                    <Icono nombre="chevron-derecha" tam={16} className="pc-aj__flecha" />
                  </button>
                )}
              </li>
            ))}
            {opciones.length ? (
              <>
                <li className="pc-aj__seccion-buscar" data-corte={partes.length ? "" : undefined}>
                  Dentro de Ajustes
                </li>
                {opciones.map((o) => (
                  <li key={`${o.parte}-${o.titulo}`}>
                    {o.parte === "permisos" ? (
                      <Enlace href={datos.hrefs.apps} className="pc-aj__parte pc-aj__opcion">
                        <span className="pc-aj__opcion-textos">
                          <span className="pc-aj__opcion-titulo">{o.titulo}</span>
                          <span className="pc-aj__opcion-donde">{PARTES.find((p) => p.id === o.parte)?.etiqueta}</span>
                        </span>
                      </Enlace>
                    ) : (
                    <button
                      type="button"
                      className="pc-aj__parte pc-aj__opcion"
                      onClick={() => {
                        alElegir(o.parte);
                        setPantalla("parte");
                        setResaltar({ titulo: o.titulo, n: Date.now() });
                      }}
                    >
                      <span className="pc-aj__opcion-textos">
                        <span className="pc-aj__opcion-titulo">{o.titulo}</span>
                        <span className="pc-aj__opcion-donde">{PARTES.find((p) => p.id === o.parte)?.etiqueta}</span>
                      </span>
                    </button>
                    )}
                  </li>
                ))}
              </>
            ) : null}
            {partes.length === 0 && opciones.length === 0 ? <li className="pc-aj__nada">Nada con “{busqueda.trim()}”.</li> : null}
          </ul>
          {legalesCompletos() ? (
            <a className="pc-aj__pie" href="/privacy" target="_blank" rel="noopener">
              Centro de privacidad
              <Icono nombre="flecha-arriba-derecha" tam={16} />
            </a>
          ) : null}
        </nav>
        <div className="pc-aj__contenido" key={seccion} tabIndex={-1} {...AUTOFOCO}>
          <h2 className="pc-aj__titulo">{parte.etiqueta}</h2>
          <p className="pc-aj__sub">{parte.sub}</p>
          {datos.demo ? <p className="pc-aj__aviso">Datos de ejemplo de Estudio Luna: puedes mover todo, pero nada se guarda.</p> : null}
          {contenido}
        </div>
      </div>
    </Modal>
  );
}
