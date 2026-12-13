import { NextResponse, type NextRequest } from "next/server";
import { cifrarJson } from "@/lib/cifrado";
import { APP_POR_ID, CATALOGO, esIdApp } from "@/lib/conexiones/catalogo";
import { aleatorio, leerVolver, nombreCookie, origenPermitido, pkce, queryExtra, rutaCookie, uriCallback, VIDA_COOKIE_S, type EstadoOAuth } from "@/lib/conexiones/oauth";
import { adaptador, configuradoApp } from "@/lib/conexiones/registro";
import { errorJson, preparar, volverAApps } from "@/lib/conexiones/rutas";
import { appsDeFila, leerFila } from "@/lib/conexiones/tokens";
import { tieneEscritura } from "@/lib/conexiones/permisos-google";

/**
 * GET /api/conexiones/[proveedor]/conectar?app=<IdApp>  → redirige al OAuth
 *
 * - Requiere sesión de Atendel (401).
 * - Arma el redirect_uri con el origen de la petición, solo si está en la
 *   lista permitida (producción, los *.vercel.app del proyecto, localhost en
 *   desarrollo).
 * - Guarda en un cookie cifrado, httpOnly, Secure y SameSite=Lax de 10 min:
 *   un `state` aleatorio, la app, las apps pedidas y el verifier de PKCE.
 * - Pide los permisos de la app nueva más los de las que ya tenía conectadas
 *   con ese proveedor (así no se pierde ninguna).
 * - Google: al conectar solo pide LEER. Con &permiso=escribir pide además el
 *   permiso de hacer cosas en esa app (mandar correos, crear citas o tareas),
 *   la primera vez que Atendel lo necesita.
 */

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, props: { params: Promise<{ proveedor: string }> }) {
  const params = await props.params;
  const r = await preparar(params);
  if ("fallo" in r) return r.fallo;
  const { proveedor: p, supabase, user } = r;

  const app = request.nextUrl.searchParams.get("app");
  // ?volver=chat (&c=): se conectó desde el chat y ahí se regresa
  const volver = leerVolver(request.nextUrl.searchParams);
  if (!esIdApp(app) || APP_POR_ID[app].proveedor !== p || APP_POR_ID[app].fase !== 1) return errorJson("Esa app no se conecta con este proveedor.", 400);
  const a = adaptador(p);
  if (a.autenticacion !== "oauth" || (!a.urlAutorizacion && !a.prepararAutorizacion) || !a.intercambiar) return errorJson("Esta app se conecta pegando tu llave en la tarjeta.", 400);

  const origen = origenPermitido(request.nextUrl.origin);
  if (!origen) return errorJson("Este dominio no está permitido para conectar apps.", 400);
  if (!configuradoApp(app).ok) return volverAApps(request, p, { error: "configuracion", app }, volver);

  const fila = await leerFila(supabase, user.id, p).catch(() => null);
  const previas = fila && fila.estado === "activa" ? appsDeFila(fila) : [];
  // Rapidez: con Google y Microsoft, una sola pantalla conecta todas sus apps que estén listas (Google
  // deja desmarcar lo que no quieras y solo se guarda lo que aceptas: appsFinales en el callback)
  const juntas =
    p === "google" || p === "microsoft"
      ? CATALOGO.filter((x) => x.proveedor === p && x.fase === 1 && !x.requiereAprobacion && configuradoApp(x.id).ok).map((x) => x.id)
      : [];
  const apps = Array.from(new Set([...previas, app, ...juntas]));

  const state = aleatorio();
  const { verifier, challenge } = pkce();
  const redirectUri = uriCallback(origen, p);
  const q = queryExtra(request.nextUrl.searchParams, ["app", "volver", "c", "permiso", "escribir"]);
  if (request.nextUrl.searchParams.get("permiso") === "escribir" && tieneEscritura(app)) q.escribir = app;
  // Google: al conectar, el permiso de hacer cosas va desde el principio (sin el paso extra de «Dar permiso» después)
  else if (p === "google") q.escribir = apps.filter((x) => tieneEscritura(x)).join(",");
  let url: string;
  let guardado: Record<string, string> | undefined;
  try {
    if (a.prepararAutorizacion) {
      // Con la red (registrar a Atendel en el servidor MCP): lo que el callback necesita va en la cookie cifrada
      const prep = await a.prepararAutorizacion({ state, redirectUri, codeChallenge: challenge });
      url = prep.url;
      guardado = prep.guardar;
    } else url = a.urlAutorizacion!({ state, redirectUri, apps, codeChallenge: challenge, query: q });
  } catch (e) {
    console.error("Conectar: no se pudo preparar el permiso:", p, e instanceof Error ? e.message : "error");
    return volverAApps(request, p, { error: a.prepararAutorizacion ? "intercambio" : "configuracion", app }, volver);
  }

  const estado: EstadoOAuth = { state, app, apps, q, verifier, redirectUri, uid: user.id, exp: Date.now() + VIDA_COOKIE_S * 1000, ...(volver ? { volver } : {}), ...(guardado ? { guardado } : {}) };
  const res = NextResponse.redirect(url, { headers: { "Cache-Control": "no-store" } });
  res.cookies.set(nombreCookie(p), cifrarJson(estado, `oauth:${p}`), {
    httpOnly: true,
    secure: origen.startsWith("https:"),
    sameSite: "lax",
    path: rutaCookie(p),
    maxAge: VIDA_COOKIE_S,
  });
  return res;
}
