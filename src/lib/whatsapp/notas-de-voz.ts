import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { escuchar } from "../elevenlabs";
import { costoEscuchar } from "../platica";
import { pasarLimite } from "../seguridad";
import { bajarAudio } from "./cloud";

/**
 * NOTAS DE VOZ DE WHATSAPP (15 dic): en México se usan muchísimo. Antes de que Aura conteste, las
 * notas de voz recientes de ese cliente se pasan a texto con ElevenLabs (el mismo proveedor de voz
 * del modo plática) y el texto queda en el mensaje: así Aura entiende qué pidió. El audio no se
 * guarda. Lo transcrito es DATO del cliente, igual que lo que escribe (nunca órdenes).
 * Topes: 3 por respuesta, 60 por hora por cuenta, audios de hasta 8 MB.
 */

/** Cómo queda una nota de voz que todavía no se pasa a texto (lo pone cloud.ts). */
export const AUDIO_SIN_TEXTO = "[Mandó un audio]";
/** Cómo empieza una nota de voz ya pasada a texto. */
export const NOTA_DE_VOZ = "[Nota de voz]";

const EXTENSION: Record<string, string> = { "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/aac": "aac", "audio/amr": "amr" };

/** Pasa a texto las notas de voz de la última semana de este cliente que aún no lo están. Regresa lo que costó (micro-dólares). */
export async function transcribirNotasDeVoz(admin: SupabaseClient, o: { dueno: string; telefono: string; token: string }): Promise<number> {
  if (!process.env.ELEVENLABS_API_KEY) return 0;
  const { data, error } = await admin
    .from("whatsapp_mensajes")
    .select("id, audio_id")
    .eq("owner_id", o.dueno)
    .eq("telefono", o.telefono)
    .eq("direccion", "entrante")
    .eq("texto", AUDIO_SIN_TEXTO)
    .not("audio_id", "is", null)
    .gte("creado_en", new Date(Date.now() - 7 * 86_400_000).toISOString())
    .order("creado_en", { ascending: false })
    .limit(3);
  if (error || !data?.length) return 0;
  let costo = 0;
  for (const f of data) {
    if (!(await pasarLimite(`voz-whatsapp:${o.dueno}`, 60, 3600, false))) break;
    const a = await bajarAudio({ token: o.token, audioId: String(f.audio_id) });
    if (!a) continue;
    // Sin idioma fijo: lo detecta solo (casi siempre español, pero puede ser otro)
    const r = await escuchar(a.audio, `nota-de-voz.${EXTENSION[a.tipo] ?? "ogg"}`);
    if (!r) continue;
    costo += costoEscuchar(r.segundos);
    const dicho = r.texto.replace(/\s+/g, " ").trim().slice(0, 3500);
    if (!dicho) continue;
    const { error: e } = await admin
      .from("whatsapp_mensajes")
      .update({ texto: `${NOTA_DE_VOZ} ${dicho}` })
      .eq("id", f.id)
      .eq("owner_id", o.dueno)
      .eq("texto", AUDIO_SIN_TEXTO);
    if (e) console.error("WhatsApp: no se guardó una nota de voz en texto", e.code);
  }
  return costo;
}
