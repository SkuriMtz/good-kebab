# Video «Todo Atendel» (cine con el producto) — diseño

> **19 dic, versión actual** (el dueño: «no uses fotos de IA y no lo hagas tan tan calmado, enseña cómo funciona el dashboard también»).
>
> - **Sin la foto del tablero:** el cliente escribe y Aura contesta con tus precios.
> - **Ritmo normal:** nada se estira de más; la voz va a velocidad normal, con poco aire y fundidos cortos.
> - **Música:** House Vibez, baja bajo la voz.
> - **Recorrido del panel:** el cursor va del chat a Agenda, Clientes y Bandeja (Por aprobar → Programadas → Hecho), y por el engrane a Tu negocio (perfil con los precios del taller). Las tomas van seguidas, sin fundido, como si navegaras.
> - **Orden:** qué es → WhatsApp → panel → apps → correo → avisos → rutinas → celular → cierre. Dura 1:37.

> **19 dic, versión simple** (el dueño: «no lo sobrecompliques, no expliques cómo funciona… que una persona sepa qué es y qué hace, desde su mejor función a la más rutinaria; quita lo de datos de ejemplo»).
>
> - **Orden:** qué es → WhatsApp (contesta, entiende fotos, tus precios, seguimiento, lo grande a ti) → chat → agenda → clientes → correo → nada sale sin tu OK → apps → reportes → avisos → rutinas → celular → cierre.
> - **Lo que se quitó:** «Así es tu día», el equipo, el grupo del chat, el plan del día y la autonomía. También las etiquetas de capítulo y el letrero de datos de ejemplo.
> - **Capturas sin letreros de la demo:** `capturar.mjs` oculta «Datos de ejemplo», «WhatsApp: muy pronto» y «Crear mi cuenta» sin mover nada.
> - **Duración:** 2:07.

> **19 dic, versión con voz y calmada** (el dueño: «olvidaste la voz, y hazlo más calmado el video»):
>
> - **Voz:** una frase de voz por escena (ElevenLabs, voz «Sarah», `cine/voz-cine.py` → `public/cine/voz/`).
> - **Duración de cada escena:** su frase más un respiro, y nunca menos de 1.3 veces su diseño.
>   - Todo lo de adentro se estira igual (`Ritmo` en `src/piezas/base.tsx`).
>   - Total: 2:52.
> - **Entradas y salidas suaves** entre escenas.
> - **Sin golpes ni subidas**, y los barridos van más bajos.
> - **El acercamiento a «Ver en Google Sheets»** ahora es suave.
> - **Música de fondo tranquila:** «Making Up» (shortiefoeva2, Freesound, CC0, 70 pulsos por minuto).
> - Lo de abajo describe el diseño original. Sus tiempos en pulsos siguen siendo la base (`desdeDiseno`, `rel`).

18 dic. Modo autónomo de la skill video-shotcraft. El dueño eligió «Algo distinto» → «Cine con el
producto» → «Tú decides todo», y luego pidió: **«quiero el video como si fuera TODO de Atendel… todo
lo que hace y cómo entenderlo, sus funciones, chat, etc.»**.

## Producto y decisiones

| Pide / dato | Decisión en el video |
|---|---|
| Todo Atendel y cómo entenderlo | 9 capítulos numerados en la etiqueta de cada título: 1 El chat · 2 Tu WhatsApp · 3 Tu correo · 4 Tus clientes · 5 Tu Bandeja · 6 Tus apps · 7 Tú decides · 8 Avisos · 9 En tu celular; antes, «Así es tu día» y «Tu equipo de cuatro» |
| Lo nuevo (pestañas, visión, seguimiento, pase al dueño, ficha, plan, «Ver en…», celular) | Dentro de sus capítulos, no aparte |
| Sin voz | Títulos grandes (Source Serif 4, 60–96 px) y etiquetas en Geist Mono; la voz se puede agregar después |
| Datos | Solo de ejemplo: el panel de /pruebalo (Estudio Luna) y un taller inventado (Taller Ruiz, Luis Méndez, Transportes del Bajío; teléfonos con 0000). Nada de clientes reales |
| Duración | 116.6 s, la canción completa |
| Formato | 1920×1080, 30 cuadros, español de México |

## Estilo (sale del panel)

- Lienzo `#0f0f0f`, tarjetas `#171717`, bordes `#343434`, texto `#e8e8e8` / `#a3a3a3`.
- Azul de acción `#0071e3` solo en lo que se aprueba o se resalta; los 4 colores de los agentes solo en la marca y sus puntos.
- Fragmentos discretos de fondo (lecciones 7, 11 y 13).
- Ritmo: «profesional y cercano». Caídas `bezier(0.16,1,0.3,1)`; rebote solo donde algo aterriza (píldoras, marca).
- Cámara 2.5D sobre capturas 2x, nunca a más de 2.25×.

## Tomas usadas (tarjetas de la skill)

- **scan-bracket-sweep**: Aura «lee» la foto del tablero. Se dan 3 pasadas, no 5, porque la toma dura 111 cuadros; el resto fija la luz.
- **timeline-travel**: los 2 días del seguimiento.
- **doc-park-left-pill-deal**: el pase al dueño, con el teléfono a un lado y la tarjeta con píldoras.
- **row-embed**: la plática cae en la ficha del cliente.
- **crash-zoom-punch** (rebote): «Ver en Google Sheets».
- **Reparto que acelera**: las tarjetas de «Así es tu día» y los 18 logos reales de las apps (R2).
- **Foto de grupo**: el cierre (Q8).

## Música y sonido

- **Música:** Cat Walk (Arulo, Mixkit, licencia libre), 129.99 pulsos por minuto, rejilla medida (`cine/analizar-musica.py`, ±9 ms).
  - Cortes en pulsos (`src/cine/tiempo.ts`).
  - Golpes grandes solo 3: pulso 64 (WhatsApp), 192 (apps) y 236 (cierre).
- **Efectos:** Freesound, CC0 (ver `public/audio/sfx/FREESOUND-CREDITS.md`). Tabla en `src/cine/sonidos.ts`, cada uno pegado a su pulso, con el retraso del pico y −1 cuadro del AAC.
- **Dos versiones:** con música y sin música (`--props=out/props-nobgm.json`).

## Escaleta (pulsos → escena)

| Pulsos | Escena | Qué se entiende |
|---|---|---|
| 0–12 | Así es tu día | WhatsApp, correos, citas y pendientes se amontonan cada vez más rápido |
| 12–20 | Marca | Atendel, el asistente de tu negocio |
| 20–32 | Tu equipo | Aura (WhatsApp y citas), Altair (correo), Rigel (clientes), Mira (oficina) |
| 32–42 | 1 Chat | Le pides lo que sea (se teclea en la caja real) |
| 42–64 | 1 Chat | Lo reparte a su equipo; lo importante espera tu visto bueno (clic en Aprobar) |
| 64–88 | 2 WhatsApp | Contesta de noche, ve la foto, contesta con tus precios, no inventa |
| 88–106 | 2 WhatsApp | «Lo pienso» → a los 2 días le vuelve a escribir → cita en tu calendario |
| 106–122 | 2 WhatsApp | Lo grande te lo pasa con un resumen; tú decides |
| 122–128 | 2 WhatsApp | Las citas caen solas en tu agenda |
| 128–142 | 3 Correo | Solo lo del negocio; respuestas listas; nada sale sin ti |
| 142–160 | 4 Clientes | Ficha (qué trae, qué pidió, cómo quedó) y a quién traer de vuelta |
| 160–192 | 5 Bandeja | Lo pesado espera tu OK; el plan del día se aprueba y se hace; «Ver en…» la app de verdad |
| 192–204 | 6 Apps | Se conecta con las apps que ya usas y hace cosas en ellas |
| 204–214 | 7 Tú decides | Qué hace solo y qué te pregunta |
| 214–224 | 8 Avisos | Lo importante te llega por WhatsApp |
| 224–236 | 9 Celular | Todo, también en el celular |
| 236–252 | Cierre | Atendel, «El asistente que todo negocio necesita.» |

## Cómo rehacerlo

1. En la raíz del sitio, deja lista la demo (solo en tu copia; no se sube):
   - `bash scripts/video/cine/preparar-demo.sh`
   - `VER_PRUEBALO=1 npx next dev -p 3123`
2. En `scripts/video`, captura y mide:
   - `node cine/capturar.mjs`
   - `node cine/medir.mjs`
3. Deja el sitio como estaba: `bash scripts/video/cine/preparar-demo.sh quitar`.
4. Copia las letras de `src/fonts/` a `public/fuentes/`: GeistVF, GeistMonoVF y SourceSerif4.
5. Voz (solo si cambias una frase): `python3 cine/voz-cine.py <escena>`.
   - Copia `public/cine/voz/duraciones.json` a `src/cine/voz.json`.
   - La clave de ElevenLabs la pone el entorno; nunca va en el código.
6. Render, en `scripts/video`:
   - `npx remotion render src/index.ts Cine out/atendel-todo.mp4`
   - Sin música: agrega `--props=out/props-nobgm.json`.

La foto del tablero (`public/cine/foto/tablero.jpg`) salió de Higgsfield (Seedream, sin marcas ni
personas). Los logos de las apps son los de `public/apps/` del sitio.
