"use client";

import type { AccionPendiente, CorreoPendiente, EnvioPendiente, WhatsappPendiente } from "@/lib/pendientes";
import { APP_POR_ID } from "@/lib/conexiones/catalogo";
import type { IdApp } from "@/lib/nucleo-tipos";
import { accionValida, normalizar } from "@/lib/estadisticas";
import { useRouter } from "next/navigation";
import { esIdAgente } from "@/lib/agentes";
import { tipoDeCategoria } from "@/lib/bandeja";
import { planMinimo } from "@/lib/planes";
import { Icono } from "@/components/base/Iconos";
import { Enlace, Pildoras, TituloSeccion, Vacio, claseBoton } from "./Piezas";
import { Seccion } from "./Secciones";
import { enlacePide } from "@/lib/datos-fuera";
import { EncabezadoBandeja, ListaAprobar, type ItemAprobar } from "./Bandeja";
import { nombreRemitente } from "./remitente";

/* =====================================================================
   Las secciones de /panel con los datos reales de la cuenta. Nada
   inventado: lo que todavía no existe se dice con su estado vacío.
   ===================================================================== */

const fecha = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" });

/* ---------- Bandeja › Para aprobar ---------- */

/** POST a la API de la Bandeja (sigue aunque cierres la pestaña). Regresa un error para personas o null. */
async function resolver(url: string, cuerpo: Record<string, unknown>): Promise<string | null> {
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo), keepalive: true });
    if (r.ok) return null;
    const j = (await r.json().catch(() => null)) as { mensaje?: string; error?: string; permiso?: { enlace?: string } } | null;
    // Falta tu permiso en esa app (se da una sola vez): te lleva directo a darlo; luego lo apruebas otra vez
    const enlace = j?.permiso?.enlace;
    if (enlace && /^\/panel\?conectar=[a-z_]{2,40}&permiso=escribir$/.test(enlace)) {
      window.location.assign(enlace);
      return "Te llevo a darle el permiso. Cuando regreses, apruébalo otra vez.";
    }
    return j?.error ?? j?.mensaje ?? "No se pudo. Intenta de nuevo.";
  } catch {
    return "Sin conexión: no se hizo nada.";
  }
}

export function PendientesReal({
  correos,
  envios = [],
  whatsapp = [],
  acciones = [],
  totalCorreos,
  whatsappListo,
  de,
  accion,
}: {
  correos: CorreoPendiente[];
  /** Lo que un agente dejó listo para mandar por WhatsApp (solo sale con tu visto bueno). */
  envios?: EnvioPendiente[];
  /** Mensajes de clientes por WhatsApp que esperan tu decisión. */
  whatsapp?: WhatsappPendiente[];
  /** Lo que Atendel dejó listo para hacer en tus apps y requiere tu aprobación. */
  acciones?: AccionPendiente[];
  totalCorreos: number | null;
  /** WhatsApp ya conectado: si no, los envíos salen con «Muy pronto» y se guardan aprobados. */
  whatsappListo: boolean;
  de?: string;
  accion?: string;
}) {
  const router = useRouter();
  // La acción se compara como la agrupa Cómo va: normalizar(accionValida(…)) en los dos lados
  const clave = (t: string | null | undefined) => normalizar(accionValida(t) ?? "");
  const buscada = accion ? clave(accion) : "";
  const filtrado = Boolean(de || accion);
  const visibles = correos.filter((c) => (!de || nombreRemitente(c.remitente) === de) && (!accion || clave(c.accion_sugerida) === buscada));

  const items: ItemAprobar[] = [
    ...(filtrado
      ? []
      : acciones.map((a): ItemAprobar => {
          const app = APP_POR_ID[a.app as IdApp];
          return {
            id: `a-${a.id}`,
            agente: app?.agentes[0],
            titulo: a.resumen,
            tipo: `${tipoDeCategoria(app?.categoria)} · ${app?.nombre ?? "tu app"}`,
            en: a.creado_en,
            hace: fecha.format(new Date(a.creado_en)),
            // Lo que sale completo (el resumen lo corta): lo ves todo antes de aprobar
            texto: a.texto || undefined,
            nota: a.motivo ? `Te pregunto porque ${a.motivo}.` : undefined,
            aprobar: () => resolver(`/api/acciones/${a.id}`, { accion: "aprobar" }),
            descartar: () => resolver(`/api/acciones/${a.id}`, { accion: "descartar" }),
          };
        })),
    ...(filtrado
      ? []
      : whatsapp.map(
          (w): ItemAprobar => ({
            id: `w-${w.id}`,
            agente: "lola",
            titulo: `Respuesta a ${w.nombre || `+${w.telefono}`}`,
            tipo: "Mensaje · WhatsApp Business",
            en: w.creado_en,
            hace: fecha.format(new Date(w.creado_en)),
            texto: w.vencido ? undefined : (w.borrador ?? undefined),
            original: { de: w.nombre || `+${w.telefono}`, texto: w.texto, etiqueta: "Ver el mensaje que llegó" },
            nota: w.vencido ? "Pasaron más de 24 horas: WhatsApp ya no deja contestarle libre desde aquí." : (w.motivo ?? undefined),
            editable: !w.vencido,
            requiereTexto: true,
            aprobar: w.vencido ? undefined : (t) => resolver(`/api/whatsapp/${w.id}`, { accion: "mandar", texto: t ?? w.borrador ?? "" }),
            descartar: () => resolver(`/api/whatsapp/${w.id}`, { accion: "descartar" }),
            etiquetaDescartar: w.vencido ? "Quitar de la lista" : undefined,
          }),
        )),
    ...(filtrado
      ? []
      : envios.map((e): ItemAprobar => {
          const nombres = e.destinatarios.map((d) => d.nombre).filter(Boolean);
          const a = nombres.length ? `A ${nombres.length > 3 ? `${nombres.slice(0, 3).join(", ")} y ${nombres.length - 3} más` : nombres.join(", ")}` : null;
          return {
            id: `e-${e.id}`,
            agente: esIdAgente(e.agente) ? e.agente : undefined,
            titulo: e.archivo ? `Mandar «${e.archivo}» por WhatsApp` : "Mandar un mensaje por WhatsApp",
            tipo: ["Mensaje · WhatsApp Business", a].filter(Boolean).join(" · "),
            en: e.creado_en,
            hace: fecha.format(new Date(e.creado_en)),
            texto: e.mensaje,
            pronto: !whatsappListo,
            nota: whatsappListo ? "Al aprobar: se le manda a cada quien por WhatsApp." : "Al aprobar queda guardado y sale en cuanto WhatsApp quede conectado.",
            editable: true,
            aprobar: (t) => resolver(`/api/envios/${e.id}`, { accion: "aprobar", ...(t ? { texto: t } : {}) }),
            descartar: () => resolver(`/api/envios/${e.id}`, { accion: "descartar" }),
          };
        })),
    // Correos que piden algo y todavía no traen una respuesta lista: se abren en Correo o se le pide la respuesta a Altair
    ...visibles.map((c): ItemAprobar => {
      const quien = nombreRemitente(c.remitente);
      return {
        id: `c-${c.id}`,
        agente: "clara",
        titulo: c.asunto || "(sin asunto)",
        tipo: `Correo · De ${quien}`,
        en: c.creado_en,
        hace: fecha.format(new Date(c.creado_en)),
        texto: c.accion_sugerida,
        otros: (
          <>
            <Enlace href={`/panel?vista=correo&de=${encodeURIComponent(quien)}#historial`} className={claseBoton("borde", true)}>
              Ver en Correo
            </Enlace>
            <Enlace href={enlacePide(`Escríbeme una respuesta para el correo de ${quien} («${c.asunto ?? "sin asunto"}»): ${c.accion_sugerida}`, true)} className={claseBoton("principal", true)}>
              Pedirle una respuesta a Altair
            </Enlace>
          </>
        ),
      };
    }),
  ];

  return (
    <Seccion>
      <EncabezadoBandeja base="/panel?vista=pendientes" activa="aprobar" />
      {totalCorreos === null ? <p className="pc-nota">No se pudieron leer los correos pendientes. Intenta de nuevo en un momento.</p> : null}
      <ListaAprobar
        items={items}
        alTerminar={() => router.refresh()}
        arriba={
          de || accion ? (
            <Enlace href="/panel?vista=pendientes" className="pc-pildora pc-pildora--quitar" aria-label={`Quitar el filtro: ${de ?? accion}`}>
              {de ? `De: ${de}` : `Acción: ${accion}`}
              <Icono nombre="cerrar" tam={14} />
            </Enlace>
          ) : null
        }
      />
    </Seccion>
  );
}

/* ---------- Citas ---------- */

export function CitasReal({ conLola, de, dia }: { conLola: boolean; de?: string; dia?: string }) {
  return (
    <Seccion>
      <TituloSeccion titulo="Agenda" texto="La agenda que lleva Aura: lo que confirma, cambia y recuerda por WhatsApp." />
      {de || dia ? (
        <div className="pc-filtros">
          <Enlace href="/panel?vista=citas" className="pc-pildora pc-pildora--quitar" aria-label={`Quitar el filtro: ${de ?? dia}`}>
            {de ? `Cliente: ${de}` : `Día: ${dia}`}
            <Icono nombre="cerrar" tam={14} />
          </Enlace>
        </div>
      ) : null}
      <Vacio
        agente="lola"
        titulo="Todavía no hay citas"
        texto="Tus citas aparecen aquí cuando conectes WhatsApp. Mientras, pídele a Atendel en el chat los mensajes para confirmar o reagendar."
        accion={
          conLola ? (
            <Enlace href={`/panel?pide=${encodeURIComponent("Escribe un mensaje para confirmar las citas de mañana, corto y amable.")}`} className={claseBoton("principal", true)}>
              Pedírselo a Atendel
            </Enlace>
          ) : (
            <Enlace href="/precios" className={claseBoton("borde", true)}>
              Aura llega con {planMinimo("lola").nombre}
            </Enlace>
          )
        }
      />
      <p className="pc-nota">
        ¿Quieres ver cómo se ve con citas? <Enlace href="/pruebalo?vista=citas" className="pc-enlace">Míralo con datos de ejemplo</Enlace>.
      </p>
    </Seccion>
  );
}

