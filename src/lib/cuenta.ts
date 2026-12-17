import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { esIdAgente, type IdAgente } from "./agentes";
import { mesActual, planDe, type Plan } from "./planes";

export type Cuenta = {
  plan: Plan;
  /** Agentes que la persona eligió para su equipo. */
  elegidos: IdAgente[];
  /** Los agentes que trabajan para la persona: todos los de su plan. */
  activos: IdAgente[];
  usados: number;
  negocio: string;
};

/**
 * Lee el plan, el equipo y el uso del mes del usuario con sesión.
 * RLS garantiza que cada quien solo lee lo suyo.
 */
export async function cargarCuenta(supabase: SupabaseClient, userId: string): Promise<Cuenta> {
  const [sus, eleg, uso, neg] = await Promise.all([
    supabase.from("suscripciones").select("plan, pagado_hasta").eq("owner_id", userId).maybeSingle(),
    supabase.from("agentes_elegidos").select("agentes").eq("owner_id", userId).maybeSingle(),
    supabase.from("uso_mensual").select("mensajes").eq("owner_id", userId).eq("mes", mesActual()).maybeSingle(),
    supabase.from("negocios").select("nombre").eq("owner_id", userId).limit(1).maybeSingle(),
  ]);

  // Plan de paga vencido (no pagó, canceló o se le reembolsó): Free desde ya, aunque la base todavía
  // no lo baje (eso pasa cada 15 minutos, migración 0060)
  const plan = planDe(planVigente(sus.data));
  // Sin elección guardada: todo lo que su plan incluye
  const elegidos = eleg.data ? (eleg.data.agentes as unknown[]).filter(esIdAgente) : [...plan.agentes];
  // Atendel ve lo que pasa (o tú le pides algo) y reparte el trabajo: los 4 agentes trabajan siempre
  // (todos los planes los traen). Lo que se eligió antes ya no apaga a nadie.
  const activos = [...plan.agentes];

  return {
    plan,
    elegidos,
    activos,
    usados: uso.data?.mensajes ?? 0,
    negocio: neg.data?.nombre ?? "tu negocio",
  };
}

/** El plan que de verdad tiene: si el de paga ya venció (pagado_hasta en el pasado), Free. */
export function planVigente(s: { plan?: unknown; pagado_hasta?: unknown } | null | undefined, ahora = Date.now()): unknown {
  if (!s) return undefined;
  const hasta = typeof s.pagado_hasta === "string" ? Date.parse(s.pagado_hasta) : NaN;
  return Number.isFinite(hasta) && hasta < ahora ? "free" : s.plan;
}
