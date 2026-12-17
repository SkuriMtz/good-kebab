"use client";

import type { AccionPendiente, CorreoPendiente, EnvioPendiente, WhatsappPendiente } from "@/lib/pendientes";
import { APP_POR_ID } from "@/lib/conexiones/catalogo";
import type { IdApp } from "@/lib/nucleo-tipos";
import { accionValida, normalizar, sumarDias } from "@/lib/estadisticas";
import { useRouter } from "next/navigation";
import { esIdAgente } from "@/lib/agentes";
import { tipoDeCategoria } from "@/lib/bandeja";
import { planMinimo } from "@/lib/planes";
import { Icono } from "@/components/base/Iconos";
import { Enlace, Pildoras, TituloSeccion, Vacio, claseBoton } from "./Piezas";
import { ListaCitas, Seccion, type FilaCitaDatos } from "./Secciones";
import { cuantas, enFecha, formatoDiaCorto, formatoDiaLargo, formatoMes, formatoSemanaDia, lunesDe, mayuscula, sinPunto } from "./agenda-formato";
import type { DatosAgenda, EstadoCitaAgenda } from "@/lib/agenda";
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
    return "Se cortó tu conexión y no sé si alcanzó a llegar. Espera a que vuelva y revisa en Hecho antes de repetirlo.";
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

const ESTADOS_AGENDA = [
  { id: "todas", etiqueta: "Todas" },
  { id: "por_confirmar", etiqueta: "Por confirmar" },
  { id: "confirmada", etiqueta: "Confirmadas" },
  { id: "cancelada", etiqueta: "Canceladas" },
] as const;
const FILA_ESTADO: Record<EstadoCitaAgenda, { texto: string; tono: FilaCitaDatos["tono"] }> = {
  por_confirmar: { texto: "Por confirmar", tono: "atencion" },
  confirmada: { texto: "Confirmó", tono: "exito" },
  cancelada: { texto: "Cancelada", tono: "neutro" },
};

/**
 * Agenda: las citas que Aura agendó por WhatsApp (src/lib/agenda.ts). Arriba
 * la semana (cada día con cuántas citas tiene), abajo el día elegido con sus
 * filtros y la lista; con ?de=, las citas de esa persona. Cada fila abre el
 * chat con el pedido listo para escribirle (su nombre es dato de fuera).
 * Sin WhatsApp conectado, lo dice y sugiere qué pedirle a Atendel.
 */
export function CitasReal({ conLola, conWhatsapp, datos, de, estado }: { conLola: boolean; conWhatsapp: boolean; datos: DatosAgenda | null; de?: string; estado?: string }) {
  const titulo = <TituloSeccion titulo="Agenda" texto={de ? `Las citas de ${de} que agendó Aura.` : "Lo que Aura agenda, confirma y recuerda por WhatsApp."} />;
  const quitarFiltro = de ? (
    <div className="pc-filtros">
      <Enlace href="/panel?vista=citas" className="pc-pildora pc-pildora--quitar" aria-label={`Quitar el filtro: ${de}`}>
        Cliente: {de}
        <Icono nombre="cerrar" tam={14} />
      </Enlace>
    </div>
  ) : null;
  const sinCitas = !datos || (!datos.citas.length && datos.semana.every((s) => !s.citas));

  // Sin WhatsApp (o sin Aura en su plan) y sin nada que mostrar: qué hacer mientras
  if (sinCitas && (!conWhatsapp || !conLola)) {
    return (
      <Seccion>
        {titulo}
        {quitarFiltro}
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
      </Seccion>
    );
  }
  if (!datos) {
    return (
      <Seccion>
        {titulo}
        <Vacio icono="alerta" titulo="No pude leer tu agenda" texto="Intenta de nuevo en un momento." />
      </Seccion>
    );
  }

  const { hoy, dia: elDia } = datos;
  const manana = sumarDias(hoy, 1);
  const activa = ESTADOS_AGENDA.find((e) => e.id === estado)?.id ?? "todas";
  const activas = datos.citas.filter((c) => c.estado !== "cancelada");
  const visibles = activa === "todas" ? activas : datos.citas.filter((c) => c.estado === activa);
  const filas: FilaCitaDatos[] = visibles.map((c) => {
    const fecha = formatoDiaLargo.format(enFecha(c.dia));
    const detalle = [c.servicio, de ? sinPunto(formatoDiaCorto.format(enFecha(c.dia))) : null, c.recordada && c.estado !== "cancelada" ? "recordatorio enviado" : null];
    return {
      id: c.id,
      hora: c.hora,
      cliente: c.cliente,
      servicio: detalle.filter(Boolean).join(" · "),
      estado: FILA_ESTADO[c.estado].texto,
      tono: FILA_ESTADO[c.estado].tono,
      href: enlacePide(`Escríbele por WhatsApp a ${c.cliente} sobre su cita del ${fecha} a las ${c.hora}.`, true),
    };
  });
  const nombreDia = elDia === hoy ? "Hoy" : elDia === manana ? "Mañana" : mayuscula(formatoDiaLargo.format(enFecha(elDia)));
  const fechaLarga = mayuscula(formatoDiaLargo.format(enFecha(elDia)));
  const porConfirmar = activas.filter((c) => c.estado === "por_confirmar").length;
  const canceladas = datos.citas.length - activas.length;
  const resumen = [cuantas(activas.length), porConfirmar ? `${porConfirmar} por confirmar` : null, canceladas ? `${canceladas} ${canceladas === 1 ? "cancelada" : "canceladas"}` : null].filter(Boolean).join(" · ");
  const conEstado = (e: string) => `/panel?vista=citas${de ? `&de=${encodeURIComponent(de)}` : `&dia=${elDia}`}${e === "todas" ? "" : `&estado=${e}`}`;
  const diaHref = (d: string) => `/panel?vista=citas&dia=${d}`;
  const lunes = datos.semana[0]?.dia ?? lunesDe(elDia);

  return (
    <Seccion>
      {titulo}
      {de ? null : (
        <section className="pc-semana" aria-label="La semana">
          <div className="pc-semana__cabeza">
            <p className="pc-semana__mes">{mayuscula(formatoMes.format(enFecha(elDia)))}</p>
            <span className="pc-dias" role="group" aria-label="Cambiar de semana">
              <Enlace href={diaHref(sumarDias(lunes, -7))} className="pc-icono" aria-label="Semana anterior">
                <Icono nombre="chevron-izquierda" tam={18} />
              </Enlace>
              {elDia !== hoy ? (
                <Enlace href={diaHref(hoy)} className="pc-semana__hoy">
                  Hoy
                </Enlace>
              ) : null}
              <Enlace href={diaHref(sumarDias(lunes, 7))} className="pc-icono" aria-label="Semana siguiente">
                <Icono nombre="chevron-derecha" tam={18} />
              </Enlace>
            </span>
          </div>
          <ol className="pc-semana__dias">
            {datos.semana.map(({ dia: d, citas: n }) => (
              <li key={d}>
                <Enlace
                  href={diaHref(d)}
                  className="pc-semana__dia"
                  aria-current={d === elDia ? "date" : undefined}
                  aria-label={`${mayuscula(formatoDiaLargo.format(enFecha(d)))}: ${n ? cuantas(n) : "sin citas"}`}
                  data-hoy={d === hoy ? "" : undefined}
                  data-pasado={d < hoy ? "" : undefined}
                >
                  <span className="pc-semana__nombre">{d === hoy ? "Hoy" : sinPunto(formatoSemanaDia.format(enFecha(d)))}</span>
                  <span className="pc-semana__numero cifras">{enFecha(d).getUTCDate()}</span>
                  <span className="pc-semana__cuenta">{n ? cuantas(n) : "—"}</span>
                </Enlace>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="pc-citas-dia">
        <div className="pc-citas-dia__texto">
          <h2 className="pc-citas-dia__titulo">{de ? `Citas de ${de}` : nombreDia}</h2>
          <p className="pc-citas-dia__resumen">{de ? resumen : `${nombreDia === fechaLarga ? "" : `${fechaLarga} · `}${resumen}`}</p>
        </div>
        <Pildoras etiqueta="Filtrar citas" activa={activa} opciones={ESTADOS_AGENDA.map((e) => ({ id: e.id, etiqueta: e.etiqueta, href: conEstado(e.id) }))} />
      </div>
      {quitarFiltro}

      {filas.length ? (
        <ListaCitas titulo={de ? `Citas de ${de}` : nombreDia} citas={filas} />
      ) : (
        <Vacio
          agente="lola"
          titulo={
            de
              ? "Sin citas con este filtro"
              : activa === "todas"
                ? `Sin citas ${nombreDia === "Hoy" || nombreDia === "Mañana" ? `para ${nombreDia.toLowerCase()}` : "este día"}`
                : "Nada con este filtro"
          }
          texto={de ? "Cuando Aura le agende una por WhatsApp, aparece aquí." : "Elige otro día de la semana. Lo que Aura agende por WhatsApp aparece aquí."}
        />
      )}
    </Seccion>
  );
}

