import { NextRequest, NextResponse } from "next/server";
import { mandarEnvio } from "@/lib/envios/mandar";
import { whatsappListo } from "@/lib/envios/whatsapp";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /api/envios/[id] { accion: "aprobar" | "descartar", texto?: string }
 *
 * `texto` (opcional, al aprobar): el mensaje como lo dejó el dueño con «Editar»
 * en la Bandeja; se guarda en el mismo paso que lo toma, y sale así.
 *
 * El visto bueno del dueño a un envío que dejó un agente en su Bandeja. Con
 * «Mensajes a tu equipo: Automático», el chat lo manda sin esperar
 * (src/lib/herramientas/acciones.ts); los dos usan mandarEnvio. Si WhatsApp aún
 * no está conectado, el envío queda "aprobado" (guardado) y se dice así; nunca
 * se finge que salió.
 */

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const error = (mensaje: string, status: number) => NextResponse.json({ error: mensaje }, { status });

type Destinatario = { nombre: string; whatsapp: string };

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  if (!UUID.test(params.id)) return error("No existe ese envío.", 404);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return error("Tu sesión terminó. Vuelve a entrar.", 401);
  let accion: unknown;
  let crudo: unknown;
  try {
    ({ accion, texto: crudo } = (await req.json()) as { accion?: unknown; texto?: unknown });
  } catch {
    return error("No entendí qué hacer.", 400);
  }
  if (accion !== "aprobar" && accion !== "descartar") return error("No entendí qué hacer.", 400);
  // El texto editado: lo escribe el dueño; sin caracteres de control y del largo que acepta la tabla
  let texto: string | null = null;
  if (accion === "aprobar" && crudo !== undefined && crudo !== null) {
    if (typeof crudo !== "string") return error("No entendí el mensaje.", 400);
    texto = crudo.slice(0, 2000).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
    if (!texto) return error("El mensaje está vacío.", 400);
    if (texto.length > 1000) return error("El mensaje es muy largo: hasta 1,000 caracteres.", 400);
  }

  const { data: envio } = await supabase.from("envios").select("id, estado, destinatarios, mensaje, archivo_id").eq("id", params.id).eq("owner_id", user.id).maybeSingle();
  if (!envio) return error("No existe ese envío.", 404);
  if (envio.estado !== "por_aprobar") return error("Ese envío ya se resolvió.", 409);
  const ahora = new Date().toISOString();

  // Se "toma" el envío solo si sigue por aprobar: dos clics seguidos no lo mandan dos veces
  const { data: tomado } = await supabase
    .from("envios")
    .update({ estado: accion === "descartar" ? "descartado" : "aprobado", resuelto_en: ahora, ...(texto ? { mensaje: texto } : {}) })
    .eq("id", envio.id)
    .eq("owner_id", user.id)
    .eq("estado", "por_aprobar")
    .select("id")
    .maybeSingle();
  if (!tomado) return error("Ese envío ya se resolvió.", 409);
  if (accion === "descartar") return NextResponse.json({ estado: "descartado", mensaje: "Descartado: no se mandó nada." });

  // Sin WhatsApp conectado: queda aprobado y guardado, sin fingir que salió
  if (!whatsappListo()) return NextResponse.json({ estado: "aprobado", mensaje: "Aprobado. Se manda en cuanto WhatsApp quede conectado." });

  const { estado, fallas, total } = await mandarEnvio(supabase, user.id, {
    id: envio.id as string,
    destinatarios: envio.destinatarios as Destinatario[],
    mensaje: texto ?? (envio.mensaje as string),
    archivo_id: (envio.archivo_id as string | null) ?? null,
  });
  if (estado === "error") return NextResponse.json({ estado, mensaje: `No se pudo mandar: ${fallas[0]}` }, { status: 502 });
  return NextResponse.json({ estado, mensaje: fallas.length ? `Se mandó, pero falló con ${fallas.length}: ${fallas.join(" · ")}` : `Se mandó a ${total} ${total === 1 ? "persona" : "personas"}.` });
}
