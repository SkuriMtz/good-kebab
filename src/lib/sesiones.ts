/**
 * «Dónde iniciaste sesión» (Ajustes › Privacidad y seguridad): el nombre del
 * dispositivo a partir del navegador que guarda Supabase en cada sesión, y la
 * ubicación aproximada que da Vercel (ciudad, estado y país; nunca la IP).
 * Puro: lo usan el servidor y las pruebas. Lo que llega aquí viene de fuera
 * (el navegador, los encabezados): se recorta antes de revisarlo.
 */

export type LugarSesion = { ciudad: string | null; region: string | null; pais: string | null };

/** «Chrome (macOS)», «Safari (iOS)»…, como en la lista de sesiones. */
export function nombreDispositivo(ua: string | null | undefined): string {
  const t = (ua ?? "").slice(0, 400);
  const sistema = /iPhone|iPod/.test(t)
    ? "iOS"
    : /iPad/.test(t)
      ? "iPadOS"
      : /Android/.test(t)
        ? "Android"
        : /CrOS/.test(t)
          ? "ChromeOS"
          : /Macintosh|Mac OS X/.test(t)
            ? "macOS"
            : /Windows/.test(t)
              ? "Windows"
              : /Linux/.test(t)
                ? "Linux"
                : null;
  const navegador = /Edg(A|iOS)?\//.test(t)
    ? "Edge"
    : /OPR\/|Opera/.test(t)
      ? "Opera"
      : /SamsungBrowser/.test(t)
        ? "Samsung Internet"
        : /Firefox\/|FxiOS/.test(t)
          ? "Firefox"
          : /Chrome\/|CriOS/.test(t)
            ? "Chrome"
            : /Safari\//.test(t)
              ? "Safari"
              : null;
  if (navegador && sistema) return `${navegador} (${sistema})`;
  return navegador ?? sistema ?? "Dispositivo desconocido";
}

/** Los estados de México por su clave (la que da Vercel en x-vercel-ip-country-region). */
const ESTADOS_MX: Record<string, string> = {
  AGU: "Aguascalientes",
  BCN: "Baja California",
  BCS: "Baja California Sur",
  CAM: "Campeche",
  CHP: "Chiapas",
  CHH: "Chihuahua",
  CMX: "Ciudad de México",
  DIF: "Ciudad de México",
  COA: "Coahuila",
  COL: "Colima",
  DUR: "Durango",
  GUA: "Guanajuato",
  GRO: "Guerrero",
  HID: "Hidalgo",
  JAL: "Jalisco",
  MEX: "Estado de México",
  MIC: "Michoacán",
  MOR: "Morelos",
  NAY: "Nayarit",
  NLE: "Nuevo León",
  OAX: "Oaxaca",
  PUE: "Puebla",
  QUE: "Querétaro",
  ROO: "Quintana Roo",
  SLP: "San Luis Potosí",
  SIN: "Sinaloa",
  SON: "Sonora",
  TAB: "Tabasco",
  TAM: "Tamaulipas",
  TLA: "Tlaxcala",
  VER: "Veracruz",
  YUC: "Yucatán",
  ZAC: "Zacatecas",
};

const CONTROL = /\p{Cc}/gu;

/** Lo que dice Vercel de dónde viene la petición (sin la IP). Fuera de Vercel, todo null. */
export function lugarDeEncabezados(h: { get(nombre: string): string | null }): LugarSesion {
  let ciudad: string | null = null;
  const crudo = (h.get("x-vercel-ip-city") ?? "").slice(0, 200);
  if (crudo) {
    try {
      ciudad = decodeURIComponent(crudo);
    } catch {
      ciudad = null;
    }
    ciudad = ciudad?.replace(CONTROL, "").replace(/\s+/g, " ").trim().slice(0, 80) || null;
  }
  const region = (h.get("x-vercel-ip-country-region") ?? "").slice(0, 10).toUpperCase();
  const pais = (h.get("x-vercel-ip-country") ?? "").slice(0, 10).toUpperCase();
  return { ciudad, region: /^[A-Z0-9]{1,3}$/.test(region) ? region : null, pais: /^[A-Z]{2}$/.test(pais) ? pais : null };
}

/** «Monterrey, Nuevo León, México»; null si no hay nada que decir. */
export function textoLugar(l: LugarSesion | null | undefined): string | null {
  if (!l) return null;
  let pais: string | null = null;
  if (l.pais) {
    try {
      pais = new Intl.DisplayNames(["es"], { type: "region" }).of(l.pais) ?? l.pais;
    } catch {
      pais = l.pais;
    }
  }
  const estado = l.pais === "MX" && l.region ? (ESTADOS_MX[l.region] ?? null) : null;
  // Vercel da algunas ciudades en inglés
  const ciudad = l.ciudad === "Mexico City" ? "Ciudad de México" : l.ciudad;
  const partes = [ciudad, estado && estado !== ciudad ? estado : null, pais].filter((x): x is string => Boolean(x));
  return partes.length ? partes.join(", ") : null;
}
