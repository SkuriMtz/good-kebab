import { NextResponse } from "next/server";
import { citar } from "@/lib/avisos";
import { limpiarCorto, notificar } from "@/lib/notificar";
import { FORMA_CLAVE, MAX_CUERPO, guardarAviso, huellaClave, leerAviso } from "@/lib/puentes-entrada";
import { hashIp, ipDe, pasarLimite } from "@/lib/seguridad";
import { clienteServicio } from "@/lib/supabase/servicio";

/**
 * POST /api/puentes/entrada/<clave>: aquí tus automatizaciones (Zapier, Make, n8n…) le avisan
 * algo a Atendel. Sin sesión: la clave secreta ES el permiso (en la base solo está su huella).
 * Lo que llega son DATOS de fuera: se guarda recortado y limpio, y se te avisa. Nada se hace
 * solo por un aviso.
 */

export const dynamic = "force-dynamic";
export const maxDuration = 15;

const nada = () => NextResponse.json({ error: "No existe." }, { status: 404 });

export async function POST(req: Request, { params }: { params: Promise<{ clave: string }> }) {
  const { clave } = await params;
  if (!FORMA_CLAVE.test(clave)) return nada();
  const huella = huellaClave(clave);
  // Topes: por dirección y por IP (en huella), antes de tocar la base
  if (!(await pasarLimite(`puente_ip:${hashIp(ipDe(req))}`, 300, 3600, false))) return NextResponse.json({ error: "Demasiados avisos. Intenta más tarde." }, { status: 429 });
  const admin = clienteServicio();
  if (!admin) return NextResponse.json({ error: "Intenta de nuevo en un momento." }, { status: 503 });
  const { data: fila } = await admin.from("puentes_entrada").select("owner_id").eq("clave_hash", huella).maybeSingle();
  if (!fila?.owner_id) return nada();
  // Solo mientras «Zapier, Make o n8n» siga conectada (al desconectarla también se borra la dirección)
  const { data: conexion } = await admin.from("conexiones").select("estado").eq("owner_id", fila.owner_id).eq("proveedor", "puentes").maybeSingle();
  if (!conexion) return nada();
  if (!(await pasarLimite(`puente_entrada:${huella.slice(0, 32)}`, 120, 3600, false))) return NextResponse.json({ error: "Demasiados avisos. Intenta más tarde." }, { status: 429 });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_CUERPO) return NextResponse.json({ error: "El aviso es muy grande." }, { status: 413 });
  const cuerpo = (await req.text().catch(() => "")).slice(0, MAX_CUERPO);
  const aviso = leerAviso(cuerpo, req.headers.get("content-type") ?? "");
  if (!aviso) return NextResponse.json({ error: "No entendí el aviso: mándalo como JSON (por ejemplo, con «titulo» y «mensaje»)." }, { status: 400 });
  const dueno = String(fila.owner_id);
  if (!(await guardarAviso(admin, dueno, aviso))) return NextResponse.json({ error: "Intenta de nuevo en un momento." }, { status: 500 });
  await notificar(admin, dueno, {
    tipo: "puente_aviso",
    agente: "iris",
    chat: `Te avisó tu automatización: «${citar(aviso.titulo, 200)}»${aviso.texto ? `\n\n${citar(aviso.texto, 800)}` : ""}`,
    corto: `Te avisó tu automatización: ${limpiarCorto(aviso.titulo, 160)}`,
  }).catch(() => null);
  return NextResponse.json({ ok: true }, { status: 202 });
}
