"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { Giro, Icono } from "@/components/base/Iconos";
import { APP_POR_ID, CATALOGO } from "@/lib/conexiones/catalogo";
import { LOGO_APP } from "@/lib/conexiones/logos";
import { RUTAS, type AppConectable, type CategoriaApp, type EstadoAppPersona, type IdApp, type Proveedor } from "@/lib/nucleo-tipos";
import { AvatarAgente, nombresDe } from "../Mensajes";
import { Desplegable, Enlace, Modal, Pildoras, Subtitulo, Vacio, claseBoton, retrasoEscalon } from "../Piezas";
import { mensajeDe, useFuenteNegocio } from "./fuente";
import { CATEGORIAS_APP } from "./textos";

const NOMBRE_PROVEEDOR: Record<Proveedor, string> = {
  google: "Google",
  microsoft: "Microsoft",
  notion: "Notion",
  canva: "Canva",
  asana: "Asana",
  zapier: "Zapier",
  pipedream: "Más apps",
  meta: "Meta",
  telegram: "Telegram",
  puentes: "Zapier, Make o n8n",
  mcp: "Conector MCP",
  calendly: "Calendly",
  zoom: "Zoom",
  dropbox: "Dropbox",
  slack: "Slack",
  trello: "Trello",
  airtable: "Airtable",
  hubspot: "HubSpot",
  stripe: "Stripe",
  mercadopago: "Mercado Pago",
  mercadolibre: "Mercado Libre",
  shopify: "Shopify",
  tiendanube: "Tiendanube",
  facturapi: "Facturapi",
  acuity: "Acuity Scheduling",
  todoist: "Todoist",
  simplybook: "SimplyBook.me",
  setmore: "Setmore",
  agendapro: "AgendaPro",
  paypal: "PayPal",
  conekta: "Conekta",
  openpay: "Openpay",
  square: "Square",
  facturama: "Facturama",
  alegra: "Alegra",
  holded: "Holded",
  zoho: "Zoho",
  quickbooks: "QuickBooks",
  pipedrive: "Pipedrive",
  kommo: "Kommo",
  typeform: "Typeform",
  mailchimp: "Mailchimp",
};

/** Lo que se ve en la insignia de cada estado. */
const INSIGNIA: Record<EstadoAppPersona["estado"], { texto: string; tono: string }> = {
  conectada: { texto: "Conectada", tono: "exito" },
  desconectada: { texto: "Sin conectar", tono: "neutro" },
  sin_configurar: { texto: "Falta configurar", tono: "atencion" },
  en_camino: { texto: "Muy pronto", tono: "azul" },
  error: { texto: "Dejó de funcionar", tono: "error" },
};

/** Para quien administra Atendel: lo que hay que hacer en el portal de cada proveedor (la guía completa: docs/configurar-apps.md). */
const PASOS_CONFIGURAR: Partial<Record<Proveedor, string[]>> = {
  google: [
    "En Google Cloud, crea un proyecto y activa las APIs de las apps que vas a usar (Gmail, Calendar, Drive, Sheets, Picker…).",
    "En la pantalla de permisos (OAuth), agrega los permisos que pide la guía.",
    "Crea un «ID de cliente de OAuth» de tipo aplicación web y pega la dirección de regreso de abajo.",
  ],
  microsoft: [
    "En Azure, en «Registros de aplicaciones», registra una app para cuentas de cualquier organización y personales.",
    "Pega la dirección de regreso de abajo como «Web», agrega los permisos de la guía y crea un secreto de cliente.",
  ],
  asana: ["En Asana (app.asana.com/0/my-apps), crea una app y pídele acceso a su servidor MCP.", "Pega la dirección de regreso de abajo y copia su Client ID y Client Secret a Vercel (ASANA_CLIENT_ID y ASANA_CLIENT_SECRET)."],
  meta: ["En Meta for Developers, crea una app de negocio y agrega los productos que vas a usar.", "Pega la dirección de regreso de abajo. Para usarla con cualquier cuenta, Meta revisa la app."],
};
const PASOS_CONFIGURAR_OTRO = (p: Proveedor) => [`En el portal para desarrolladores de ${NOMBRE_PROVEEDOR[p]}, registra una app de Atendel con los permisos de la guía.`, "Pega la dirección de regreso de abajo."];

/** Para la persona: cómo sacar SU llave en las apps que se conectan por llave. */
const PASOS_LLAVE: Partial<Record<Proveedor, string[]>> = {
  mcp: [
    "En Zapier MCP (mcp.zapier.com), Make, n8n Cloud (nodo «MCP Server Trigger») o Stripe, crea tu servidor MCP y elige qué acciones puede usar Atendel.",
    "Copia su dirección (por ejemplo, https://mcp.zapier.com/api/mcp/s/…/mcp) y pégala aquí. Si te dio una llave, pégala después de un espacio.",
  ],
  puentes: [
    "En Zapier, Make o n8n crea un escenario que empiece con «Webhook» (Catch Hook, Custom webhook o el nodo Webhook) y, después, lo que quieras que haga en tus apps.",
    "Copia la dirección del webhook (https://hooks.zapier.com/…, https://hook….make.com/… o https://….app.n8n.cloud/webhook/…) y pégala aquí: Atendel le manda una prueba para que tu escenario conozca los datos.",
  ],
  telegram: ["En Telegram, abre @BotFather y escribe /newbot (o /mybots si ya tienes el bot de tu negocio).", "Copia el token que te da y pégalo aquí."],
  stripe: ["En Stripe, entra a Desarrolladores → Claves de API.", "Crea una clave restringida con permisos de lectura (y de escritura en Payment Links, Products, Prices y Refunds si quieres que haga links de pago o reembolsos), cópiala y pégala aquí."],
  airtable: [
    "En Airtable, entra a Developer hub → Personal access tokens.",
    "Crea un token con data.records:read y schema.bases:read (y data.records:write si quieres que Atendel agregue registros), elige tus bases, cópialo y pégalo aquí.",
  ],
  trello: ["En Trello, entra a la administración de Power-Ups y genera tu llave de API y tu token (con permiso de leer y escribir).", "Pégalos aquí juntos, separados por dos puntos: APIkey:token."],
  todoist: ["En Todoist, entra a Configuración → Integraciones → Desarrollador.", "Copia tu «Token de la API» y pégalo aquí."],
  facturapi: ["En Facturapi, entra a tu panel → Llaves de API.", "Copia tu llave secreta y pégala aquí."],
  acuity: ["En Acuity, entra a Integraciones → API y copia tu User ID y tu API key.", "Pégalos aquí juntos, separados por dos puntos: UserID:APIkey."],
  simplybook: ["En SimplyBook.me, entra a Plugins → API y activa la API; crea una clave de API de usuario.", "Pégala aquí así: empresa:usuario:clave (nunca tu contraseña)."],
  paypal: ["En developer.paypal.com crea una app REST de tu negocio y activa “Transaction search”.", "Copia su Client ID y su Secret y pégalos aquí así: ClientID:Secret."],
  conekta: ["En tu panel de Conekta, entra a Desarrolladores → API keys.", "Copia tu llave privada (empieza con key_) y pégala aquí."],
  openpay: ["En tu panel de Openpay, entra a Configuración → Llaves de API.", "Pégalas aquí así: MerchantID:llave privada (sk_…)."],
  facturama: ["Usa el usuario y la contraseña de tu cuenta de API de Facturama (no la de tu correo).", "Pégalos aquí así: usuario:contraseña. Atendel solo lee tus facturas: no timbra ni cancela."],
  alegra: ["En Alegra, entra a Configuración → Integraciones → API y copia tu token.", "Pégalo aquí junto con tu correo, así: correo:token."],
  holded: ["En Holded, entra a Ajustes → API y crea una clave. Para que Atendel también guarde contactos y cree presupuestos y facturas, dale permiso de escritura.", "Cópiala y pégala aquí."],
};


const sinAcentos = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Lo que regresa el permiso cuando algo falla (&error=… del callback de D), en español sencillo. */
const ERRORES_CONEXION: Record<string, string> = {
  cancelado: "Cancelaste el permiso. Cuando quieras, vuelve a intentarlo.",
  permiso_escribir: "No se dio el permiso para hacer cosas en esa app. Atendel te deja todo listo, pero no lo puede mandar por ti.",
  estado: "El permiso tardó mucho o no coincide. Vuelve a conectar.",
  configuracion: "Falta configurar esta app en Vercel. Revisa «Cómo configurarlo» en su tarjeta.",
  intercambio: "La app no confirmó el permiso. Vuelve a intentarlo en un momento.",
  permiso: "Faltaron permisos de lectura. Vuelve a conectar y acepta todos los que pide.",
  guardar: "Se dio el permiso, pero no se pudo guardar la conexión. Vuelve a intentarlo.",
};

type TipoCuadro = "desconectar" | "configurar" | "demo" | "llave" | "dato" | "entrada" | "biblioteca";
type Cuadro = { tipo: TipoCuadro; app: AppConectable } | null;

/**
 * Las apps OAuth que necesitan un dato antes de ir al permiso (Shopify: el
 * dominio de la tienda). Se manda a RUTAS.conectar como &<param>=<valor>.
 */
const DATO_CONECTAR: Partial<Record<Proveedor, { param: string; etiqueta: string; ayuda: string; ejemplo: string; normalizar: (t: string) => string | null }>> = {
  shopify: {
    param: "shop",
    etiqueta: "El dominio de tu tienda",
    ayuda: "Lo ves en Shopify, en Configuración → Dominios. Termina en .myshopify.com.",
    ejemplo: "mitienda.myshopify.com",
    normalizar: (t) => {
      const v = t.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      const d = v.includes(".") ? v : `${v}.myshopify.com`;
      return /^[a-z0-9][a-z0-9-]{0,60}\.myshopify\.com$/.test(d) ? d : null;
    },
  },
  kommo: {
    param: "subdomain",
    etiqueta: "La dirección de tu cuenta de Kommo",
    ayuda: "Es la que ves en el navegador al entrar a Kommo. Termina en .kommo.com.",
    ejemplo: "miempresa.kommo.com",
    normalizar: (t) => {
      const v = t.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/\.kommo\.com$/, "");
      return /^[a-z0-9][a-z0-9-]{0,62}$/.test(v) ? v : null;
    },
  },
};

/** En "Todas" (sin buscar), cuántas apps se ven por categoría antes de "Ver las N". */
const POR_CATEGORIA = 4;
/** Primero lo que ya usas, luego lo que puedes conectar, al final lo que está en camino. */
const ORDEN_ESTADO: Record<EstadoAppPersona["estado"], number> = { conectada: 0, error: 1, desconectada: 2, sin_configurar: 3, en_camino: 4 };

/**
 * Apps conectadas: el catálogo de D (src/lib/conexiones/catalogo.ts) por
 * categorías, con un buscador y un filtro arriba, y el estado de cada app
 * (GET /api/apps). Cada tarjeta dice quién la usa, qué puede hacer la IA y
 * su botón según el estado: conectada (Desconectar, con confirmación),
 * desconectada (Conectar → OAuth, o el campo para pegar TU llave), sin
 * configurar (qué falta en Vercel y cómo), en camino (Avísame, que se
 * guarda) o con error (Vuelve a conectar). En /pruebalo no hay OAuth ni se
 * guardan llaves: el modal explica qué pasaría en tu cuenta real.
 */
export function AppsNegocio({
  conectada,
  error: errorConexion,
  app: appError,
}: {
  /** ?conectada=<app>: se acaba de regresar del permiso. */
  conectada?: string | null;
  /** ?error=<código>&app=<app>: el permiso no salió. */
  error?: string | null;
  app?: string | null;
}) {
  const fuente = useFuenteNegocio();
  const id = useId();
  const [estados, setEstados] = useState<EstadoAppPersona[] | null>(null);
  const [cargaError, setCargaError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [cuadro, setCuadro] = useState<Cuadro>(null);
  const [ocupada, setOcupada] = useState<IdApp | null>(null);
  const [aviso, setAviso] = useState<{ tono: "ok" | "error"; texto: string } | null>(null);
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<"todas" | "conectadas" | CategoriaApp>("todas");

  const cargar = useCallback(async () => {
    try {
      setEstados(await fuente.listarApps());
      setCargaError(null);
    } catch (e) {
      setCargaError(mensajeDe(e, "No se pudo leer el estado de tus apps."));
    }
  }, [fuente]);

  useEffect(() => {
    void cargar();
  }, [cargar, intento]);

  // Al regresar del permiso (?conectada=gmail): el aviso, y se quita de la dirección (al recargar ya no sale)
  useEffect(() => {
    const app = conectada ? APP_POR_ID[conectada as IdApp] : undefined;
    const fallo = appError ? APP_POR_ID[appError as IdApp] : undefined;
    if (app) setAviso({ tono: "ok", texto: `Listo: ${app.nombre} quedó conectada. ${nombresDe(app.agentes)} ya la puede${app.agentes.length > 1 ? "n" : ""} usar.` });
    else if (errorConexion) setAviso({ tono: "error", texto: `${fallo ? `${fallo.nombre}: ` : ""}${ERRORES_CONEXION[errorConexion] ?? "No se pudo conectar. Vuelve a intentarlo."}` });
    else return;
    const url = new URL(window.location.href);
    for (const k of ["conectada", "error", "app"]) url.searchParams.delete(k);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [conectada, errorConexion, appError]);

  useEffect(() => {
    if (aviso?.tono !== "ok") return;
    const t = window.setTimeout(() => setAviso(null), 6000);
    return () => window.clearTimeout(t);
  }, [aviso]);

  const estadoDe = useCallback((app: IdApp): EstadoAppPersona => estados?.find((e) => e.id === app) ?? { id: app, estado: "desconectada" }, [estados]);

  const avisame = async (app: AppConectable, quiere: boolean) => {
    setOcupada(app.id);
    try {
      await fuente.avisame(app.id, quiere);
      setEstados((l) => (l ?? []).map((e) => (e.id === app.id ? { ...e, avisame: quiere } : e)));
      setAviso({ tono: "ok", texto: quiere ? `Te avisaremos cuando ${app.nombre} esté lista.` : `Ya no te avisaremos de ${app.nombre}.` });
    } catch (e) {
      setAviso({ tono: "error", texto: mensajeDe(e, "No se pudo guardar. Intenta de nuevo.") });
    } finally {
      setOcupada(null);
    }
  };

  const desconectar = async (app: AppConectable) => {
    if (!app.proveedor) return;
    setOcupada(app.id);
    try {
      const r = await fuente.desconectar(app.proveedor, app.id);
      const proveedor = NOMBRE_PROVEEDOR[app.proveedor];
      const siguen = r.quedan.map((id) => APP_POR_ID[id]?.nombre).filter(Boolean);
      setCuadro(null);
      setAviso({
        tono: "ok",
        texto: siguen.length
          ? `Se desconectó ${app.nombre}. Con tu cuenta de ${proveedor} siguen conectadas: ${siguen.join(", ")}.`
          : r.revocada
            ? `Se desconectó ${app.nombre} y se quitó el permiso en tu cuenta de ${proveedor}.`
            : `Se desconectó ${app.nombre}.${app.proveedor === "microsoft" ? " Quita también el permiso en tu cuenta de Microsoft (la guía dice dónde)." : ""}`,
      });
      await cargar();
    } catch (e) {
      setCuadro(null);
      setAviso({ tono: "error", texto: mensajeDe(e, "No se pudo desconectar. Intenta de nuevo.") });
    } finally {
      setOcupada(null);
    }
  };

  const conectadas = useMemo(() => CATALOGO.filter((a) => estadoDe(a.id).estado === "conectada"), [estadoDe]);
  const visibles = useMemo(() => {
    const t = sinAcentos(q.trim());
    return CATALOGO.filter((a) => {
      if (filtro === "conectadas" ? estadoDe(a.id).estado !== "conectada" : filtro !== "todas" && a.categoria !== filtro) return false;
      if (!t) return true;
      return sinAcentos(`${a.nombre} ${a.puede} ${a.proveedor ? NOMBRE_PROVEEDOR[a.proveedor] : ""} ${nombresDe(a.agentes)}`).includes(t);
    });
  }, [q, filtro, estadoDe]);

  if (cargaError) {
    return (
      <Vacio
        icono="alerta"
        titulo="No se pudo leer el estado de tus apps"
        texto={cargaError}
        accion={
          <button type="button" className={claseBoton("borde", true)} onClick={() => setIntento((n) => n + 1)}>
            <Icono nombre="repetir" tam={16} />
            Intentar de nuevo
          </button>
        }
      />
    );
  }
  if (!estados) {
    return (
      <p className="pc-cargando" role="status">
        <Giro /> Revisando tus apps…
      </p>
    );
  }

  let n = 0;
  // Desconectar quita la cuenta del proveedor: se dice qué otras apps se van con ella
  const cuadroApp = cuadro?.app;
  const otrasMismaCuenta = cuadroApp?.proveedor ? conectadas.filter((a) => a.proveedor === cuadroApp.proveedor && a.id !== cuadroApp.id) : [];
  const cuentaCuadro = cuadroApp ? estadoDe(cuadroApp.id).cuenta : undefined;
  const faltaCuadro = cuadroApp ? (estadoDe(cuadroApp.id).falta ?? []) : [];
  const categorias = CATEGORIAS_APP.filter((c) => CATALOGO.some((a) => a.categoria === c.id));
  const buscando = Boolean(q.trim());
  // «Tus apps» arriba: las conectadas que pasan el buscador (con «Todas» o «Conectadas»)
  const tuyas = filtro === "todas" || filtro === "conectadas" ? visibles.filter((a) => estadoDe(a.id).estado === "conectada") : [];
  const verTuyas = tuyas.length > 0;

  return (
    <>
      <p className="pc-apps__resumen">
        {conectadas.length
          ? `Tu equipo entra a ${conectadas.length === 1 ? "1 app" : `${conectadas.length} apps`}: ${conectadas.map((a) => a.nombre).join(", ")}. Lo que hace en ellas sigue lo que elegiste en «Autonomía».`
          : "Conecta las apps que ya usas para que tu equipo trabaje con tus correos, tu agenda, tus cobros y tus archivos. Lo que hace en ellas sigue lo que elegiste en «Autonomía»."}
      </p>

      {/* Arriba, como un directorio: el buscador, «Todas / Conectadas» y la categoría */}
      <div className="pc-apps__barra">
        <span className="pc-apps__buscar">
          <Icono nombre="buscar" tam={16} />
          <input
            className="pc-campo__entrada"
            type="search"
            aria-label="Buscar una app"
            placeholder="Buscar una app: Gmail, Stripe, WhatsApp…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={60}
          />
        </span>
        <Pildoras
          className="pc-apps__filtro"
          etiqueta="Mostrar"
          activa={filtro === "conectadas" ? "conectadas" : "todas"}
          alElegir={(v) => setFiltro(v as "todas" | "conectadas")}
          opciones={[
            { id: "todas", etiqueta: "Todas", cuenta: CATALOGO.length },
            { id: "conectadas", etiqueta: "Conectadas", cuenta: conectadas.length },
          ]}
        />
        <Desplegable
          etiqueta="Categoría"
          activa={filtro === "todas" || filtro === "conectadas" ? "todas" : filtro}
          alElegir={(v) => setFiltro(v as typeof filtro)}
          opciones={[{ id: "todas", etiqueta: "Todas las categorías" }, ...categorias.map((c) => ({ id: c.id, etiqueta: c.etiqueta }))]}
        />
      </div>

      <p className="pc-oculto" role="status" aria-live="polite">
        {aviso?.tono === "ok" ? aviso.texto : ""}
      </p>
      {aviso ? (
        <p className={`pc-docs__aviso${aviso.tono === "error" ? " pc-docs__aviso--error" : ""}`} role={aviso.tono === "error" ? "alert" : undefined} aria-hidden={aviso.tono === "ok" ? true : undefined}>
          <Icono nombre={aviso.tono === "ok" ? "check-circulo" : "alerta"} tam={16} />
          {aviso.texto}
        </p>
      ) : null}

      {visibles.length === 0 ? (
        <Vacio
          icono="buscar"
          titulo={q.trim() ? `Ninguna app coincide con «${q.trim()}»` : "Todavía no hay apps conectadas"}
          texto={q.trim() ? "Prueba con otro nombre o quita el filtro." : "Elige una en «Todas» y conéctala con tu cuenta."}
          accion={
            <button
              type="button"
              className={claseBoton("borde", true)}
              onClick={() => {
                setQ("");
                setFiltro("todas");
              }}
            >
              Ver todas
            </button>
          }
        />
      ) : (
        <div key={`${filtro}|${q.trim() ? "q" : ""}`}>
          {/* Tus apps: las que ya usas, en lista (con su cuenta y «Desconectar») */}
          {verTuyas ? (
            <section aria-labelledby={`${id}-tuyas`} className="pc-apps__grupo">
              <Subtitulo
                id={`${id}-tuyas`}
                extra={
                  filtro === "todas" && !buscando ? (
                    <button type="button" className="pc-apps__ver" onClick={() => setFiltro("conectadas")}>
                      Ver las {conectadas.length}
                      <Icono nombre="chevron-derecha" tam={14} trazo={2} />
                    </button>
                  ) : (
                    <span className="cifras">{tuyas.length}</span>
                  )
                }
              >
                Tus apps
              </Subtitulo>
              <ul className="pc-apps pc-apps--lista">
                {tuyas.map((app) => (
                  <FilaApp key={app.id} lista app={app} estado={estadoDe(app.id)} indice={n++} ocupada={ocupada === app.id} demo={fuente.demo} alAvisame={(qq) => avisame(app, qq)} alAbrir={(tipo) => setCuadro({ tipo, app })} />
                ))}
              </ul>
            </section>
          ) : null}
          {/* Las demás, por categoría y en dos columnas (las conectadas ya salen arriba) */}
          {filtro === "conectadas"
            ? null
            : categorias.map((cat) => {
                const apps = visibles
                  .filter((a) => a.categoria === cat.id && !(verTuyas && estadoDe(a.id).estado === "conectada"))
                  .sort((a, b) => ORDEN_ESTADO[estadoDe(a.id).estado] - ORDEN_ESTADO[estadoDe(b.id).estado]);
                if (!apps.length) return null;
                const resumir = filtro === "todas" && !buscando && apps.length > POR_CATEGORIA + 1;
                const mostradas = resumir ? apps.slice(0, POR_CATEGORIA) : apps;
                return (
                  <section key={cat.id} aria-labelledby={`${id}-${cat.id}`} className="pc-apps__grupo">
                    <Subtitulo
                      id={`${id}-${cat.id}`}
                      extra={
                        resumir ? (
                          <button type="button" className="pc-apps__ver" onClick={() => setFiltro(cat.id)}>
                            Ver las {apps.length}
                            <Icono nombre="chevron-derecha" tam={14} trazo={2} />
                          </button>
                        ) : (
                          <span className="cifras">{apps.length}</span>
                        )
                      }
                    >
                      {cat.etiqueta}
                    </Subtitulo>
                    <ul className="pc-apps pc-apps--filas">
                      {mostradas.map((app) => (
                        <FilaApp key={app.id} app={app} estado={estadoDe(app.id)} indice={n++} ocupada={ocupada === app.id} demo={fuente.demo} alAvisame={(qq) => avisame(app, qq)} alAbrir={(tipo) => setCuadro({ tipo, app })} />
                      ))}
                    </ul>
                  </section>
                );
              })}
        </div>
      )}

      {/* Desconectar: pide confirmación */}
      <Modal
        abierto={cuadro?.tipo === "desconectar"}
        alCerrar={() => ocupada === null && setCuadro(null)}
        titulo={cuadroApp ? `¿Desconectar ${cuadroApp.nombre}?` : "¿Desconectar?"}
        descripcion={cuadroApp ? `${nombresDe(cuadroApp.agentes)} ya no podrá${cuadroApp.agentes.length > 1 ? "n" : ""} entrar a ${cuadroApp.nombre}${cuentaCuadro ? ` (${cuentaCuadro})` : ""}.` : undefined}
        pie={
          <>
            <button type="button" className={claseBoton("fantasma")} onClick={() => setCuadro(null)} disabled={ocupada !== null}>
              Cancelar
            </button>
            <button type="button" className={claseBoton("principal")} onClick={() => cuadroApp && desconectar(cuadroApp)} disabled={ocupada !== null} aria-busy={ocupada !== null || undefined}>
              {ocupada ? <Giro /> : null}
              {ocupada ? "Desconectando…" : "Desconectar"}
            </button>
          </>
        }
      >
        <p className="pc-modal__nota">
          {cuadroApp?.proveedor
            ? otrasMismaCuenta.length
              ? `Tu cuenta de ${NOMBRE_PROVEEDOR[cuadroApp.proveedor]} sigue conectada para ${otrasMismaCuenta.map((a) => a.nombre).join(", ")}.`
              : cuadroApp.proveedor === "microsoft"
                ? "Es la última app de tu cuenta de Microsoft: Atendel borra la conexión, y el permiso se quita en tu cuenta de Microsoft (la guía docs/configurar-apps.md dice dónde)."
                : `Es la última app de tu cuenta de ${NOMBRE_PROVEEDOR[cuadroApp.proveedor]}: Atendel borra la conexión y quita el permiso.`
            : null}{" "}
          {fuente.demo ? "Es un ejemplo: aquí no se revoca nada." : "Puedes volver a conectarla cuando quieras."}
        </p>
      </Modal>

      {/* Falta configurar: qué poner en Vercel, en corto */}
      <Modal
        abierto={cuadro?.tipo === "configurar"}
        alCerrar={() => setCuadro(null)}
        ancho="ancho"
        titulo={cuadroApp?.proveedor ? `Configurar ${NOMBRE_PROVEEDOR[cuadroApp.proveedor]} en Vercel` : "Configurar en Vercel"}
        descripcion="Esto lo hace quien administra Atendel, una sola vez. Nunca pegues claves en el chat."
        pie={
          <button type="button" className={claseBoton("principal")} onClick={() => setCuadro(null)}>
            Entendido
          </button>
        }
      >
        {cuadroApp?.proveedor ? (
          <div className="pc-guia">
            <ol className="pc-guia__pasos">
              {(PASOS_CONFIGURAR[cuadroApp.proveedor] ?? PASOS_CONFIGURAR_OTRO(cuadroApp.proveedor)).map((p) => (
                <li key={p}>{p}</li>
              ))}
              <li>
                En Vercel, en Settings → Environment Variables, agrega{" "}
                {faltaCuadro.length
                  ? faltaCuadro.map((v, i) => (
                      <span key={v}>
                        <code className="pc-codigo">{v}</code>
                        {i < faltaCuadro.length - 2 ? ", " : i === faltaCuadro.length - 2 ? " y " : ""}
                      </span>
                    ))
                  : "las variables de la guía"}{" "}
                y vuelve a publicar.
              </li>
            </ol>
            <p className="pc-guia__regreso">
              Dirección de regreso:
              <code className="pc-codigo pc-codigo--bloque">{`${window.location.origin}${RUTAS.callback(cuadroApp.proveedor)}`}</code>
            </p>
            <p className="pc-modal__nota">
              La guía completa, paso por paso, está en <code className="pc-codigo">docs/configurar-apps.md</code> del proyecto.
            </p>
          </div>
        ) : null}
      </Modal>

      {/* Shopify (y las que pidan un dato antes del permiso) */}
      <ModalDato app={cuadro?.tipo === "dato" ? cuadroApp : undefined} alCerrar={() => setCuadro(null)} />

      {/* Las apps por llave: el campo para pegar TU llave (se guarda cifrada y no se vuelve a mostrar) */}
      <ModalLlave
        app={cuadro?.tipo === "llave" ? cuadroApp : undefined}
        alCerrar={() => setCuadro(null)}
        alGuardar={async (llave) => {
          const app = cuadroApp;
          if (!app?.proveedor) return;
          const estado = await fuente.guardarLlave(app.proveedor, app.id, llave);
          setEstados((l) => (l ?? []).map((e) => (e.id === app.id ? { ...estado, id: app.id } : e)));
          setCuadro(null);
          setAviso({ tono: "ok", texto: `Listo: ${app.nombre} quedó conectada${estado.cuenta ? ` como ${estado.cuenta}` : ""}. ${nombresDe(app.agentes)} ya la puede${app.agentes.length > 1 ? "n" : ""} usar.` });
        }}
      />

      {/* Zapier, Make o n8n: la dirección secreta para que tus apps le avisen a Atendel */}
      <ModalEntrada abierto={cuadro?.tipo === "entrada"} alCerrar={() => setCuadro(null)} />
      <ModalBiblioteca abierto={cuadro?.tipo === "biblioteca"} alCerrar={() => setCuadro(null)} />

      {/* /pruebalo: no hay permiso de verdad */}
      <Modal
        abierto={cuadro?.tipo === "demo"}
        alCerrar={() => setCuadro(null)}
        titulo={cuadroApp ? `Conectar ${cuadroApp.nombre}` : "Conectar"}
        descripcion={cuadroApp?.proveedor ? `En tu cuenta real esto abre ${NOMBRE_PROVEEDOR[cuadroApp.proveedor]} para dar permiso.` : undefined}
        pie={
          <>
            <button type="button" className={claseBoton("fantasma")} onClick={() => setCuadro(null)}>
              Entendido
            </button>
            <Enlace href="/entrar" className={claseBoton("principal")}>
              Crear mi cuenta
            </Enlace>
          </>
        }
      >
        {cuadroApp ? (
          <div className="pc-guia">
            <p>
              Eliges tu cuenta, ves los permisos que pide y regresas aquí con la app conectada. Después, {nombresDe(cuadroApp.agentes)} {cuadroApp.agentes.length > 1 ? "pueden" : "puede"}{" "}
              {cuadroApp.puede.replace(/\. Solo lectura\.?$/, "").replace(/\.$/, "").replace(/^./, (c) => c.toLocaleLowerCase("es-MX"))}.
            </p>
            <p className="pc-modal__nota">Esto es un ejemplo: aquí no se abre ninguna cuenta.</p>
          </div>
        ) : null}
      </Modal>
    </>
  );
}

/** Un dato antes del permiso (Shopify: el dominio de la tienda), revisado aquí; luego, al OAuth con &<param>=. */
function ModalDato({ app, alCerrar }: { app?: AppConectable; alCerrar: () => void }) {
  const id = useId();
  const [valor, setValor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [yendo, setYendo] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const dato = app?.proveedor ? DATO_CONECTAR[app.proveedor] : undefined;

  useEffect(() => {
    if (app) window.setTimeout(() => campo.current?.focus(), 0);
    else {
      setValor("");
      setError(null);
      setYendo(false);
    }
  }, [app]);

  const seguir = (e: FormEvent) => {
    e.preventDefault();
    if (!app?.proveedor || !dato) return;
    const v = dato.normalizar(valor);
    if (!v) {
      setError(`Escríbelo como ${dato.ejemplo}.`);
      campo.current?.focus();
      return;
    }
    setYendo(true);
    window.location.assign(`${RUTAS.conectar(app.proveedor, app.id)}&${dato.param}=${encodeURIComponent(v)}`);
  };

  return (
    <Modal
      abierto={Boolean(app && dato)}
      alCerrar={alCerrar}
      titulo={app ? `Conectar ${app.nombre}` : "Conectar"}
      descripcion={app?.proveedor ? `Después se abre ${NOMBRE_PROVEEDOR[app.proveedor]} para dar permiso.` : undefined}
      pie={
        <>
          <button type="button" className={claseBoton("fantasma")} onClick={alCerrar}>
            Cancelar
          </button>
          <button type="submit" form={`${id}-form`} className={claseBoton("principal")} disabled={yendo} aria-busy={yendo || undefined}>
            {yendo ? <Giro /> : null}
            Seguir
          </button>
        </>
      }
    >
      {dato ? (
        <form id={`${id}-form`} className="pc-campo" onSubmit={seguir} noValidate>
          <label htmlFor={`${id}-dato`} className="pc-campo__etiqueta">
            {dato.etiqueta}
          </label>
          <input
            ref={campo}
            id={`${id}-dato`}
            className="pc-campo__entrada"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder={dato.ejemplo}
            maxLength={120}
            value={valor}
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}-ayuda${error ? ` ${id}-error` : ""}`}
            onChange={(e) => {
              setValor(e.target.value);
              if (error) setError(null);
            }}
          />
          {error ? (
            <p id={`${id}-error`} className="pc-error pc-link__error" role="alert">
              <Icono nombre="alerta" tam={14} />
              {error}
            </p>
          ) : null}
          <p id={`${id}-ayuda`} className="pc-modal__nota">
            {dato.ayuda}
          </p>
        </form>
      ) : null}
    </Modal>
  );
}

/** Pegar TU llave: campo de contraseña que se muestra u oculta, los pasos para sacarla y Guardar. */
/** La dirección secreta de entrada: se crea aquí y se ve una sola vez (en la base solo queda su huella). */
function ModalEntrada({ abierto, alCerrar }: { abierto: boolean; alCerrar: () => void }) {
  const fuente = useFuenteNegocio();
  const id = useId();
  const [direccion, setDireccion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [copiada, setCopiada] = useState(false);

  // Al cerrar, la dirección se olvida
  useEffect(() => {
    if (abierto) return;
    setDireccion(null);
    setError(null);
    setCopiada(false);
  }, [abierto]);

  async function crear() {
    if (creando) return;
    if (fuente.demo) {
      setError("Es un ejemplo: aquí no se crea ninguna dirección.");
      return;
    }
    setCreando(true);
    setError(null);
    setCopiada(false);
    try {
      const r = await fetch("/api/puentes/entrada", { method: "POST" });
      const j = (await r.json().catch(() => null)) as { direccion?: string; error?: string } | null;
      if (!r.ok || !j?.direccion) throw new Error(j?.error ?? "No se pudo crear la dirección. Intenta de nuevo.");
      setDireccion(j.direccion);
    } catch (e) {
      setError(mensajeDe(e, "No se pudo crear la dirección. Intenta de nuevo."));
    } finally {
      setCreando(false);
    }
  }

  async function quitar() {
    if (creando || fuente.demo) return;
    setCreando(true);
    setError(null);
    try {
      const r = await fetch("/api/puentes/entrada", { method: "DELETE" });
      if (!r.ok) throw new Error("No se pudo quitar la dirección. Intenta de nuevo.");
      setDireccion(null);
      setError("Listo: la dirección ya no sirve. Puedes crear otra cuando quieras.");
    } catch (e) {
      setError(mensajeDe(e, "No se pudo quitar la dirección. Intenta de nuevo."));
    } finally {
      setCreando(false);
    }
  }

  async function copiar() {
    if (!direccion) return;
    try {
      await navigator.clipboard.writeText(direccion);
      setCopiada(true);
    } catch {
      setError("No se pudo copiar: selecciónala y cópiala a mano.");
    }
  }

  return (
    <Modal
      abierto={abierto}
      alCerrar={() => !creando && alCerrar()}
      titulo="Que tus apps le avisen a Atendel"
      descripcion="Con esta dirección, tus escenarios de Zapier, Make o n8n le mandan avisos a Atendel (un cliente nuevo, una venta…). Llegan a tus avisos y tus agentes los pueden leer."
      pie={
        <>
          <button type="button" className={claseBoton("fantasma")} onClick={alCerrar} disabled={creando}>
            Cerrar
          </button>
          <button type="button" className={claseBoton("principal")} onClick={crear} disabled={creando} aria-busy={creando || undefined}>
            {creando ? <Giro /> : null}
            {creando ? "Creando…" : direccion ? "Crear otra" : "Crear dirección"}
          </button>
        </>
      }
    >
      <div className="pc-guia">
        <ol className="pc-guia__pasos">
          <li>En tu escenario agrega un paso que mande datos a una dirección: «Webhooks → POST» en Zapier, «HTTP → Make a request» en Make o «HTTP Request» en n8n.</li>
          <li>Pega tu dirección y manda JSON con «titulo» y «mensaje» (por ejemplo, «Cliente nuevo de Facebook» y su nombre y teléfono).</li>
        </ol>
        {direccion ? (
          <div className="pc-campo">
            <label htmlFor={`${id}-dir`} className="pc-campo__etiqueta">
              Tu dirección de entrada
            </label>
            <div className="pc-llave__fila">
              <input id={`${id}-dir`} className="pc-campo__entrada" readOnly value={direccion} spellCheck={false} onFocus={(e) => e.currentTarget.select()} />
              <button type="button" className={claseBoton("borde")} onClick={copiar}>
                {copiada ? "Copiada" : "Copiar"}
              </button>
            </div>
            <p className="pc-modal__nota">Guárdala: por seguridad solo se ve esta vez. Si la pierdes, crea otra (la anterior deja de servir).</p>
          </div>
        ) : (
          <>
            <p className="pc-modal__nota">Si ya tenías una, al crear otra la anterior deja de servir.</p>
            <button type="button" className={claseBoton("fantasma", true)} onClick={quitar} disabled={creando}>
              Quitar mi dirección
            </button>
          </>
        )}
        {error ? (
          <p className="pc-error pc-link__error" role="alert">
            <Icono nombre="alerta" tam={14} />
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

type AppBiblioteca = { slug: string; nombre: string; logo: string; descripcion: string };
type CuentaBiblioteca = { id: string; slug: string; nombre: string; logo: string; sana: boolean };

/** El logo de una app de la biblioteca (de Pipedream) o, si no trae, el ícono de «Más apps». */
function LogoBiblioteca({ src }: { src: string }) {
  return (
    <span className="pc-appf__icono" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- logo chico de Pipedream (48 px) */}
      <img src={src || LOGO_APP.mas_apps} alt="" width={18} height={18} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
    </span>
  );
}

/**
 * «Más apps»: la biblioteca de más de 3,000 apps (Pipedream Connect). Buscas, tocas «Conectar»,
 * das el permiso de esa app en la página de Pipedream y regresas. Arriba, las que ya conectaste.
 */
function ModalBiblioteca({ abierto, alCerrar }: { abierto: boolean; alCerrar: () => void }) {
  const id = useId();
  const [q, setQ] = useState("");
  const [apps, setApps] = useState<AppBiblioteca[]>([]);
  const [siguiente, setSiguiente] = useState<string | null>(null);
  const [cuentas, setCuentas] = useState<CuentaBiblioteca[]>([]);
  const [cargando, setCargando] = useState(false);
  const [ocupada, setOcupada] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pedido = useRef(0);

  const leerCuentas = useCallback(async () => {
    try {
      const r = await fetch("/api/pipedream/cuentas", { cache: "no-store" });
      const j = (await r.json().catch(() => null)) as { cuentas?: CuentaBiblioteca[]; error?: string } | null;
      if (!r.ok) throw new Error(j?.error ?? "No se pudieron leer tus apps.");
      setCuentas(j?.cuentas ?? []);
    } catch (e) {
      setError(mensajeDe(e, "No se pudieron leer tus apps."));
    }
  }, []);

  const buscar = useCallback(async (texto: string, despues?: string) => {
    const n = ++pedido.current;
    setCargando(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ q: texto.trim(), ...(despues ? { despues } : {}) });
      const r = await fetch(`/api/pipedream/apps?${qs}`, { cache: "no-store" });
      const j = (await r.json().catch(() => null)) as { apps?: AppBiblioteca[]; siguiente?: string | null; error?: string } | null;
      if (!r.ok) throw new Error(j?.error ?? "No se pudo buscar. Intenta de nuevo.");
      if (n !== pedido.current) return;
      setApps((antes) => (despues ? [...antes, ...(j?.apps ?? [])] : (j?.apps ?? [])));
      setSiguiente(j?.siguiente ?? null);
    } catch (e) {
      if (n === pedido.current) setError(mensajeDe(e, "No se pudo buscar. Intenta de nuevo."));
    } finally {
      if (n === pedido.current) setCargando(false);
    }
  }, []);

  // Al abrir: tus apps y las más populares; al escribir, busca (con una pausa corta)
  useEffect(() => {
    if (!abierto) return;
    void leerCuentas();
  }, [abierto, leerCuentas]);
  useEffect(() => {
    if (!abierto) return;
    const t = window.setTimeout(() => void buscar(q), q ? 300 : 0);
    return () => window.clearTimeout(t);
  }, [abierto, q, buscar]);
  useEffect(() => {
    if (abierto) return;
    setQ("");
    setApps([]);
    setSiguiente(null);
    setError(null);
  }, [abierto]);

  async function conectar(slug: string) {
    if (ocupada) return;
    setOcupada(slug);
    setError(null);
    try {
      const r = await fetch("/api/pipedream/conectar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ app: slug }) });
      const j = (await r.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!r.ok || !j?.url || !j.url.startsWith("https://pipedream.com/")) throw new Error(j?.error ?? "No se pudo abrir el permiso. Intenta de nuevo.");
      // El permiso de la app es en la página de Pipedream; al terminar regresa aquí
      window.location.assign(j.url);
    } catch (e) {
      setError(mensajeDe(e, "No se pudo abrir el permiso. Intenta de nuevo."));
      setOcupada(null);
    }
  }

  async function quitar(c: CuentaBiblioteca) {
    if (ocupada) return;
    setOcupada(c.id);
    setError(null);
    try {
      const r = await fetch(`/api/pipedream/cuentas?id=${encodeURIComponent(c.id)}`, { method: "DELETE" });
      const j = (await r.json().catch(() => null)) as { error?: string } | null;
      if (!r.ok) throw new Error(j?.error ?? `No se pudo quitar ${c.nombre}.`);
      setCuentas((l) => l.filter((x) => x.id !== c.id));
    } catch (e) {
      setError(mensajeDe(e, `No se pudo quitar ${c.nombre}.`));
    } finally {
      setOcupada(null);
    }
  }

  const conectadas = new Set(cuentas.map((c) => c.slug));

  return (
    <Modal
      abierto={abierto}
      alCerrar={alCerrar}
      ancho="ancho"
      titulo="Más apps"
      descripcion="Busca entre más de 3,000 apps y conéctalas aquí mismo. Cada una te pide su permiso una vez; lo que Atendel haga en ellas espera tu OK."
      pie={
        <button type="button" className={claseBoton("fantasma")} onClick={alCerrar}>
          Cerrar
        </button>
      }
    >
      <div className="pc-guia">
        <span className="pc-apps__buscar">
          <Icono nombre="buscar" tam={16} />
          <input
            id={`${id}-q`}
            className="pc-campo__entrada"
            type="search"
            aria-label="Buscar una app"
            placeholder="Busca una app: Facebook, Google Sheets, Calendly…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={80}
            autoComplete="off"
          />
        </span>

        {cuentas.length ? (
          <section aria-labelledby={`${id}-tuyas`}>
            <Subtitulo id={`${id}-tuyas`}>Las que ya conectaste</Subtitulo>
            <ul className="pc-apps pc-apps--lista">
              {cuentas.map((c) => (
                <li key={c.id} className="pc-appf">
                  <LogoBiblioteca src={c.logo} />
                  <div className="pc-appf__textos">
                    <h3 className="pc-appf__nombre">
                      <span>{c.nombre}</span>
                      {c.sana ? null : <span className="pc-estado pc-estado--error">Falló</span>}
                    </h3>
                    <p className="pc-appf__puede">{c.sana ? "Conectada: tus agentes ya la pueden usar." : "La conexión dejó de funcionar: vuelve a conectarla."}</p>
                  </div>
                  <div className="pc-appf__accion">
                    {c.sana ? (
                      <button type="button" className={claseBoton("borde", true)} onClick={() => quitar(c)} disabled={Boolean(ocupada)} aria-busy={ocupada === c.id || undefined}>
                        {ocupada === c.id ? <Giro /> : null}
                        Quitar
                      </button>
                    ) : (
                      <button type="button" className={claseBoton("principal", true)} onClick={() => conectar(c.slug)} disabled={Boolean(ocupada)}>
                        Volver a conectar
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby={`${id}-todas`} aria-busy={cargando || undefined}>
          <Subtitulo id={`${id}-todas`}>{q.trim() ? "Resultados" : "Las más usadas"}</Subtitulo>
          {apps.length ? (
            <ul className="pc-apps pc-apps--lista">
              {apps.map((a) => (
                <li key={a.slug} className="pc-appf">
                  <LogoBiblioteca src={a.logo} />
                  <div className="pc-appf__textos">
                    <h3 className="pc-appf__nombre">
                      <span>{a.nombre}</span>
                    </h3>
                    {a.descripcion ? (
                      <p className="pc-appf__puede" title={a.descripcion}>
                        {a.descripcion}
                      </p>
                    ) : null}
                  </div>
                  <div className="pc-appf__accion">
                    {conectadas.has(a.slug) ? (
                      <span className="pc-estado pc-estado--exito">Conectada</span>
                    ) : (
                      <button type="button" className={claseBoton("borde", true)} onClick={() => conectar(a.slug)} disabled={Boolean(ocupada)} aria-busy={ocupada === a.slug || undefined} aria-label={`Conectar ${a.nombre}`}>
                        {ocupada === a.slug ? <Giro /> : null}
                        Conectar
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : cargando ? (
            <p className="pc-modal__nota" role="status">
              <Giro /> Buscando…
            </p>
          ) : (
            <p className="pc-modal__nota">{q.trim() ? `No encontré «${q.trim()}». Prueba con otro nombre.` : "No hay apps para mostrar."}</p>
          )}
          {siguiente ? (
            <button type="button" className={claseBoton("fantasma", true)} onClick={() => buscar(q, siguiente)} disabled={cargando}>
              {cargando ? <Giro /> : null}
              Ver más
            </button>
          ) : null}
        </section>

        {error ? (
          <p className="pc-error pc-link__error" role="alert">
            <Icono nombre="alerta" tam={14} />
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

function ModalLlave({ app, alCerrar, alGuardar }: { app?: AppConectable; alCerrar: () => void; alGuardar: (llave: string) => Promise<void> }) {
  const fuente = useFuenteNegocio();
  const id = useId();
  const [llave, setLlave] = useState("");
  const [ver, setVer] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [ejemplo, setEjemplo] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const abierto = Boolean(app);

  // Al cerrar, la llave se olvida
  useEffect(() => {
    if (abierto) {
      window.setTimeout(() => campo.current?.focus(), 0);
      return;
    }
    setLlave("");
    setVer(false);
    setError(null);
    setEjemplo(false);
  }, [abierto]);

  const guardar = async (e?: FormEvent) => {
    e?.preventDefault();
    if (guardando) return;
    const t = llave.trim();
    if (!t) {
      setError("Pega tu llave para conectarla.");
      campo.current?.focus();
      return;
    }
    if (fuente.demo) {
      setEjemplo(true);
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      await alGuardar(t);
      setLlave("");
    } catch (err) {
      setError(mensajeDe(err, "No se pudo guardar la llave. Revísala e intenta de nuevo."));
      campo.current?.focus();
    } finally {
      setGuardando(false);
    }
  };

  const proveedor = app?.proveedor ? NOMBRE_PROVEEDOR[app.proveedor] : "";
  const pasos = app?.proveedor ? (PASOS_LLAVE[app.proveedor] ?? [`Copia tu llave de ${proveedor} y pégala aquí.`]) : [];

  return (
    <Modal
      abierto={abierto}
      alCerrar={() => !guardando && alCerrar()}
      titulo={app ? `Conectar ${app.nombre}` : "Conectar"}
      descripcion={app ? `${app.nombre} se conecta con una llave tuya. Se guarda cifrada y nunca se vuelve a mostrar.` : undefined}
      pie={
        <>
          <button type="button" className={claseBoton("fantasma")} onClick={alCerrar} disabled={guardando}>
            Cancelar
          </button>
          <button type="submit" form={`${id}-form`} className={claseBoton("principal")} disabled={guardando} aria-busy={guardando || undefined}>
            {guardando ? <Giro /> : null}
            {guardando ? "Revisando la llave…" : "Guardar llave"}
          </button>
        </>
      }
    >
      {app ? (
        <form id={`${id}-form`} className="pc-guia" onSubmit={guardar} noValidate>
          <ol className="pc-guia__pasos">
            {pasos.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
          <div className="pc-campo">
            <label htmlFor={`${id}-llave`} className="pc-campo__etiqueta">
              Tu llave de {proveedor}
            </label>
            <div className="pc-llave__fila">
              <input
                ref={campo}
                id={`${id}-llave`}
                className="pc-campo__entrada"
                type={ver ? "text" : "password"}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={500}
                value={llave}
                aria-invalid={error ? true : undefined}
                aria-describedby={`${id}-nota${error ? ` ${id}-error` : ""}`}
                onChange={(e) => {
                  setLlave(e.target.value);
                  if (error) setError(null);
                  if (ejemplo) setEjemplo(false);
                }}
              />
              <button type="button" className={claseBoton("borde")} onClick={() => setVer((v) => !v)} aria-pressed={ver} aria-controls={`${id}-llave`}>
                {ver ? "Ocultar" : "Mostrar"}
              </button>
            </div>
            {error ? (
              <p id={`${id}-error`} className="pc-error pc-link__error" role="alert">
                <Icono nombre="alerta" tam={14} />
                {error}
              </p>
            ) : null}
            <p id={`${id}-nota`} className="pc-modal__nota">
              Atendel la usa solo para lo que tú le permitas. Puedes quitarla cuando quieras con «Desconectar».
            </p>
          </div>
          {ejemplo ? (
            <p className="pc-docs__aviso" role="status">
              <Icono nombre="check-circulo" tam={16} />
              Es un ejemplo: en tu cuenta real la llave se revisa con {proveedor}, se guarda cifrada y {app.nombre} queda conectada.
            </p>
          ) : null}
        </form>
      ) : null}
    </Modal>
  );
}

/**
 * Un renglón del directorio de apps (como la lista de conectores de Claude, solo el estilo):
 * logo, nombre, qué puede hacer la IA (dos líneas) y una línea gris con la categoría, quién la
 * usa y con qué cuenta. A la derecha, su acción según el estado: «+» para conectar, «Avísame»,
 * cómo configurarla o volver a conectarla. En «Tus apps» (`lista`) va «Desconectar».
 */
function FilaApp({
  app,
  estado,
  indice,
  ocupada,
  demo,
  lista = false,
  alAvisame,
  alAbrir,
}: {
  app: AppConectable;
  estado: EstadoAppPersona;
  indice: number;
  ocupada: boolean;
  demo: boolean;
  /** En «Tus apps»: una sola columna, con la cuenta y «Desconectar». */
  lista?: boolean;
  alAvisame: (quiere: boolean) => void;
  alAbrir: (tipo: TipoCuadro) => void;
}) {
  const insignia = INSIGNIA[estado.estado];
  const id = useId();
  const etiqueta = (que: string) => `${que} ${app.nombre}`;
  // «+»: el permiso con tu cuenta (OAuth, navegación completa), tu llave o el ejemplo
  const conectar = (texto?: string) => {
    if (!app.proveedor) return null;
    const clase = texto ? claseBoton("principal", true) : "pc-icono pc-appf__mas";
    const contenido = texto ? texto : <Icono nombre="mas" tam={16} />;
    // «Más apps»: se abre la biblioteca (cada app se conecta ahí, con su permiso)
    if (app.proveedor === "pipedream" && !demo) {
      return (
        <button type="button" className={clase} onClick={() => alAbrir("biblioteca")} aria-label={texto ? undefined : etiqueta("Abrir")} title={texto ? undefined : "Abrir la biblioteca"}>
          {contenido}
        </button>
      );
    }
    if (app.autenticacion === "llave" || demo || DATO_CONECTAR[app.proveedor]) {
      return (
        <button type="button" className={clase} onClick={() => alAbrir(app.autenticacion === "llave" ? "llave" : demo ? "demo" : "dato")} aria-label={texto ? undefined : etiqueta("Conectar")} title={texto ? undefined : "Conectar"}>
          {contenido}
        </button>
      );
    }
    return (
      <a href={RUTAS.conectar(app.proveedor, app.id)} className={clase} aria-label={texto ? undefined : etiqueta("Conectar")} title={texto ? undefined : "Conectar"}>
        {contenido}
      </a>
    );
  };

  let accion: ReactNode = null;
  switch (estado.estado) {
    case "conectada":
      accion = lista ? (
        <>
          {/* Zapier, Make o n8n: además, la dirección para que tus apps le avisen a Atendel */}
          {app.id === "automatizaciones" ? (
            <button type="button" className={claseBoton("borde", true)} onClick={() => alAbrir("entrada")} aria-describedby={`${id}-nombre`}>
              Dirección de entrada
            </button>
          ) : null}
          {/* Más apps: la biblioteca para conectar otras o quitar alguna */}
          {app.id === "mas_apps" ? (
            <button type="button" className={claseBoton("borde", true)} onClick={() => alAbrir("biblioteca")} aria-describedby={`${id}-nombre`}>
              Abrir biblioteca
            </button>
          ) : null}
          <button type="button" className={claseBoton("borde", true)} onClick={() => alAbrir("desconectar")} aria-describedby={`${id}-nombre`}>
            Desconectar
          </button>
        </>
      ) : null;
      break;
    case "sin_configurar":
      accion = (
        <button type="button" className={claseBoton("borde", true)} onClick={() => alAbrir("configurar")} aria-describedby={`${id}-nombre`}>
          Cómo configurarlo
        </button>
      );
      break;
    case "en_camino":
      accion = (
        <button
          type="button"
          className={claseBoton(estado.avisame ? "suave" : "borde", true)}
          aria-pressed={Boolean(estado.avisame)}
          aria-describedby={`${id}-nombre`}
          disabled={ocupada}
          onClick={() => alAvisame(!estado.avisame)}
          title={estado.avisame ? "Toca para dejar de avisarte" : undefined}
        >
          {ocupada ? <Giro /> : <Icono nombre={estado.avisame ? "check" : "campana"} tam={16} trazo={estado.avisame ? 2 : undefined} />}
          {estado.avisame ? "Te avisaremos" : "Avísame"}
        </button>
      );
      break;
    case "error":
      accion = conectar("Vuelve a conectar");
      break;
    default:
      accion = conectar();
  }

  // La línea gris, corta (como «Conector · De Google»): quién la usa y con qué cuenta
  const como = app.autenticacion === "llave" ? "Con tu llave" : app.proveedor ? `Cuenta de ${NOMBRE_PROVEEDOR[app.proveedor]}` : "";
  const cuenta = estado.estado === "conectada" ? `${estado.cuenta ? `Conectado como ${estado.cuenta}` : "Conectada"}${demo ? " (ejemplo)" : ""}` : estado.estado === "desconectada" || estado.estado === "error" ? como : "";
  const meta = [`La usa ${nombresDe(app.agentes)}`, cuenta || null].filter(Boolean).join(" · ");
  const nota =
    estado.estado === "error"
      ? { tono: "error", texto: estado.error || "La conexión dejó de funcionar." }
      : estado.estado === "sin_configurar"
        ? { tono: "atencion", texto: `Falta configurar en Vercel${estado.falta?.length ? `: ${estado.falta.join(", ")}` : ""}` }
        : app.requiereAprobacion && estado.estado !== "conectada"
          ? { tono: "neutro", texto: app.requiereAprobacion }
          : null;

  return (
    <li className={`pc-appf pc-entra${lista ? " pc-appf--lista" : ""}`} data-estado={estado.estado} style={{ "--d": `${retrasoEscalon(indice)}ms` } as CSSProperties}>
      <span className="pc-appf__icono" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- logo chico y fijo (SVG o PNG de 64 px) */}
        <img src={LOGO_APP[app.id]} alt="" width={18} height={18} loading="lazy" decoding="async" />
      </span>
      <div className="pc-appf__textos">
        <h3 id={`${id}-nombre`} className="pc-appf__nombre">
          <span>{app.nombre}</span>
          {estado.estado === "desconectada" || (lista && estado.estado === "conectada") ? null : (
            <span className={`pc-estado pc-estado--${insignia.tono}`}>{insignia.texto}</span>
          )}
        </h3>
        <p className="pc-appf__puede" title={app.puede}>
          {app.puede}
        </p>
        <p className="pc-appf__meta" title={meta}>
          {app.agentes.map((a) => (
            <AvatarAgente key={a} agente={a} tam={14} />
          ))}
          <span>{meta}</span>
        </p>
        {nota ? (
          <p className={`pc-appf__nota pc-appf__nota--${nota.tono}`}>
            <Icono nombre="alerta" tam={13} />
            <span>{nota.texto}</span>
          </p>
        ) : null}
      </div>
      {accion ? <div className="pc-appf__accion">{accion}</div> : null}
    </li>
  );
}
