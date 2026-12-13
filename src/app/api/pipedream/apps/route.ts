import { NextResponse, type NextRequest } from "next/server";
import { buscarApps } from "@/lib/pipedream";
import { errorPipedream, sesionPipedream } from "@/lib/pipedream-rutas";
import { pasarLimite } from "@/lib/seguridad";

/** GET /api/pipedream/apps?q=&despues= → la biblioteca de «Más apps» (las que tienen acciones, las más populares primero). */
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const s = await sesionPipedream();
  if ("fallo" in s) return s.fallo;
  if (!(await pasarLimite(`pd-apps:${s.user.id}`, 120, 600, false))) return NextResponse.json({ error: "Muchas búsquedas seguidas. Espera un momento." }, { status: 429 });
  const q = (request.nextUrl.searchParams.get("q") ?? "").slice(0, 80);
  const despues = request.nextUrl.searchParams.get("despues") ?? undefined;
  try {
    return NextResponse.json(await buscarApps(q, despues), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorPipedream(e, "buscar apps");
  }
}
