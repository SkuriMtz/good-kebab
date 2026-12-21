/* =====================================================================
   Listones de fragmentos de las páginas de acceso EN CELULAR (≤767 px).
   Inspirado en el video que mandó el dueño (21 dic): solo la estructura y el
   movimiento, con la piel de Atendel (violeta, lavanda y arena, y los
   triangulitos huecos de los fragmentos encima de los listones).

   Son 6 capas apiladas (de arriba hacia abajo): el fondo de arriba (todo lo
   que queda SOBRE la primera onda), 4 listones (cada uno es todo lo que queda
   DEBAJO de su onda) y la zona del título (lo que queda debajo de la última).
   Cada capa tapa la parte de abajo de la anterior, así se ven franjas.

   El movimiento vive en acceso.css (solo CSS, empieza con el primer cuadro,
   sin esperar a JavaScript): todas las capas giran alrededor de un punto
   abajo a la izquierda (-40, 880). Al entrar empiezan giradas 90° (la última
   capa tapa toda la pantalla: es el color del arranque) y barren como abanico
   hasta quedar horizontales. Al pasar de entrar a crear cuenta giran a la
   esquina de arriba a la derecha.

   Medidas en unidades de un celular de 390 de ancho (la cabecera mide 380).
   Las ondas se alargan mucho a los lados para que no se vea su punta al girar.
   ===================================================================== */

/** Una onda: sube un poco hacia la derecha y ondula suave. */
function ondaY(x: number, y0: number, fase: number) {
  return y0 - 0.12 * (x - 195) + 24 * Math.sin((2 * Math.PI * (x - fase)) / 540);
}

/** Los puntos de la onda: finos donde se ve la pantalla, gruesos lejos. */
function puntos(y0: number, fase: number) {
  const xs: number[] = [];
  for (let x = -1800; x < -80; x += 60) xs.push(x);
  for (let x = -80; x <= 470; x += 10) xs.push(x);
  for (let x = 530; x <= 2200; x += 60) xs.push(x);
  return xs.map((x) => `${x} ${ondaY(x, y0, fase).toFixed(1)}`);
}

/** Todo lo que queda debajo (abajo = 1) o encima (abajo = -1) de la onda. */
function zona(y0: number, fase: number, abajo: 1 | -1) {
  const p = puntos(y0, fase);
  const borde = abajo === 1 ? 2600 : -2600;
  return `M${p[0]} L${p.slice(1).join(" L")} L2200 ${borde} L-1800 ${borde} Z`;
}

/** Las 5 ondas, de arriba hacia abajo (altura en el centro y fase). */
const ONDAS: Array<[number, number]> = [
  [104, 30],
  [140, 62],
  [170, 92],
  [199, 120],
  [234, 152],
];

const RUTAS = {
  arriba: zona(ONDAS[0][0], ONDAS[0][1], -1),
  abajo: ONDAS.map(([y0, fase]) => zona(y0, fase, 1)),
};

/** Fragmentos: triangulitos huecos, pocos y tenues (lecciones 7 y 11). */
function Fragmentos() {
  return (
    <pattern id="accl-frag" width="46" height="46" patternUnits="userSpaceOnUse">
      <g fill="none" stroke="#fff" strokeWidth="0.9" strokeLinejoin="round">
        <path d="M6 9 L13 6 L11 13 Z" />
        <path d="M29 4 L35 11 L27 12 Z" />
        <path d="M17 27 L24 31 L17 34 Z" />
        <path d="M36 30 L41 37 L33 38 Z" />
        <path d="M4 38 L9 35 L9 42 Z" />
      </g>
    </pattern>
  );
}

export function ListonesAcceso() {
  return (
    <svg
      className="accl"
      viewBox="0 0 390 380"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="accl-l2" x1="-60" y1="0" x2="450" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#5a34e0" />
          <stop offset="1" stopColor="#a99bff" />
        </linearGradient>
        <linearGradient id="accl-l4" x1="-60" y1="0" x2="450" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#b98cff" />
          <stop offset="1" stopColor="#dec4a0" />
        </linearGradient>
        <Fragmentos />
      </defs>
      <g className="accl__capa accl__capa--0">
        <path d={RUTAS.arriba} fill="#120a33" />
      </g>
      <g className="accl__capa accl__capa--1">
        <path d={RUTAS.abajo[0]} fill="#24166b" />
      </g>
      <g className="accl__capa accl__capa--2">
        <path d={RUTAS.abajo[1]} fill="url(#accl-l2)" />
        <path d={RUTAS.abajo[1]} className="accl__frag" fill="url(#accl-frag)" />
      </g>
      <g className="accl__capa accl__capa--3">
        <path d={RUTAS.abajo[2]} fill="#3a22b4" />
        <path d={RUTAS.abajo[2]} className="accl__frag" fill="url(#accl-frag)" />
      </g>
      <g className="accl__capa accl__capa--4">
        <path d={RUTAS.abajo[3]} fill="url(#accl-l4)" />
        <path d={RUTAS.abajo[3]} className="accl__frag" fill="url(#accl-frag)" />
      </g>
      <g className="accl__capa accl__capa--5">
        <path d={RUTAS.abajo[4]} className="accl__titulo-fondo" />
      </g>
    </svg>
  );
}

/** El borde ondulado de arriba de la hoja (la parte de abajo, con el formulario). */
export function BordeHoja() {
  return (
    <svg className="acc__hoja-borde" viewBox="0 0 390 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d="M0 24 C110 12 220 0 312 4 C352 6 376 10 390 13 V41 H0 Z" />
    </svg>
  );
}
