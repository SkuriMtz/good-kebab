import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormularioCompletar } from "@/components/acceso/FormularioCompletar";
import { datosFaltantes } from "@/lib/datos-faltantes";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Completa tus datos", robots: { index: false, follow: false } };

/**
 * Completar los datos obligatorios que le faltan a la cuenta (teléfono, tipo de negocio y aceptar
 * los Términos): pasa cuando alguien entra con Google sin haber creado cuenta antes. El panel
 * manda aquí hasta que los dé; si no falta nada, va directo al panel.
 */
export default async function CompletarPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const falta = await datosFaltantes(supabase, user.id);
  if (!falta) redirect("/panel");
  return <FormularioCompletar falta={falta} />;
}
