import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase/config";
import { clienteServicio } from "./supabase/servicio";
import { DATOS_LEGALES } from "./legal";
import { cifrarJson, descifrarJson, hayLlaveCifrado } from "./cifrado";
import { normalizarCorreo } from "./lista";
import { pasarLimite, registrarEvento } from "./seguridad";
import { esCuentaNueva, hoyEnMexico, validarAlta, versionValida, type DatosAlta, type UsuarioAcceso } from "./acceso";

/**
 * ACCESO SIN CONTRASEÑAS: las piezas de servidor que usan las rutas de
 * /api/acceso y /auth/callback. Nada de aquí llega al navegador.
 *
 * - hashCorreo(): el correo nunca se guarda ni se registra; solo su hash
 *   (con la llave del servidor si existe, igual que hashIp).
 * - clienteDeRuta(): Supabase con las cookies de la petición; las cookies que
 *   Supabase quiere poner (sesión, verificador PKCE) se pasan a la respuesta,
 *   con `secure` en producción, como el middleware.
 * - Cookies propias:
 *   · atendel_alta: amarra los datos del alta (tabla altas_pendientes) al
 *     navegador que los mandó. Sin ella, quien sepa un correo ajeno podría
 *     dejar datos y un "acepto" a nombre de otra persona.
 *   · atendel_acepta: el "acepto" del alta con Google (30 min).
 * - prepararCuenta(): después de entrar, asegura la fila de negocios y, si la
 *   cuenta es nueva, aplica los datos del alta y registra los consentimientos.
 */

export const COOKIE_ALTA = "atendel_alta";
export const COOKIE_ACEPTA = "atendel_acepta";
/** Lo que vive la cookie del alta: lo mismo que la fila pendiente. */
export const SEGUNDOS_ALTA = 24 * 3600;
export const SEGUNDOS_ACEPTA = 30 * 60;

const esProduccion = () => process.env.NODE_ENV === "production";

/** Opciones de una cookie propia: solo el servidor la lee, por HTTPS en producción. */
export function opcionesCookie(maxAge: number) {
  return { httpOnly: true, secure: esProduccion(), sameSite: "lax" as const, path: "/", maxAge };
}

/** Borra una cookie propia en la respuesta. */
export function borrarCookie(res: NextResponse, nombre: string) {
  res.cookies.set(nombre, "", opcionesCookie(0));
}

/** El correo en hash (64 hex). Sirve para contar intentos y como clave del alta pendiente, sin guardar el correo. */
export function hashCorreo(correo: string): string {
  const c = normalizarCorreo(correo);
  const llave = process.env.ATENDEL_LLAVE_CIFRADO;
  return (llave ? createHmac("sha256", llave).update(`correo|${c}`) : createHash("sha256").update(`atendel-correo|${c}`)).digest("hex");
}

/**
 * El correo «de verdad» para no abrir otra cuenta gratis con el mismo (hueco «nombre+1@»): sin el
 * +algo y, en Gmail, sin puntos (ana.p+2@gmail.com = anap@gmail.com). Solo su huella (HMAC).
 */
export function correoCanonico(correo: string): string {
  const c = normalizarCorreo(correo);
  const arroba = c.lastIndexOf("@");
  if (arroba < 1) return c;
  let local = c.slice(0, arroba);
  let dominio = c.slice(arroba + 1);
  const mas = local.indexOf("+");
  if (mas > 0) local = local.slice(0, mas);
  if (dominio === "googlemail.com") dominio = "gmail.com";
  if (dominio === "gmail.com") local = local.replace(/\./g, "");
  return `${local}@${dominio}`;
}

export function huellaCanonica(correo: string): string {
  const c = correoCanonico(correo);
  const llave = process.env.ATENDEL_LLAVE_CIFRADO;
  return (llave ? createHmac("sha256", llave).update(`canonico|${c}`) : createHash("sha256").update(`atendel-canonico|${c}`)).digest("hex");
}

export type RechazoAlta = "alias" | "limite";

/** Las cuentas creadas antes de esto (18 dic 2026) nunca se borran por el freno de cuentas de más. */
const CORTE_CUENTAS_DE_MAS = Date.parse("2026-12-18T06:00:00Z");

/**
 * Aparta el correo «de verdad» para esta cuenta (inserción única: dos altas al mismo tiempo no se
 * cuelan). true si ya lo tenía OTRA cuenta con otro alias. Ante error, no se frena a nadie.
 */
async function apartarCorreoCanonico(
  admin: SupabaseClient,
  correo: string,
  correoHash: string,
  owner: string,
): Promise<{ estado: "nueva" | "suya" | "de_otro" | "error"; otroDesde: number | null }> {
  const huella = huellaCanonica(correo);
  const { error } = await admin.from("correos_canonicos").insert({ huella, correo_hash: correoHash, owner_id: owner });
  if (!error) return { estado: "nueva", otroDesde: null };
  if (error.code !== "23505") {
    log("guardar el correo canónico", error);
    return { estado: "error", otroDesde: null };
  }
  const { data, error: eLeer } = await admin.from("correos_canonicos").select("correo_hash, owner_id, creado_en").eq("huella", huella).maybeSingle();
  if (eLeer || !data) return { estado: "error", otroDesde: null };
  if (data.owner_id === owner || data.correo_hash === correoHash) return { estado: "suya", otroDesde: null };
  const desde = Date.parse(String(data.creado_en));
  return { estado: "de_otro", otroDesde: Number.isFinite(desde) ? desde : null };
}

export const COOKIE_CODIGO = "atendel_codigo";
/** Lo que vive el pase del código: el tiempo que el código sirve, con margen. */
export const SEGUNDOS_CODIGO = 15 * 60;

const firmaPase = (correoHash: string, t: string, azar: string) => {
  const llave = process.env.ATENDEL_LLAVE_CIFRADO;
  return llave ? createHmac("sha256", llave).update(`pase|${correoHash}|${t}|${azar}`).digest("base64url") : null;
};

/**
 * Pase de "este navegador pidió el código" (cookie atendel_codigo, firmada).
 * Cada pase tiene sus propios intentos: así nadie bloquea la entrada de otra
 * persona metiendo códigos malos a su nombre, y para conseguir más pases hay
 * que pedir más códigos (que tienen su propio tope). Sin la llave del
 * servidor no hay pase y todos comparten el tope por correo.
 */
export function nuevoPaseCodigo(correo: string, ahora = Date.now()): string | null {
  const t = String(Math.floor(ahora / 1000));
  const azar = randomBytes(16).toString("base64url");
  const firma = firmaPase(hashCorreo(correo), t, azar);
  return firma ? `${t}.${azar}.${firma}` : null;
}

/** El id del pase si está bien firmado, es de ese correo y tiene menos de 15 min; si no, null. */
export function idPaseCodigo(cookie: string | null | undefined, correo: string, ahora = Date.now()): string | null {
  if (!cookie || cookie.length > 200) return null;
  const partes = cookie.split(".");
  if (partes.length !== 3) return null;
  const [t, azar, firma] = partes;
  if (!/^\d{1,12}$/.test(t) || !azar || !firma) return null;
  const edad = ahora / 1000 - Number(t);
  if (edad < -60 || edad > SEGUNDOS_CODIGO) return null;
  const esperada = firmaPase(hashCorreo(correo), t, azar);
  if (!esperada) return null;
  const a = Buffer.from(firma);
  const b = Buffer.from(esperada);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return createHash("sha256").update(cookie).digest("hex").slice(0, 32);
}

/** Un secreto al azar para la cookie del alta (y su hash, que es lo que se guarda). */
export function nuevoSecretoAlta(): { secreto: string; hash: string } {
  const secreto = randomBytes(32).toString("base64url");
  return { secreto, hash: hashSecreto(secreto) };
}

const hashSecreto = (s: string) => createHash("sha256").update(`atendel-alta|${s}`).digest("hex");

/** ¿La cookie corresponde al hash guardado? Comparación en tiempo constante. */
export function secretoCoincide(cookie: string | null | undefined, hashGuardado: unknown): boolean {
  if (!cookie || cookie.length > 100 || typeof hashGuardado !== "string" || !/^[0-9a-f]{64}$/.test(hashGuardado)) return false;
  const a = Buffer.from(hashSecreto(cookie), "hex");
  const b = Buffer.from(hashGuardado, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Lee el cuerpo JSON con un tope de bytes, sin fiarse de content-length
 * (puede faltar o mentir): se corta en cuanto pasa el tope.
 */
export async function leerCuerpoJson(request: Request, max: number): Promise<{ ok: true; cuerpo: Record<string, unknown> } | { ok: false; status: 400 | 413 }> {
  const declarado = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declarado) && declarado > max) return { ok: false, status: 413 };
  if (!request.body) return { ok: false, status: 400 };
  const lector = request.body.getReader();
  const trozos: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      total += value.byteLength;
      if (total > max) {
        await lector.cancel().catch(() => undefined);
        return { ok: false, status: 413 };
      }
      trozos.push(value);
    }
  } catch {
    return { ok: false, status: 400 };
  }
  const bytes = new Uint8Array(total);
  let i = 0;
  for (const t of trozos) {
    bytes.set(t, i);
    i += t.byteLength;
  }
  try {
    const datos: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!datos || typeof datos !== "object" || Array.isArray(datos)) return { ok: false, status: 400 };
    return { ok: true, cuerpo: datos as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400 };
  }
}

/**
 * Supabase para una ruta de la API, con las cookies de la petición. Lo que
 * Supabase guarda (la sesión al verificar, el verificador PKCE del enlace del
 * correo) queda pendiente y `ponerCookies(res)` lo pasa a la respuesta.
 */
export function clienteDeRuta(request: NextRequest) {
  const pendientes: { name: string; value: string; options: CookieOptions }[] = [];
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(lista: { name: string; value: string; options: CookieOptions }[]) {
        pendientes.push(...lista);
      },
    },
  });
  const ponerCookies = <T extends NextResponse>(res: T): T => {
    for (const { name, value, options } of pendientes) {
      // En producción, la cookie de sesión solo viaja por HTTPS (igual que el middleware)
      res.cookies.set(name, value, esProduccion() ? { ...options, secure: true, sameSite: options.sameSite ?? "lax" } : options);
    }
    return res;
  };
  return { supabase, ponerCookies };
}

/**
 * Cloudflare Turnstile: "ok" si el token es bueno, "no" si no, "falla" si
 * Cloudflare no respondió. Solo se llama si existe TURNSTILE_SECRET.
 */
export async function verificarTurnstile(secreto: string, token: string | null, ip: string): Promise<"ok" | "no" | "falla"> {
  if (!token) return "no";
  const cuerpo = new URLSearchParams({ secret: secreto, response: token });
  if (ip !== "sin-ip") cuerpo.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: cuerpo,
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) return "falla";
    const datos = (await res.json().catch(() => null)) as { success?: unknown } | null;
    return datos?.success === true ? "ok" : "no";
  } catch {
    return "falla";
  }
}

/** Espera a que pasen al menos `minimo` ms desde `inicio` (más un poco al azar). */
export async function esperarMinimo(inicio: number, minimo: number, azar = 300): Promise<void> {
  const falta = minimo + Math.floor(Math.random() * azar) - (Date.now() - inicio);
  if (falta > 0) await new Promise((r) => setTimeout(r, falta));
}

/** Para los logs: solo code y message, nunca el objeto entero ni datos de personas. */
const log = (donde: string, e: { code?: string; message?: string } | null | undefined) =>
  console.error(`[acceso] ${donde}`, { code: e?.code ?? null, message: e?.message?.slice(0, 200) ?? null });

/** Guarda los datos del alta mientras llega el código (una fila por navegador: nadie pisa la de otro). */
export async function guardarAltaPendiente(p: { correo: string; datos: DatosAlta; ipHash: string; secretoHash: string }): Promise<boolean> {
  const admin = clienteServicio();
  if (!admin) return false;
  const { error } = await admin.from("altas_pendientes").upsert(
    {
      correo_hash: hashCorreo(p.correo),
      datos: p.datos,
      acepta_version: DATOS_LEGALES.actualizado,
      secreto_hash: p.secretoHash,
      ip_hash: p.ipHash,
      creado_en: new Date().toISOString(),
    },
    { onConflict: "correo_hash,secreto_hash" },
  );
  if (error) log("guardar alta pendiente", error);
  return !error;
}

type AltaPendiente = { datos: DatosAlta; version: string; aceptadoEn: string; ipHash: string | null };

/** La fila pendiente de ese correo, si es de este navegador (cookie) y no ha vencido. */
async function leerAltaPendiente(admin: SupabaseClient, correoHash: string, cookie: string, ahora: number): Promise<AltaPendiente | null> {
  if (!cookie || cookie.length > 100) return null;
  // Cada navegador tiene su propia fila: se busca por correo Y por el secreto de su cookie
  const { data, error } = await admin
    .from("altas_pendientes")
    .select("datos, acepta_version, secreto_hash, ip_hash, creado_en")
    .eq("correo_hash", correoHash)
    .eq("secreto_hash", hashSecreto(cookie))
    .maybeSingle();
  if (error) {
    log("leer alta pendiente", error);
    return null;
  }
  if (!data) return null;
  const creado = Date.parse(String(data.creado_en));
  if (!Number.isFinite(creado) || ahora - creado > SEGUNDOS_ALTA * 1000) return null;
  if (!secretoCoincide(cookie, data.secreto_hash)) return null;
  if (!versionValida(data.acepta_version)) return null;
  // Se vuelve a validar: lo que sale de la base también es dato de fuera
  const datos = validarAlta(data.datos, hoyEnMexico(new Date(ahora)));
  return {
    datos: datos.ok ? datos.valor : {},
    version: data.acepta_version,
    aceptadoEn: new Date(creado).toISOString(),
    ipHash: typeof data.ip_hash === "string" ? data.ip_hash : null,
  };
}

/**
 * Valor de la cookie atendel_acepta (alta con Google): versión de los textos,
 * cuándo se aceptaron y los datos del alta, cifrados con la llave del
 * servidor (nadie los lee ni los cambia en el navegador). Sin llave, solo la
 * versión (como antes).
 */
export function valorAceptaGoogle(datos: DatosAlta, ahora = Date.now()): string {
  if (!hayLlaveCifrado()) return DATOS_LEGALES.actualizado;
  return cifrarJson({ v: DATOS_LEGALES.actualizado, t: ahora, d: datos }, "acepta-google");
}

/** Lee la cookie del "acepto" con Google: si vale y no ha vencido, la versión, la fecha y los datos (revisados otra vez). */
export function leerAceptaGoogle(cookie: string, ahora = Date.now()): { version: string; aceptadoEn: string; datos: DatosAlta } | null {
  if (!cookie || cookie.length > 4000 || cookie === DATOS_LEGALES.actualizado) return null;
  try {
    const v = descifrarJson<{ v?: unknown; t?: unknown; d?: unknown }>(cookie, "acepta-google");
    if (typeof v.v !== "string" || !versionValida(v.v) || typeof v.t !== "number") return null;
    if (ahora - v.t > SEGUNDOS_ACEPTA * 1000 || v.t > ahora + 60_000) return null;
    const datos = validarAlta(v.d, hoyEnMexico(new Date(ahora)));
    return { version: v.v, aceptadoEn: new Date(v.t).toISOString(), datos: datos.ok ? datos.valor : {} };
  } catch {
    return null;
  }
}

/** Términos y Aviso de privacidad, en esa versión. Si ya estaban, no se duplican. */
export async function registrarConsentimientos(admin: SupabaseClient, ownerId: string, version: string, aceptadoEn: string, ipHash: string | null): Promise<boolean> {
  const filas = (["terminos", "privacidad"] as const).map((documento) => ({ owner_id: ownerId, documento, version, aceptado_en: aceptadoEn, ip_hash: ipHash }));
  const { error } = await admin.from("consentimientos").upsert(filas, { onConflict: "owner_id,documento,version", ignoreDuplicates: true });
  if (error) log("registrar consentimientos", error);
  return !error;
}

/** Que exista su fila en negocios (con "Mi negocio" si no hay nombre; nunca el correo). */
async function asegurarNegocio(sesion: SupabaseClient, ownerId: string, nombre?: string) {
  const { data, error } = await sesion.from("negocios").select("id").eq("owner_id", ownerId).limit(1).maybeSingle();
  if (error) return log("leer negocio", error);
  if (!data) {
    const { error: e } = await sesion.from("negocios").insert({ owner_id: ownerId, nombre: nombre || "Mi negocio" });
    if (e) log("crear negocio", e);
  } else if (nombre) {
    const { error: e } = await sesion.from("negocios").update({ nombre }).eq("owner_id", ownerId);
    if (e) log("nombrar negocio", e);
  }
}

/**
 * Después de entrar (código o callback de Google/enlace):
 * 1. ¿La cuenta es nueva? (sin perfil del negocio o creada hace < 30 min)
 * 2. Asegura su fila en negocios.
 * 3. Si es nueva y hay alta pendiente de ESTE navegador: perfil_dueno,
 *    nombre del negocio, tipo, consentimientos; y borra lo pendiente.
 * 4. Si es nueva y trae el "acepto" de Google: registra los consentimientos.
 * Nunca truena: entrar ya salió bien y esto no lo debe deshacer.
 */
export async function prepararCuenta(p: {
  sesion: SupabaseClient;
  usuario: UsuarioAcceso;
  ipHash: string;
  cookieAlta?: string | null;
  cookieAcepta?: string | null;
}): Promise<{ rechazo: RechazoAlta | null }> {
  try {
    const { sesion, usuario } = p;
    const ahora = Date.now();
    const admin = clienteServicio();

    const perfil = await sesion.from("perfil_negocio").select("owner_id").eq("owner_id", usuario.id).maybeSingle();
    // Si no se pudo leer, ante la duda la cuenta no se trata como nueva
    const nueva = esCuentaNueva(usuario.created_at, perfil.error ? true : Boolean(perfil.data), ahora);

    const correoHash = usuario.email ? hashCorreo(usuario.email) : null;
    const alta = admin && nueva && correoHash && p.cookieAlta ? await leerAltaPendiente(admin, correoHash, p.cookieAlta, ahora) : null;
    // Huecos «nombre+1@» y «reinstalar» (ya con el correo comprobado, sin dejar adivinar quién tiene
    // cuenta). La marca es del servidor: la huella del correo que cada cuenta aparta en su PRIMERA
    // entrada. Se borra solo una cuenta creada después del corte que (a) choca con la huella que otra
    // cuenta apartó antes de que esta se creara, o (b) en su primera entrada pasa el tope de cuentas
    // nuevas por conexión (el alta con código ya lo contó al pedirlo). Las de antes del corte, nunca.
    if (admin && usuario.email && correoHash) {
      const creada = Date.parse(usuario.created_at);
      const despuesDelCorte = Number.isFinite(creada) && creada > CORTE_CUENTAS_DE_MAS;
      const huella = await apartarCorreoCanonico(admin, usuario.email, correoHash, usuario.id);
      const alias = despuesDelCorte && huella.estado === "de_otro" && huella.otroDesde !== null && huella.otroDesde <= creada;
      const deMas = despuesDelCorte && !alias && huella.estado === "nueva" && !alta && !(await pasarLimite(`alta:ip:${p.ipHash}`, 3, 86_400, true));
      if (alias || deMas) {
        await sesion.auth.signOut({ scope: "local" }).catch(() => undefined);
        const { error: eBorrar } = await admin.auth.admin.deleteUser(usuario.id);
        if (eBorrar) log("borrar la cuenta de más", { code: eBorrar.code, message: eBorrar.message });
        await registrarEvento(alias ? "alta_alias" : "limite_acceso", undefined, alias ? "correo con alias" : "altas por conexión con Google").catch(() => undefined);
        return { rechazo: alias ? "alias" : "limite" };
      }
    }

    await asegurarNegocio(sesion, usuario.id, alta?.datos.negocio);
    if (!admin || !nueva) return { rechazo: null };

    // Alta con Google: los datos vienen cifrados en la cookie del "acepto"
    const google = !alta && p.cookieAcepta ? leerAceptaGoogle(p.cookieAcepta, ahora) : null;
    const datos = alta?.datos ?? google?.datos;
    if (datos?.negocio && !alta) await asegurarNegocio(sesion, usuario.id, datos.negocio);

    if (datos) {
      const { nombre, nacimiento, telefono, tipo, resumen } = datos;
      if (nombre || nacimiento || telefono) {
        const { error } = await admin
          .from("perfil_dueno")
          .upsert(
            { owner_id: usuario.id, nombre: nombre ?? null, nacimiento: nacimiento ?? null, telefono: telefono ?? null, actualizado_en: new Date(ahora).toISOString() },
            { onConflict: "owner_id" },
          );
        if (error) log("guardar perfil del dueño", error);
      }
      if (tipo || resumen) {
        const fila: Record<string, string> = { owner_id: usuario.id };
        if (tipo) fila.tipo = tipo;
        // El resumen es el comienzo de "A qué se dedica" en Tu negocio
        if (resumen) fila.a_que_se_dedica = resumen;
        const { error } = await sesion.from("perfil_negocio").upsert(fila, { onConflict: "owner_id" });
        if (error) log("guardar tipo y resumen del negocio", error);
      }
    }

    if (alta && correoHash) {
      const registrado = await registrarConsentimientos(admin, usuario.id, alta.version, alta.aceptadoEn, alta.ipHash ?? p.ipHash);
      // Si el consentimiento no quedó, la fila se queda (vence sola en 24 h) para revisarlo
      if (registrado) {
        const { error } = await admin.from("altas_pendientes").delete().eq("correo_hash", correoHash);
        if (error) log("borrar alta pendiente", error);
      }
      return { rechazo: null };
    }

    if (google || (p.cookieAcepta && p.cookieAcepta === DATOS_LEGALES.actualizado)) {
      await registrarConsentimientos(admin, usuario.id, google?.version ?? DATOS_LEGALES.actualizado, google?.aceptadoEn ?? new Date(ahora).toISOString(), p.ipHash);
    }
    return { rechazo: null };
  } catch (e) {
    log("preparar cuenta", { message: e instanceof Error ? e.message : "error" });
    return { rechazo: null };
  }
}
