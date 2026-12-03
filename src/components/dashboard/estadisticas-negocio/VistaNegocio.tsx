import { Icono } from "@/components/base/Iconos";
import { ListaActividad } from "@/components/panel/Actividad";
import type { FilaActividad } from "@/components/panel/actividad-filas";
import { Enlace, Odometro, Tarjeta } from "@/components/panel/Piezas";
import { claseBoton } from "@/components/panel/piezas-estilo";
import { PERIODOS, type Periodo } from "@/lib/estadisticas";
import { enlaceNegocio, type Cifra, type DatosNegocio, type DestinoNegocio } from "@/lib/estadisticas-negocio";
import { Calor } from "./Calor";
import { cifra } from "./formato";
import "./negocio.css";

/* =====================================================================
   Tu negocio › Cómo va (documento «Cómo se ve cada pantalla», 8.1):
   - Arriba: el periodo (Hoy · Esta semana · Este mes) y «Pregúntale a tus
     cifras», que abre el chat con las cifras del periodo ya escritas.
   - 4 cifras en tarjetas iguales: número grande y cuánto cambió contra el
     periodo anterior (▲ verde, ▼ gris; nunca rojo). Lo que no se puede
     contar todavía sale «—» y dice cómo se llena.
   - CUÁNDO TE ESCRIBEN (mapa de calor; una hora lleva a la Actividad de esa
     hora), QUÉ PREGUNTAN (las 5 más comunes) y ACTIVIDAD (lo último, con
     «Ver todo ›»). Bloques con título chico en gris y una línea fina; sin
     cajas dentro de cajas.
   Sirve igual para /panel (cargarNegocio) y /pruebalo (datosNegocioEjemplo).
   Sin funciones en las props: se pinta desde una página del servidor.
   ===================================================================== */

export type PropsVistaNegocio = {
  datos: DatosNegocio;
  periodo: Periodo;
  /** Raíz de los enlaces: "/panel" o "/pruebalo". */
  base: string;
  /** Lo último que pasó (ya armado con actividad-filas), para el bloque ACTIVIDAD. */
  actividad?: FilaActividad[];
};

const WHATSAPP = "Se llena cuando conectes WhatsApp.";
const CORREO = "Se llena cuando conectes tu correo.";
const FRASE: Record<Periodo, string> = { hoy: "de hoy", semana: "de esta semana", mes: "de este mes", "7d": "de los últimos 7 días", "30d": "de los últimos 30 días" };

/** Suma de las cifras que sí se pueden contar (null si ninguna). */
function sumar(cifras: Cifra[]): Cifra {
  const con = cifras.filter((c) => c.valor !== null);
  if (!con.length) return { valor: null, antes: null };
  const antes = con.every((c) => c.antes !== null) ? con.reduce((t, c) => t + (c.antes ?? 0), 0) : null;
  return { valor: con.reduce((t, c) => t + (c.valor ?? 0), 0), antes };
}

const unidad = (n: number, una: string, varias: string) => `${cifra(n)} ${n === 1 ? una : varias}`;

export function VistaNegocio({ datos, periodo, base, actividad = [] }: PropsVistaNegocio) {
  const ir = (d: DestinoNegocio) => enlaceNegocio(d, base);
  const elegido = PERIODOS.find((p) => p.id === periodo);
  const contra = elegido?.contra ?? "vs. periodo ant.";
  const equipo = sumar([datos.respuestas, datos.correos, datos.citas.agendadas]);

  const cifras: { id: string; titulo: string; cifra: Cifra; falta: string; pronto: boolean; href?: string; unidad?: [string, string] }[] = [
    { id: "clientes", titulo: "Clientes que escribieron", cifra: datos.clientes, falta: WHATSAPP, pronto: true },
    { id: "citas", titulo: "Citas", cifra: datos.citas.agendadas, falta: WHATSAPP, pronto: true, href: ir({ tipo: "citas" }) },
    { id: "correos", titulo: "Correos leídos", cifra: datos.correos, falta: CORREO, pronto: false, href: ir({ tipo: "correo" }) },
    { id: "equipo", titulo: "Lo que hizo tu equipo", cifra: equipo, falta: CORREO, pronto: false, href: ir({ tipo: "actividad" }), unidad: ["acción", "acciones"] },
  ];

  // «Pregúntale a tus cifras»: el chat se abre con las cifras del periodo ya escritas; tú agregas la pregunta
  const partes = [
    datos.clientes.valor !== null ? unidad(datos.clientes.valor, "cliente me escribió", "clientes me escribieron") : null,
    datos.citas.agendadas.valor !== null ? unidad(datos.citas.agendadas.valor, "cita", "citas") : null,
    datos.correos.valor !== null ? unidad(datos.correos.valor, "correo leído", "correos leídos") : null,
    equipo.valor !== null ? unidad(equipo.valor, "acción de mi equipo", "acciones de mi equipo") : null,
  ].filter(Boolean);
  const horas = datos.horasTop.slice(0, 3).map((h) => `${h.hora}:00`);
  const temas = datos.temas.slice(0, 3).map((t) => t.texto.slice(0, 60));
  const pregunta = [
    partes.length ? `Mis cifras ${FRASE[periodo]}: ${partes.join(", ")}.` : `Mis cifras ${FRASE[periodo]}.`,
    horas.length ? `Las horas en que más me escriben: ${horas.join(", ")}.` : null,
    temas.length ? `Lo que más preguntan: ${temas.join("; ")}.` : null,
    "Mi pregunta: ",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section className="neg neg3" aria-label={`Cómo va ${datos.negocio}`}>
      <div className="neg3-barra">
        {/* key: al cambiar de periodo, el menú vuelve cerrado */}
        <details key={periodo} className="neg3-periodo">
          <summary className={claseBoton("borde", true)} aria-label={`Periodo: ${elegido?.etiqueta ?? "Esta semana"}. Cambiar`}>
            {elegido?.etiqueta ?? "Esta semana"}
            <Icono nombre="chevron" tam={14} className="neg3-periodo__flecha" />
          </summary>
          <ul className="neg3-periodo__menu" aria-label="Periodo">
            {PERIODOS.map((p) => (
              <li key={p.id}>
                <Enlace href={ir({ tipo: "periodo", periodo: p.id })} scroll={false} className="neg3-periodo__opcion" aria-current={p.id === periodo ? "true" : undefined}>
                  {p.etiqueta}
                  {p.id === periodo ? <Icono nombre="check" tam={14} /> : null}
                </Enlace>
              </li>
            ))}
          </ul>
        </details>
        <Enlace href={`${base}?pide=${encodeURIComponent(pregunta)}`} className={claseBoton("principal", true)}>
          Pregúntale a tus cifras
        </Enlace>
      </div>

      {datos.recortado && <p className="neg-aviso">Tienes mucho movimiento: los números más viejos pueden quedarse un poco cortos.</p>}

      <ul className="neg3-cifras" aria-label="Cifras del periodo">
        {cifras.map((c, i) => (
          <li key={c.id}>
            <Tarjeta href={c.cifra.valor !== null ? c.href : undefined} indice={i} className="neg3-cifra">
              <span className="neg3-cifra__titulo">{c.titulo}</span>
              <span className="neg3-cifra__numero">
                <Odometro valor={c.cifra.valor} className="neg3-cifra__valor" />
                {c.unidad && c.cifra.valor !== null ? <span className="neg3-cifra__unidad">{c.cifra.valor === 1 ? c.unidad[0] : c.unidad[1]}</span> : null}
              </span>
              {c.cifra.valor === null ? (
                <span className="neg3-cifra__falta">
                  {c.pronto ? <span className="pc-estado">Muy pronto</span> : null}
                  {c.falta}
                </span>
              ) : (
                <Cambio cifra={c.cifra} contra={contra} />
              )}
            </Tarjeta>
          </li>
        ))}
      </ul>

      <section className="neg3-bloque" aria-labelledby="neg3-cuando">
        <h2 id="neg3-cuando" className="neg3-bloque__titulo">
          Cuándo te escriben
        </h2>
        {datos.calor ? (
          <Calor calor={datos.calor} diasTop={datos.diasTop} horasTop={datos.horasTop} base={base} />
        ) : (
          <p className="neg3-falta">
            <span className="pc-estado">Muy pronto</span>
            {WHATSAPP}
          </p>
        )}
      </section>

      <section className="neg3-bloque" aria-labelledby="neg3-preguntan">
        <h2 id="neg3-preguntan" className="neg3-bloque__titulo">
          Qué preguntan
        </h2>
        {datos.temas.length ? (
          <ol className="neg3-temas">
            {datos.temas.slice(0, 5).map((t, i) => (
              <li key={t.texto}>
                <Enlace href={ir({ tipo: "tema", accion: t.accion })} className="neg3-tema">
                  <span className="neg3-tema__num cifras">{i + 1}.</span>
                  <span className="neg3-tema__texto" title={t.texto}>
                    {t.texto}
                  </span>
                  <span className="neg3-tema__total cifras">{cifra(t.total)}</span>
                </Enlace>
              </li>
            ))}
          </ol>
        ) : (
          <p className="neg3-falta">{datos.canales.correo || datos.canales.whatsapp ? "En este periodo nadie preguntó algo." : `Todavía no hay preguntas. ${CORREO}`}</p>
        )}
      </section>

      <section className="neg3-bloque" aria-labelledby="neg3-actividad">
        <div className="neg3-bloque__cabeza">
          <h2 id="neg3-actividad" className="neg3-bloque__titulo">
            Actividad
          </h2>
          <Enlace href={ir({ tipo: "actividad" })} className="neg3-vertodo">
            Ver todo
            <Icono nombre="chevron-derecha" tam={14} />
          </Enlace>
        </div>
        {actividad.length ? <ListaActividad filas={actividad} /> : <p className="neg3-falta">Todavía no hay actividad. Aquí aparece lo que hace tu equipo: conversaciones y correos.</p>}
      </section>
    </section>
  );
}

/** ▲ 3 vs. semana ant. (verde) o ▼ 10 vs. semana ant. (gris): nunca rojo. */
function Cambio({ cifra: c, contra }: { cifra: Cifra; contra: string }) {
  if (c.valor === null || c.antes === null) return <span className="neg3-cambio">Sin periodo anterior para comparar</span>;
  const d = c.valor - c.antes;
  if (d === 0) return <span className="neg3-cambio">Igual {contra.replace(/^vs\./, "que")}</span>;
  return (
    <span className={`neg3-cambio${d > 0 ? " neg3-cambio--sube" : ""}`}>
      <span aria-hidden="true">{d > 0 ? "▲" : "▼"}</span>
      <span className="pc-oculto">{d > 0 ? "Subió" : "Bajó"}</span> {cifra(Math.abs(d))} {contra}
    </span>
  );
}
