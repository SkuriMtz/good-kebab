import type { SupabaseClient } from "@supabase/supabase-js";

/** Lo obligatorio de cada cuenta que todavía no tiene: su teléfono, el tipo de negocio y aceptar los Términos. */
export type DatosFaltantes = { telefono: boolean; tipo: boolean; acepta: boolean };

/**
 * Qué datos obligatorios le faltan a la cuenta. Pasa cuando alguien entra con Google desde «Entrar»
 * sin haber creado cuenta: Google la crea sin teléfono ni tipo de negocio. El panel lo manda a
 * /completar hasta que los dé. Lee con la sesión (RLS: cada quien lo suyo). Si no se pudo leer,
 * no se bloquea (null): mejor dejar pasar que dejar a alguien fuera por una falla.
 */
export async function datosFaltantes(sesion: SupabaseClient, ownerId: string): Promise<DatosFaltantes | null> {
  const [dueno, negocio, acepto] = await Promise.all([
    sesion.from("perfil_dueno").select("telefono").eq("owner_id", ownerId).maybeSingle(),
    sesion.from("perfil_negocio").select("tipo").eq("owner_id", ownerId).maybeSingle(),
    sesion.from("consentimientos").select("documento").eq("owner_id", ownerId).eq("documento", "terminos").limit(1),
  ]);
  if (dueno.error || negocio.error || acepto.error) return null;
  const falta: DatosFaltantes = {
    telefono: !dueno.data?.telefono,
    tipo: !negocio.data?.tipo,
    acepta: !acepto.data?.length,
  };
  return falta.telefono || falta.tipo || falta.acepta ? falta : null;
}
