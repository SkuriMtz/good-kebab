"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { VistaNegocio } from "@/components/dashboard/estadisticas-negocio/VistaNegocio";
import { datosNegocioEjemplo } from "@/components/dashboard/estadisticas-negocio/ejemplo";
import { AGENTES_INFO, esIdAgente, type IdAgente } from "@/lib/agentes";
import { DEMO_APROBACIONES, DEMO_NEGOCIO, DEMO_USUARIA } from "@/lib/demo-dashboard";
import { AJUSTES_INICIALES } from "@/lib/ajustes";
import { EQUIPO_DEMO, PERFIL_DEMO } from "@/lib/demo-negocio";

import { periodoDe, type Periodo } from "@/lib/estadisticas";
import { resumirNegocio } from "@/lib/resumen-negocio";
import { responderConReglas, type RespuestaGrafica } from "@/lib/pregunta-grafica";
import { PLAN_POR_ID } from "@/lib/planes";
import { conTransicion, rutaPintada } from "@/lib/transiciones";
import { ActividadDemo } from "./Actividad";
import { Hecho } from "./Hecho";
import { Oficina, type ItemOficina } from "./Oficina";
import { oficinaDeEjemplo, revisionDeEjemplo } from "./oficina-demo";
import { RevisionDiaria } from "./RevisionDiaria";
import { TareasVista, tareasDeEjemplo } from "./Tareas";
import { Hoy, haceTexto } from "./Hoy";
import { cuandoEnPalabras } from "@/lib/tareas-tiempo";
import { EncabezadoBandeja } from "./Bandeja";
import { hechoDeEjemplo } from "@/lib/hecho";
import { TableroInicio, type DatosTablero, type GraficaTablero, type IdPeriodoTablero } from "./tablero/TableroInicio";
import { Armazon, type ChatMenu, type ElementoCuenta, type IdSeccion, type ResultadoBusqueda } from "./Armazon";
import { ConversacionDemo, EVENTO_PENDIENTE_DEMO, InicioDemo, useGuion, type ConvGuion } from "./ChatGuion";
import { useOrganizacionChats, type AccionesChats } from "./MenuChats";
import { limpiarOrganizacion, organizar, type OrganizacionChats } from "@/lib/organizacion-chats";
import { nombresDe } from "./Mensajes";
import { PanelInfo, type TabInfo } from "./PanelInfo";
import { ContextoNavegar, Enlace } from "./Piezas";
import { Seccion } from "./Secciones";
import { AgentesDemo, CitasDemo, CorreoDemo, PendientesDemo, tableroInicial, type CitaDemo } from "./SeccionesDemo";
import { PEDIDOS, esArea } from "./pedidos";
import { fuenteDemo } from "./negocio/demo";
import { ContextoNegocio } from "./negocio/fuente";
import { TuNegocio } from "./negocio/TuNegocio";
import { TuEquipo, escritoriosDe, type FichaEmpleado } from "./TuEquipo";
import { pestanaDe } from "./negocio/pestanas";
import { usoDeEjemplo } from "@/lib/uso-estado";
import { tableroDeEjemplo } from "@/lib/tablero-demo";
import { BannerImportante } from "./tablero/Tablero";

/* =====================================================================
   /pruebalo: el mismo panel con DATOS DE EJEMPLO de un negocio inventado
   (Estudio Luna, Ana). Todo vive en el navegador: cada enlace cambia la
   dirección sin ir al servidor (?vista=…, ?con=…, ?area=…), así atrás y
   recargar funcionan, y cada cambio de sección usa el cruce corto de
   ANIMACIONES.md (punto 1). El chat es el guion local de ChatDemo: aquí
   no se llama a la IA.
   ===================================================================== */

const VISTAS = ["tablero", "agentes", "equipo", "oficina", "tareas", "pendientes", "hecho", "citas", "negocio", "estadisticas", "actividad", "correo", "ajustes"];
const PLAN = PLAN_POR_ID[DEMO_NEGOCIO.plan];
/** El uso de ejemplo de Estudio Luna (sesión al 18 %, semana al 43 %). */
const USO_DEMO = usoDeEjemplo(PLAN.limite);

function claveDe(url: URL) {
  const v = url.searchParams.get("vista");
  if (v && VISTAS.includes(v)) return `/pruebalo?${v}`;
  return url.searchParams.get("con") ? "/pruebalo?chat" : "/pruebalo?inicio";
}

/**
 * «Tu equipo» de ejemplo: lo de hoy de Hecho, lo que espera tu OK en
 * Pendientes y Rigel trabajando ahorita (para ver cómo se ve).
 */
function equipoDeEjemplo(ahora: number, espera: { id: string; agente?: IdAgente; titulo: string }[]): FichaEmpleado[] {
  const hoy = hechoDeEjemplo(ahora).filter((h) => ahora - Date.parse(h.en) < 20 * 3_600_000);
  const trabajando: Partial<Record<IdAgente, string>> = { victor: "Pidiendo reseñas a las clientas de hoy" };
  return AGENTES_INFO.map(({ id }) => {
    const listos = hoy.filter((h) => h.agente === id).map((h) => ({ id: h.id, titulo: h.titulo, hora: h.en, estado: "listo" as const, href: "/pruebalo?vista=hecho" }));
    const esperan = espera.filter((e) => e.agente === id).map((e) => ({ id: `p-${e.id}`, titulo: e.titulo, hora: new Date(ahora).toISOString(), estado: "espera" as const, href: "/pruebalo?vista=pendientes" }));
    return { agente: id, trabajando: trabajando[id] ?? null, hoy: listos.length, ultimos: [...esperan, ...listos].slice(0, 3) };
  });
}

/** ¿Es un grupo con nombre? (empieza con "Creaste el grupo…"): va en Fijados. */
/** Cómo empieza acomodado el ejemplo: los dos grupos fijados y un grupo "Proveedores" con lo de Mira. */
const ORGANIZACION_DEMO: OrganizacionChats = { fijadas: ["recepcion", "cierre"], archivadas: [], grupos: [{ id: "g-proveedores", nombre: "Proveedores", chats: ["iris"] }] };
const CLAVE_ORGANIZACION = "atendel-pruebalo-organizacion";

/**
 * El tablero de la muestra con los datos de ejemplo de Estudio Luna (los mismos de Estadísticas,
 * Hecho, Tareas y el uso del plan de /pruebalo): nada inventado aparte, todo sale de ahí.
 */
function datosTableroInicio(ahora: number, saludo: string, porAprobar: number, porRevisar: number): DatosTablero {
  const zona = "America/Mexico_City";
  const fecha = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: zona }).format(new Date(ahora));
  const corto = new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", timeZone: "UTC" });
  const dia = new Intl.DateTimeFormat("es-MX", { day: "numeric", timeZone: "UTC" });
  const completa = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const grafica = (periodo: IdPeriodoTablero): GraficaTablero => {
    const d = datosNegocioEjemplo(periodo, new Date(ahora));
    const dias = d.serie?.dias ?? [];
    return {
      valores: d.serie?.actual ?? [],
      etiquetas: dias.map((x) => (periodo === "7d" ? corto : dia).format(new Date(`${x}T12:00:00Z`)).replace(".", "")),
      fechas: dias.map((x) => completa.format(new Date(`${x}T12:00:00Z`))),
      total: d.clientes.valor,
      antes: d.clientes.antes,
    };
  };
  const semana = datosNegocioEjemplo("7d", new Date(ahora));
  const hecho = hechoDeEjemplo(ahora).filter((h) => ahora - Date.parse(h.en) < 7 * 86_400_000);
  const ORDEN: IdAgente[] = ["lola", "clara", "victor", "iris"];
  const tareas = tareasDeEjemplo(ahora, zona).filter((t) => t.activa);
  const proxima = tareas.map((t) => t.proxima).filter((x): x is string => Boolean(x)).sort()[0];
  const uso = USO_DEMO.semana.limite ? USO_DEMO.semana.usado / USO_DEMO.semana.limite : 0;
  const n = (v: number | null) => (v === null ? null : v.toLocaleString("es-MX"));
  return {
    saludo,
    fecha,
    enBandeja: porAprobar + porRevisar,
    demo: true,
    graficas: { "7d": grafica("7d"), "30d": grafica("30d"), mes: grafica("mes") },
    porAgente: ORDEN.map((agente) => ({ agente, total: hecho.filter((h) => h.agente === agente).length })),
    hrefs: { bandeja: "/pruebalo?vista=pendientes", pedir: "/pruebalo", comoVa: "/pruebalo?vista=estadisticas", hecho: "/pruebalo?vista=pendientes&tab=hecho" },
    tarjetas: [
      { id: "aprobar", icono: "check-circulo", valor: n(porAprobar), etiqueta: "Para aprobar", detalle: "Esperan tu OK", href: "/pruebalo?vista=pendientes" },
      { id: "revisar", icono: "documento", valor: n(porRevisar), etiqueta: "Para revisar", detalle: "Archivos e informes", href: "/pruebalo?vista=pendientes&tab=revisar" },
      {
        id: "clientes",
        icono: "usuarios",
        valor: n(semana.clientes.valor),
        etiqueta: "Clientes",
        detalle: semana.clientes.nuevos !== null ? `7 días · ${semana.clientes.nuevos} nuevos` : "Últimos 7 días",
        comparar: semana.clientes,
        agente: "victor",
        href: "/pruebalo?vista=estadisticas",
      },
      {
        id: "citas",
        icono: "calendario",
        valor: n(semana.citas.agendadas.valor),
        etiqueta: "Citas agendadas",
        detalle: semana.citas.canceladas !== null ? `7 días · ${semana.citas.canceladas} canceladas` : "Últimos 7 días",
        comparar: semana.citas.agendadas,
        agente: "lola",
        href: "/pruebalo?vista=citas",
      },
      {
        id: "respuestas",
        icono: "mensaje",
        valor: n(semana.respuestas.valor),
        etiqueta: "Mensajes contestados",
        detalle: semana.respuestas.conversaciones !== null ? `7 días · ${semana.respuestas.conversaciones} conversaciones` : "Últimos 7 días",
        comparar: semana.respuestas,
        agente: "lola",
        href: "/pruebalo?vista=estadisticas",
      },
      {
        id: "correos",
        icono: "correo",
        valor: n(semana.correos.valor),
        etiqueta: "Correos resumidos",
        detalle: semana.correos.conAccion !== null ? `7 días · ${semana.correos.conAccion} pedían algo` : "Últimos 7 días",
        comparar: semana.correos,
        agente: "clara",
        href: "/pruebalo?vista=correo",
      },
      {
        id: "tareas",
        icono: "reloj",
        valor: n(tareas.length),
        etiqueta: "Tareas automáticas",
        detalle: proxima ? `La próxima: ${cuandoEnPalabras(proxima, zona)}` : "Ninguna programada",
        agente: "iris",
        href: "/pruebalo?vista=tareas",
      },
      {
        id: "uso",
        icono: "rayo",
        valor: `${Math.round(uso * 100)} %`,
        etiqueta: "Uso de tu plan",
        detalle: "Esta semana · se reinicia el lunes",
        barra: uso,
        href: "/pruebalo?vista=ajustes&seccion=uso",
      },
    ],
  };
}

export function PanelDemo({ saludo, ahora }: { saludo: string; /** La hora de la página (la misma en el servidor y aquí). */ ahora: number }) {
  const params = useSearchParams();
  const router = useRouter();
  const guion = useGuion();
  const [tablero, setTablero] = useState(() => tableroInicial(DEMO_APROBACIONES));
  // Lo que un agente deja en Pendientes desde el chat de ejemplo (un envío por aprobar)
  useEffect(() => {
    const llega = (e: Event) => {
      const p = (e as CustomEvent<{ id: string; agente: IdAgente; titulo: string; para: string; texto: string; nota: string }>).detail;
      if (!p) return;
      setTablero((t) => (t.some((i) => i.id === p.id) ? t : [{ ...p, columna: "revisar" as const, hace: "ahora", movible: true }, ...t]));
    };
    window.addEventListener(EVENTO_PENDIENTE_DEMO, llega);
    return () => window.removeEventListener(EVENTO_PENDIENTE_DEMO, llega);
  }, []);
  const [citasExtra, setCitasExtra] = useState<CitaDemo[]>([]);
  // La Oficina de ejemplo: aprobar o pedir cambios solo cambia lo que se ve
  const [oficina, setOficina] = useState<ItemOficina[]>(() => oficinaDeEjemplo(ahora));
  const porRevisarOficina = oficina.filter((i) => i.revision === "revisar").length;

  const vista = params.get("vista");
  const valida = vista && VISTAS.includes(vista) ? vista : null;
  const con = params.get("con");
  const conv = con ? guion.convs.find((c) => c.id === con) : undefined;
  const clave = valida ? `/pruebalo?${valida}` : con ? "/pruebalo?chat" : "/pruebalo?inicio";
  const texto = (k: string, max = 200) => params.get(k)?.slice(0, max) || undefined;

  // La vista nueva ya se pintó: la transición puede seguir
  useLayoutEffect(() => {
    rutaPintada(clave);
  }, [clave]);

  /** Navegar sin ir al servidor (Next sincroniza useSearchParams); lo de fuera de /pruebalo navega normal. */
  const navegar = useCallback(
    (href: string) => {
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname !== "/pruebalo") {
        router.push(href);
        return;
      }
      const desde = claveDe(new URL(window.location.href));
      const hacia = claveDe(url);
      const ir = () => {
        window.history.pushState(null, "", `${url.pathname}${url.search}${url.hash}`);
        if (desde !== hacia) window.scrollTo({ top: 0 });
      };
      if (desde !== hacia) conTransicion(desde, ir, hacia);
      else ir();
    },
    [router],
  );

  const porRevisar = tablero.filter((i) => i.columna === "revisar").length;
  const ordenados = [...guion.convs].sort((a, b) => b.orden - a.orden);
  const aMenu = (c: ConvGuion): ChatMenu => ({ id: c.id, titulo: c.titulo, href: `/pruebalo?con=${c.id}`, agentes: c.agentes });
  const chats = ordenados.map(aMenu);
  // Fijadas, archivadas y grupos del ejemplo: viven en la pestaña
  const [organizacion, organizarChats] = useOrganizacionChats(
    ORGANIZACION_DEMO,
    (o) => {
      try {
        window.sessionStorage.setItem(CLAVE_ORGANIZACION, JSON.stringify(o));
      } catch {
        /* sin almacenamiento: no se recuerda */
      }
    },
    () => {
      try {
        const g = window.sessionStorage.getItem(CLAVE_ORGANIZACION);
        return g ? limpiarOrganizacion(JSON.parse(g)) : null;
      } catch {
        return null;
      }
    },
  );
  const acciones: AccionesChats = {
    organizar: organizarChats,
    renombrar: async (id, titulo) => {
      guion.renombrar(id, titulo);
      return null;
    },
    eliminar: async (id) => {
      if (guion.convs.length <= 1) return "Deja al menos una conversación en el ejemplo.";
      guion.borrar(id);
      organizarChats((o) => organizar.olvidar(o, id));
      if (params.get("con") === id) navegar("/pruebalo");
      return null;
    },
  };

  // Pendientes, Hecho y Oficina cuelgan de «Hoy» (ya no están en el menú)
  const activa: IdSeccion =
    valida === "actividad" ? "estadisticas" : valida === "hecho" || valida === "oficina" ? "pendientes" : valida === "tablero" ? "inicio" : valida === "negocio" && params.get("tab") === "apps" ? "apps" : valida ? (valida as IdSeccion) : conv ? "chat" : "inicio";

  const cuenta: ElementoCuenta[] = [
    { id: "plan", etiqueta: "Mi plan y uso", detalle: PLAN.nombre, icono: "facturacion", href: "/pruebalo?vista=ajustes&seccion=uso" },
    { id: "planes", etiqueta: "Ver los planes", detalle: "Para cambiar de plan, escríbenos", icono: "estrella", href: "/precios" },
    { id: "crear", etiqueta: "Crear mi cuenta", icono: "perfil", href: "/entrar" },
    { id: "salir", etiqueta: "Salir de la demostración", icono: "cerrar-sesion", href: "/" },
  ];

  const indice: ResultadoBusqueda[] = useMemo(
    () => [
      { id: "s-inicio", grupo: "Secciones", titulo: "Oficina", detalle: "Lo que te necesita y lo que ya hice", icono: "documento", claves: "inicio nueva conversacion pedir escribir", href: "/pruebalo" },
      { id: "s-equipo", grupo: "Secciones", titulo: "Tu equipo", detalle: "Aura, Altair, Rigel y Mira: qué hace cada uno", icono: "usuarios", claves: "equipo empleados agentes aura altair rigel mira trabajando", href: "/pruebalo?vista=equipo" },
      { id: "s-tareas", grupo: "Secciones", titulo: "Tareas", detalle: "Lo que Atendel hace solo, a su hora", icono: "reloj", claves: "tareas automatizaciones programar cada semana mes recordatorio", href: "/pruebalo?vista=tareas" },
      { id: "s-pendientes", grupo: "Secciones", titulo: "Bandeja · Para aprobar", detalle: "Lo que espera tu OK", icono: "bandeja", claves: "necesita tu ok aprobar pendientes visto bueno", href: "/pruebalo?vista=pendientes" },
      { id: "s-oficina", grupo: "Secciones", titulo: "Bandeja · Para revisar", detalle: "La revisión del día, archivos e informes", icono: "documento", claves: "oficina archivos excel presentacion informe reporte revisar", href: "/pruebalo?vista=pendientes&tab=revisar" },
      { id: "s-hecho", grupo: "Secciones", titulo: "Bandeja · Hecho", detalle: "Lo que Atendel ya terminó", icono: "check-doble", href: "/pruebalo?vista=pendientes&tab=hecho", claves: "terminado listo historial tareas trabajos excel" },
      { id: "s-citas", grupo: "Secciones", titulo: "Citas", detalle: "La agenda de mañana", icono: "calendario", href: "/pruebalo?vista=citas" },
      { id: "s-negocio", grupo: "Secciones", titulo: "Tu negocio", detalle: "Perfil, documentos y apps de Estudio Luna", icono: "negocio", claves: "perfil documentos apps gmail calendar drive conectar subir", href: "/pruebalo?vista=negocio" },
      { id: "s-estadisticas", grupo: "Secciones", titulo: "Estadísticas", detalle: "Cómo va Estudio Luna", icono: "grafica", href: "/pruebalo?vista=estadisticas" },
      { id: "s-correo", grupo: "Secciones", titulo: "Correo", detalle: "Lo que se leyó hoy", icono: "correo", href: "/pruebalo?vista=correo" },
      { id: "s-actividad", grupo: "Secciones", titulo: "Actividad", detalle: "Lo último que pasó", icono: "rayo", href: "/pruebalo?vista=actividad" },
      { id: "s-ajustes", grupo: "Secciones", titulo: "Ajustes", detalle: "Plan, apariencia y cuenta", icono: "ajustes", href: "/pruebalo?vista=ajustes" },
      ...PEDIDOS.map((p) => ({ id: `p-${p.id}`, grupo: "Pídele a Atendel", titulo: p.titulo, detalle: p.detalle, agentes: [p.agente], href: `/pruebalo?pide=${encodeURIComponent(p.texto)}` })),
    ],
    [],
  );
  const indiceConChats: ResultadoBusqueda[] = [
    ...indice,
    ...chats.map((r) => ({ id: `r-${r.id}`, grupo: "Conversaciones", titulo: r.titulo, detalle: r.agentes.length > 1 ? nombresDe(r.agentes) : undefined, agentes: r.agentes, href: r.href })),
  ];

  // El panel de información de la derecha: en el inicio y en las conversaciones
  const cargarInfo = useCallback(async (p: Periodo) => resumirNegocio(datosNegocioEjemplo(p, new Date(ahora))), [ahora]);
  const info = valida
    ? undefined
    : ({ tab, pedido, alIr, alVer, alCerrar }: { tab: TabInfo; pedido: number; alIr: (t: TabInfo) => void; alVer: (t: TabInfo) => void; alCerrar: () => void }) => (
        <PanelInfo
          tab={tab}
          pedido={pedido}
          alIr={alIr}
          alVer={alVer}
          ejemplo
          cargar={cargarInfo}
          preguntar={async (pregunta, datos) => {
            // La IA de verdad con los números de ejemplo; si no hay IA (límite, sin llave, sin red), contestan las reglas
            try {
              const r = await fetch("/api/demo/pregunta", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pregunta, datos }) });
              if (r.ok) return (await r.json()) as RespuestaGrafica;
            } catch {
              /* sin red */
            }
            return responderConReglas(pregunta, datos);
          }}
          equipo={AGENTES_INFO.map((a) => a.id)}
          enConversacion={conv?.agentes}
          pendientes={porRevisar}
          pendientesLista={tablero
            .flatMap((i) => (i.columna === "revisar" && i.agente ? [{ id: i.id, agente: i.agente, titulo: i.titulo, detalle: i.para }] : []))}
          hrefs={{
            pendientes: "/pruebalo?vista=pendientes",
            estadisticas: "/pruebalo?vista=estadisticas",
            negocio: "/pruebalo?vista=negocio&tab=apps",
            documentos: "/pruebalo?vista=negocio&tab=documentos",
            ajustes: "/pruebalo?vista=ajustes",
            agente: () => "",
          }}
          alCerrar={alCerrar}
        />
      );

  let contenido;
  if (valida === "tablero") {
    contenido = <TableroInicio datos={datosTableroInicio(ahora, saludo, porRevisar, porRevisarOficina)} />;
  } else if (valida === "agentes") {
    const a = params.get("agente");
    contenido = <AgentesDemo enfocado={esIdAgente(a) ? a : undefined} />;
  } else if (valida === "equipo") {
    contenido = (
      <TuEquipo
        fichas={equipoDeEjemplo(ahora, tablero.filter((i) => i.columna === "revisar"))}
        ahora={ahora}
        escritorios={escritoriosDe("/pruebalo")}
        hrefPedir={(t) => `/pruebalo?pide=${encodeURIComponent(t)}`}
      />
    );
  } else if (valida === "tareas") {
    contenido = (
      <TareasVista
        demo
        zona="America/Mexico_City"
        ahora={ahora}
        base="/pruebalo"
        resumen={
      <Hoy
        teNecesita={[
          ...tablero.filter((i) => i.columna === "revisar").map((i) => ({ id: i.id, titulo: i.titulo, detalle: i.para, agente: i.agente, href: "/pruebalo?vista=pendientes" })),
          ...oficina.filter((i) => i.revision === "revisar").map((i) => ({ id: `o-${i.id}`, titulo: i.nombre, detalle: i.detalle, agente: i.agente ?? undefined, href: "/pruebalo?vista=oficina" })),
        ]}
        total={porRevisar + porRevisarOficina}
        hrefTeNecesita="/pruebalo?vista=pendientes"
        viene={tareasDeEjemplo(ahora, "America/Mexico_City").flatMap((t) => (t.proxima ? [{ id: t.id, titulo: t.titulo, cuando: cuandoEnPalabras(t.proxima, t.zona).replace(/^./, (c) => c.toUpperCase()) }] : []))}
        hrefPiloto="/pruebalo?vista=tareas"
        hrefCitas="/pruebalo?vista=citas"
        hecho={hechoDeEjemplo(ahora).slice(0, 5).map((h) => ({ id: h.id, titulo: h.titulo, agente: h.agente, hace: haceTexto(h.en, ahora), href: "/pruebalo?vista=hecho" }))}
        hrefHecho="/pruebalo?vista=hecho"
      />
        }
      />
    );
  } else if (valida === "oficina" || (valida === "pendientes" && params.get("tab") === "revisar")) {
    const marcar = (id: string, revision: ItemOficina["revision"]) => {
      setOficina((l) => l.map((x) => (x.id === id ? { ...x, revision } : x)));
      return null;
    };
    const revision = revisionDeEjemplo(ahora, porRevisarOficina);
    contenido = (
      <Oficina
        items={oficina}
        ahora={ahora}
        hrefChat="/pruebalo"
        demo
        encabezado={<EncabezadoBandeja base="/pruebalo?vista=pendientes" activa="revisar" />}
        arriba={<RevisionDiaria revision={revision} hoy={revision.fecha} hora="08:00" activa zona="America/Mexico_City" hrefAjustes="/pruebalo?vista=ajustes&seccion=capacidades" alRevisar={() => null} />}
        alAprobar={(id) => marcar(id, "aprobado")}
        alPedirCambios={(item) => marcar(item.id, "cambios")}
      />
    );
  } else if (valida === "hecho" || (valida === "pendientes" && params.get("tab") === "hecho")) {
    contenido = <Hecho items={hechoDeEjemplo(ahora)} ahora={ahora} base="/pruebalo?vista=pendientes" demo />;
  } else if (valida === "pendientes") {
    const area = params.get("area");
    contenido = (
      <PendientesDemo
        items={tablero}
        area={esArea(area) ? area : "todo"}
        accion={texto("accion")}
        alMover={(id, columna) => setTablero((t) => t.map((i) => (i.id === id ? { ...i, columna } : i)))}
        alEditar={(id, nuevo) => setTablero((t) => t.map((i) => (i.id === id ? { ...i, texto: nuevo, editado: true } : i)))}
      />
    );
  } else if (valida === "citas") {
    contenido = <CitasDemo estado={params.get("estado") ?? "todas"} de={texto("de")} dia={texto("dia", 10)} ahora={ahora} extra={citasExtra} alAgregar={(c) => setCitasExtra((l) => [...l, c])} />;
  } else if (valida === "negocio") {
    contenido = <TuNegocio tab={pestanaDe(params.get("tab"))} plan={DEMO_NEGOCIO.plan} arriba={<BannerImportante destacadas={tableroDeEjemplo().destacadas} />} />;
  } else if (valida === "estadisticas") {
    const periodo = periodoDe(params.get("periodo"));
    contenido = (
      <Seccion buscador={false}>
        <VistaNegocio datos={datosNegocioEjemplo(periodo, new Date(ahora))} periodo={periodo} base="/pruebalo" insignia={<span className="pc-estado pc-estado--neutro">Datos de ejemplo</span>} />
      </Seccion>
    );
  } else if (valida === "actividad") {
    const h = Number(params.get("hora"));
    const dia = texto("dia", 10);
    contenido = (
      <ActividadDemo
        hora={params.get("hora") !== null && Number.isInteger(h) && h >= 0 && h <= 23 ? h : undefined}
        dia={dia && /^\d{4}-\d{2}-\d{2}$/.test(dia) ? dia : undefined}
        periodo={periodoDe(params.get("periodo"))}
        ahora={ahora}
      />
    );
  } else if (valida === "correo") {
    contenido = <CorreoDemo prioridad={params.get("prioridad") ?? "todo"} de={texto("de")} />;
  } else if (conv) {
    contenido = <ConversacionDemo guion={guion} conv={conv} />;
  } else if (con && !guion.listo) {
    // Una conversación nueva de esta visita: se recupera de la pestaña en un momento
    contenido = <div className="pc-conv" aria-busy="true" />;
  } else {
    const area = params.get("area");
    const agente = params.get("agente");
    contenido = (
      <InicioDemo
        guion={guion}
        saludo={saludo}
        area={esArea(area) ? area : "todo"}
        agentePedido={esIdAgente(agente) ? agente : null}
        pide={texto("pide", 2000)}
        alEmpezar={(id) => navegar(`/pruebalo?con=${id}`)}
      />
    );
    if (con)
      contenido = (
        <>
          {contenido}
          <p className="pc-aviso-flota pc-aviso-flota--suave" role="status">
            Esa conversación de ejemplo ya no está: se borra al cerrar la pestaña.
          </p>
        </>
      );
  }

  return (
    <ContextoNavegar.Provider value={navegar}>
      <ContextoNegocio.Provider value={fuenteDemo}>
      <Armazon
        activa={activa}
        chatActual={conv?.id ?? null}
        hrefs={{
          inicio: "/pruebalo",
          equipo: "/pruebalo?vista=equipo",
          oficina: "/pruebalo?vista=pendientes&tab=revisar",
          correo: "/pruebalo?vista=correo",
          apps: "/pruebalo?vista=negocio&tab=apps",
          tareas: "/pruebalo?vista=tareas",
          pendientes: "/pruebalo?vista=pendientes",
          citas: "/pruebalo?vista=citas",
          negocio: "/pruebalo?vista=negocio",
          estadisticas: "/pruebalo?vista=estadisticas",
          ajustes: "/pruebalo?vista=ajustes",
        }}
        pendientes={porRevisar}
        teNecesita={porRevisarOficina + (porRevisar ?? 0)}
        porRevisar={porRevisarOficina}
        chats={chats}
        organizacion={organizacion}
        acciones={acciones}
        usuario={{ nombre: DEMO_USUARIA.nombre.split(" ")[0], plan: PLAN.nombre.replace(/^Atendel\s+/, "") }}
        cuenta={cuenta}
        ajustes={{
          nombre: DEMO_USUARIA.nombre,
          correo: DEMO_USUARIA.correo,
          negocio: "Estudio Luna",
          plan: { id: PLAN.id, nombre: PLAN.nombre, uso: USO_DEMO, agentes: PLAN.agentes },
          gmail: true,
          conectadas: ["google_calendar"],
          contactos: EQUIPO_DEMO,
          ajustes: {
            ...AJUSTES_INICIALES,
            instrucciones: "Háblales de tú y con calidez. Mensajes cortos, sin emojis. Si preguntan precio, dáselo y ofrece agendar.",
            firma: "Estudio Luna",
            reglas: { lola: "Confirma las citas un día antes." },
          },
          perfil: PERFIL_DEMO,
          hrefs: { agentes: "/pruebalo?vista=agentes", apps: "/pruebalo?vista=negocio&tab=apps", documentos: "/pruebalo?vista=negocio&tab=documentos", negocio: "/pruebalo?vista=negocio" },
          salir: { etiqueta: "Salir de la demostración", texto: "Vuelves al sitio de Atendel.", href: "/" },
          demo: true,
        }}
        indice={indiceConChats}
        info={valida === "tablero" ? undefined : info}
        estilo={valida === "tablero" ? "tablero" : undefined}
        aviso={
          <>
            <span className="pc-estado pc-estado--neutro">Datos de ejemplo</span>
            <span className="pc-aviso-demo__texto">Estudio Luna · con IA de verdad</span>
            {/* En el ejemplo Aura ya contesta WhatsApp: se dice que eso todavía no está para todos */}
            <span className="pc-aviso-demo__pronto">WhatsApp: muy pronto</span>
            <Enlace href="/entrar" className="pc-enlace">
              Crear mi cuenta
            </Enlace>
          </>
        }
      >
        {contenido}
      </Armazon>
      </ContextoNegocio.Provider>
    </ContextoNavegar.Provider>
  );
}
