import { NextResponse } from "next/server";
import { nombreDispositivo, textoLugar } from "@/lib/sesiones";
import { createClient } from "@/lib/supabase/server";
import { clienteServicio } from "@/lib/supabase/servicio";

/**
 * GET /api/cuenta/sesiones: «Dónde iniciaste sesión» (Ajustes › Privacidad y
 * seguridad). Las sesiones abiertas de verdad (auth.sessions, con
 * sesiones_de(), que solo puede llamar el servidor) del dueño de la sesión,
 * con su dispositivo, su ciudad aproximada (sesiones_lugar), cuándo empezó,
 * cuándo se usó por última vez y cuál es la actual. Nunca regresa la IP ni el
 * id de la sesión.
 */

export const dynamic = "force-dynamic";

const error = (mensaje: string, status: number) => NextResponse.json({ error: mensaje }, { status, headers: { "Cache-Control": "private, no-store" } });

type FilaSesion = { id: string; creada: string; activa: string | null; navegador: string | null };
type FilaLugar = { sesion: string; ciudad: string | null; region: string | null; pais: string | null; visto_en: string };

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return error("Tu sesión terminó. Vuelve a entrar.", 401);
  const admin = clienteServicio();
  if (!admin) return error("Esta parte todavía no está lista en el servidor.", 503);

  const { data: verificado } = await supabase.auth.getClaims();
  const actual = typeof verificado?.claims?.session_id === "string" ? verificado.claims.session_id : null;

  const { data, error: e } = await admin.rpc("sesiones_de", { p_dueno: user.id });
  if (e) {
    console.error("sesiones: no se pudieron leer", { code: e.code, message: e.message });
    return error("No se pudieron leer tus sesiones. Intenta de nuevo en un momento.", 500);
  }
  const sesiones = (data ?? []) as FilaSesion[];
  const ids = sesiones.map((s) => s.id);
  const { data: lugares } = ids.length
    ? await admin.from("sesiones_lugar").select("sesion, ciudad, region, pais, visto_en").eq("owner_id", user.id).in("sesion", ids)
    : { data: [] as FilaLugar[] };
  const porSesion = new Map(((lugares ?? []) as FilaLugar[]).map((l) => [l.sesion, l]));

  const lista = sesiones
    .map((s) => {
      const l = porSesion.get(s.id);
      const ultima = [s.activa, l?.visto_en].reduce<string>((m, x) => (x && Date.parse(x) > Date.parse(m) ? x : m), s.creada);
      return {
        dispositivo: nombreDispositivo(s.navegador),
        ubicacion: textoLugar(l),
        inicio: s.creada,
        ultima,
        actual: s.id === actual,
      };
    })
    // La actual primero; luego la que se usó más reciente
    .sort((a, b) => Number(b.actual) - Number(a.actual) || Date.parse(b.ultima) - Date.parse(a.ultima));

  return NextResponse.json({ sesiones: lista }, { headers: { "Cache-Control": "private, no-store" } });
}
