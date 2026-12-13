import "server-only";
import { clienteServicio } from "../supabase/servicio";

/**
 * LOS GOOGLE FORMS QUE ATENDEL VIGILA (migración 0052): los que el dueño le pasó con su link
 * («avísame cuando alguien llene este formulario») y los que Atendel creó. Cada 10 minutos el
 * trabajo por su cuenta lee sus respuestas nuevas y te avisa (src/lib/movimientos/eventos.ts).
 * Google no deja ver la lista de tus formularios sin un permiso amplio de Drive: por eso se vigilan
 * los que conoce. Solo el servidor (cliente de servicio, siempre por owner_id).
 */

export const MAX_VIGILADOS = 20;
export const ID_FORM = /^[A-Za-z0-9_-]{20,100}$/;

export type Vigilado = { form_id: string; titulo: string };

/** Empieza a vigilar un formulario. Regresa un error para la persona, o null. */
export async function vigilarFormulario(dueno: string, formId: string, titulo: string): Promise<string | null> {
  const admin = clienteServicio();
  if (!admin || !ID_FORM.test(formId)) return "No pude guardar ese formulario.";
  const { count } = await admin.from("formularios_vigilados").select("form_id", { count: "exact", head: true }).eq("owner_id", dueno);
  const { data: ya } = await admin.from("formularios_vigilados").select("form_id").eq("owner_id", dueno).eq("form_id", formId).maybeSingle();
  if (!ya && (count ?? 0) >= MAX_VIGILADOS) return `Ya vigilo ${MAX_VIGILADOS} formularios: dime cuál dejo de vigilar.`;
  const { error } = await admin.from("formularios_vigilados").upsert({ owner_id: dueno, form_id: formId, titulo: titulo.slice(0, 200) }, { onConflict: "owner_id,form_id" });
  if (error) {
    console.error("Formularios: no se pudo vigilar:", error.code, error.message);
    return "No pude guardar ese formulario.";
  }
  return null;
}

export async function dejarDeVigilar(dueno: string, formId: string): Promise<boolean> {
  const admin = clienteServicio();
  if (!admin) return false;
  const { error } = await admin.from("formularios_vigilados").delete().eq("owner_id", dueno).eq("form_id", formId);
  return !error;
}

export async function formulariosVigilados(dueno: string): Promise<Vigilado[]> {
  const admin = clienteServicio();
  if (!admin) return [];
  const { data } = await admin.from("formularios_vigilados").select("form_id, titulo").eq("owner_id", dueno).order("creado_en", { ascending: false }).limit(MAX_VIGILADOS);
  return (data ?? []).filter((x) => ID_FORM.test(String(x.form_id))).map((x) => ({ form_id: String(x.form_id), titulo: String(x.titulo ?? "") }));
}
