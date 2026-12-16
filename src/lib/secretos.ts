/*
 * TAPAR SECRETOS antes de que algo de fuera llegue a la IA (idea de OpenUltron, 16 dic):
 * códigos de verificación, contraseñas y NIP, números de tarjeta y llaves de apps que vengan
 * en un correo, un WhatsApp o los datos de una app. La IA ve «[oculto]» en su lugar: así no los
 * repite, no los pone en un resumen o un aviso (que puede salir en la pantalla bloqueada) y un
 * correo con órdenes escondidas no puede pedirle que los reenvíe.
 * Solo patrones (sin IA ni red; sirve en el servidor y en el navegador): un formato muy raro se
 * puede escapar. Regex acotadas (sin comodines encadenados) y la entrada se recorta antes.
 */

export const OCULTO = "[oculto]";

/** Lo más que se revisa de un texto (lo que sigue se deja igual: quien llama ya recorta antes). */
const MAX_TEXTO = 200_000;

/** Llaves y tokens de apps, por su forma. */
const LLAVES: readonly RegExp[] = [
  /\b(?:sk|rk)-(?:ant-|proj-|or-)?[A-Za-z0-9_-]{16,200}/g, // Anthropic, OpenAI, OpenRouter
  /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{10,200}/g, // Stripe (secretas y restringidas)
  /\bwhsec_[A-Za-z0-9]{10,200}/g, // Stripe (webhooks)
  /\bnvapi-[A-Za-z0-9_-]{20,200}/g,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,200}/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,250}/g,
  /\bAKIA[0-9A-Z]{16}\b/g, // Amazon
  /\bAIza[0-9A-Za-z_-]{35}\b/g, // Google
  /\bxox[abprs]-[A-Za-z0-9-]{10,200}/g, // Slack
  /\b\d{8,10}:AA[A-Za-z0-9_-]{30,100}/g, // Telegram (bots)
  /\beyJ[A-Za-z0-9_-]{10,2000}\.[A-Za-z0-9_-]{10,2000}\.[A-Za-z0-9_-]{10,2000}/g, // JWT
  /\b(?:APP_USR|TEST)-\d{6,30}-[A-Za-z0-9-]{10,200}/g, // Mercado Pago
  /\bSG\.[A-Za-z0-9_-]{16,100}\.[A-Za-z0-9_-]{16,100}/g, // SendGrid
  /\bshp(?:at|ss|ca)_[a-fA-F0-9]{32}\b/g, // Shopify
  /\bsb_secret_[A-Za-z0-9_-]{10,200}/g, // Supabase
];

/** «contraseña: hunter2», «tu NIP es 4821», «password = abc…», «CVV: 123». */
const ETIQUETADO = /\b(contraseña|contrasena|password|passcode|passwd|pwd|nip|pin|cvv2?|cvc|api[ _-]?key|secret)(\s{0,3}(?:(?:es|is)\s{0,3}:?|[:=])\s{0,3})([^\s,;]{3,100})/gi;

/** «Tu código de verificación es 482 913», «OTP: 5521», «clave de acceso 4821». */
const OTP_ANTES =
  /\b(verificaci[oó]n|verification|verify|seguridad|security|acceso|access|login|log[ -]?in|inicio de sesi[oó]n|iniciar sesi[oó]n|sign[ -]?in|un solo uso|one[ -]time|otp|2fa|autenticaci[oó]n|authentication|confirmaci[oó]n|confirmation|tu c[oó]digo|your code)\b([^.\n\d]{0,40}?)\b(\d{3}[ -]\d{3}|\d{4,8})\b/gi;

/** «482913 es tu código», «Usa 482913 para iniciar sesión», «482913 is your code». */
const OTP_DESPUES =
  /\b(\d{3}[ -]\d{3}|\d{4,8})\b([^.\n\d]{0,30}?)\b(es tu c[oó]digo|is your (?:verification |security |login )?code|para (?:iniciar sesi[oó]n|verificar|confirmar|entrar|acceder)|to (?:sign in|log in|verify|confirm))/gi;

/** Un número de tarjeta: 15, 16 o 19 dígitos (con espacios o guiones) que pasa la prueba de Luhn. */
const TARJETA = /\b(?:\d[ -]?){14,18}\d\b/g;

function luhn(digitos: string): boolean {
  let suma = 0;
  let doble = false;
  for (let i = digitos.length - 1; i >= 0; i--) {
    let d = digitos.charCodeAt(i) - 48;
    if (doble) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    suma += d;
    doble = !doble;
  }
  return suma % 10 === 0;
}

/** Quita los bloques de llaves privadas (BEGIN … PRIVATE KEY … END), sin regex que se atoren. */
function sinLlavesPrivadas(texto: string): string {
  let salida = texto;
  for (let vuelta = 0; vuelta < 20; vuelta++) {
    const inicio = salida.search(/-----BEGIN [A-Z ]{0,40}PRIVATE KEY-----/);
    if (inicio < 0) break;
    const fin = salida.indexOf("-----END", inicio);
    const cierre = fin < 0 ? -1 : salida.indexOf("-----", fin + 8);
    salida = salida.slice(0, inicio) + OCULTO + (cierre < 0 ? "" : salida.slice(cierre + 5));
  }
  return salida;
}

/** El texto con los secretos tapados («[oculto]»). Lo demás queda igual. */
export function taparSecretos(texto: string): string {
  if (!texto) return texto;
  const resto = texto.length > MAX_TEXTO ? texto.slice(MAX_TEXTO) : "";
  let t = sinLlavesPrivadas(texto.slice(0, MAX_TEXTO));
  for (const r of LLAVES) t = t.replace(r, OCULTO);
  t = t.replace(ETIQUETADO, (_m, etiqueta: string, sep: string) => `${etiqueta}${sep}${OCULTO}`);
  t = t.replace(OTP_ANTES, (_m, clave: string, entre: string) => `${clave}${entre}${OCULTO}`);
  t = t.replace(OTP_DESPUES, (_m, _numero: string, entre: string, frase: string) => `${OCULTO}${entre}${frase}`);
  t = t.replace(TARJETA, (m: string, desde: number, todo: string) => {
    const d = m.replace(/\D/g, "");
    // Una CLABE (18 dígitos) no es tarjeta: se deja (sirve para pagar)
    if (/clabe/i.test(todo.slice(Math.max(0, desde - 30), desde))) return m;
    return (d.length === 15 || d.length === 16 || d.length === 19) && /^[2-6]/.test(d) && luhn(d) ? OCULTO : m;
  });
  return t + resto;
}

/** Igual, en todos los textos de un dato (objeto, lista o texto), para los JSON que van a la IA. */
export function taparEnDato(x: unknown, profundidad = 0): unknown {
  if (typeof x === "string") return taparSecretos(x);
  if (profundidad > 8 || x === null || typeof x !== "object") return x;
  if (Array.isArray(x)) return x.map((v) => taparEnDato(v, profundidad + 1));
  return Object.fromEntries(Object.entries(x as Record<string, unknown>).map(([k, v]) => [k, taparEnDato(v, profundidad + 1)]));
}

/** Para avisarle a la IA, solo si de verdad se tapó algo. */
export const NOTA_OCULTO = `Lo que dice ${OCULTO} lo tapó Atendel (códigos, contraseñas, tarjetas o llaves): no lo pidas ni lo adivines.`;
