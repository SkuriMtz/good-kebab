import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mandarPorWhatsapp } from "./whatsapp";

type Destinatario = { nombre: string; whatsapp: string };

/**
 * Manda por WhatsApp un envío YA aprobado (por el dueño en su Bandeja, o
 * porque eligió «Mandar mensajes a tu gente: Lo hace solo») y deja su estado:
 * "enviado" si salió al menos a uno, "error" si no salió a nadie. Quien llama
 * ya marcó el envío como "aprobado" (así dos clics no lo mandan dos veces).
 */
export async function mandarEnvio(
  supabase: SupabaseClient,
  dueno: string,
  envio: { id: string; destinatarios: Destinatario[]; mensaje: string; archivo_id: string | null },
): Promise<{ estado: "enviado" | "error"; fallas: string[]; total: number }> {
  let documento: { enlace: string; nombre: string } | undefined;
  if (envio.archivo_id) {
    const { data: a } = await supabase.from("archivos").select("nombre, ruta").eq("id", envio.archivo_id).eq("owner_id", dueno).maybeSingle();
    if (a) {
      // Una dirección firmada que dura un día, para que WhatsApp la baje
      const { data: f } = await supabase.storage.from("archivos").createSignedUrl(a.ruta as string, 86_400);
      if (f) documento = { enlace: f.signedUrl, nombre: a.nombre as string };
    }
  }
  const destinatarios = envio.destinatarios.slice(0, 50);
  const fallas: string[] = [];
  for (const d of destinatarios) {
    const r = await mandarPorWhatsapp({ a: d.whatsapp, nombre: d.nombre, mensaje: envio.mensaje, documento });
    if (!r.ok) fallas.push(`${d.nombre}: ${r.error}`);
  }
  const estado = fallas.length === destinatarios.length ? "error" : "enviado";
  await supabase
    .from("envios")
    .update({ estado, resuelto_en: new Date().toISOString(), error: fallas.length ? fallas.join(" · ").slice(0, 500) : null })
    .eq("id", envio.id)
    .eq("owner_id", dueno);
  return { estado, fallas, total: destinatarios.length };
}
