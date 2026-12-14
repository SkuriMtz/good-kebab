import { NextRequest, NextResponse } from "next/server";
import { MENSAJES_ACCESO, telefonoValido } from "@/lib/acceso";
import { registrarConsentimientos } from "@/lib/acceso-servidor";
import { datosFaltantes } from "@/lib/datos-faltantes";
import { DATOS_LEGALES } from "@/lib/legal";
import { hashIp, ipDe, pasarLimite } from "@/lib/seguridad";
import { createClient } from "@/lib/supabase/server";
import { clienteServicio } from "@/lib/supabase/servicio";
import { esTipoNegocio } from "@/lib/tipos-negocio";

/**
 * POST /api/acceso/completar: guarda lo obligatorio que le falta a la cuenta (teléfono, tipo de
 * negocio y aceptar los Términos), solo lo que falta y solo de quien tiene la sesión. El teléfono
 * va en perfil_dueno (solo el servidor lo crea; se filtra por su owner_id), el tipo en
 * perfil_negocio (con su sesión, RLS) y los Términos en consentimientos.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Vuelve a entrar." }, { status: 401 });
  if (!(await pasarLimite(`completar:${user.id}`, 20, 3600, false))) return NextResponse.json({ error: "Demasiados intentos. Espera un rato e intenta de nuevo." }, { status: 429 });

  const texto = await request.text().catch(() => "");
  if (texto.length > 2000) return NextResponse.json({ error: MENSAJES_ACCESO.grande }, { status: 413 });
  let cuerpo: Record<string, unknown> = {};
  try {
    const v: unknown = JSON.parse(texto || "{}");
    if (v && typeof v === "object" && !Array.isArray(v)) cuerpo = v as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: MENSAJES_ACCESO.cuerpo }, { status: 400 });
  }

  const falta = await datosFaltantes(supabase, user.id);
  if (!falta) return NextResponse.json({ ok: true });

  const telefono = typeof cuerpo.telefono === "string" ? cuerpo.telefono.trim() : "";
  const tipo = typeof cuerpo.tipo === "string" ? cuerpo.tipo : "";
  if (falta.tipo && !esTipoNegocio(tipo)) return NextResponse.json({ campo: "tipo", error: tipo ? MENSAJES_ACCESO.tipo : MENSAJES_ACCESO.falta }, { status: 400 });
  if (falta.telefono && !telefonoValido(telefono)) return NextResponse.json({ campo: "telefono", error: telefono ? MENSAJES_ACCESO.telefono : MENSAJES_ACCESO.falta }, { status: 400 });
  if (falta.acepta && cuerpo.acepta !== true) return NextResponse.json({ campo: "acepta", error: MENSAJES_ACCESO.acepta }, { status: 400 });

  const admin = clienteServicio();
  if (!admin) return NextResponse.json({ error: "No se pudo guardar. Intenta de nuevo en un momento." }, { status: 503 });
  const ahora = new Date().toISOString();

  if (falta.telefono) {
    const { error } = await admin.from("perfil_dueno").upsert({ owner_id: user.id, telefono, actualizado_en: ahora }, { onConflict: "owner_id" });
    if (error) {
      console.error("completar: teléfono", { code: error.code, message: error.message });
      return NextResponse.json({ error: "No se pudo guardar tu teléfono. Intenta de nuevo." }, { status: 500 });
    }
  }
  if (falta.tipo) {
    const { error } = await supabase.from("perfil_negocio").upsert({ owner_id: user.id, tipo }, { onConflict: "owner_id" });
    if (error) {
      console.error("completar: tipo de negocio", { code: error.code, message: error.message });
      return NextResponse.json({ error: "No se pudo guardar tu tipo de negocio. Intenta de nuevo." }, { status: 500 });
    }
  }
  if (falta.acepta && !(await registrarConsentimientos(admin, user.id, DATOS_LEGALES.actualizado, ahora, hashIp(ipDe(request))))) {
    return NextResponse.json({ error: "No se pudo guardar. Intenta de nuevo." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
