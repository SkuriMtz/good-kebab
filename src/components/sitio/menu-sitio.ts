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
 * Textos en los 7 idiomas del sitio (en alemán, francés, italiano, portugués y chino el video es el de inglés).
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
  /** El precio de los planes que todavía no abren. */
  pronto: string;
  grupos: Record<GrupoMenu["id"], string>;
  agentes: { arriba: [string, string]; equipo: string; trabajan: string; apps: [string, string]; quien: [string, string]; ia: [string, string] };
  como: { arriba: [string, string]; abajo: [string, string] };
  precios: { arriba: [string, string]; planes: string; abajo: [string, string] };
  ayuda: { arriba: [string, string]; ayuda: string; datos: string; contacto: [string, string]; correo: string; descargar: [string, string]; centro: [string, string]; acceso: [string, string]; proveedores: [string, string]; seguridad: [string, string] };
  pie: { lema: string; legal: string; privacidad: string; terminos: string; cookies: string; uso: string; tratamiento: string; derechos: string; escribe: string };
  guia: Guia;
};

export type PasoGuia = { id: string; titulo: string; corto: string; intro: string; pasos: string[]; nota?: string };
export type Guia = { titulo: string; texto: string; video: { etiqueta: string; archivo: string }; partes: { id: string; titulo: string; pasos: PasoGuia[] }[]; ayuda: [string, string] };

const ES: Textos = {
  pronto: "Muy pronto",
  grupos: { agentes: "Agentes", como: "Cómo se usa", precios: "Precios", ayuda: "Ayuda" },
  agentes: {
    arriba: ["Conoce al equipo", "Cuatro agentes y un solo chat para tu negocio"],
    equipo: "Tu equipo",
    trabajan: "Cómo trabajan",
    apps: ["Las apps que usan", "Tu correo, tu calendario y más"],
    quien: ["Para quién es", "Clínicas, consultorios, estéticas y servicios"],
    ia: ["Cómo usa la IA", "Qué hace con tus datos y qué no"],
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
    lema: "El asistente de tu negocio, para clínicas, consultorios y estéticas: atiende tu WhatsApp, tu correo y tus clientes aunque no estés.",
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
    texto: "Todo lo que hace Atendel, paso a paso.",
    video: { etiqueta: "Video: así se usa Atendel", archivo: "como-se-usa" },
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
            intro: "Entras con tu correo y un código de 6 dígitos que te llega; sin contraseña.",
            pasos: ["Toca «Entrar» y luego «Crea una», o «Empieza gratis» en Precios.", "Escribe tu correo y unos datos de tu negocio; te llega un código de 6 dígitos.", "Escríbelo y llegas a tu panel con Aura, Altair, Rigel y Mira listos."],
          },
          {
            id: "negocio",
            titulo: "Cuéntale de tu negocio",
            corto: "Servicios, precios y horarios",
            intro: "Mientras más sepa Atendel de tu negocio, mejor contesta.",
            pasos: ["En Tu negocio › Perfil escribe a qué te dedicas, tus servicios y tus precios.", "Agrega tus horarios, tus formas de pago y tus políticas.", "Sube documentos, como tu lista de precios."],
          },
          {
            id: "apps",
            titulo: "Conecta tus apps",
            corto: "Tu correo, tu calendario y más",
            intro: "Atendel trabaja dentro de las apps que ya usas.",
            pasos: ["En Tu negocio › Apps elige la app y toca «Conectar».", "Das permiso con tu cuenta (por ejemplo, la de Google).", "La desconectas cuando quieras."],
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
            corto: "Escríbele como a tu asistente",
            intro: "Escríbele a Atendel como le escribirías a tu asistente: él reparte el trabajo a su equipo.",
            pasos: ["Toca «Nuevo chat» y escribe lo que necesitas.", "Por ejemplo: «Confirma las citas de mañana» o «¿Qué correos importan hoy?».", "Te contesta ahí mismo y te deja listo lo que haga falta."],
          },
          {
            id: "bandeja",
            titulo: "Aprueba en tu Bandeja",
            corto: "Tú decides qué sale solo",
            intro: "Lo que Atendel no hace solo (según Ajustes › Autonomía) espera tu aprobación en la Bandeja.",
            pasos: ["En Bandeja › Para aprobar ves cada mensaje antes de que salga.", "Edítalo si quieres y toca «Aprobar». Tienes unos segundos para deshacer.", "Lo que tu equipo terminó queda en «Hecho»."],
          },
          {
            id: "como-va",
            titulo: "Mira cómo va",
            corto: "Clientes, citas y lo que hizo tu equipo",
            intro: "Las cifras de tu negocio en una pantalla.",
            pasos: ["En Tu negocio › Cómo va elige Hoy, Esta semana o Este mes.", "Ves quién te escribió, tus citas, tus correos y lo que hizo tu equipo.", "Toca «Pregúntale a tus cifras» para preguntar en el chat."],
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
          },
          {
            id: "solo",
            titulo: "Autonomía",
            corto: "Qué hace solo y qué te pregunta",
            intro: "Tú decides qué hace Atendel sin preguntarte y qué requiere tu aprobación.",
            pasos: ["En Ajustes › Autonomía elige «Automático» o «Con aprobación» para cada cosa.", "Lo de dinero empieza con tu aprobación; para hacerlo automático, primero confirmas una advertencia.", "Lo cambias cuando quieras."],
          },
          {
            id: "avisos",
            titulo: "Avisos",
            corto: "Qué te avisa y por dónde",
            intro: "Atendel te avisa de lo importante; tú eliges de qué.",
            pasos: ["En Ajustes › Notificaciones prende o apaga cada tipo de aviso.", "Los ves en tu panel y como notificación en tu celular.", "Pon horas de silencio para la noche."],
          },
        ],
      },
    ],
  },
};

const EN: Textos = {
  pronto: "Coming soon",
  grupos: { agentes: "Agents", como: "How to use", precios: "Pricing", ayuda: "Help" },
  agentes: {
    arriba: ["Meet the team", "Four agents and one chat for your business"],
    equipo: "Your team",
    trabajan: "How they work",
    apps: ["The apps they use", "Your email, your calendar and more"],
    quien: ["Who it's for", "Clinics, practices, beauty salons and services"],
    ia: ["How it uses AI", "What it does with your data, and what it doesn't"],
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
    lema: "The assistant for your business, for clinics, practices and beauty salons: it handles your WhatsApp, your email and your clients, even when you're away.",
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
    texto: "Everything Atendel does, step by step.",
    video: { etiqueta: "Video: how to use Atendel", archivo: "como-se-usa-en" },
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
            intro: "You sign in with your email and a 6-digit code we send you; no password.",
            pasos: ["Tap “Sign in” and then “Create one”, or “Start for free” in Pricing.", "Type your email and a few details about your business; we send you a 6-digit code.", "Type it in and you land in your panel with Aura, Altair, Rigel and Mira ready."],
          },
          {
            id: "negocio",
            titulo: "Tell it about your business",
            corto: "Services, prices and hours",
            intro: "The more Atendel knows about your business, the better it answers.",
            pasos: ["In Your business › Profile, write what you do, your services and your prices.", "Add your hours, payment methods and policies.", "Upload documents, like your price list."],
          },
          {
            id: "apps",
            titulo: "Connect your apps",
            corto: "Your email, your calendar and more",
            intro: "Atendel works inside the apps you already use.",
            pasos: ["In Your business › Apps, pick the app and tap “Connect”.", "Give permission with your account (for example, your Google account).", "Disconnect it whenever you want."],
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
            corto: "Write to it like your assistant",
            intro: "Write to Atendel like you'd write to your assistant: it splits the work among its team.",
            pasos: ["Tap “New chat” and type what you need.", "For example: “Confirm tomorrow's appointments” or “Which emails matter today?”.", "It answers right there and gets ready whatever is needed."],
          },
          {
            id: "bandeja",
            titulo: "Approve in your Inbox",
            corto: "You decide what goes out on its own",
            intro: "Whatever Atendel doesn't do on its own (Settings › Autonomy) waits for your approval in the Inbox.",
            pasos: ["In Inbox › To approve you see each message before it goes out.", "Edit it if you want and tap “Approve”. You have a few seconds to undo.", "What your team finished stays in “Done”."],
          },
          {
            id: "como-va",
            titulo: "See how it's going",
            corto: "Clients, appointments and what your team did",
            intro: "Your business numbers on one screen.",
            pasos: ["In Your business › How it's going, choose Today, This week or This month.", "See who wrote to you, your appointments, your emails and what your team did.", "Tap “Ask your numbers” to ask in the chat."],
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
          },
          {
            id: "solo",
            titulo: "Autonomy",
            corto: "What it does alone and what it asks you",
            intro: "You decide what Atendel does without asking and what needs your approval.",
            pasos: ["In Settings › Autonomy, choose “Automatic” or “With approval” for each thing.", "Anything involving money starts with your approval; to make it automatic, you first confirm a warning.", "Change it whenever you want."],
          },
          {
            id: "avisos",
            titulo: "Alerts",
            corto: "What it tells you and where",
            intro: "Atendel tells you what matters; you choose what.",
            pasos: ["In Settings › Notifications, turn each kind of alert on or off.", "See them in your panel and as a notification on your phone.", "Set quiet hours for the night."],
          },
        ],
      },
    ],
  },
};

// Alemán, francés, italiano, portugués y chino (el resto del sitio ya está en esos idiomas)
const DE: Textos = {
  pronto: "Demnächst",
  grupos: { agentes: "Agenten", como: "So funktioniert's", precios: "Preise", ayuda: "Hilfe" },
  agentes: {
    arriba: ["Lerne das Team kennen", "Vier Agenten und ein Chat für dein Unternehmen"],
    equipo: "Dein Team",
    trabajan: "So arbeiten sie",
    apps: ["Die Apps, die sie nutzen", "Deine E-Mails, dein Kalender und mehr"],
    quien: ["Für wen es ist", "Kliniken, Praxen, Kosmetikstudios und Dienstleister"],
    ia: ["Wie es KI nutzt", "Was es mit deinen Daten macht und was nicht"],
  },
  como: { arriba: ["Anleitung", "Atendel Schritt für Schritt, mit Video"], abajo: ["Kommst du nicht weiter?", "Schreib uns, wir helfen dir"] },
  precios: { arriba: ["Pläne und Preise", "Vergleiche die drei Pläne"], planes: "Pläne", abajo: ["Kostenlos starten", "Atendel Free, mit dem ganzen Team"] },
  ayuda: {
    arriba: ["Mögliche Fragen", "Was du vielleicht vor dem Start fragst"],
    ayuda: "Hilfe",
    datos: "Deine Daten",
    contacto: ["Kontakt", "Schreib uns"],
    correo: "Wir antworten per E-Mail",
    descargar: ["App laden", "Auf deinem Handy und deinem Computer"],
    centro: ["Datenschutzzentrum", "Alles über deine Daten"],
    acceso: ["Zugriff auf deine Daten", "Daten anfordern, berichtigen oder löschen"],
    proveedores: ["Anbieter", "Mit wem wir arbeiten"],
    seguridad: ["Sicherheit", "Wie wir dein Konto schützen"],
  },
  pie: {
    lema: "Der Assistent für dein Geschäft, für Kliniken, Praxen und Kosmetikstudios: Es kümmert sich um dein WhatsApp, deine E-Mails und deine Kunden, auch wenn du nicht da bist.",
    legal: "Rechtliches",
    privacidad: "Datenschutzhinweis",
    terminos: "Nutzungsbedingungen",
    cookies: "Cookies",
    uso: "Zulässige Nutzung",
    tratamiento: "Datenverarbeitung",
    derechos: "Alle Rechte vorbehalten.",
    escribe: "Schreib uns",
  },
  guia: {
    titulo: "So funktioniert Atendel",
    texto: "Alles, was Atendel macht, Schritt für Schritt.",
    video: { etiqueta: "Video: So funktioniert Atendel", archivo: "como-se-usa-en" },
    ayuda: ["Kommst du nicht weiter?", "Schreib uns, wir helfen dir."],
    partes: [
      {
        id: "empieza",
        titulo: "Loslegen",
        pasos: [
          {
            id: "cuenta",
            titulo: "Konto erstellen",
            corto: "Mit deiner E-Mail, in einer Minute",
            intro: "Du meldest dich mit deiner E-Mail und einem 6-stelligen Code an, den wir dir schicken; ohne Passwort.",
            pasos: ["Tippe auf „Anmelden“ und dann auf „Konto erstellen“ oder unter Preise auf „Kostenlos starten“.", "Gib deine E-Mail und ein paar Angaben zu deinem Geschäft ein; wir schicken dir einen 6-stelligen Code.", "Gib ihn ein und du landest in deinem Bereich mit Aura, Altair, Rigel und Mira."],
          },
          {
            id: "negocio",
            titulo: "Erzähl ihm von deinem Unternehmen",
            corto: "Leistungen, Preise und Öffnungszeiten",
            intro: "Je mehr Atendel über dein Unternehmen weiß, desto besser antwortet es.",
            pasos: ["Schreib unter Dein Unternehmen › Profil, was du machst, deine Leistungen und Preise.", "Füge Öffnungszeiten, Zahlungsarten und Richtlinien hinzu.", "Lade Dokumente hoch, zum Beispiel deine Preisliste."],
          },
          {
            id: "apps",
            titulo: "Verbinde deine Apps",
            corto: "Deine E-Mails, dein Kalender und mehr",
            intro: "Atendel arbeitet in den Apps, die du schon nutzt.",
            pasos: ["Wähle unter Dein Unternehmen › Apps die App und tippe auf „Verbinden“.", "Erteile die Erlaubnis mit deinem Konto (zum Beispiel deinem Google-Konto).", "Trenne sie, wann immer du willst."],
          },
        ],
      },
      {
        id: "dia",
        titulo: "Im Alltag",
        pasos: [
          {
            id: "chat",
            titulo: "Bitte um etwas",
            corto: "Schreib ihm wie deinem Assistenten",
            intro: "Schreib Atendel wie deinem Assistenten: Es verteilt die Arbeit in seinem Team.",
            pasos: ["Tippe auf „Neuer Chat“ und schreib, was du brauchst.", "Zum Beispiel: „Bestätige die Termine von morgen“ oder „Welche E-Mails sind heute wichtig?“.", "Es antwortet direkt dort und bereitet vor, was nötig ist."],
          },
          {
            id: "bandeja",
            titulo: "Im Posteingang freigeben",
            corto: "Du entscheidest, was allein rausgeht",
            intro: "Was Atendel nicht allein erledigt (Einstellungen › Autonomie), wartet im Posteingang auf deine Freigabe.",
            pasos: ["Unter Posteingang › Freigeben siehst du jede Nachricht, bevor sie rausgeht.", "Bearbeite sie, wenn du willst, und tippe auf „Freigeben“. Du hast ein paar Sekunden zum Rückgängigmachen.", "Was dein Team erledigt hat, steht unter „Erledigt“."],
          },
          {
            id: "como-va",
            titulo: "Sieh, wie es läuft",
            corto: "Kunden, Termine und was dein Team gemacht hat",
            intro: "Die Zahlen deines Unternehmens auf einem Bildschirm.",
            pasos: ["Wähle unter Dein Unternehmen › Wie es läuft: Heute, Diese Woche oder Dieser Monat.", "Sieh, wer dir geschrieben hat, deine Termine, deine E-Mails und was dein Team gemacht hat.", "Tippe auf „Frag deine Zahlen“, um im Chat zu fragen."],
          },
        ],
      },
      {
        id: "ajusta",
        titulo: "Feinabstimmung",
        pasos: [
          {
            id: "reglas",
            titulo: "Deine Regeln",
            corto: "Was es nie sagen oder tun darf",
            intro: "Was Atendel in deinem Unternehmen immer oder nie tun soll.",
            pasos: ["Füge unter Dein Unternehmen › Regeln deine Preise, Richtlinien und das hinzu, was es nie sagen darf.", "Nimm eine Vorlage für deine Branche, um schnell zu starten.", "Bevor es dir eine Nachricht hinterlässt, prüft Atendel sie anhand deiner Regeln."],
          },
          {
            id: "solo",
            titulo: "Autonomie",
            corto: "Was es allein macht und was es dich fragt",
            intro: "Du entscheidest, was Atendel ohne Nachfrage macht und was deine Freigabe braucht.",
            pasos: ["Wähle unter Einstellungen › Autonomie für jede Sache „Automatisch“ oder „Mit Freigabe“.", "Alles mit Geld beginnt mit deiner Freigabe; um es automatisch zu machen, bestätigst du zuerst einen Warnhinweis.", "Ändere es, wann immer du willst."],
          },
          {
            id: "avisos",
            titulo: "Benachrichtigungen",
            corto: "Was es dir sagt und wo",
            intro: "Atendel sagt dir, was wichtig ist; du wählst, was.",
            pasos: ["Schalte unter Einstellungen › Benachrichtigungen jede Art ein oder aus.", "Sieh sie in deinem Panel und als Mitteilung auf deinem Handy.", "Lege Ruhezeiten für die Nacht fest."],
          },
        ],
      },
    ],
  },
};

const FR: Textos = {
  pronto: "Bientôt",
  grupos: { agentes: "Agents", como: "Mode d'emploi", precios: "Tarifs", ayuda: "Aide" },
  agentes: {
    arriba: ["Découvrez l'équipe", "Quatre agents et un seul chat pour votre entreprise"],
    equipo: "Votre équipe",
    trabajan: "Comment ils travaillent",
    apps: ["Les apps qu'ils utilisent", "Vos e-mails, votre agenda et plus"],
    quien: ["Pour qui", "Cliniques, cabinets, instituts de beauté et services"],
    ia: ["Comment il utilise l'IA", "Ce qu'il fait de vos données, et ce qu'il ne fait pas"],
  },
  como: { arriba: ["Guide d'utilisation", "Tout Atendel étape par étape, avec une vidéo"], abajo: ["Vous bloquez sur quelque chose ?", "Écrivez-nous, on vous aide"] },
  precios: { arriba: ["Offres et tarifs", "Comparez les trois offres"], planes: "Offres", abajo: ["Commencer gratuitement", "Atendel Free, avec toute l'équipe"] },
  ayuda: {
    arriba: ["Questions possibles", "Ce que vous vous demandez peut-être avant de commencer"],
    ayuda: "Aide",
    datos: "Vos données",
    contacto: ["Contact", "Écrivez-nous"],
    correo: "Nous répondons par e-mail",
    descargar: ["Télécharger l'app", "Sur votre téléphone et votre ordinateur"],
    centro: ["Centre de confidentialité", "Tout sur vos données"],
    acceso: ["Accès à vos données", "Demander, corriger ou supprimer vos informations"],
    proveedores: ["Prestataires", "Avec qui nous travaillons"],
    seguridad: ["Sécurité", "Comment nous protégeons votre compte"],
  },
  pie: {
    lema: "L'assistant de votre activité, pour cliniques, cabinets et instituts de beauté : elle s'occupe de votre WhatsApp, de vos e-mails et de vos clients, même en votre absence.",
    legal: "Mentions légales",
    privacidad: "Avis de confidentialité",
    terminos: "Conditions",
    cookies: "Cookies",
    uso: "Utilisation acceptable",
    tratamiento: "Traitement des données",
    derechos: "Tous droits réservés.",
    escribe: "Écrivez-nous",
  },
  guia: {
    titulo: "Comment utiliser Atendel",
    texto: "Tout ce que fait Atendel, étape par étape.",
    video: { etiqueta: "Vidéo : comment utiliser Atendel", archivo: "como-se-usa-en" },
    ayuda: ["Vous bloquez sur quelque chose ?", "Écrivez-nous, on vous aide."],
    partes: [
      {
        id: "empieza",
        titulo: "Pour commencer",
        pasos: [
          {
            id: "cuenta",
            titulo: "Créez votre compte",
            corto: "Avec votre e-mail, en une minute",
            intro: "Vous vous connectez avec votre e-mail et un code à 6 chiffres que nous vous envoyons ; sans mot de passe.",
            pasos: ["Touchez « Se connecter » puis « Créer un compte », ou « Commencer gratuitement » dans Tarifs.", "Saisissez votre e-mail et quelques informations sur votre activité ; nous vous envoyons un code à 6 chiffres.", "Saisissez-le et vous arrivez dans votre espace avec Aura, Altair, Rigel et Mira prêts."],
          },
          {
            id: "negocio",
            titulo: "Parlez-lui de votre entreprise",
            corto: "Services, prix et horaires",
            intro: "Plus Atendel en sait sur votre entreprise, mieux il répond.",
            pasos: ["Dans Votre entreprise › Profil, écrivez ce que vous faites, vos services et vos prix.", "Ajoutez vos horaires, vos moyens de paiement et vos conditions.", "Importez des documents, comme votre liste de prix."],
          },
          {
            id: "apps",
            titulo: "Connectez vos apps",
            corto: "Vos e-mails, votre agenda et plus",
            intro: "Atendel travaille dans les apps que vous utilisez déjà.",
            pasos: ["Dans Votre entreprise › Apps, choisissez l'app et touchez « Connecter ».", "Donnez l'autorisation avec votre compte (par exemple, votre compte Google).", "Déconnectez-la quand vous voulez."],
          },
        ],
      },
      {
        id: "dia",
        titulo: "Au quotidien",
        pasos: [
          {
            id: "chat",
            titulo: "Demandez quelque chose",
            corto: "Écrivez-lui comme à votre assistant",
            intro: "Écrivez à Atendel comme à votre assistant : il répartit le travail dans son équipe.",
            pasos: ["Touchez « Nouveau chat » et écrivez ce dont vous avez besoin.", "Par exemple : « Confirme les rendez-vous de demain » ou « Quels e-mails sont importants aujourd'hui ? ».", "Il répond sur place et prépare ce qu'il faut."],
          },
          {
            id: "bandeja",
            titulo: "Approuvez dans votre boîte",
            corto: "Vous décidez ce qui part tout seul",
            intro: "Ce qu'Atendel ne fait pas seul (Réglages › Autonomie) attend votre approbation dans la boîte de réception.",
            pasos: ["Dans Boîte de réception › À approuver, vous voyez chaque message avant qu'il parte.", "Modifiez-le si vous voulez et touchez « Approuver ». Vous avez quelques secondes pour annuler.", "Ce que votre équipe a terminé reste dans « Fait »."],
          },
          {
            id: "como-va",
            titulo: "Voyez comment ça va",
            corto: "Clients, rendez-vous et ce qu'a fait votre équipe",
            intro: "Les chiffres de votre entreprise sur un seul écran.",
            pasos: ["Dans Votre entreprise › Comment ça va, choisissez Aujourd'hui, Cette semaine ou Ce mois-ci.", "Voyez qui vous a écrit, vos rendez-vous, vos e-mails et ce qu'a fait votre équipe.", "Touchez « Interrogez vos chiffres » pour demander dans le chat."],
          },
        ],
      },
      {
        id: "ajusta",
        titulo: "Ajustez-le",
        pasos: [
          {
            id: "reglas",
            titulo: "Vos Règles",
            corto: "Ce qu'il ne doit jamais dire ni faire",
            intro: "Ce qu'Atendel doit toujours ou jamais faire dans votre entreprise.",
            pasos: ["Dans Votre entreprise › Règles, ajoutez vos prix, vos conditions et ce qu'il ne doit jamais dire.", "Utilisez un modèle pour votre type d'entreprise pour démarrer vite.", "Avant de vous laisser un message, Atendel le vérifie avec vos Règles."],
          },
          {
            id: "solo",
            titulo: "Autonomie",
            corto: "Ce qu'il fait seul et ce qu'il vous demande",
            intro: "Vous décidez ce qu'Atendel fait sans demander et ce qui exige votre approbation.",
            pasos: ["Dans Réglages › Autonomie, choisissez « Automatique » ou « Avec approbation » pour chaque chose.", "Tout ce qui touche à l'argent commence avec votre approbation ; pour le rendre automatique, vous confirmez d'abord un avertissement.", "Changez-le quand vous voulez."],
          },
          {
            id: "avisos",
            titulo: "Alertes",
            corto: "Ce qu'il vous dit et où",
            intro: "Atendel vous dit ce qui compte ; vous choisissez quoi.",
            pasos: ["Dans Réglages › Notifications, activez ou désactivez chaque type d'alerte.", "Voyez-les dans votre panneau et en notification sur votre téléphone.", "Définissez des heures calmes pour la nuit."],
          },
        ],
      },
    ],
  },
};

const IT: Textos = {
  pronto: "Prossimamente",
  grupos: { agentes: "Agenti", como: "Come si usa", precios: "Prezzi", ayuda: "Aiuto" },
  agentes: {
    arriba: ["Conosci il team", "Quattro agenti e una sola chat per la tua attività"],
    equipo: "Il tuo team",
    trabajan: "Come lavorano",
    apps: ["Le app che usano", "La tua email, il tuo calendario e altro"],
    quien: ["Per chi è", "Cliniche, studi, centri estetici e servizi"],
    ia: ["Come usa l'IA", "Cosa fa con i tuoi dati e cosa no"],
  },
  como: { arriba: ["Guida all'uso", "Tutto Atendel passo dopo passo, con un video"], abajo: ["Ti sei bloccato?", "Scrivici e ti aiutiamo"] },
  precios: { arriba: ["Piani e prezzi", "Confronta i tre piani"], planes: "Piani", abajo: ["Inizia gratis", "Atendel Free, con tutto il team"] },
  ayuda: {
    arriba: ["Possibili domande", "Quello che potresti chiederti prima di iniziare"],
    ayuda: "Aiuto",
    datos: "I tuoi dati",
    contacto: ["Contatti", "Scrivici"],
    correo: "Rispondiamo via email",
    descargar: ["Scarica l'app", "Sul telefono e sul computer"],
    centro: ["Centro privacy", "Tutto sui tuoi dati"],
    acceso: ["Accesso ai tuoi dati", "Richiedi, correggi o cancella le tue informazioni"],
    proveedores: ["Fornitori", "Con chi lavoriamo"],
    seguridad: ["Sicurezza", "Come proteggiamo il tuo account"],
  },
  pie: {
    lema: "L'assistente della tua attività, per cliniche, studi e centri estetici: si occupa del tuo WhatsApp, della tua email e dei tuoi clienti, anche quando non ci sei.",
    legal: "Note legali",
    privacidad: "Informativa sulla privacy",
    terminos: "Termini",
    cookies: "Cookie",
    uso: "Uso accettabile",
    tratamiento: "Trattamento dei dati",
    derechos: "Tutti i diritti riservati.",
    escribe: "Scrivici",
  },
  guia: {
    titulo: "Come si usa Atendel",
    texto: "Tutto quello che fa Atendel, passo dopo passo.",
    video: { etiqueta: "Video: come si usa Atendel", archivo: "como-se-usa-en" },
    ayuda: ["Ti sei bloccato?", "Scrivici e ti aiutiamo."],
    partes: [
      {
        id: "empieza",
        titulo: "Per iniziare",
        pasos: [
          {
            id: "cuenta",
            titulo: "Crea il tuo account",
            corto: "Con la tua email, in un minuto",
            intro: "Accedi con la tua email e un codice di 6 cifre che ti mandiamo; senza password.",
            pasos: ["Tocca «Accedi» e poi «Creane uno», oppure «Inizia gratis» in Prezzi.", "Scrivi la tua email e qualche dato della tua attività; ti mandiamo un codice di 6 cifre.", "Scrivilo e arrivi nel tuo pannello con Aura, Altair, Rigel e Mira pronti."],
          },
          {
            id: "negocio",
            titulo: "Raccontagli la tua attività",
            corto: "Servizi, prezzi e orari",
            intro: "Più Atendel sa della tua attività, meglio risponde.",
            pasos: ["In La tua attività › Profilo, scrivi cosa fai, i tuoi servizi e i tuoi prezzi.", "Aggiungi orari, metodi di pagamento e regole.", "Carica documenti, come il tuo listino prezzi."],
          },
          {
            id: "apps",
            titulo: "Collega le tue app",
            corto: "La tua email, il tuo calendario e altro",
            intro: "Atendel lavora dentro le app che usi già.",
            pasos: ["In La tua attività › App, scegli l'app e tocca «Collega».", "Dai il permesso con il tuo account (per esempio, il tuo account Google).", "Scollegala quando vuoi."],
          },
        ],
      },
      {
        id: "dia",
        titulo: "Ogni giorno",
        pasos: [
          {
            id: "chat",
            titulo: "Chiedi qualcosa",
            corto: "Scrivigli come al tuo assistente",
            intro: "Scrivi ad Atendel come al tuo assistente: divide il lavoro con il suo team.",
            pasos: ["Tocca «Nuova chat» e scrivi ciò che ti serve.", "Per esempio: «Conferma gli appuntamenti di domani» o «Quali email contano oggi?».", "Risponde lì stesso e prepara quello che serve."],
          },
          {
            id: "bandeja",
            titulo: "Approva nella tua Posta",
            corto: "Decidi tu cosa parte da solo",
            intro: "Quello che Atendel non fa da solo (Impostazioni › Autonomia) aspetta la tua approvazione nella Posta in arrivo.",
            pasos: ["In Posta in arrivo › Da approvare vedi ogni messaggio prima che parta.", "Modificalo se vuoi e tocca «Approva». Hai qualche secondo per annullare.", "Quello che il tuo team ha finito resta in «Fatto»."],
          },
          {
            id: "como-va",
            titulo: "Guarda come va",
            corto: "Clienti, appuntamenti e cosa ha fatto il tuo team",
            intro: "I numeri della tua attività in una sola schermata.",
            pasos: ["In La tua attività › Come va, scegli Oggi, Questa settimana o Questo mese.", "Guarda chi ti ha scritto, i tuoi appuntamenti, le tue email e cosa ha fatto il tuo team.", "Tocca «Chiedi ai tuoi numeri» per chiedere nella chat."],
          },
        ],
      },
      {
        id: "ajusta",
        titulo: "Regolalo",
        pasos: [
          {
            id: "reglas",
            titulo: "Le tue Regole",
            corto: "Cosa non deve mai dire o fare",
            intro: "Cosa Atendel deve fare sempre o mai nella tua attività.",
            pasos: ["In La tua attività › Regole, aggiungi i tuoi prezzi, le tue regole e cosa non deve mai dire.", "Usa un modello per il tuo tipo di attività per partire subito.", "Prima di lasciarti un messaggio, Atendel lo controlla con le tue Regole."],
          },
          {
            id: "solo",
            titulo: "Autonomia",
            corto: "Cosa fa da solo e cosa ti chiede",
            intro: "Decidi tu cosa fa Atendel senza chiedere e cosa richiede la tua approvazione.",
            pasos: ["In Impostazioni › Autonomia, scegli «Automatico» o «Con approvazione» per ogni cosa.", "Ciò che riguarda il denaro parte con la tua approvazione; per renderlo automatico, prima confermi un avviso.", "Cambialo quando vuoi."],
          },
          {
            id: "avisos",
            titulo: "Avvisi",
            corto: "Cosa ti dice e dove",
            intro: "Atendel ti dice ciò che conta; scegli tu cosa.",
            pasos: ["In Impostazioni › Notifiche, attiva o disattiva ogni tipo di avviso.", "Vedili nel tuo pannello e come notifica sul telefono.", "Imposta le ore di silenzio per la notte."],
          },
        ],
      },
    ],
  },
};

const PT: Textos = {
  pronto: "Em breve",
  grupos: { agentes: "Agentes", como: "Como usar", precios: "Preços", ayuda: "Ajuda" },
  agentes: {
    arriba: ["Conheça a equipe", "Quatro agentes e um só chat para o seu negócio"],
    equipo: "Sua equipe",
    trabajan: "Como trabalham",
    apps: ["Os apps que usam", "Seu e-mail, sua agenda e mais"],
    quien: ["Para quem é", "Clínicas, consultórios, estéticas e serviços"],
    ia: ["Como usa a IA", "O que faz com seus dados e o que não faz"],
  },
  como: { arriba: ["Guia de uso", "Todo o Atendel passo a passo, com vídeo"], abajo: ["Travou em algo?", "Escreva para nós e ajudamos"] },
  precios: { arriba: ["Planos e preços", "Compare os três planos"], planes: "Planos", abajo: ["Comece grátis", "Atendel Free, com toda a equipe"] },
  ayuda: {
    arriba: ["Possíveis perguntas", "O que talvez você pergunte antes de começar"],
    ayuda: "Ajuda",
    datos: "Seus dados",
    contacto: ["Contato", "Escreva para nós"],
    correo: "Respondemos por e-mail",
    descargar: ["Baixar o app", "No seu celular e no seu computador"],
    centro: ["Central de privacidade", "Tudo sobre seus dados"],
    acceso: ["Acesso aos seus dados", "Solicite, corrija ou apague suas informações"],
    proveedores: ["Fornecedores", "Com quem trabalhamos"],
    seguridad: ["Segurança", "Como protegemos sua conta"],
  },
  pie: {
    lema: "O assistente do seu negócio, para clínicas, consultórios e estéticas: cuida do seu WhatsApp, do seu e-mail e dos seus clientes, mesmo quando você não está.",
    legal: "Legal",
    privacidad: "Aviso de privacidade",
    terminos: "Termos",
    cookies: "Cookies",
    uso: "Uso aceitável",
    tratamiento: "Tratamento de dados",
    derechos: "Todos os direitos reservados.",
    escribe: "Escreva para nós",
  },
  guia: {
    titulo: "Como usar o Atendel",
    texto: "Tudo o que o Atendel faz, passo a passo.",
    video: { etiqueta: "Vídeo: como usar o Atendel", archivo: "como-se-usa-en" },
    ayuda: ["Travou em algo?", "Escreva para nós e ajudamos."],
    partes: [
      {
        id: "empieza",
        titulo: "Comece",
        pasos: [
          {
            id: "cuenta",
            titulo: "Crie sua conta",
            corto: "Com seu e-mail, em um minuto",
            intro: "Você entra com seu e-mail e um código de 6 dígitos que enviamos; sem senha.",
            pasos: ["Toque em “Entrar” e depois em “Criar uma”, ou em “Comece grátis” em Preços.", "Digite seu e-mail e alguns dados do seu negócio; enviamos um código de 6 dígitos.", "Digite o código e você chega ao seu painel com Aura, Altair, Rigel e Mira prontos."],
          },
          {
            id: "negocio",
            titulo: "Conte sobre o seu negócio",
            corto: "Serviços, preços e horários",
            intro: "Quanto mais o Atendel sabe do seu negócio, melhor ele responde.",
            pasos: ["Em Seu negócio › Perfil, escreva o que você faz, seus serviços e seus preços.", "Adicione seus horários, formas de pagamento e políticas.", "Envie documentos, como sua tabela de preços."],
          },
          {
            id: "apps",
            titulo: "Conecte seus apps",
            corto: "Seu e-mail, sua agenda e mais",
            intro: "O Atendel trabalha dentro dos apps que você já usa.",
            pasos: ["Em Seu negócio › Apps, escolha o app e toque em “Conectar”.", "Dê permissão com sua conta (por exemplo, sua conta Google).", "Desconecte quando quiser."],
          },
        ],
      },
      {
        id: "dia",
        titulo: "No dia a dia",
        pasos: [
          {
            id: "chat",
            titulo: "Peça algo",
            corto: "Escreva como ao seu assistente",
            intro: "Escreva ao Atendel como escreveria ao seu assistente: ele divide o trabalho com a equipe.",
            pasos: ["Toque em “Novo chat” e escreva o que precisa.", "Por exemplo: “Confirme os horários de amanhã” ou “Quais e-mails importam hoje?”.", "Ele responde ali mesmo e deixa pronto o que for preciso."],
          },
          {
            id: "bandeja",
            titulo: "Aprove na sua Caixa",
            corto: "Você decide o que sai sozinho",
            intro: "O que o Atendel não faz sozinho (Ajustes › Autonomia) espera sua aprovação na Caixa de entrada.",
            pasos: ["Em Caixa de entrada › Para aprovar, você vê cada mensagem antes de sair.", "Edite se quiser e toque em “Aprovar”. Você tem alguns segundos para desfazer.", "O que sua equipe terminou fica em “Feito”."],
          },
          {
            id: "como-va",
            titulo: "Veja como vai",
            corto: "Clientes, agendamentos e o que sua equipe fez",
            intro: "Os números do seu negócio em uma só tela.",
            pasos: ["Em Seu negócio › Como vai, escolha Hoje, Esta semana ou Este mês.", "Veja quem escreveu para você, seus agendamentos, seus e-mails e o que sua equipe fez.", "Toque em “Pergunte aos seus números” para perguntar no chat."],
          },
        ],
      },
      {
        id: "ajusta",
        titulo: "Ajuste",
        pasos: [
          {
            id: "reglas",
            titulo: "Suas Regras",
            corto: "O que nunca deve dizer ou fazer",
            intro: "O que o Atendel deve sempre ou nunca fazer no seu negócio.",
            pasos: ["Em Seu negócio › Regras, adicione seus preços, suas políticas e o que nunca deve dizer.", "Use um modelo para o seu tipo de negócio para começar rápido.", "Antes de deixar uma mensagem para você, o Atendel a confere com suas Regras."],
          },
          {
            id: "solo",
            titulo: "Autonomia",
            corto: "O que faz sozinho e o que pergunta a você",
            intro: "Você decide o que o Atendel faz sem perguntar e o que precisa da sua aprovação.",
            pasos: ["Em Ajustes › Autonomia, escolha “Automático” ou “Com aprovação” para cada coisa.", "O que envolve dinheiro começa com sua aprovação; para torná-lo automático, você primeiro confirma um aviso.", "Mude quando quiser."],
          },
          {
            id: "avisos",
            titulo: "Avisos",
            corto: "O que ele avisa e onde",
            intro: "O Atendel avisa o que importa; você escolhe o quê.",
            pasos: ["Em Ajustes › Notificações, ligue ou desligue cada tipo de aviso.", "Veja no seu painel e como notificação no celular.", "Defina horários de silêncio para a noite."],
          },
        ],
      },
    ],
  },
};

const ZH: Textos = {
  pronto: "即将推出",
  grupos: { agentes: "智能体", como: "使用指南", precios: "价格", ayuda: "帮助" },
  agentes: {
    arriba: ["认识团队", "四个智能体，一个聊天窗口，服务你的生意"],
    equipo: "你的团队",
    trabajan: "它们怎么工作",
    apps: ["它们使用的应用", "你的邮箱、日历等"],
    quien: ["适合谁", "诊所、工作室、美容院和服务类商家"],
    ia: ["如何使用 AI", "它如何处理你的数据，以及不会做什么"],
  },
  como: { arriba: ["使用指南", "一步一步了解 Atendel，附视频"], abajo: ["遇到问题了？", "写信给我们，我们来帮你"] },
  precios: { arriba: ["方案与价格", "比较三个方案"], planes: "方案", abajo: ["免费开始", "Atendel Free，整个团队都在"] },
  ayuda: {
    arriba: ["可能的问题", "开始之前你可能想问的"],
    ayuda: "帮助",
    datos: "你的数据",
    contacto: ["联系我们", "写信给我们"],
    correo: "我们通过邮件回复",
    descargar: ["下载应用", "在手机和电脑上"],
    centro: ["隐私中心", "关于你数据的一切"],
    acceso: ["访问你的数据", "申请、更正或删除你的信息"],
    proveedores: ["服务商", "我们与谁合作"],
    seguridad: ["安全", "我们如何保护你的账户"],
  },
  pie: {
    lema: "为诊所、工作室和美容院打造的生意助手：即使你不在，也会处理你的 WhatsApp、邮件和客户。",
    legal: "法律信息",
    privacidad: "隐私声明",
    terminos: "条款",
    cookies: "Cookie",
    uso: "可接受使用",
    tratamiento: "数据处理",
    derechos: "保留所有权利。",
    escribe: "写信给我们",
  },
  guia: {
    titulo: "如何使用 Atendel",
    texto: "Atendel 能做的一切，一步一步来。",
    video: { etiqueta: "视频：如何使用 Atendel", archivo: "como-se-usa-en" },
    ayuda: ["遇到问题了？", "写信给我们，我们来帮你。"],
    partes: [
      {
        id: "empieza",
        titulo: "开始",
        pasos: [
          {
            id: "cuenta",
            titulo: "创建账户",
            corto: "用邮箱，一分钟搞定",
            intro: "用邮箱和我们发给你的 6 位数验证码登录，无需密码。",
            pasos: ["点“登录”，再点“创建账号”；或在“价格”里点“免费开始”。", "输入你的邮箱和一些生意信息，我们会发给你一个 6 位数验证码。", "输入验证码，就会进入你的面板，Aura、Altair、Rigel 和 Mira 已经准备好。"],
          },
          {
            id: "negocio",
            titulo: "介绍你的生意",
            corto: "服务、价格和营业时间",
            intro: "Atendel 越了解你的生意，回答得越好。",
            pasos: ["在“你的生意 › 资料”里，写下你做什么、你的服务和价格。", "添加营业时间、付款方式和规定。", "上传文件，比如你的价目表。"],
          },
          {
            id: "apps",
            titulo: "连接你的应用",
            corto: "你的邮箱、日历等",
            intro: "Atendel 在你已经在用的应用里工作。",
            pasos: ["在“你的生意 › 应用”里，选择应用并点“连接”。", "用你的账户授权（例如你的 Google 账户）。", "随时可以断开。"],
          },
        ],
      },
      {
        id: "dia",
        titulo: "日常使用",
        pasos: [
          {
            id: "chat",
            titulo: "提出需求",
            corto: "像对助手一样写给它",
            intro: "像给助手写信一样告诉 Atendel：它会把工作分给团队。",
            pasos: ["点“新聊天”，写下你需要的。", "例如：“确认明天的预约”或“今天哪些邮件重要？”。", "它当场回答，并把需要的准备好。"],
          },
          {
            id: "bandeja",
            titulo: "在收件箱里批准",
            corto: "由你决定哪些内容自动发出",
            intro: "Atendel 不自动做的事（设置 › 自主）会在收件箱里等你批准。",
            pasos: ["在“收件箱 › 待批准”里，每条消息发出前你都能看到。", "需要的话先修改，再点“批准”。你有几秒钟可以撤销。", "团队完成的事情留在“已完成”里。"],
          },
          {
            id: "como-va",
            titulo: "看看进展",
            corto: "客户、预约和团队做了什么",
            intro: "你生意的数据，一屏看完。",
            pasos: ["在“你的生意 › 进展”里，选择今天、本周或本月。", "看看谁给你写了信、你的预约、你的邮件，以及团队做了什么。", "点“问问你的数据”，在聊天里提问。"],
          },
        ],
      },
      {
        id: "ajusta",
        titulo: "调整",
        pasos: [
          {
            id: "reglas",
            titulo: "你的规则",
            corto: "它绝不能说或做的事",
            intro: "Atendel 在你的生意里必须始终做或绝不做的事。",
            pasos: ["在“你的生意 › 规则”里，添加你的价格、规定和绝不能说的话。", "用适合你行业的模板，快速开始。", "给你留消息之前，Atendel 会先按你的规则检查。"],
          },
          {
            id: "solo",
            titulo: "它自己做什么",
            corto: "哪些自己做，哪些先问你",
            intro: "由你决定 Atendel 哪些事不问就做，哪些需要你批准。",
            pasos: ["在“设置 › 自主”里，为每件事选择“自动”或“需要批准”。", "涉及金钱的事默认需要你批准；要改成自动，你得先确认一项提醒。", "随时都能更改。"],
          },
          {
            id: "avisos",
            titulo: "提醒",
            corto: "它告诉你什么、在哪里告诉你",
            intro: "Atendel 告诉你重要的事；告诉什么由你选。",
            pasos: ["在“设置 › 通知”里，打开或关闭每类提醒。", "在面板里查看，也会作为通知发到你的手机。", "为夜间设置免打扰时段。"],
          },
        ],
      },
    ],
  },
};

const TEXTOS: Record<Idioma, Textos> = { es: ES, en: EN, de: DE, fr: FR, it: IT, pt: PT, zh: ZH };
const textos = (idioma: Idioma): Textos => TEXTOS[idioma] ?? EN;

/** La guía «Cómo se usa». */
export const guiaUso = (idioma: Idioma): Guia => textos(idioma).guia;

/** Los cuatro desplegables de la barra (y las columnas del pie). */
export function menuSitio(idioma: Idioma): { grupos: GrupoMenu[]; pie: Textos["pie"] } {
  const x = textos(idioma);
  const agentes = agentesDe(idioma);
  const planes = planesDe(idioma);
  const it = (href: string, [titulo, texto]: [string, string]): ItemMenu => ({ href, titulo, texto });
  return {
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
