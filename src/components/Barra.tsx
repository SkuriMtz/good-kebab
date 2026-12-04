"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BotonTema } from "./BotonTema";
import { FondoFragmentos, MarcaFragmentos } from "./FragmentosMenu";
import { COLORES, Marca } from "./Logo";
import { Icono } from "./base/Iconos";
import { CENTRO_PRIVACIDAD, POLITICAS } from "@/legal/politicas";
import { IDS_AGENTES, AGENTE_POR_ID } from "@/lib/agentes";
import { CORREO_CONTACTO } from "@/lib/sitio";
import { BotonIdioma, useIdioma } from "@/i18n/Idioma";
import { Personaje } from "./agentes/Personaje";
import { menuSitio, type GrupoMenu, type ItemMenu } from "./sitio/menu-sitio";

/*
 * La barra del sitio público: la marca y "Atendel" a la izquierda y, a la
 * derecha, solo el botón del menú. Al bajar, la barra sube 11 px, el nombre
 * se desvanece y aparece una franja oscura con desenfoque.
 *
 * El menú cubre toda la pantalla (siempre oscuro):
 * - De fondo, fragmentos esparcidos que suben y giran lento.
 * - Izquierda (computadora): la marca de Atendel hecha de fragmentos (la del
 *   cierre del inicio), sin cuadro, que lleva a Agentes.
 * - Derecha: los lugares en letra grande (Agentes se abre y muestra a los
 *   cuatro; tocar uno lleva a su página), filas que se abren (Ayuda y contacto,
 *   Términos y políticas) y, hasta abajo, Empieza gratis, Entrar, el idioma y
 *   el tema. Nada lleva a la demo.
 * - Escape o la X lo cierran y el foco no se sale de él mientras está abierto.
 * Cada lugar va a su página (Agents, Apps, Pricing, Launch, Questions y Privacy).
 *
 * En computadora, la barra lleva además cuatro desplegables con secciones (Agentes, Cómo se usa,
 * Precios y Ayuda; src/components/sitio/menu-sitio.ts), Pruébalo y a la derecha Entrar. En todas las pantallas, el único botón: «Empieza gratis» (crear la
 * cuenta de Free), junto al botón del menú. Para quién es, Apps y Descargar van en el menú y en
 * el pie; «Cuándo sale» ya es parte de Precios.
 */


type Lugar = { id: "como" | "apps" | "precios" | "preguntas" | "descargar" | "privacy"; href: string };

const LUGARES: Lugar[] = [
  { id: "como", href: "/como-se-usa" },
  { id: "apps", href: "/apps" },
  { id: "precios", href: "/precios" },
  { id: "preguntas", href: "/preguntas" },
  { id: "descargar", href: "/descargar" },
  { id: "privacy", href: CENTRO_PRIVACIDAD },
];

const orden = (i: number) => ({ "--i": i }) as CSSProperties;

/** Un enlace que baja dentro de la página (#…), abre el correo o va a otra página. */
function Enlace({ href, className, actual, onClick, children }: { href: string; className: string; actual?: boolean; onClick: () => void; children: ReactNode }) {
  if (href.startsWith("#") || href.startsWith("mailto:")) {
    return (
      <a href={href} className={className} onClick={onClick}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} aria-current={actual ? "page" : undefined} onClick={onClick}>
      {children}
    </Link>
  );
}

/** Un renglón del desplegable: el personaje (si es un agente), el título y una línea. */
function ItemMega({ item, onClick }: { item: ItemMenu; onClick: () => void }) {
  const contenido = (
    <>
      {item.agente ? (
        <span className="barra__mega-cara" aria-hidden="true">
          <Personaje agente={item.agente} avatar />
        </span>
      ) : null}
      <span className="barra__mega-textos">
        <span className="barra__mega-nombre">{item.titulo}</span>
        {item.texto ? <span className="barra__mega-texto">{item.texto}</span> : null}
      </span>
    </>
  );
  return item.href.startsWith("mailto:") ? (
    <a href={item.href} className="barra__mega-item" onClick={onClick}>
      {contenido}
    </a>
  ) : (
    <Link href={item.href} className="barra__mega-item" onClick={onClick}>
      {contenido}
    </Link>
  );
}

/** Una fila ancha de arriba o de abajo del desplegable («Conoce al equipo →»). */
function FilaMega({ item, abajo = false, onClick }: { item: ItemMenu; abajo?: boolean; onClick: () => void }) {
  return (
    <Link href={item.href} className={`barra__mega-fila${abajo ? " barra__mega-fila--abajo" : ""}`} onClick={onClick}>
      <span className="barra__mega-textos">
        <span className="barra__mega-nombre">{item.titulo}</span>
        {item.texto ? <span className="barra__mega-texto">{item.texto}</span> : null}
      </span>
      <Icono nombre="flecha" tam={16} />
    </Link>
  );
}

/** El desplegable de un grupo de la barra: la fila de arriba, las secciones en columnas y la fila de abajo. */
function PanelMega({ grupo, onClick }: { grupo: GrupoMenu; onClick: () => void }) {
  return (
    <div className="barra__mega-caja" style={{ "--cols": grupo.secciones.length } as CSSProperties}>
      <FilaMega item={grupo.arriba} onClick={onClick} />
      <div className="barra__mega-cols">
        {grupo.secciones.map((s) => (
          <section key={s.titulo} className="barra__mega-seccion" aria-label={s.titulo}>
            <p className="barra__mega-titulo">{s.titulo}</p>
            <ul className="barra__mega-lista">
              {s.items.map((it) => (
                <li key={it.href + it.titulo}>
                  <ItemMega item={it} onClick={onClick} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {grupo.abajo ? <FilaMega item={grupo.abajo} abajo onClick={onClick} /> : null}
    </div>
  );
}

function IconoMenu() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d="M3 6h14M3 10h14M3 14h9" />
    </svg>
  );
}

export function Barra({ inicio = false }: { inicio?: boolean }) {
  const pathname = usePathname();
  const { idioma, d } = useIdioma();
  const b = d.barra;
  const menuGrande = menuSitio(idioma);
  // El desplegable grande de la barra (computadora): cuál está abierto
  const [mega, setMega] = useState<GrupoMenu["id"] | null>(null);
  const espera = useRef<number | undefined>(undefined);
  const barraRef = useRef<HTMLElement>(null);
  const megaRef = useRef<HTMLDivElement>(null);
  const [bajando, setBajando] = useState(false);
  const [menu, setMenu] = useState(false);
  const [abierta, setAbierta] = useState<"agentes" | "ayuda" | "legal" | null>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Al primer movimiento del scroll la barra toma su forma "abajo"
  useEffect(() => {
    const revisar = () => setBajando(window.scrollY > 2);
    revisar();
    window.addEventListener("scroll", revisar, { passive: true });
    return () => window.removeEventListener("scroll", revisar);
  }, []);

  useEffect(() => {
    setMenu(false);
    setMega(null);
  }, [pathname]);

  // El desplegable se cierra con Escape o al picar fuera de la barra
  useEffect(() => {
    if (!mega) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMega(null);
      document.getElementById(`barra-boton-${mega}`)?.focus();
    };
    const fuera = (e: PointerEvent) => {
      if (!barraRef.current?.contains(e.target as Node)) setMega(null);
    };
    window.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", fuera);
    return () => {
      window.removeEventListener("keydown", tecla);
      document.removeEventListener("pointerdown", fuera);
    };
  }, [mega]);
  // Con el cursor: abre al pasar (un respiro para no abrir de paso) y cierra al salir de la barra
  const pasar = (id: GrupoMenu["id"] | null, ms: number) => {
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => setMega(id), ms);
  };
  const cerrarMega = () => setMega(null);
  // El desplegable sale debajo del botón que lo abrió (sin salirse de la pantalla) y crece desde él
  useLayoutEffect(() => {
    if (!mega) return;
    const colocar = () => {
      const cont = megaRef.current;
      const caja = cont?.querySelector<HTMLElement>(".barra__mega-caja");
      const boton = document.getElementById(`barra-boton-${mega}`);
      if (!cont || !caja || !boton) return;
      const rc = cont.getBoundingClientRect();
      const rb = boton.getBoundingClientRect();
      const ancho = caja.getBoundingClientRect().width;
      const izq = Math.max(16, Math.min(rb.left - rc.left - 8, rc.width - ancho - 16));
      caja.style.marginLeft = `${izq}px`;
      caja.style.setProperty("--origen", `${rb.left - rc.left + rb.width / 2 - izq}px`);
    };
    colocar();
    window.addEventListener("resize", colocar);
    return () => window.removeEventListener("resize", colocar);
  }, [mega]);
  const grupoAbierto = menuGrande.grupos.find((g) => g.id === mega);

  // Menú abierto: sin scroll atrás, Escape lo cierra y el foco no se sale de él
  useEffect(() => {
    if (!menu) {
      setAbierta(null);
      return;
    }
    const html = document.documentElement;
    const previo = html.style.overflow;
    html.style.overflow = "hidden";
    const contenedor = menuRef.current;
    const abridor = boton.current;
    cerrarRef.current?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(false);
        return;
      }
      if (e.key !== "Tab" || !contenedor) return;
      const lista = Array.from(contenedor.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")).filter((el) => el.offsetParent !== null);
      if (!lista.length) return;
      const primero = lista[0];
      const ultimo = lista[lista.length - 1];
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    };
    window.addEventListener("keydown", alTeclear);
    return () => {
      html.style.overflow = previo;
      window.removeEventListener("keydown", alTeclear);
      // El foco vuelve al botón del menú si se había quedado adentro
      if (contenedor?.contains(document.activeElement)) abridor?.focus();
    };
  }, [menu]);

  const cerrar = () => setMenu(false);
  const alternar = (que: "agentes" | "ayuda" | "legal") => setAbierta((a) => (a === que ? null : que));
  const agentesHref = "/agentes";
  const chevron = <Icono nombre="chevron" className="menu-sitio__chevron" />;

  return (
    <>
      <header
        ref={barraRef}
        className={`barra${inicio ? " barra--inicio" : ""}`}
        data-bajando={bajando ? "true" : "false"}
        data-mega={mega ? "true" : "false"}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") pasar(null, 160);
        }}
      >
        <a href="#contenido" className="saltar">
          {b.saltar}
        </a>
        <div className="barra__fila">
          <Link href="/" className="barra__logo" aria-label={b.inicio}>
            <Marca className="barra__marca" />
            <span className="barra__nombre" aria-hidden="true">
              Atendel
            </span>
          </Link>
          <nav className="barra__nav" aria-label={b.principal}>
            {menuGrande.grupos.map((g) => (
              <button
                key={g.id}
                id={`barra-boton-${g.id}`}
                type="button"
                className="barra__enlace barra__enlace--abre"
                aria-expanded={mega === g.id}
                aria-controls="barra-mega"
                data-abierto={mega === g.id ? "true" : "false"}
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse") pasar(g.id, mega ? 0 : 90);
                }}
                onClick={() => {
                  window.clearTimeout(espera.current);
                  setMega((m) => (m === g.id ? null : g.id));
                }}
              >
                {g.etiqueta}
                <Icono nombre="chevron" className="barra__chevron" />
              </button>
            ))}
            <Link href="/pruebalo" className="barra__enlace" aria-current={pathname === "/pruebalo" ? "page" : undefined} onPointerEnter={() => pasar(null, 90)}>
              {menuGrande.pruebalo}
            </Link>
          </nav>
          <Link href="/entrar" className="barra__enlace barra__entrar">
            {b.entrar}
          </Link>
          <Link href="/crear-cuenta" className="boton-lista barra__empezar">
            <span className="boton-lista__texto">{d.tarjetasPlanes.empiezaGratis}</span>
          </Link>
          <button
            ref={boton}
            type="button"
            className="barra__menu"
            aria-label={b.abrir}
            aria-expanded={menu}
            aria-controls="menu-sitio"
            onClick={() => setMenu(true)}
          >
            <IconoMenu />
          </button>
        </div>
        <div
          ref={megaRef}
          id="barra-mega"
          className="barra__mega"
          data-abierto={grupoAbierto ? "true" : "false"}
          role="region"
          aria-label={grupoAbierto?.etiqueta}
          onPointerEnter={() => window.clearTimeout(espera.current)}
        >
          {grupoAbierto ? <PanelMega key={grupoAbierto.id} grupo={grupoAbierto} onClick={cerrarMega} /> : null}
        </div>
      </header>

      <div
        id="menu-sitio"
        ref={menuRef}
        className="menu-sitio"
        data-abierto={menu ? "true" : "false"}
        role="dialog"
        aria-modal="true"
        aria-label={b.menu}
        inert={!menu}
        data-lenis-prevent
      >
        <FondoFragmentos activo={menu} />
        <div className="menu-sitio__arriba">
          <Link href="/" className="menu-sitio__logo" aria-label={b.inicio} onClick={cerrar}>
            <Marca className="barra__marca" />
            <span aria-hidden="true">Atendel</span>
          </Link>
          <button ref={cerrarRef} type="button" className="menu-sitio__cerrar" aria-label={b.cerrar} onClick={cerrar}>
            <Icono nombre="cerrar" tam={18} />
          </button>
        </div>

        <div className="menu-sitio__cuerpo">
          <aside className="menu-sitio__lado menu-sitio__entra" style={orden(0)}>
            <p className="menu-sitio__etiqueta">{b.equipo}</p>
            <Enlace href={agentesHref} className="menu-sitio__tarjeta" actual={pathname === "/agentes"} onClick={cerrar}>
              <span className="menu-sitio__figura">
                <MarcaFragmentos activo={menu} />
              </span>
              <span className="menu-sitio__tarjeta-titulo">{b.conoce}</span>
            </Enlace>
          </aside>

          <nav className="menu-sitio__nav" aria-label={b.principal}>
            <ul className="menu-sitio__grandes">
              <li className="menu-sitio__entra" style={orden(1)}>
                <Enlace href={inicio ? "#contenido" : "/"} className="menu-sitio__grande" actual={pathname === "/"} onClick={cerrar}>
                  {b.inicioMenu}
                </Enlace>
              </li>
              <li className="menu-sitio__entra" style={orden(2)}>
                <button
                  type="button"
                  className="menu-sitio__grande"
                  aria-expanded={abierta === "agentes"}
                  aria-controls="menu-sitio-agentes"
                  onClick={() => alternar("agentes")}
                >
                  {b.agentes}
                  {chevron}
                </button>
                <div id="menu-sitio-agentes" className="menu-sitio__abre" data-abierto={abierta === "agentes" ? "true" : "false"}>
                  <ul className="menu-sitio__sub">
                    {IDS_AGENTES.map((id, i) => (
                      <li key={id}>
                        <Enlace href={`/agentes/${id}`} className="menu-sitio__sub-enlace" actual={pathname === `/agentes/${id}`} onClick={cerrar}>
                          <span className="menu-sitio__punto" style={{ background: COLORES[i] }} aria-hidden="true" />
                          {AGENTE_POR_ID[id].nombre}
                          <span className="menu-sitio__area">{d.agentes[id].area}</span>
                        </Enlace>
                      </li>
                    ))}
                    <li>
                      <Enlace href={agentesHref} className="menu-sitio__sub-enlace" onClick={cerrar}>
                        {b.todos}
                        <Icono nombre="flecha" tam={16} />
                      </Enlace>
                    </li>
                  </ul>
                </div>
              </li>
              {LUGARES.map((l, i) => (
                <li key={l.id} className="menu-sitio__entra" style={orden(i + 3)}>
                  <Enlace href={l.href} className="menu-sitio__grande" actual={pathname === l.href} onClick={cerrar}>
                    {l.id === "como" ? menuGrande.grupos.find((g) => g.id === "como")?.etiqueta : b[l.id]}
                  </Enlace>
                </li>
              ))}
            </ul>

            <ul className="menu-sitio__filas menu-sitio__entra" style={orden(7)}>
              <li>
                <Enlace href="/para-quien-es" className="menu-sitio__fila" actual={pathname === "/para-quien-es"} onClick={cerrar}>
                  {b.paraQuien}
                  <Icono nombre="flecha" tam={16} />
                </Enlace>
              </li>
              <li>
                <button type="button" className="menu-sitio__fila" aria-expanded={abierta === "ayuda"} aria-controls="menu-sitio-ayuda" onClick={() => alternar("ayuda")}>
                  {b.ayuda}
                  {chevron}
                </button>
                <div id="menu-sitio-ayuda" className="menu-sitio__abre" data-abierto={abierta === "ayuda" ? "true" : "false"}>
                  <ul className="menu-sitio__sub menu-sitio__sub--fila">
                    <li>
                      <Enlace href="/contacto" className="menu-sitio__sub-enlace" actual={pathname === "/contacto"} onClick={cerrar}>
                        {b.contacto}
                      </Enlace>
                    </li>
                    <li>
                      <Enlace href={`mailto:${CORREO_CONTACTO}`} className="menu-sitio__sub-enlace" onClick={cerrar}>
                        {CORREO_CONTACTO}
                      </Enlace>
                    </li>
                  </ul>
                </div>
              </li>
              <li>
                <button type="button" className="menu-sitio__fila" aria-expanded={abierta === "legal"} aria-controls="menu-sitio-legal" onClick={() => alternar("legal")}>
                  {b.legal}
                  {chevron}
                </button>
                <div id="menu-sitio-legal" className="menu-sitio__abre" data-abierto={abierta === "legal" ? "true" : "false"}>
                  <ul className="menu-sitio__sub menu-sitio__sub--fila">
                    {POLITICAS.filter((p) => p.id === "privacidad" || p.id === "terminos" || p.id === "cookies").map((p) => (
                      <li key={p.id}>
                        <Enlace href={p.href} className="menu-sitio__sub-enlace" actual={pathname === p.href} onClick={cerrar}>
                          {d.legal.docs[p.id].nombre}
                        </Enlace>
                      </li>
                    ))}
                    <li>
                      <Enlace href={CENTRO_PRIVACIDAD} className="menu-sitio__sub-enlace" onClick={cerrar}>
                        {b.todasPoliticas}
                        <Icono nombre="flecha" tam={16} />
                      </Enlace>
                    </li>
                  </ul>
                </div>
              </li>
            </ul>

            <div className="menu-sitio__pie menu-sitio__entra" style={orden(8)}>
              <Link href="/crear-cuenta" className="menu-sitio__boton menu-sitio__boton--lleno" onClick={cerrar}>
                {d.tarjetasPlanes.empiezaGratis}
              </Link>
              <Link href="/entrar" className="menu-sitio__boton" onClick={cerrar}>
                {b.entrar}
                <Icono nombre="flecha" tam={16} />
              </Link>
              <div className="menu-sitio__ajustes">
                <BotonIdioma />
                <BotonTema />
              </div>
            </div>
          </nav>
        </div>
      </div>
    </>
  );
}
