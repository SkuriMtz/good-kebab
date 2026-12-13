import type { Metadata } from "next";

/*
 * El sitio de Atendel para quien ya tiene cuenta: en «/» su navegador va directo a su Atendel
 * (o a entrar), como GitHub o Notion (src/middleware.ts). Es el mismo inicio; para Google, la
 * página es «/» (esta no se indexa).
 */
export { default, viewport } from "../page";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  robots: { index: false, follow: true },
};
