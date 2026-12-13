import "server-only";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { configPipedream, ErrorPipedream } from "@/lib/pipedream";

/** Lo común de /api/pipedream/*: la sesión (nada se confía al navegador) y que «Más apps» esté configurado. */
export async function sesionPipedream() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { fallo: NextResponse.json({ error: "Tu sesión terminó. Vuelve a entrar." }, { status: 401 }) } as const;
  if (!configPipedream()) return { fallo: NextResponse.json({ error: "«Más apps» todavía no está lista. Muy pronto." }, { status: 503 }) } as const;
  return { supabase, user } as const;
}

/** El error para la persona (el detalle técnico, solo al registro). */
export function errorPipedream(e: unknown, que: string) {
  console.error(`Más apps: ${que}:`, e instanceof ErrorPipedream ? `${e.status} ${e.message}` : e instanceof Error ? e.message : "error");
  const msj = e instanceof ErrorPipedream ? e.message : "No se pudo. Intenta de nuevo en un momento.";
  return NextResponse.json({ error: msj }, { status: e instanceof ErrorPipedream && e.status === 429 ? 429 : 502 });
}
