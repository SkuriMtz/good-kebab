"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Icono, type NombreIcono } from "@/components/base/Iconos";
import { AGENTE_POR_ID, type IdAgente } from "@/lib/agentes";
import { AvatarAgente } from "./Mensajes";
import { clasesFuentesApariencia, serifPanel } from "./fuente";
import { TraduccionPanel } from "./TraduccionPanel";

/** La misma cookie que IDIOMA_COOKIE de src/i18n (sin importar los diccionarios del sitio). */
const IDIOMA_COOKIE = "atendel-idioma";
import { TABS_INFO, esTabInfo, type TabInfo } from "./PanelInfo";
import { Marca } from "@/components/Logo";
import { EntradaPanel, type FaseEntrada } from "./EntradaPanel";
import { VentanaAjustes, parteVisible, type DatosAjustes, type IdAjuste } from "./Ajustes";
import { aparienciaDe, type Apariencia } from "@/lib/ajustes";
import { CLAVE_ENTRADA } from "@/lib/entrada";
import { ContextoNavegar, EVENTO_BUSCAR, Enlace, Modal } from "./Piezas";
import { ConectarApps, EVENTO_CONECTAR } from "./ConectarApps";
import { AprobarAccion } from "./AprobarAccion";
import { Novedad } from "./Novedad";
import { SeccionesChats, type AccionesChats } from "./MenuChats";
import type { OrganizacionChats } from "@/lib/organizacion-chats";
import { APP_POR_ID, esIdApp } from "@/lib/conexiones/catalogo";
import { queHaceAlEscribir } from "@/lib/conexiones/permisos-google";
import type { IdApp } from "@/lib/nucleo-tipos";
import "./panel.css";

export type IdSeccion = "tablero" | "apps" | "inicio" | "chat" | "equipo" | "agentes" | "oficina" | "tareas" | "pendientes" | "citas" | "negocio" | "estadisticas" | "ajustes" | "correo";
/** Una conversación del menú. `campo`: de dónde sale su nombre (el tema de un grupo o el título), para cambiarlo. */
/** El id de algo que requiere tu aprobación (?aprobar=<id>). */
const ID_ACCION = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ChatMenu = {
  id: string;
  titulo: string;
  href: string;
  agentes: IdAgente[];
  campo?: "tema" | "titulo";
  /** "Avisos de Atendel": lleva un puntito cuando hay avisos que no has visto. */
  avisos?: boolean;
  /** Cuándo cambió por última vez (ISO), para el puntito. */
  actualizado?: string;
};
export type ResultadoBusqueda = { id: string; grupo: string; titulo: string; detalle?: string; href: string; icono?: NombreIcono; agentes?: IdAgente[]; claves?: string };
export type ElementoCuenta = { id: string; etiqueta: string; detalle?: string; href?: string; alElegir?: () => void; icono: NombreIcono; peligroso?: boolean };

type Props = {
  activa: IdSeccion;
  /** La conversación abierta (se marca en Fijados o Recientes). */
  chatActual?: string | null;
  hrefs: { inicio: string; equipo: string; tareas: string; pendientes: string; citas: string; negocio: string; estadisticas: string; ajustes: string; oficina?: string; correo?: string; apps?: string };
  /** Lo que Atendel dejó para revisar (Bandeja > Para revisar; se suma al número de la Bandeja). */
  porRevisar?: number | null;
  /** Lo que espera algo de ti (null: no se pudo leer). */
  pendientes: number | null;
  /** Lo que te necesita (OK pendientes y archivos por revisar): el número de «Hoy». */
  teNecesita?: number | null;
  /** Las conversaciones, de la más nueva a la más vieja. */
  chats: ChatMenu[];
  /** Cómo las acomodó: fijadas, archivadas y sus grupos. */
  organizacion: OrganizacionChats;
  /** Lo que hace el "⋯" de cada conversación (Fijar, Cambiar nombre, Mover a grupo, Archivar, Eliminar). */
  acciones: AccionesChats;
  usuario: { nombre: string; plan: string };
  cuenta: ElementoCuenta[];
  indice: ResultadoBusqueda[];
  /** Encima del pie del menú y en la barra del celular (en /pruebalo: "Datos de ejemplo"). */
  aviso?: ReactNode;
  /** Antes de que un enlace navegue (el panel lo usa para la transición entre vistas). */
  alCapturarClic?: (e: MouseEvent<HTMLDivElement>) => void;
  /** El panel de información de la derecha (en el inicio y en el chat): qué pestaña y cómo cambiarla o cerrarse. */
  info?: (p: { tab: TabInfo; pedido: number; alIr: (t: TabInfo) => void; alVer: (t: TabInfo) => void; alCerrar: () => void }) => ReactNode;
  /** Lo que muestra la ventana de Ajustes (se abre con el engrane del pie del menú o con un enlace a ?vista=ajustes). */
  ajustes: DatosAjustes;
  /** Piezas que flotan sobre todo (ej. «¿Te aviso en este aparato?»): van dentro de .pc para tomar sus colores y sus botones. */
  flotantes?: ReactNode;
  children: ReactNode;
};

/** React 18 no conoce `inert`: así sale como atributo vacío (inert=""), que es lo que pide el HTML. */
const INERTE = { inert: "" } as unknown as { inert?: boolean };
const CLAVE_OCULTO = "atendel-panel-menu-oculto";
/** El panel derecho del chat («Resumen»): escondido (esquema del 30 nov), no borrado. Con true, vuelve. */
const PANEL_DERECHO = false;
const CLAVE_INFO = "atendel-panel-info";
const CLAVE_TAB = "atendel-panel-info-tab";
const CELULAR = "(max-width: 859px)";
/** Los escritorios: la sección donde trabaja cada empleado (se llega desde «Tu equipo»). Agenda y
 *  Correo ya son secciones del menú. */
const ESCRITORIO: Partial<Record<IdSeccion, IdAgente>> = { tareas: "iris" };
/** Lo que vive dentro de «Tu negocio». */
const DE_NEGOCIO: IdSeccion[] = ["negocio", "apps", "estadisticas"];

/** Los numeritos del menú, para las vistas que los repiten (p. ej. la Oficina en «Tu equipo»). */
export const ContextoCuentas = createContext<{ pendientes: number | null; porRevisar: number | null }>({ pendientes: null, porRevisar: null });

/** Cuántas cosas dejó Mira en la Oficina por revisar (el mismo número del menú). */
export function CuentaPorRevisar() {
  const { porRevisar } = useContext(ContextoCuentas);
  return porRevisar ? (
    <span className="pc-empleado__cuenta" aria-label={`${porRevisar} por revisar`}>
      {porRevisar > 99 ? "99+" : porRevisar}
    </span>
  ) : null;
}
/** Debajo de este ancho, la información flota encima del chat (no le quita espacio). */
const ANGOSTO = "(max-width: 1359px)";

/** «+ Nueva conversación»: ya en «Hoy», la caja de Atendel queda lista para escribir (se espera a que la vista cambie). */
function enfocarCaja() {
  const campo = () => document.querySelector<HTMLElement>(".pc-inicio .pc-caja textarea, .pc-inicio .pc-caja [contenteditable], .pc-inicio .pc-caja input");
  let intentos = 0;
  const buscar = () => {
    const c = campo();
    if (c) c.focus({ preventScroll: true });
    else if (++intentos < 30) window.setTimeout(buscar, 50);
  };
  window.setTimeout(buscar, 60);
  // Si la vista cambió después (la transición reacomoda la página), una vez más con la caja ya puesta
  window.setTimeout(() => {
    const c = campo();
    if (c && document.activeElement !== c) c.focus({ preventScroll: true });
  }, 450);
}

/**
 * El armazón del panel: el menú de 288px (en oscuro, igual a la captura;
 * en claro, una tarjeta blanca flotante sobre el lienzo gris), con
 * "+ Nueva conversación", las secciones, Fijados y Recientes, y el pie con
 * tu cuenta y el engrane de Ajustes (una ventana). En celular, el menú es un cajón (foco adentro y Esc
 * lo cierra). ⌘K abre el buscador.
 */
export function Armazon({ activa, chatActual, hrefs, pendientes, porRevisar, chats, organizacion, acciones, usuario, cuenta, indice, aviso, alCapturarClic, info: infoPedida, ajustes, flotantes, children }: Props) {
  const info = PANEL_DERECHO ? infoPedida : undefined;
  const [cajon, setCajon] = useState(false);
  const [oculto, setOculto] = useState(false);
  const [infoAbierta, setInfoAbierta] = useState(false);
  /** La información se arma la primera vez que se abre y se queda (así también se anima al cerrarse). */
  const [infoMontada, setInfoMontada] = useState(false);
  const [tab, setTab] = useState<TabInfo>("resumen");
  /** Sube cada vez que se pide ir a una parte: el panel se desliza hasta ella. */
  const [pedido, setPedido] = useState(0);
  const [angosto, setAngosto] = useState(false);
  /** Hasta que se lee lo guardado no hay transiciones (si no, el menú y la información se moverían al cargar). */
  const [listo, setListo] = useState(false);
  const [buscar, setBuscar] = useState<{ instantaneo: boolean } | null>(null);
  const [celular, setCelular] = useState(false);
  /** La entrada con el logo de vidrio (una vez por pestaña). */
  const [entrada, setEntrada] = useState<FaseEntrada>("espera");
  /** La ventana de Ajustes: abierta o no, y en qué parte (la parte se queda al cerrar, para que salga animada). */
  const [ajustesAbierto, setAjustesAbierto] = useState(false);
  const [parteAjustes, setParteAjustes] = useState<IdAjuste>("cuenta");
  /** Se abrió en una parte concreta (un enlace): en celular va directo a esa pantalla, no a la lista. */
  const [ajustesDirecto, setAjustesDirecto] = useState(false);
  /** "Conectar una app" desde el chat (null: cerrada) y el aviso al regresar del permiso. */
  // escribir: se abrió para dar el permiso de hacer cosas en esa app (?permiso=escribir)
  const [conectar, setConectar] = useState<{ app: IdApp | null; escribir?: boolean } | null>(null);
  const [avisoApp, setAvisoApp] = useState<{ tono: "ok" | "error"; texto: string } | null>(null);
  /** El color y la letra que eligió en Ajustes > Apariencia. */
  const [apariencia, setApariencia] = useState<Apariencia>(() => aparienciaDe(ajustes.ajustes));
  const alCambiarApariencia = useCallback((a: Apariencia) => setApariencia((x) => ((Object.keys(a) as (keyof Apariencia)[]).every((k) => x[k] === a[k]) ? x : a)), []);
  // El idioma de las respuestas: la demostración lo manda con cada mensaje (en /panel lo lee el servidor de tus ajustes)
  useEffect(() => {
    try {
      window.sessionStorage.setItem("atendel-idioma", apariencia.idioma);
      // La página pública solo tiene español e inglés: si eliges uno de esos, también cambia
      const sitio = apariencia.idioma.startsWith("en") ? "en" : apariencia.idioma.startsWith("es") ? "es" : null;
      if (sitio) document.cookie = `${IDIOMA_COOKIE}=${sitio}; path=/; max-age=31536000; samesite=lax`;
    } catch {
      /* sin almacenamiento */
    }
  }, [apariencia.idioma]);
  // El anillo de foco solo con teclado: al picar con el mouse no se queda el aro azul en el botón
  useEffect(() => {
    const raiz = document.documentElement;
    const raton = () => {
      raiz.dataset.foco = "raton";
    };
    const teclado = (e: KeyboardEvent) => {
      if (!e.metaKey && !e.ctrlKey && !e.altKey) raiz.dataset.foco = "teclado";
    };
    window.addEventListener("pointerdown", raton, true);
    window.addEventListener("keydown", teclado, true);
    return () => {
      window.removeEventListener("pointerdown", raton, true);
      window.removeEventListener("keydown", teclado, true);
      delete raiz.dataset.foco;
    };
  }, []);
  const parametros = useSearchParams();
  const menuRef = useRef<HTMLElement>(null);
  const principalRef = useRef<HTMLDivElement>(null);
  const hamburguesa = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(CLAVE_OCULTO) === "1") setOculto(true);
    } catch {
      /* sin almacenamiento: visible */
    }
    const mqAngosto = window.matchMedia(ANGOSTO);
    let guardada: string | null = null;
    try {
      guardada = window.localStorage.getItem(CLAVE_INFO);
      const t = window.localStorage.getItem(CLAVE_TAB);
      if (esTabInfo(t)) setTab(t);
    } catch {
      /* sin almacenamiento */
    }
    // La primera vez: abierta en pantallas anchas, cerrada en las demás
    setInfoAbierta(mqAngosto.matches ? false : guardada !== "0");
    setAngosto(mqAngosto.matches);
    const alCambiarAncho = () => {
      setAngosto(mqAngosto.matches);
      if (mqAngosto.matches) setInfoAbierta(false);
    };
    mqAngosto.addEventListener("change", alCambiarAncho);
    const cuadro = requestAnimationFrame(() => requestAnimationFrame(() => setListo(true)));
    const mq = window.matchMedia(CELULAR);
    const alCambiar = () => {
      setCelular(mq.matches);
      if (!mq.matches) setCajon(false);
    };
    alCambiar();
    mq.addEventListener("change", alCambiar);
    return () => {
      mq.removeEventListener("change", alCambiar);
      mqAngosto.removeEventListener("change", alCambiarAncho);
      cancelAnimationFrame(cuadro);
    };
  }, []);

  useEffect(() => {
    if (infoAbierta) setInfoMontada(true);
  }, [infoAbierta]);

  const ponerInfo = useCallback(
    (abierta: boolean) => {
      setInfoAbierta(abierta);
      // Solo se recuerda en pantallas anchas (en las angostas flota y se cierra sola)
      if (!angosto)
        try {
          window.localStorage.setItem(CLAVE_INFO, abierta ? "1" : "0");
        } catch {
          /* sin almacenamiento */
        }
    },
    [angosto],
  );
  const cerrarInfo = useCallback(() => ponerInfo(false), [ponerInfo]);
  const cambiarTab = useCallback((t: TabInfo) => {
    setTab(t);
    try {
      window.localStorage.setItem(CLAVE_TAB, t);
    } catch {
      /* sin almacenamiento */
    }
  }, []);
  const irA = useCallback(
    (t: TabInfo) => {
      cambiarTab(t);
      setPedido((n) => n + 1);
    },
    [cambiarTab],
  );
  /** Un ícono de arriba: abre la información en esa parte; si ya se está viendo, la cierra. */
  const alPicarTab = (t: TabInfo) => {
    if (infoAbierta && tab === t) return ponerInfo(false);
    irA(t);
    ponerInfo(true);
  };

  // Flotando (pantalla angosta): Esc la cierra
  useEffect(() => {
    if (!(info && infoAbierta && angosto)) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrarInfo();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [info, infoAbierta, angosto, cerrarInfo]);

  const alternarOculto = () => {
    setOculto((o) => {
      try {
        window.localStorage.setItem(CLAVE_OCULTO, o ? "0" : "1");
      } catch {
        /* sin almacenamiento */
      }
      return !o;
    });
  };

  // Ajustes es una ventana: los enlaces a ?vista=ajustes (y llegar con esa dirección) la abren.
  // Lo que se movió a Tu negocio (perfil, reglas de los agentes, apps) lleva ahí.
  const routerAjustes = useRouter();
  const abrirAjustes = useCallback(
    (parte?: string | null) => {
      const movida = parte ? ({ negocio: "perfil", agentes: "reglas", conexiones: "apps", permisos: "apps" } as Record<string, string>)[parte] : undefined;
      if (movida) {
        routerAjustes.replace(`${hrefs.negocio}&tab=${movida}`);
        return;
      }
      const visible = parteVisible(parte);
      setParteAjustes(visible ?? "cuenta");
      setAjustesDirecto(visible !== null);
      setAjustesAbierto(true);
      setCajon(false);
    },
    [routerAjustes, hrefs.negocio],
  );
  useEffect(() => {
    if (parametros.get("vista") === "ajustes") abrirAjustes(parametros.get("seccion"));
  }, [parametros, abrirAjustes]);
  // "Conectar una app": con un enlace ?conectar=<app> (lo pone el agente en su respuesta) o con el "+" de la caja
  const abrirConectar = useCallback((app: string | null, escribir = false) => {
    setConectar({ app: esIdApp(app) ? app : null, escribir: escribir && esIdApp(app) });
    setCajon(false);
  }, []);
  useEffect(() => {
    const c = parametros.get("conectar");
    if (c !== null) abrirConectar(c, parametros.get("permiso") === "escribir");
  }, [parametros, abrirConectar]);
  // "¿Lo hago?": con un enlace ?aprobar=<id> (lo pone Atendel cuando algo requiere tu aprobación)
  const [aprobar, setAprobar] = useState<string | null>(null);
  useEffect(() => {
    const a = parametros.get("aprobar");
    if (a && ID_ACCION.test(a)) setAprobar(a);
  }, [parametros]);
  useEffect(() => {
    const evento = (e: Event) => abrirConectar((e as CustomEvent<{ app: string | null }>).detail?.app ?? null);
    window.addEventListener(EVENTO_CONECTAR, evento);
    return () => window.removeEventListener(EVENTO_CONECTAR, evento);
  }, [abrirConectar]);
  // De regreso del permiso a este chat (?conectada=gmail o ?error=…&app=…): el aviso arriba, y se quita de la dirección
  useEffect(() => {
    if (parametros.get("vista") === "negocio") return; // Apps tiene su propio aviso
    const lista = parametros.get("conectada");
    const error = parametros.get("error");
    if (!lista && !error) return;
    const app = esIdApp(lista) ? APP_POR_ID[lista] : null;
    const fallo = parametros.get("app");
    const appFallo = esIdApp(fallo) ? APP_POR_ID[fallo] : null;
    const hace = lista && esIdApp(lista) ? queHaceAlEscribir(lista) : null;
    if (app && parametros.get("permiso") === "escribir" && hace) setAvisoApp({ tono: "ok", texto: `Listo: Atendel ya puede ${hace}. Vuelve a aprobar lo que estaba esperando.` });
    else if (app) setAvisoApp({ tono: "ok", texto: `Listo: ${app.nombre} quedó conectada. Ya la puedes usar en el chat.` });
    else if (error === "permiso_escribir")
      setAvisoApp({ tono: "error", texto: `${appFallo ? `${appFallo.nombre}: ` : ""}no se dio el permiso para hacer cosas. Atendel te lo deja listo, pero no lo puede hacer por ti.` });
    else if (error) setAvisoApp({ tono: "error", texto: `${appFallo ? `${appFallo.nombre}: ` : ""}${error === "cancelado" ? "no se dio el permiso. Puedes intentarlo otra vez." : "no se pudo conectar. Vuelve a intentarlo."}` });
    const url = new URL(window.location.href);
    for (const k of ["conectada", "error", "app", "permiso"]) url.searchParams.delete(k);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [parametros]);
  useEffect(() => {
    if (!avisoApp) return;
    const t = window.setTimeout(() => setAvisoApp(null), avisoApp.tono === "ok" ? 6000 : 9000);
    return () => window.clearTimeout(t);
  }, [avisoApp]);
  useEffect(() => {
    const clic = (e: globalThis.MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      const href = a?.getAttribute("href");
      if (!href || !(href.includes("vista=ajustes") || href.includes("conectar=") || href.includes("aprobar="))) return;
      const u = new URL(href, window.location.href);
      if (u.origin !== window.location.origin) return;
      const porAprobar = u.searchParams.get("aprobar");
      if (porAprobar && ID_ACCION.test(porAprobar) && !u.pathname.startsWith("/api/")) {
        e.preventDefault();
        e.stopPropagation();
        setAprobar(porAprobar);
      } else if (u.searchParams.get("vista") === "ajustes") {
        e.preventDefault();
        e.stopPropagation();
        abrirAjustes(u.searchParams.get("seccion"));
      } else if (u.searchParams.has("conectar") && !u.pathname.startsWith("/api/")) {
        e.preventDefault();
        e.stopPropagation();
        abrirConectar(u.searchParams.get("conectar"));
      }
    };
    document.addEventListener("click", clic, true);
    return () => document.removeEventListener("click", clic, true);
  }, [abrirAjustes, abrirConectar]);

  const preferencias = {
    menuCompacto: oculto,
    alCambiarMenu: (compacto: boolean) => {
      if (compacto !== oculto) alternarOculto();
    },
    infoAlAbrir: infoAbierta,
    alCambiarInfo: (abierta: boolean) => {
      try {
        window.localStorage.setItem(CLAVE_INFO, abierta ? "1" : "0");
      } catch {
        /* sin almacenamiento */
      }
      ponerInfo(abierta);
    },
    alCambiarApariencia,
    verEntrada: () => {
      try {
        window.sessionStorage.removeItem(CLAVE_ENTRADA);
      } catch {
        /* sin almacenamiento */
      }
      document.documentElement.removeAttribute("data-entrada-vista");
      setAjustesAbierto(false);
      setEntrada("espera");
    },
  };

  // ⌘K / Ctrl K: el buscador, sin animación (se abre con el teclado muchas veces al día)
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setBuscar((b) => (b ? null : { instantaneo: true }));
      }
    };
    const evento = () => setBuscar({ instantaneo: false });
    window.addEventListener("keydown", tecla);
    window.addEventListener(EVENTO_BUSCAR, evento);
    return () => {
      window.removeEventListener("keydown", tecla);
      window.removeEventListener(EVENTO_BUSCAR, evento);
    };
  }, []);

  // El cajón del celular: lo de atrás queda inerte, el foco adentro y Esc lo cierra
  const abiertoEnCelular = cajon && celular;
  useEffect(() => {
    const principal = principalRef.current;
    if (!abiertoEnCelular || !principal) return;
    // Al cerrar, el foco regresa al botón que lo abrió (el círculo de tus chats);
    // se toma antes de volver inerte lo de atrás (si no, el navegador ya lo soltó)
    const activo = document.activeElement;
    const boton = activo instanceof HTMLElement && activo !== document.body ? activo : hamburguesa.current;
    principal.setAttribute("inert", "");
    const menu = menuRef.current;
    [...(menu?.querySelectorAll<HTMLElement>("a[href], button:not(:disabled)") ?? [])].find((el) => el.offsetParent !== null)?.focus({ preventScroll: true });
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCajon(false);
        return;
      }
      if (e.key !== "Tab" || !menu) return;
      const f = [...menu.querySelectorAll<HTMLElement>("a[href], button:not(:disabled)")].filter((el) => el.offsetParent !== null);
      if (!f.length) return;
      const [a, z] = [f[0], f[f.length - 1]];
      if (e.shiftKey && document.activeElement === a) {
        e.preventDefault();
        z.focus();
      } else if (!e.shiftKey && document.activeElement === z) {
        e.preventDefault();
        a.focus();
      }
    };
    window.addEventListener("keydown", tecla);
    return () => {
      principal.removeAttribute("inert");
      window.removeEventListener("keydown", tecla);
      boton?.focus({ preventScroll: true });
    };
  }, [abiertoEnCelular]);

  // El menú tiene 5 secciones: lo demás es el escritorio de un empleado (Tu equipo) o parte de Tu negocio
  const deQuien = ESCRITORIO[activa];
  /** El número de la Bandeja: lo que requiere tu aprobación y lo que hay que revisar. */
  // El número de la Bandeja es solo «Para aprobar»; lo nuevo por revisar se marca con un punto
  const enBandeja = pendientes ?? 0;
  const seccion: IdSeccion = deQuien ? "equipo" : DE_NEGOCIO.includes(activa) ? "negocio" : activa;
  const item = (id: IdSeccion, etiqueta: string, icono: NombreIcono, href: string, extra?: ReactNode, alTocar?: () => void) => (
    <Enlace
      href={href}
      className="pc-menu__item"
      // «Nuevo chat» es una acción, no un lugar: no se marca como la sección donde estás
      aria-current={seccion === id && id !== "inicio" ? "page" : undefined}
      title={oculto ? etiqueta : undefined}
      onClick={alTocar}
    >
      <Icono nombre={icono} tam={20} />
      <span className="pc-menu__item-texto">{etiqueta}</span>
      {extra}
    </Enlace>
  );

  /** Una pestaña de la barra de abajo del celular. «Chat» es el lugar donde platicas (Hoy y tus conversaciones). */
  const pestaña = (id: "chat" | "pendientes" | "citas" | "correo" | "negocio", etiqueta: string, icono: NombreIcono, href: string, extra?: ReactNode) => {
    const aqui = id === "chat" ? seccion === "inicio" || seccion === "chat" : seccion === id;
    return (
      <Enlace href={href} className="pc-abajo__tab" aria-current={aqui ? "page" : undefined}>
        <Icono nombre={icono} tam={21} />
        <span className="pc-abajo__texto">{etiqueta}</span>
        {extra}
      </Enlace>
    );
  };

  return (
    <div
      className={`pc ${serifPanel.variable} ${clasesFuentesApariencia}`}
      data-menu={oculto ? "oculto" : undefined}
      data-cajon={cajon ? "abierto" : undefined}
      data-info={info ? (infoAbierta ? "abierta" : "cerrada") : undefined}
      data-listo={listo ? "" : undefined}
      data-entrada={entrada ?? undefined}
      data-acento={apariencia.acento !== "azul" ? apariencia.acento : undefined}
      data-letra={apariencia.letra !== "normal" ? apariencia.letra : undefined}
      data-fuente={apariencia.fuente !== "geist" ? apariencia.fuente : undefined}
      data-respuestas={apariencia.respuestas !== "sans" ? apariencia.respuestas : undefined}
      data-ancho={apariencia.ancho !== "normal" ? apariencia.ancho : undefined}
      data-movimiento={apariencia.movimiento !== "sistema" ? apariencia.movimiento : undefined}
      data-interlineado={apariencia.interlineado !== "normal" ? apariencia.interlineado : undefined}
      data-densidad={apariencia.densidad !== "normal" ? apariencia.densidad : undefined}
      data-contraste={apariencia.contraste !== "normal" ? apariencia.contraste : undefined}
      data-enlaces={apariencia.enlaces !== "normal" ? apariencia.enlaces : undefined}
      data-horas={apariencia.horas !== "mostrar" ? apariencia.horas : undefined}
      onClickCapture={alCapturarClic}
    >
      {/* Todo el panel en el idioma de Ajustes > Apariencia */}
      <TraduccionPanel idioma={apariencia.idioma} />
      <a href="#pc-contenido" className="pc-saltar">
        Ir al contenido
      </a>
      <aside
        ref={menuRef}
        id="pc-menu"
        className="pc-menu"
        aria-label="Menú del panel"
        onClickCapture={(e) => {
          if ((e.target as HTMLElement).closest("a[href]")) setCajon(false);
        }}
      >
        <div className="pc-menu__tarjeta">
          {/* Solo en el celular: el cajón es nada más de tus chats (las secciones van en la barra de abajo) */}
          <div className="pc-menu__movil">
            <div className="pc-menu__movil-cabeza">
              <Enlace href={hrefs.inicio} className="pc-menu__movil-logo" aria-label="Atendel, ir al inicio">
                <Marca className="pc-logo__marca" />
                <span>Atendel</span>
              </Enlace>
              <Enlace href={hrefs.inicio} className="pc-menu__movil-nuevo" aria-label="Nuevo chat" onClick={enfocarCaja}>
                <Icono nombre="mas" tam={20} />
              </Enlace>
            </div>
            <button
              type="button"
              className="pc-menu__movil-buscar"
              onClick={() => {
                setCajon(false);
                setBuscar({ instantaneo: false });
              }}
            >
              <Icono nombre="buscar" tam={18} />
              Buscar
            </button>
          </div>
          {/* Como Claude: el botón del menú a la izquierda y el nombre en serif (la marca va en el saludo) */}
          <div className="pc-menu__cabeza">
            <button
              type="button"
              className="pc-icono pc-menu__ocultar"
              onClick={() => (celular ? setCajon(false) : alternarOculto())}
              aria-label={celular ? "Cerrar el menú" : oculto ? "Abrir el menú" : "Encoger el menú"}
              title={celular ? "Cerrar el menú" : oculto ? "Abrir el menú" : "Encoger el menú"}
              aria-expanded={celular ? undefined : !oculto}
            >
              <Icono nombre={celular ? "cerrar" : "barra-lateral"} tam={20} />
            </button>
            <Enlace href={hrefs.inicio} className="pc-menu__logo" aria-label="Atendel, ir al inicio">
              <Marca className="pc-logo__marca" />
              <span className="pc-logo__nombre">Atendel</span>
            </Enlace>
            <Enlace href={hrefs.inicio} className="pc-icono pc-menu__nueva" aria-label="Nueva conversación" title="Nueva conversación" onClick={enfocarCaja}>
              <Icono nombre="mas" tam={20} />
            </Enlace>
            {/* En el celular (como ChatGPT): la lupa redonda arriba a la derecha */}
            <button
              type="button"
              className="pc-menu__lupa"
              onClick={() => {
                setCajon(false);
                setBuscar({ instantaneo: false });
              }}
              aria-label="Buscar"
            >
              <Icono nombre="buscar" tam={22} />
            </button>
          </div>

          <nav className="pc-menu__nav" aria-label="Secciones">
            {/* Las 5 secciones: Atendel (el chat, con «Hoy» debajo), Bandeja (un solo número: lo que espera
                tu aprobación y lo que hay que revisar), Agenda, Correo y Tu negocio. Tu equipo y Tareas se ven desde
                «Hoy»; Estadísticas y Apps son parte de Tu negocio. Abajo, tus pláticas */}
            {item("inicio", "Nuevo chat", "mas", hrefs.inicio, null, enfocarCaja)}
            {item(
              "pendientes",
              "Bandeja",
              "bandeja",
              hrefs.pendientes,
              enBandeja ? (
                <span className="pc-menu__cuenta" aria-label={`${enBandeja} por aprobar${porRevisar ? "; hay algo nuevo por revisar" : ""}`}>
                  {enBandeja > 99 ? "99+" : enBandeja}
                </span>
              ) : porRevisar ? (
                <span className="pc-menu__punto" role="img" aria-label="Hay algo nuevo por revisar" />
              ) : null,
            )}
            {item("citas", "Agenda", "calendario", hrefs.citas)}
            {item("correo", "Correo", "correo", hrefs.correo ?? hrefs.inicio)}
            {item("negocio", "Tu negocio", "negocio", hrefs.negocio)}
            <button type="button" className="pc-menu__item pc-menu__buscar" onClick={() => setBuscar({ instantaneo: false })} aria-keyshortcuts="Meta+K Control+K" title={oculto ? "Buscar (⌘K)" : undefined}>
              <Icono nombre="buscar" tam={20} />
              <span className="pc-menu__item-texto">Buscar</span>
              <kbd className="pc-menu__atajo" aria-hidden="true">
                ⌘K
              </kbd>
            </button>
          </nav>

          <div className="pc-menu__listas">
            <SeccionesChats chats={chats} organizacion={organizacion} acciones={acciones} actual={chatActual} avisar={(texto, tono = "ok") => setAvisoApp({ tono, texto })} />
          </div>

          {aviso ? <div className="pc-aviso-demo">{aviso}</div> : null}
          <div className="pc-menu__pie">
            <MenuCuenta usuario={usuario} elementos={[{ id: "ajustes", etiqueta: "Ajustes", icono: "ajustes", alElegir: () => abrirAjustes(null) }, { id: "ayuda", etiqueta: "Ayuda", icono: "ayuda", alElegir: () => abrirAjustes("ayuda") }, { id: "sitio", etiqueta: "Conoce Atendel", icono: "flecha-arriba-derecha", alElegir: () => routerAjustes.push("/conoce") }, ...cuenta]} />
            <button type="button" className="pc-icono" onClick={() => abrirAjustes(null)} aria-label="Ajustes" title="Ajustes" aria-haspopup="dialog">
              <Icono nombre="ajustes" tam={20} />
            </button>
          </div>
        </div>
      </aside>
      <div className="pc-velo" aria-hidden="true" onClick={() => setCajon(false)} />

      <div ref={principalRef} className="pc-principal">
        <div className="pc-barra-movil">
          {/* Arriba a la izquierda, el círculo de tus chats: abre el cajón con tus conversaciones */}
          <button
            ref={hamburguesa}
            type="button"
            className="pc-barra-movil__chats"
            onClick={() => setCajon(true)}
            aria-label="Tus chats"
            title="Tus chats"
            aria-expanded={cajon}
            aria-controls="pc-menu"
          >
            <Icono nombre="chats" tam={21} />
          </button>
          {aviso ? <div className="pc-aviso-demo pc-aviso-demo--movil">{aviso}</div> : null}
        </div>
        {info ? (
          <div className="pc-barra-info" role="toolbar" aria-label="Información de tu negocio">
            {/* Un solo botón con nombre (antes, cuatro iconos sin nombre): abre o cierra el resumen */}
            <button
              type="button"
              className="pc-barra-info__boton pc-barra-info__resumen"
              onClick={() => alPicarTab(tab)}
              aria-pressed={infoAbierta}
              aria-controls="pc-info"
              title={infoAbierta ? "Ocultar el resumen" : "Ver el resumen de tu negocio"}
              data-ultima=""
            >
              <Icono nombre="barra-lateral" tam={17} />
              Resumen
            </button>
          </div>
        ) : null}
        <main id="pc-contenido" className="pc-contenido" tabIndex={-1}>
          {/* En el escritorio de un empleado o en una parte de Tu negocio: de dónde vienes, para regresar */}
          {deQuien ? (
            <nav className="pc-migas" aria-label="Dónde estás">
              <Enlace href={hrefs.equipo} className="pc-volver">
                <Icono nombre="chevron-izquierda" tam={16} />
                Tu equipo
              </Enlace>
              <span className="pc-migas__aqui">
                <AvatarAgente agente={deQuien} tam={20} />
                Escritorio de {AGENTE_POR_ID[deQuien].nombre}
              </span>
            </nav>
          ) : activa === "estadisticas" ? (
            <nav className="pc-migas" aria-label="Dónde estás">
              <Enlace href={hrefs.negocio} className="pc-volver">
                <Icono nombre="chevron-izquierda" tam={16} />
                Tu negocio
              </Enlace>
            </nav>
          ) : null}
          <ContextoCuentas.Provider value={{ pendientes, porRevisar: porRevisar ?? null }}>{children}</ContextoCuentas.Provider>
        </main>
      </div>


      {info ? (
        <>
          <aside
            id="pc-info"
            className="pc-lateral"
            aria-label="Información de tu negocio"
            data-abierta={infoAbierta ? "" : undefined}
            aria-hidden={infoAbierta ? undefined : true}
            {...(infoAbierta ? {} : INERTE)}
          >
            <div className="pc-lateral__dentro">{infoAbierta || infoMontada ? info({ tab, pedido, alIr: irA, alVer: cambiarTab, alCerrar: cerrarInfo }) : null}</div>
          </aside>
          {angosto ? <div className="pc-velo-info" aria-hidden="true" data-visible={infoAbierta ? "" : undefined} onClick={cerrarInfo} /> : null}
        </>
      ) : null}

      {/* Solo en el celular: las secciones abajo (como pestañas) y Ajustes en su círculo aparte */}
      <div className="pc-abajo">
        <nav className="pc-abajo__tabs" aria-label="Secciones">
          {pestaña("chat", "Chat", "mensaje", hrefs.inicio)}
          {pestaña(
            "pendientes",
            "Bandeja",
            "bandeja",
            hrefs.pendientes,
            enBandeja ? (
              <span className="pc-abajo__cuenta" aria-label={`${enBandeja} por aprobar${porRevisar ? "; hay algo nuevo por revisar" : ""}`}>
                {enBandeja > 99 ? "99+" : enBandeja}
              </span>
            ) : porRevisar ? (
              <span className="pc-abajo__punto" role="img" aria-label="Hay algo nuevo por revisar" />
            ) : null,
          )}
          {pestaña("citas", "Agenda", "calendario", hrefs.citas)}
          {pestaña("correo", "Correo", "correo", hrefs.correo ?? hrefs.inicio)}
          {pestaña("negocio", "Tu negocio", "negocio", hrefs.negocio)}
        </nav>
        <button type="button" className="pc-abajo__ajustes" onClick={() => abrirAjustes(null)} aria-label="Ajustes" title="Ajustes" aria-haspopup="dialog">
          <Icono nombre="controles" tam={22} />
        </button>
      </div>

      <Buscador abierto={buscar !== null} instantaneo={buscar?.instantaneo ?? false} alCerrar={() => setBuscar(null)} indice={indice} />
      <AprobarAccion
        id={aprobar}
        alCerrar={() => {
          setAprobar(null);
          const url = new URL(window.location.href);
          if (!url.searchParams.has("aprobar")) return;
          url.searchParams.delete("aprobar");
          window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
        }}
      />
      <ConectarApps
        abierta={conectar !== null}
        enfocar={conectar?.app ?? null}
        escribir={conectar?.escribir ?? false}
        alCerrar={() => {
          setConectar(null);
          // Si se abrió con ?conectar=, se quita de la dirección (al recargar ya no sale)
          const url = new URL(window.location.href);
          if (!url.searchParams.has("conectar")) return;
          url.searchParams.delete("conectar");
          url.searchParams.delete("permiso");
          window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
        }}
      />
      {avisoApp ? (
        <div className={`pc-aviso-subida pc-aviso-subida--${avisoApp.tono}`} role={avisoApp.tono === "error" ? "alert" : "status"}>
          <Icono nombre={avisoApp.tono === "ok" ? "check-circulo" : "alerta"} tam={16} />
          <span className="pc-aviso-subida__texto">{avisoApp.texto}</span>
          <button type="button" className="pc-icono pc-aviso-subida__cerrar" onClick={() => setAvisoApp(null)} aria-label="Cerrar el aviso">
            <Icono nombre="cerrar" tam={14} />
          </button>
        </div>
      ) : null}
      <VentanaAjustes abierta={ajustesAbierto} directo={ajustesDirecto} seccion={parteAjustes} alElegir={(id) => setParteAjustes(parteVisible(id) ?? "cuenta")} alCerrar={() => setAjustesAbierto(false)} datos={ajustes} preferencias={preferencias} />
      {entrada ? <EntradaPanel alCambiar={setEntrada} /> : null}
      {/* Lo nuevo de esta versión: una sola vez, junto a «Tu equipo» (en compu, el menú; en celular, la barra de abajo) */}
      <Novedad
        clave="equipo"
        anclas={['.pc-hoy-equipo a[href$="vista=equipo"]', '.pc-barra-movil [aria-controls="pc-menu"]']}
        titulo="Tu equipo ya trabaja para ti"
        texto="Pídele lo que sea a Atendel: él se lo encarga a Aura, Altair, Rigel o Mira, y ves a cada uno trabajando."
        accion={{ texto: "Conoce a tu equipo", href: hrefs.equipo }}
        puede={listo && !entrada && !ajustesAbierto && buscar === null && !cajon && conectar === null && aprobar === null}
        visto={activa === "equipo"}
      />
      {flotantes}
    </div>
  );
}

/* ---------- Tu cuenta (al pie) ---------- */

function MenuCuenta({ usuario, elementos }: { usuario: { nombre: string; plan: string }; elementos: ElementoCuenta[] }) {
  const [abierto, setAbierto] = useState(false);
  const [cerrando, setCerrando] = useState(false);
  const antes = useRef(false);
  useEffect(() => {
    if (antes.current && !abierto) {
      setCerrando(true);
      const t = window.setTimeout(() => setCerrando(false), 120);
      antes.current = abierto;
      return () => window.clearTimeout(t);
    }
    antes.current = abierto;
    setCerrando(false);
  }, [abierto]);
  const id = useId();
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const inicial = (usuario.nombre.trim()[0] ?? "?").toLocaleUpperCase("es-MX");

  useEffect(() => {
    if (!abierto) return;
    raiz.current?.querySelector<HTMLElement>(".pc-cuenta__lista a, .pc-cuenta__lista button")?.focus({ preventScroll: true });
    const fuera = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAbierto(false);
        boton.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("pointerdown", fuera);
    window.addEventListener("keydown", tecla);
    return () => {
      window.removeEventListener("pointerdown", fuera);
      window.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  return (
    <div ref={raiz} className="pc-cuenta">
      <button ref={boton} type="button" className="pc-cuenta__boton" aria-expanded={abierto} aria-controls={id} onClick={() => setAbierto((a) => !a)}>
        <span className="pc-cuenta__inicial" aria-hidden="true">
          {inicial}
        </span>
        <span className="pc-cuenta__nombre">{usuario.nombre}</span>
        <span className="pc-cuenta__plan">· {usuario.plan}</span>
        <Icono nombre="chevron" tam={14} trazo={2} />
      </button>
      {abierto || cerrando ? (
        <ul id={id} className="pc-cuenta__lista" data-cerrando={abierto ? undefined : ""} {...(abierto ? {} : INERTE)}>
          {elementos.map((e) => (
            <li key={e.id}>
              {e.href ? (
                <Enlace href={e.href} className={`pc-cuenta__item${e.peligroso ? " pc-cuenta__item--peligro" : ""}`} onClick={() => setAbierto(false)}>
                  <Icono nombre={e.icono} tam={16} />
                  <span className="pc-cuenta__textos">
                    <span>{e.etiqueta}</span>
                    {e.detalle ? <span className="pc-cuenta__detalle">{e.detalle}</span> : null}
                  </span>
                </Enlace>
              ) : (
                <button
                  type="button"
                  className={`pc-cuenta__item${e.peligroso ? " pc-cuenta__item--peligro" : ""}`}
                  onClick={() => {
                    setAbierto(false);
                    e.alElegir?.();
                  }}
                >
                  <Icono nombre={e.icono} tam={16} />
                  <span className="pc-cuenta__textos">
                    <span>{e.etiqueta}</span>
                    {e.detalle ? <span className="pc-cuenta__detalle">{e.detalle}</span> : null}
                  </span>
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ---------- Buscador (⌘K) ---------- */

const sinAcentos = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function Buscador({ abierto, instantaneo, alCerrar, indice }: { abierto: boolean; instantaneo: boolean; alCerrar: () => void; indice: ResultadoBusqueda[] }) {
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const entrada = useRef<HTMLInputElement>(null);
  const local = useContext(ContextoNavegar);
  const router = useRouter();
  const id = useId();

  const resultados = useMemo(() => {
    const t = sinAcentos(q.trim());
    const lista = t ? indice.filter((r) => sinAcentos(`${r.titulo} ${r.detalle ?? ""} ${r.grupo} ${r.claves ?? ""}`).includes(t)) : indice.filter((r) => r.grupo === "Secciones" || r.grupo === "Tu equipo");
    return lista.slice(0, 12);
  }, [q, indice]);

  useEffect(() => {
    if (!abierto) return;
    setQ("");
    setCursor(0);
    entrada.current?.focus({ preventScroll: true });
  }, [abierto]);

  const ir = useCallback(
    (r: ResultadoBusqueda | undefined) => {
      if (!r) return;
      alCerrar();
      if (local) local(r.href);
      else router.push(r.href);
    },
    [alCerrar, local, router],
  );

  return (
    <Modal abierto={abierto} alCerrar={alCerrar} titulo="Buscar en tu panel" instantaneo={instantaneo} ancho="ancho" className="pc-buscador">
      <div className="pc-buscador__campo">
        <Icono nombre="buscar" tam={18} />
        <input
          ref={entrada}
          className="pc-buscador__entrada"
          placeholder="Secciones, conversaciones…"
          value={q}
          role="combobox"
          aria-expanded="true"
          aria-controls={`${id}-r`}
          aria-activedescendant={resultados[cursor] ? `${id}-${cursor}` : undefined}
          aria-label="Buscar"
          onChange={(e) => {
            setQ(e.target.value);
            setCursor(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setCursor((c) => Math.min(c + 1, resultados.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setCursor((c) => Math.max(c - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              ir(resultados[cursor]);
            }
          }}
        />
      </div>
      <ul id={`${id}-r`} className="pc-buscador__lista" role="listbox" aria-label="Resultados">
        {resultados.map((r, i) => (
          <li
            key={r.id}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === cursor}
            className="pc-buscador__fila"
            onPointerEnter={() => setCursor(i)}
            onClick={() => ir(r)}
          >
            <Icono nombre={r.icono ?? (r.agentes?.length ? "mensaje" : "flecha")} tam={18} />
            <span className="pc-buscador__textos">
              <span className="pc-buscador__titulo">{r.titulo}</span>
              {r.detalle ? <span className="pc-buscador__detalle">{r.detalle}</span> : null}
            </span>
            <span className="pc-buscador__grupo">{r.grupo}</span>
          </li>
        ))}
        {resultados.length === 0 ? <li className="pc-buscador__nada">Nada coincide con “{q}”.</li> : null}
      </ul>
    </Modal>
  );
}
