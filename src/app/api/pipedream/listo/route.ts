import { type NextRequest } from "next/server";
import { volverAApps } from "@/lib/conexiones/rutas";
import { guardarConexion } from "@/lib/conexiones/tokens";
import { cuentasDe } from "@/lib/pipedream";
import { sesionPipedream } from "@/lib/pipedream-rutas";

/**
 * GET /api/pipedream/listo: aquí regresa Pipedream después de que diste el permiso de una app.
 * Se revisan TUS apps conectadas allá y, si hay alguna, «Más apps» queda activa (así tus agentes
 * tienen sus herramientas). En la conexión no se guarda ningún token de las apps: solo tu id.
 */
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const s = await sesionPipedream();
  if ("fallo" in s) return volverAApps(request, "pipedream", { error: "configuracion", app: "mas_apps" });
  try {
    const cuentas = await cuentasDe(s.user.id);
    if (!cuentas.length) return volverAApps(request, "pipedream", { error: "cancelado", app: "mas_apps" });
    const cuenta = `${cuentas.length} ${cuentas.length === 1 ? "app conectada" : "apps conectadas"}`;
    const ok = await guardarConexion(s.supabase, s.user.id, "pipedream", { tokens: { access_token: "pipedream", extra: { usuario: s.user.id, cuenta } }, cuenta, apps: ["mas_apps"] });
    return volverAApps(request, "pipedream", ok ? { conectada: "mas_apps" } : { error: "guardar", app: "mas_apps" });
  } catch (e) {
    console.error("Más apps: al regresar:", e instanceof Error ? e.message : "error");
    return volverAApps(request, "pipedream", { error: "intercambio", app: "mas_apps" });
  }
}
