import type { Metadata } from "next";
import { FormularioAcceso } from "@/components/acceso/FormularioAcceso";
import { t } from "@/i18n";
import { idiomaServidor } from "@/i18n/servidor";
import { metadatosDe } from "@/lib/seo";
import { leerCuadro } from "@/lib/acceso-formulario";

export async function generateMetadata(): Promise<Metadata> {
  const idioma = await idiomaServidor();
  return metadatosDe(idioma, t(idioma).meta.entrar);
}

export default async function EntrarPage(props: { searchParams: Promise<{ error?: string; cuadro?: string }> }) {
  const searchParams = await props.searchParams;
  const error = searchParams?.error;
  return (
    <FormularioAcceso
      modo="entrar"
      errorInicial={error === "login"}
      errorAlta={error === "alias" || error === "limite" ? error : undefined}
      cuadro={leerCuadro(searchParams?.cuadro)}
    />
  );
}
