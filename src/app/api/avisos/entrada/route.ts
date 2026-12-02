import { NextRequest, NextResponse } from "next/server";
import { COOKIE_APARATO, OPCIONES_COOKIE_APARATO, hashAparato, nuevoAparato, valorAparatoValido } from "@/lib/aparato";
import { notificar } from "@/lib/notificar";
import { lugarDeEncabezados } from "@/lib/sesiones";
import { nombreAparato } from "@/lib/push";
import { createClient } from "@/lib/supabase/server";
import { clienteServicio } from "@/lib/supabase/servicio";

/**
 * POST /api/avisos/entrada (el panel lo llama al abrir): anota desde qué
 * aparato entraste (tabla entradas, con el hash de la cookie del aparato).
 * Si es un aparato nuevo y la sesión se acaba de iniciar, te avisa en tus
 * otros aparatos y en el chat (por si no fuiste tú). Si la sesión ya venía
 * de antes (por ejemplo, el día que esto se sube), solo lo anota. También
 * anota la ciudad aproximada de ESTA sesión (sesiones_lugar, migración 0041),
 * para «Dónde iniciaste sesión» en Ajustes; la IP no se guarda.
 */

export const dynamic = "force-dynamic";

const RECIENTE = 15 * 60_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_ENTRADAS = 50;
const error = (mensaje: string, status: number) => NextResponse.json({ error: mensaje }, { status });

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return error("Tu sesión terminó. Vuelve a entrar.", 401);
  const admin = clienteServicio();
  if (!admin) return error("Los avisos todavía no están listos en el servidor.", 503);

  let valor = req.cookies.get(COOKIE_APARATO)?.value ?? "";
  const nueva = !valorAparatoValido(valor);
  if (nueva) valor = nuevoAparato();
  const aparato = hashAparato(valor);
  const nombre = nombreAparato(req.headers.get("user-agent"));

  const { data: visto } = await admin.from("entradas").select("visto_en").eq("owner_id", user.id).eq("aparato", aparato).maybeSingle();
  if (visto) {
    // Se refresca de vez en cuando (no en cada vuelta)
    if (Date.now() - new Date(String(visto.visto_en)).getTime() > 86_400_000)
      await admin.from("entradas").update({ visto_en: new Date().toISOString(), nombre }).eq("owner_id", user.id).eq("aparato", aparato);
  } else {
    const { count: antes } = await admin.from("entradas").select("aparato", { count: "exact", head: true }).eq("owner_id", user.id);
    // Tope de aparatos por cuenta: si se llena, sale el que hace más que no se ve
    if ((antes ?? 0) >= MAX_ENTRADAS) {
      const { data: viejos } = await admin
        .from("entradas")
        .select("aparato")
        .eq("owner_id", user.id)
        .order("visto_en", { ascending: true })
        .limit((antes ?? 0) - MAX_ENTRADAS + 1);
      const quitar = (viejos ?? []).map((v) => String(v.aparato));
      if (quitar.length) await admin.from("entradas").delete().eq("owner_id", user.id).in("aparato", quitar);
    }
    const { error: e } = await admin.from("entradas").insert({ owner_id: user.id, aparato, nombre });
    const sesionNueva = Boolean(user.last_sign_in_at) && Date.now() - new Date(String(user.last_sign_in_at)).getTime() < RECIENTE;
    // Su primer aparato no se avisa; tampoco si se guardó en otra vuelta al mismo tiempo
    if (!e && sesionNueva && (antes ?? 0) > 0) {
      await notificar(admin, user.id, {
        tipo: "entrada_nueva",
        agente: "iris",
        chat: `Entraste a tu cuenta desde un aparato nuevo: **${nombre}**. Si no fuiste tú, cambia tu contraseña y cierra la sesión en todos lados en [Ajustes → Cuenta](/panel?vista=ajustes&seccion=cuenta).`,
        corto: `Entraron a tu cuenta desde ${nombre}. Si no fuiste tú, cierra la sesión en todos lados en Ajustes → Cuenta.`,
        enlace: "/panel?vista=ajustes&seccion=cuenta",
        excepto: aparato,
      });
    }
  }
  // La ciudad de esta sesión (la sesión sale del token verificado; la ubicación, de Vercel)
  const { data: verificado } = await supabase.auth.getClaims();
  const sesion = verificado?.claims?.session_id;
  if (typeof sesion === "string" && UUID.test(sesion)) {
    const lugar = lugarDeEncabezados(req.headers);
    const { error: e } = await admin
      .from("sesiones_lugar")
      .upsert({ sesion, owner_id: user.id, ...lugar, visto_en: new Date().toISOString() }, { onConflict: "sesion" });
    if (e) console.error("entrada: no se anotó el lugar de la sesión", { code: e.code, message: e.message });
  }
  const res = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  if (nueva) res.cookies.set(COOKIE_APARATO, valor, OPCIONES_COOKIE_APARATO);
  return res;
}
