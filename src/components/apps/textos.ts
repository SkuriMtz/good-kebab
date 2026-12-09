import type { CategoriaApp } from "@/lib/nucleo-tipos";

/**
 * Los textos cortos de /apps (el carrusel de tarjetas por tipo de app): qué hace Atendel en
 * cada tipo, en una frase, y los botones. En los 7 idiomas del sitio.
 */
type TextosApps = {
  anterior: string;
  siguiente: string;
  probar: string;
  pidele: string;
  tipos: Record<CategoriaApp, string>;
};

const ES: TextosApps = {
  anterior: "Anterior",
  siguiente: "Siguiente",
  probar: "Pruébalo",
  pidele: "Pídele",
  tipos: {
    correo: "Lee, resume y responde tus correos con tu aprobación.",
    mensajes: "Contesta por ti en Telegram, Messenger e Instagram.",
    agenda: "Crea, mueve y cancela citas sin que se encimen.",
    reservas: "Te avisa de reservas nuevas y guarda a cada cliente.",
    documentos: "Lee y resume tus archivos y hojas de cálculo.",
    clientes: "Guarda a tus clientes nuevos en tu CRM y tus contactos.",
    resenas: "Lee tus reseñas y deja lista la respuesta.",
    pagos: "Te avisa de lo que entra y prepara links de pago, con tu aprobación.",
    contabilidad: "Ve tus facturas y cobros, y crea facturas con tu aprobación.",
    facturacion: "Lee tus facturas electrónicas (CFDI) y las timbra con tu aprobación.",
    automatizacion: "Con Zapier, Make o n8n, hace cosas en miles de apps más.",
  },
};

const EN: TextosApps = {
  anterior: "Previous",
  siguiente: "Next",
  probar: "Try it",
  pidele: "Ask",
  tipos: {
    correo: "Reads, summarizes and replies to your email with your approval.",
    mensajes: "Answers for you on Telegram, Messenger and Instagram.",
    agenda: "Creates, moves and cancels appointments without overlaps.",
    reservas: "Tells you about new bookings and saves each client.",
    documentos: "Reads and summarizes your files and spreadsheets.",
    clientes: "Saves your new clients to your CRM and contacts.",
    resenas: "Reads your reviews and drafts the reply.",
    pagos: "Tells you what comes in and prepares payment links, with your OK.",
    contabilidad: "Sees your invoices and collections, and creates invoices with your OK.",
    facturacion: "Reads your electronic invoices (CFDI) and issues them with your OK.",
    automatizacion: "With Zapier, Make or n8n, it works in thousands more apps.",
  },
};

const PT: TextosApps = {
  anterior: "Anterior",
  siguiente: "Próximo",
  probar: "Experimente",
  pidele: "Peça",
  tipos: {
    correo: "Lê, resume e responde seus e-mails com a sua aprovação.",
    mensajes: "Responde por você no Telegram, Messenger e Instagram.",
    agenda: "Cria, muda e cancela horários sem sobreposição.",
    reservas: "Avisa das reservas novas e salva cada cliente.",
    documentos: "Lê e resume seus arquivos e planilhas.",
    clientes: "Salva seus clientes novos no CRM e nos contatos.",
    resenas: "Lê suas avaliações e deixa a resposta pronta.",
    pagos: "Avisa o que entra e prepara links de pagamento, com sua aprovação.",
    contabilidad: "Vê suas notas e cobranças, e cria notas com sua aprovação.",
    facturacion: "Lê suas notas fiscais eletrônicas (CFDI) e as emite com sua aprovação.",
    automatizacion: "Com Zapier, Make ou n8n, faz coisas em milhares de apps.",
  },
};

const FR: TextosApps = {
  anterior: "Précédent",
  siguiente: "Suivant",
  probar: "Essayer",
  pidele: "Demandez",
  tipos: {
    correo: "Lit, résume et répond à vos e-mails avec votre accord.",
    mensajes: "Répond à votre place sur Telegram, Messenger et Instagram.",
    agenda: "Crée, déplace et annule des rendez-vous sans chevauchement.",
    reservas: "Vous signale les nouvelles réservations et enregistre chaque client.",
    documentos: "Lit et résume vos fichiers et tableurs.",
    clientes: "Enregistre vos nouveaux clients dans votre CRM et vos contacts.",
    resenas: "Lit vos avis et prépare la réponse.",
    pagos: "Vous signale ce qui rentre et prépare des liens de paiement, avec votre accord.",
    contabilidad: "Voit vos factures et encaissements, et crée des factures avec votre accord.",
    facturacion: "Lit vos factures électroniques (CFDI) et les émet avec votre accord.",
    automatizacion: "Avec Zapier, Make ou n8n, il agit dans des milliers d'autres applis.",
  },
};

const DE: TextosApps = {
  anterior: "Zurück",
  siguiente: "Weiter",
  probar: "Ausprobieren",
  pidele: "Frag",
  tipos: {
    correo: "Liest, fasst zusammen und beantwortet deine E-Mails mit deiner Freigabe.",
    mensajes: "Antwortet für dich auf Telegram, Messenger und Instagram.",
    agenda: "Erstellt, verschiebt und storniert Termine ohne Überschneidungen.",
    reservas: "Meldet dir neue Buchungen und speichert jeden Kunden.",
    documentos: "Liest deine Dateien und Tabellen und fasst sie zusammen.",
    clientes: "Speichert neue Kunden in deinem CRM und deinen Kontakten.",
    resenas: "Liest deine Bewertungen und bereitet die Antwort vor.",
    pagos: "Meldet dir, was reinkommt, und bereitet Zahlungslinks vor, mit deinem OK.",
    contabilidad: "Sieht Rechnungen und Einnahmen und legt Rechnungen mit deinem OK an.",
    facturacion: "Liest deine E-Rechnungen (CFDI) und stellt sie mit deinem OK aus.",
    automatizacion: "Mit Zapier, Make oder n8n arbeitet es in Tausenden weiteren Apps.",
  },
};

const IT: TextosApps = {
  anterior: "Precedente",
  siguiente: "Successivo",
  probar: "Provalo",
  pidele: "Chiedi",
  tipos: {
    correo: "Legge, riassume e risponde alle tue email con la tua approvazione.",
    mensajes: "Risponde per te su Telegram, Messenger e Instagram.",
    agenda: "Crea, sposta e cancella appuntamenti senza sovrapposizioni.",
    reservas: "Ti avvisa delle nuove prenotazioni e salva ogni cliente.",
    documentos: "Legge e riassume i tuoi file e fogli di calcolo.",
    clientes: "Salva i nuovi clienti nel tuo CRM e nei contatti.",
    resenas: "Legge le tue recensioni e prepara la risposta.",
    pagos: "Ti avvisa di ciò che entra e prepara link di pagamento, con il tuo ok.",
    contabilidad: "Vede fatture e incassi, e crea fatture con il tuo ok.",
    facturacion: "Legge le tue fatture elettroniche (CFDI) e le emette con il tuo ok.",
    automatizacion: "Con Zapier, Make o n8n, lavora in migliaia di altre app.",
  },
};

const ZH: TextosApps = {
  anterior: "上一个",
  siguiente: "下一个",
  probar: "试试看",
  pidele: "问它",
  tipos: {
    correo: "阅读、总结并回复你的邮件，需经你批准。",
    mensajes: "在 Telegram、Messenger 和 Instagram 上替你回复。",
    agenda: "创建、调整和取消预约，避免时间冲突。",
    reservas: "提醒你新的预订，并保存每位客人。",
    documentos: "阅读并总结你的文件和表格。",
    clientes: "把新客户存进你的 CRM 和联系人。",
    resenas: "阅读你的评价并准备好回复。",
    pagos: "告诉你进账情况，并准备付款链接（经你批准）。",
    contabilidad: "查看发票和收款，经你批准可创建发票。",
    facturacion: "阅读你的电子发票 (CFDI)，经你批准可开具发票。",
    automatizacion: "通过 Zapier、Make 或 n8n，在成千上万个应用中做事。",
  },
};

const POR_IDIOMA: Record<string, TextosApps> = { es: ES, en: EN, pt: PT, fr: FR, de: DE, it: IT, zh: ZH };

export const textosApps = (idioma: string): TextosApps => POR_IDIOMA[idioma] ?? EN;
