import { NextResponse, type NextRequest } from "next/server";
import { origenPermitido } from "@/lib/conexiones/oauth";
import { enlaceConectar, SLUG } from "@/lib/pipedream";
import { errorPipedream, sesionPipedream } from "@/lib/pipedream-rutas";
import { pasarLimite } from "@/lib/seguridad";

/** POST /api/pipedream/conectar { app } → { url } el enlace de Pipedream para dar el permiso de ESA app (dura 15 min). */
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const s = await sesionPipedream();
  if ("fallo" in s) return s.fallo;
  const origen = origenPermitido(request.nextUrl.origin);
  if (!origen) return NextResponse.json({ error: "Este dominio no está permitido para conectar apps." }, { status: 400 });
  const cuerpo = (await request.json().catch(() => null)) as { app?: unknown } | null;
  const app = typeof cuerpo?.app === "string" ? cuerpo.app.trim().toLowerCase() : "";
  if (!SLUG.test(app)) return NextResponse.json({ error: "Esa app no es válida." }, { status: 400 });
  if (!(await pasarLimite(`pd-conectar:${s.user.id}`, 30, 3600, false))) return NextResponse.json({ error: "Muchos intentos seguidos. Espera un rato." }, { status: 429 });
  try {
    return NextResponse.json({ url: await enlaceConectar(s.user.id, app, origen) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorPipedream(e, "crear el enlace");
  }
}
