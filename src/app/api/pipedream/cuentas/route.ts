import { NextResponse, type NextRequest } from "next/server";
import { CUENTA, cuentasDe, quitarCuenta } from "@/lib/pipedream";
import { errorPipedream, sesionPipedream } from "@/lib/pipedream-rutas";

/**
 * GET /api/pipedream/cuentas → las apps que conectaste en «Más apps».
 * DELETE /api/pipedream/cuentas?id=apn_… → quita una (solo si es tuya).
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const s = await sesionPipedream();
  if ("fallo" in s) return s.fallo;
  try {
    return NextResponse.json({ cuentas: await cuentasDe(s.user.id) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorPipedream(e, "leer las cuentas");
  }
}

export async function DELETE(request: NextRequest) {
  const s = await sesionPipedream();
  if ("fallo" in s) return s.fallo;
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!CUENTA.test(id)) return NextResponse.json({ error: "Esa app no es válida." }, { status: 400 });
  try {
    if (!(await quitarCuenta(s.user.id, id))) return NextResponse.json({ error: "No encontré esa app en tus apps conectadas." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorPipedream(e, "quitar una cuenta");
  }
}
