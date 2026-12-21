import type { Metadata } from "next";
import { FormularioAcceso } from "@/components/acceso/FormularioAcceso";
import { t } from "@/i18n";
import { idiomaServidor } from "@/i18n/servidor";
import { metadatosDe } from "@/lib/seo";
import { leerCuadro } from "@/lib/acceso-formulario";

export async function generateMetadata(): Promise<Metadata> {
  const idioma = await idiomaServidor();
  return metadatosDe(idioma, t(idioma).meta.crear);
}

export default async function CrearCuentaPage(props: { searchParams: Promise<{ cuadro?: string }> }) {
  const searchParams = await props.searchParams;
  return <FormularioAcceso modo="crear" cuadro={leerCuadro(searchParams?.cuadro)} />;
}
