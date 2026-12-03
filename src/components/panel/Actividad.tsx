"use client";

import type { CSSProperties } from "react";
import { Icono } from "@/components/base/Iconos";
import { AGENTE_POR_ID, type IdAgente } from "@/lib/agentes";
import type { Periodo } from "@/lib/estadisticas";
import {
  actividadEjemplo,
  APPS_ACTIVIDAD,
  FRASE_ACTIVIDAD,
  filasActividadReal,
  type AppActividad,
  type ConvActividad,
  type FilaActividad,
  type ResumenActividad,
} from "./actividad-filas";
import { AvatarAgente } from "./Mensajes";
import {
  Enlace,
  Pildoras,
  TituloSeccion,
  Vacio,
  retrasoEscalon,
} from "./Piezas";
import { Seccion } from "./Secciones";

export type {
  ConvActividad,
  FilaActividad,
  ResumenActividad,
} from "./actividad-filas";

/* =====================================================================
   Actividad: lo que pasó, en orden. Se llega desde Tu negocio › Cómo va
   («Ver todo ›», o una hora o un día del mapa de calor: ?hora=10 o
   ?dia=2026-11-04) y desde el buscador. Se filtra por agente (?agente=) y
   por app (?app=whatsapp|correo|chat). No está en el menú.
   ===================================================================== */

const formatoDia = new Intl.DateTimeFormat("es-MX", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const textoDia = (dia: string) =>
  formatoDia.format(new Date(`${dia}T12:00:00Z`));
const rango = (h: number) => `${h}:00 a ${h + 1}:00`;

type Filtros = {
  hora?: number;
  dia?: string;
  agente?: IdAgente;
  app?: AppActividad;
};

function VistaActividad({
  filas: todas,
  base,
  filtros,
  nota,
  resumen,
  mas = 0,
}: {
  filas: FilaActividad[];
  base: string;
  filtros: Filtros;
  nota?: string;
  resumen?: string;
  mas?: number;
}) {
  const { hora, dia, agente, app } = filtros;
  const filtro =
    hora !== undefined
      ? `Lo de ${rango(hora)}`
      : dia
        ? `Lo del ${textoDia(dia)}`
        : null;
  const filas = todas.filter(
    (f) => (!agente || f.agente === agente) && (!app || f.app === app),
  );

  // Los enlaces conservan los demás filtros
  const href = (cambio: Partial<Record<keyof Filtros, string | undefined>>) => {
    const p = new URLSearchParams({ vista: "actividad" });
    const v = {
      hora: hora !== undefined ? String(hora) : undefined,
      dia,
      agente,
      app,
      ...cambio,
    };
    for (const [k, x] of Object.entries(v)) if (x) p.set(k, x);
    return `${base}?${p.toString()}`;
  };
  const agentes = [
    ...new Set(
      todas.map((f) => f.agente).filter((a): a is IdAgente => Boolean(a)),
    ),
  ];
  const apps = APPS_ACTIVIDAD.filter((a) => todas.some((f) => f.app === a.id));

  return (
    <Seccion>
      <TituloSeccion
        titulo="Actividad"
        texto={[
          filtro ??
            "Lo que pasó con tu equipo, en orden: conversaciones y correos",
          resumen,
        ]
          .filter(Boolean)
          .join(" · ")}
      />
      {filtro || agentes.length > 1 || apps.length > 1 || agente || app ? (
        <div className="pc-filtros">
          {filtro ? (
            <Enlace
              href={href({ hora: undefined, dia: undefined })}
              className="pc-pildora pc-pildora--quitar"
              aria-label={`Quitar el filtro: ${filtro}`}
            >
              {hora !== undefined ? `${hora}:00` : textoDia(dia ?? "")}
              <Icono nombre="cerrar" tam={14} />
            </Enlace>
          ) : null}
          {agentes.length > 1 || agente ? (
            <Pildoras
              etiqueta="Agente"
              activa={agente ?? "todos"}
              opciones={[
                {
                  id: "todos",
                  etiqueta: "Todos",
                  href: href({ agente: undefined }),
                },
                ...agentes.map((a) => ({
                  id: a,
                  etiqueta: AGENTE_POR_ID[a].nombre,
                  href: href({ agente: a }),
                })),
              ]}
            />
          ) : null}
          {apps.length > 1 || app ? (
            <Pildoras
              etiqueta="App"
              activa={app ?? "todas"}
              opciones={[
                {
                  id: "todas",
                  etiqueta: "Todas las apps",
                  href: href({ app: undefined }),
                },
                ...apps.map((a) => ({
                  id: a.id,
                  etiqueta: a.nombre,
                  href: href({ app: a.id }),
                })),
              ]}
            />
          ) : null}
        </div>
      ) : null}
      {filas.length ? (
        <ListaActividad filas={filas} />
      ) : (
        <Vacio
          agente="lola"
          titulo={
            filtro || agente || app
              ? "Nada con ese filtro"
              : "Todavía no hay actividad"
          }
          texto={
            nota ??
            "Aquí aparece lo que hacen tus agentes: tus conversaciones y los correos que Altair lee."
          }
        />
      )}
      {mas > 0 ? (
        <p className="pc-nota">
          Y {mas.toLocaleString("es-MX")} más. Estos son los más recientes.
        </p>
      ) : null}
    </Seccion>
  );
}

/** La lista en sí: la usan la pantalla completa y el bloque ACTIVIDAD de Cómo va. */
export function ListaActividad({ filas }: { filas: FilaActividad[] }) {
  return (
    <ol className="pc-actividad">
      {filas.map((f, i) => (
        <li
          key={f.id}
          className="pc-entra"
          style={{ "--d": `${retrasoEscalon(i)}ms` } as CSSProperties}
        >
          {f.href ? (
            <Enlace
              href={f.href}
              className="pc-actividad__fila pc-actividad__fila--picable"
            >
              <Contenido f={f} />
              <Icono nombre="chevron-derecha" tam={16} />
            </Enlace>
          ) : (
            <div className="pc-actividad__fila">
              <Contenido f={f} />
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

function Contenido({ f }: { f: FilaActividad }) {
  return (
    <>
      <span className="pc-actividad__cuando cifras">{f.cuando}</span>
      {f.agente ? (
        <AvatarAgente agente={f.agente} tam={24} />
      ) : (
        <span className="pc-actividad__punto" aria-hidden="true" />
      )}
      <span className="pc-actividad__textos">
        <span className="pc-actividad__texto">{f.texto}</span>
        {f.detalle ? (
          <span className="pc-actividad__detalle">{f.detalle}</span>
        ) : null}
      </span>
    </>
  );
}

/* ---------- /panel: conversaciones y correos de verdad ---------- */

export function ActividadReal({
  conversaciones,
  resumenes,
  ...filtros
}: {
  conversaciones: ConvActividad[];
  resumenes: ResumenActividad[];
} & Filtros) {
  const filas = filasActividadReal({
    conversaciones,
    resumenes,
    hora: filtros.hora,
    dia: filtros.dia,
  });
  return <VistaActividad filas={filas} base="/panel" filtros={filtros} />;
}

/* ---------- /pruebalo: la actividad de ejemplo ---------- */

export function ActividadDemo({
  periodo,
  ahora,
  ...filtros
}: { periodo: Periodo; ahora: number } & Filtros) {
  const { filas, total, mas } = actividadEjemplo({
    hora: filtros.hora,
    dia: filtros.dia,
    periodo,
    ahora,
  });
  const resumen = `${total.toLocaleString("es-MX")} ${total === 1 ? "movimiento" : "movimientos"}${filtros.dia ? "" : FRASE_ACTIVIDAD[periodo]}`;
  return (
    <VistaActividad
      filas={filas}
      base="/pruebalo"
      filtros={filtros}
      resumen={resumen}
      mas={mas}
      nota="Nada con ese filtro en el ejemplo. En tu panel se ve todo lo que hizo tu equipo."
    />
  );
}
