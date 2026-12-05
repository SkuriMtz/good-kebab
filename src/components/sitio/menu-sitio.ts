import { agentesDe, planesDe, type Idioma } from "@/i18n";
import { CENTRO_PRIVACIDAD } from "@/legal/politicas";
import { IDS_AGENTES, type IdAgente } from "@/lib/agentes";
import { legalesCompletos } from "@/lib/legal";
import { CORREO_CONTACTO } from "@/lib/sitio";

/**
 * El menú del sitio público (los desplegables con secciones de la barra) y el
 * pie grande, armados con los mismos datos: cada grupo de la barra es una
 * columna del pie. También la guía «Cómo se usa» (/como-se-usa).
 * Sin "use client": lo usan la barra (navegador) y el pie (servidor).
 * Textos en español e inglés; los demás idiomas usan el inglés por ahora.
 * Todo describe lo que Atendel hace hoy: nada inventado.
 */

export type ItemMenu = { href: string; titulo: string; texto?: string; agente?: IdAgente };
export type SeccionMenu = { titulo: string; items: ItemMenu[] };
export type GrupoMenu = {
  id: "agentes" | "como" | "precios" | "ayuda";
  etiqueta: string;
  /** La fila de arriba: la página de todo el grupo. */
  arriba: ItemMenu;
  secciones: SeccionMenu[];
  /** La fila de abajo: «¿no sabes por dónde empezar?». */
  abajo?: ItemMenu;
};

type Textos = {
  pruebalo: string;
  /** El precio de los planes que todavía no abren. */
  pronto: string;
  grupos: Record<GrupoMenu["id"], string>;
  agentes: { arriba: [string, string]; equipo: string; trabajan: string; apps: [string, string]; quien: [string, string]; ia: [string, string]; abajo: [string, string] };
  como: { arriba: [string, string]; abajo: [string, string] };
  precios: { arriba: [string, string]; planes: string; abajo: [string, string] };
  ayuda: { arriba: [string, string]; ayuda: string; datos: string; contacto: [string, string]; correo: string; descargar: [string, string]; centro: [string, string]; acceso: [string, string]; proveedores: [string, string]; seguridad: [string, string] };
  pie: { lema: string; legal: string; privacidad: string; terminos: string; cookies: string; uso: string; tratamiento: string; derechos: string; escribe: string };
  guia: Guia;
};

export type PasoGuia = { id: string; titulo: string; corto: string; intro: string; pasos: string[]; nota?: string; demo: { href: string; texto: string } };
export type Guia = { titulo: string; texto: string; video: { etiqueta: string; pie: string; archivo: string }; partes: { id: string; titulo: string; pasos: PasoGuia[] }[]; ayuda: [string, string] };

const ES: Textos = {
  pruebalo: "Pruébalo",
  pronto: "Muy pronto",
  grupos: { agentes: "Agentes", como: "Cómo se usa", precios: "Precios", ayuda: "Ayuda" },
  agentes: {
    arriba: ["Conoce al equipo", "Cuatro agentes y un solo chat para tu negocio"],
    equipo: "Tu equipo",
    trabajan: "Cómo trabajan",
    apps: ["Las apps que usan", "Tu correo, tu calendario y más"],
    quien: ["Para quién es", "Clínicas, consultorios, estéticas y servicios"],
    ia: ["Cómo usa la IA", "Qué hace con tus datos y qué no"],
    abajo: ["¿Quieres verlo funcionando?", "Pruébalo con un negocio de ejemplo, sin crear cuenta"],
  },
  como: { arriba: ["Guía de uso", "Todo Atendel paso a paso, con video"], abajo: ["¿Te atoraste en algo?", "Escríbenos y te ayudamos"] },
  precios: { arriba: ["Planes y precios", "Compara los tres planes"], planes: "Planes", abajo: ["Empieza gratis", "Atendel Free, con todo el equipo"] },
  ayuda: {
    arriba: ["Posibles preguntas", "Lo que quizá te preguntes antes de empezar"],
    ayuda: "Ayuda",
    datos: "Tus datos",
    contacto: ["Contacto", "Escríbenos"],
    correo: "Te contestamos por correo",
    descargar: ["Descarga la app", "En tu celular y tu computadora"],
    centro: ["Centro de privacidad", "Todo sobre tus datos"],
    acceso: ["Acceso a tus datos", "Pide, corrige o borra tu información"],
    proveedores: ["Proveedores", "Con quién trabajamos"],
    seguridad: ["Seguridad", "Cómo cuidamos tu cuenta"],
  },
  pie: {
    lema: "Tu equipo de IA para clínicas, consultorios y estéticas: atiende tu WhatsApp, tu correo y tus clientes aunque no estés.",
    legal: "Legal",
    privacidad: "Aviso de privacidad",
    terminos: "Términos",
    cookies: "Cookies",
    uso: "Uso aceptable",
    tratamiento: "Tratamiento de datos",
    derechos: "Todos los derechos reservados.",
    escribe: "Escríbenos",
  },
  guia: {
    titulo: "Cómo se usa",
    texto: "Todo lo que hace Atendel, paso a paso. Cada parte tiene un botón para verla en el negocio de ejemplo.",
    video: { etiqueta: "Video: así se usa Atendel", pie: "Poco menos de dos minutos, con voz. Muestra el negocio de ejemplo.", archivo: "como-se-usa" },
    ayuda: ["¿Te atoraste en algo?", "Escríbenos y te ayudamos."],
    partes: [
      {
        id: "empieza",
        titulo: "Empieza",
        pasos: [
          {
            id: "cuenta",
            titulo: "Crea tu cuenta",
            corto: "Con tu correo, en un minuto",
            intro: "Entras con tu correo: te llega un enlace y listo, sin contraseña.",
            pasos: ["Toca «Empieza gratis» y escribe tu correo.", "Abre el enlace que te llega.", "Llegas a tu panel con Aura, Altair, Rigel y Mira listos."],
            demo: { href: "/crear-cuenta", texto: "Empieza gratis" },
          },
          {
            id: "negocio",
            titulo: "Cuéntale de tu negocio",
            corto: "Servicios, precios y horarios",
            intro: "Mientras más sepa Atendel de tu negocio, mejor contesta.",
            pasos: ["En Tu negocio › Perfil escribe a qué te dedicas, tus servicios y tus precios.", "Agrega tus horarios, tus formas de pago y tus políticas.", "Sube documentos, como tu lista de precios."],
            demo: { href: "/pruebalo?vista=negocio&tab=perfil", texto: "Ver el Perfil en el ejemplo" },
          },
          {
            id: "apps",
            titulo: "Conecta tus apps",
            corto: "Tu correo, tu calendario y más",
            intro: "Atendel trabaja dentro de las apps que ya usas.",
            pasos: ["En Tu negocio › Apps elige la app y toca «Conectar».", "Das permiso con tu cuenta (por ejemplo, la de Google).", "La desconectas cuando quieras."],
            nota: "WhatsApp llega muy pronto.",
            demo: { href: "/pruebalo?vista=negocio&tab=apps", texto: "Ver las apps en el ejemplo" },
          },
        ],
      },
      {
        id: "dia",
        titulo: "Día a día",
        pasos: [
          {
            id: "chat",
            titulo: "Pídele algo",
            corto: "Escríbele como a un socio",
            intro: "Escríbele a Atendel como le escribirías a un socio: él reparte el trabajo a su equipo.",
            pasos: ["Toca «Nuevo chat» y escribe lo que necesitas.", "Por ejemplo: «Confirma las citas de mañana» o «¿Qué correos importan hoy?».", "Te contesta ahí mismo y te deja listo lo que haga falta."],
            demo: { href: "/pruebalo", texto: "Probar el chat" },
          },
          {
            id: "bandeja",
            titulo: "Aprueba en tu Bandeja",
            corto: "Nada sale sin tu aprobación",
            intro: "Lo que va a salir a tus clientes espera tu aprobación en la Bandeja.",
            pasos: ["En Bandeja › Para aprobar ves cada mensaje antes de que salga.", "Edítalo si quieres y toca «Aprobar». Tienes unos segundos para deshacer.", "Lo que tu equipo terminó queda en «Hecho»."],
            demo: { href: "/pruebalo?vista=pendientes", texto: "Ver la Bandeja en el ejemplo" },
          },
          {
            id: "como-va",
            titulo: "Mira cómo va",
            corto: "Clientes, citas y lo que hizo tu equipo",
            intro: "Las cifras de tu negocio en una pantalla.",
            pasos: ["En Tu negocio › Cómo va elige Hoy, Esta semana o Este mes.", "Ves quién te escribió, tus citas, tus correos y lo que hizo tu equipo.", "Toca «Pregúntale a tus cifras» para preguntar en el chat."],
            demo: { href: "/pruebalo?vista=negocio&tab=como-va", texto: "Ver Cómo va en el ejemplo" },
          },
        ],
      },
      {
        id: "ajusta",
        titulo: "Ajústalo",
        pasos: [
          {
            id: "reglas",
            titulo: "Tus Reglas",
            corto: "Lo que nunca debe decir o hacer",
            intro: "Lo que Atendel siempre o nunca debe hacer en tu negocio.",
            pasos: ["En Tu negocio › Reglas agrega tus precios, tus políticas y lo que nunca debe decir.", "Usa una plantilla de tu tipo de negocio para empezar rápido.", "Antes de dejarte un mensaje, Atendel lo revisa contra tus Reglas."],
            demo: { href: "/pruebalo?vista=negocio&tab=reglas", texto: "Ver las Reglas en el ejemplo" },
          },
          {
            id: "solo",
            titulo: "Qué hace solo",
            corto: "Qué hace solo y qué te pregunta",
            intro: "Tú decides qué hace Atendel sin preguntarte y qué requiere tu aprobación.",
            pasos: ["En Ajustes › Qué hace solo elige «Automático» o «Con aprobación» para cada cosa.", "Lo de dinero siempre requiere tu aprobación.", "Lo cambias cuando quieras."],
            demo: { href: "/pruebalo?vista=ajustes&seccion=autonomia", texto: "Ver los Ajustes en el ejemplo" },
          },
          {
            id: "avisos",
            titulo: "Avisos",
            corto: "Qué te avisa y por dónde",
            intro: "Atendel te avisa de lo importante; tú eliges de qué.",
            pasos: ["En Ajustes › Avisos prende o apaga cada tipo de aviso.", "Los ves en tu panel y como notificación en tu celular.", "Pon horas de silencio para la noche."],
            demo: { href: "/pruebalo?vista=ajustes&seccion=notificaciones", texto: "Ver los Avisos en el ejemplo" },
          },
        ],
      },
    ],
  },
};

const EN: Textos = {
  pruebalo: "Try it",
  pronto: "Coming soon",
  grupos: { agentes: "Agents", como: "How to use", precios: "Pricing", ayuda: "Help" },
  agentes: {
    arriba: ["Meet the team", "Four agents and one chat for your business"],
    equipo: "Your team",
    trabajan: "How they work",
    apps: ["The apps they use", "Your email, your calendar and more"],
    quien: ["Who it's for", "Clinics, practices, beauty salons and services"],
    ia: ["How it uses AI", "What it does with your data, and what it doesn't"],
    abajo: ["Want to see it working?", "Try it with a sample business, no account needed"],
  },
  como: { arriba: ["User guide", "All of Atendel step by step, with a video"], abajo: ["Stuck on something?", "Write to us and we'll help"] },
  precios: { arriba: ["Plans and pricing", "Compare the three plans"], planes: "Plans", abajo: ["Start for free", "Atendel Free, with the whole team"] },
  ayuda: {
    arriba: ["Questions you may have", "What you might ask before you start"],
    ayuda: "Help",
    datos: "Your data",
    contacto: ["Contact", "Write to us"],
    correo: "We reply by email",
    descargar: ["Get the app", "On your phone and your computer"],
    centro: ["Privacy center", "Everything about your data"],
    acceso: ["Access to your data", "Request, correct or delete your information"],
    proveedores: ["Providers", "Who we work with"],
    seguridad: ["Security", "How we protect your account"],
  },
  pie: {
    lema: "Your AI team for clinics, practices and beauty salons: it handles your WhatsApp, your email and your clients, even when you're away.",
    legal: "Legal",
    privacidad: "Privacy notice",
    terminos: "Terms",
    cookies: "Cookies",
    uso: "Acceptable use",
    tratamiento: "Data processing",
    derechos: "All rights reserved.",
    escribe: "Write to us",
  },
  guia: {
    titulo: "How to use Atendel",
    texto: "Everything Atendel does, step by step. Each part has a button to see it in the sample business.",
    video: { etiqueta: "Video: how to use Atendel", pie: "Just under two minutes, with voice-over. It shows the sample business (its screens are in Spanish).", archivo: "como-se-usa-en" },
    ayuda: ["Stuck on something?", "Write to us and we'll help."],
    partes: [
      {
        id: "empieza",
        titulo: "Get started",
        pasos: [
          {
            id: "cuenta",
            titulo: "Create your account",
            corto: "With your email, in a minute",
            intro: "You sign in with your email: we send you a link, no password.",
            pasos: ["Tap “Start for free” and type your email.", "Open the link we send you.", "You land in your panel with Aura, Altair, Rigel and Mira ready."],
            demo: { href: "/crear-cuenta", texto: "Start for free" },
          },
          {
            id: "negocio",
            titulo: "Tell it about your business",
            corto: "Services, prices and hours",
            intro: "The more Atendel knows about your business, the better it answers.",
            pasos: ["In Your business › Profile, write what you do, your services and your prices.", "Add your hours, payment methods and policies.", "Upload documents, like your price list."],
            demo: { href: "/pruebalo?vista=negocio&tab=perfil", texto: "See the Profile in the sample" },
          },
          {
            id: "apps",
            titulo: "Connect your apps",
            corto: "Your email, your calendar and more",
            intro: "Atendel works inside the apps you already use.",
            pasos: ["In Your business › Apps, pick the app and tap “Connect”.", "Give permission with your account (for example, your Google account).", "Disconnect it whenever you want."],
            nota: "WhatsApp is coming soon.",
            demo: { href: "/pruebalo?vista=negocio&tab=apps", texto: "See the apps in the sample" },
          },
        ],
      },
      {
        id: "dia",
        titulo: "Day to day",
        pasos: [
          {
            id: "chat",
            titulo: "Ask for something",
            corto: "Write to it like a partner",
            intro: "Write to Atendel like you'd write to a partner: it splits the work among its team.",
            pasos: ["Tap “New chat” and type what you need.", "For example: “Confirm tomorrow's appointments” or “Which emails matter today?”.", "It answers right there and gets ready whatever is needed."],
            demo: { href: "/pruebalo", texto: "Try the chat" },
          },
          {
            id: "bandeja",
            titulo: "Approve in your Inbox",
            corto: "Nothing goes out without your approval",
            intro: "Whatever goes out to your clients waits for your approval in the Inbox.",
            pasos: ["In Inbox › To approve you see each message before it goes out.", "Edit it if you want and tap “Approve”. You have a few seconds to undo.", "What your team finished stays in “Done”."],
            demo: { href: "/pruebalo?vista=pendientes", texto: "See the Inbox in the sample" },
          },
          {
            id: "como-va",
            titulo: "See how it's going",
            corto: "Clients, appointments and what your team did",
            intro: "Your business numbers on one screen.",
            pasos: ["In Your business › How it's going, choose Today, This week or This month.", "See who wrote to you, your appointments, your emails and what your team did.", "Tap “Ask your numbers” to ask in the chat."],
            demo: { href: "/pruebalo?vista=negocio&tab=como-va", texto: "See it in the sample" },
          },
        ],
      },
      {
        id: "ajusta",
        titulo: "Fine-tune it",
        pasos: [
          {
            id: "reglas",
            titulo: "Your Rules",
            corto: "What it must never say or do",
            intro: "What Atendel must always or never do in your business.",
            pasos: ["In Your business › Rules, add your prices, your policies and what it must never say.", "Use a template for your type of business to start fast.", "Before leaving you a message, Atendel checks it against your Rules."],
            demo: { href: "/pruebalo?vista=negocio&tab=reglas", texto: "See the Rules in the sample" },
          },
          {
            id: "solo",
            titulo: "What it does on its own",
            corto: "What it does alone and what it asks you",
            intro: "You decide what Atendel does without asking and what needs your approval.",
            pasos: ["In Settings › What it does on its own, choose “Automatic” or “With approval” for each thing.", "Anything involving money always needs your approval.", "Change it whenever you want."],
            demo: { href: "/pruebalo?vista=ajustes&seccion=autonomia", texto: "See Settings in the sample" },
          },
          {
            id: "avisos",
            titulo: "Alerts",
            corto: "What it tells you and where",
            intro: "Atendel tells you what matters; you choose what.",
            pasos: ["In Settings › Alerts, turn each kind of alert on or off.", "See them in your panel and as a notification on your phone.", "Set quiet hours for the night."],
            demo: { href: "/pruebalo?vista=ajustes&seccion=notificaciones", texto: "See Alerts in the sample" },
          },
        ],
      },
    ],
  },
};

const textos = (idioma: Idioma): Textos => (idioma === "es" ? ES : EN);

/** La guía «Cómo se usa». */
export const guiaUso = (idioma: Idioma): Guia => textos(idioma).guia;

/** Los cuatro desplegables de la barra (y las columnas del pie). */
export function menuSitio(idioma: Idioma): { grupos: GrupoMenu[]; pruebalo: string; pie: Textos["pie"] } {
  const x = textos(idioma);
  const agentes = agentesDe(idioma);
  const planes = planesDe(idioma);
  const it = (href: string, [titulo, texto]: [string, string]): ItemMenu => ({ href, titulo, texto });
  return {
    pruebalo: x.pruebalo,
    pie: x.pie,
    grupos: [
      {
        id: "agentes",
        etiqueta: x.grupos.agentes,
        arriba: it("/agentes", x.agentes.arriba),
        secciones: [
          {
            titulo: x.agentes.equipo,
            items: IDS_AGENTES.map((id) => {
              const a = agentes.find((g) => g.id === id);
              return { href: `/agentes/${id}`, titulo: a?.nombre ?? id, texto: a ? `${a.area} · ${a.abarca}` : undefined, agente: id };
            }),
          },
          { titulo: x.agentes.trabajan, items: [it("/apps", x.agentes.apps), it("/para-quien-es", x.agentes.quien), it("/inteligencia-artificial", x.agentes.ia)] },
        ],
        abajo: it("/pruebalo", x.agentes.abajo),
      },
      {
        id: "como",
        etiqueta: x.grupos.como,
        arriba: it("/como-se-usa", x.como.arriba),
        secciones: x.guia.partes.map((p) => ({ titulo: p.titulo, items: p.pasos.map((s) => ({ href: `/como-se-usa#${s.id}`, titulo: s.titulo, texto: s.corto })) })),
        abajo: it("/contacto", x.como.abajo),
      },
      {
        id: "precios",
        etiqueta: x.grupos.precios,
        arriba: it("/precios", x.precios.arriba),
        secciones: [{ titulo: x.precios.planes, items: planes.map((p) => ({ href: "/precios", titulo: p.nombre, texto: `${p.precio ?? x.pronto} · ${p.resumen}` })) }],
        abajo: it("/crear-cuenta", x.precios.abajo),
      },
      {
        id: "ayuda",
        etiqueta: x.grupos.ayuda,
        arriba: it("/preguntas", x.ayuda.arriba),
        secciones: [
          {
            titulo: x.ayuda.ayuda,
            items: [it("/contacto", x.ayuda.contacto), { href: `mailto:${CORREO_CONTACTO}`, titulo: CORREO_CONTACTO, texto: x.ayuda.correo }, it("/descargar", x.ayuda.descargar)],
          },
          {
            titulo: x.ayuda.datos,
            items: [it(CENTRO_PRIVACIDAD, x.ayuda.centro), it("/preguntas#seguridad", x.ayuda.seguridad), it("/acceso-a-tus-datos", x.ayuda.acceso), it("/proveedores", x.ayuda.proveedores)],
          },
        ],
      },
    ],
  };
}

/** Los documentos legales del pie (solo si ya están completos: si no, dan 404). */
export function legalesPie(idioma: Idioma): ItemMenu[] {
  const p = textos(idioma).pie;
  if (!legalesCompletos()) return [{ href: CENTRO_PRIVACIDAD, titulo: textos(idioma).ayuda.centro[0] }];
  return [
    { href: "/privacidad", titulo: p.privacidad },
    { href: "/terminos", titulo: p.terminos },
    { href: "/cookies", titulo: p.cookies },
    { href: "/uso-aceptable", titulo: p.uso },
    { href: "/tratamiento-de-datos", titulo: p.tratamiento },
    { href: CENTRO_PRIVACIDAD, titulo: textos(idioma).ayuda.centro[0] },
  ];
}
