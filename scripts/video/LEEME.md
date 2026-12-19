# Video «Así se usa Atendel»

Hecho con código en Remotion (método de la skill video-shotcraft): capturas reales
del negocio de ejemplo (`/pruebalo`) a 2x, una cámara que se mueve sobre ellas y
animaciones encima. Nada de la página se redibuja a mano: lo que se ve son las
capturas.

## Pasos

1. Levanta el sitio: `npm run build && npx next start -p 3107`.
   Ojo: la demo (/pruebalo) se quitó del sitio y manda al inicio (src/middleware.ts). Para volver a capturar,
   quita esa redirección solo en tu copia local mientras corres los scripts; no la subas.
2. En esta carpeta: `npm ci`.
3. Capturas y medidas: `node capturar.mjs`, `node medir.mjs`, `node capturar2.mjs`, `node medir3.mjs`,
   `node capturar4.mjs`, `node capturar5.mjs` (Apps compacto), `node personajes.mjs` y `node equipo-auto.mjs`
   (dejan `public/tex/*.png` y `src/layout.json`).
   Los logos de las apps: copia los que usa `src/escenas/Escenas.tsx` de `public/apps/` del sitio a `public/logos/`.
4. Voz: `python3 voz.py <carpeta>` y copia `l0.mp3`…`l10.mp3` a `public/voz/`; `python3 voz-tiempos.py` rehace
   la 0, la 1, la 5 y la 8 con el tiempo de cada palabra (para la rueda de la portada, los personajes, la escena
   de PowerPoint y los avisos por WhatsApp)
   (ElevenLabs, voz «Sarah» de la cuenta; la clave sale de `ELEVENLABS_API_KEY`, nunca del código).
5. Letra: copia `src/fonts/GeistVF.woff2` y `GeistMonoVF.woff2` del sitio a `public/fuentes/`.
6. Música (opcional): `public/audio/house-vibez.mp3` (Mixkit, licencia libre; viene en la skill video-shotcraft).
7. Render: `npx remotion render src/index.ts ComoSeUsa out/sin-musica.mp4 --props='{"bgm":false}'`
   (con `"bgm":true` sale con música de fondo).
8. Copia el resultado a `public/video/como-se-usa.mp4` y un cuadro de la portada a `public/video/como-se-usa.jpg`.
   Versión en inglés (para EE. UU.): `python3 voz.py <carpeta> en`, copia `voz-en/l0.mp3`…`l10.mp3` a
   `public/voz-en/` y renderiza `ComoSeUsaEn`; sale a `public/video/como-se-usa-en.mp4`. Los textos y tiempos en
   inglés viven junto a los de español en `src/escenas/Escenas.tsx`. Las pantallas del panel en inglés (el panel es
   solo en español): con el sitio levantado, `node capturar-en.mjs` deja `public/tex-en/*.png` y sus medidas en
   `src/layout.json` («en»), cambiando los textos con `traducciones-en.json`; `node capturar-en.mjs textos` lista
   lo que aún sale en español.
9. Versión con fotos (aparte; no reemplaza la de siempre): `npx remotion render src/index.ts ComoSeUsaFotos out/con-fotos.mp4`.
   Las 3 fotos de `public/foto/` (recepción en la mañana, teléfono en el mostrador y manos con el teléfono de noche)
   salieron de Higgsfield (modelo Z Image, sin caras ni marcas) y abren el video, van antes de los avisos por
   WhatsApp y antes del cierre.
10. Anuncio corto (17 s, aparte): `npx remotion render src/index.ts Anuncio out/anuncio.mp4`. La toma de la estética
   (`public/anuncio/salon.mp4`, MiniMax Hailuo) y la foto del café (`public/anuncio/cafe.jpg`, Z Image) salieron de
   Higgsfield; la voz (`public/anuncio/voz.mp3`) es de ElevenLabs. Las demás pantallas son las reales de Atendel.

## Cómo está armado

- `src/escenas/Escenas.tsx`: portada («El asistente de tu ___» con la palabra que rueda), tu equipo
  (los 4 personajes y sus apps), ¿cómo funciona? (una barra de chat: escribes una petición y luego
  salen otras cada vez más rápido, hasta que ya no se leen; las primeras las toma alguien del equipo),
  la respuesta real del chat, «Responde tus WhatsApp por ti» (Aura le contesta a una clienta de noche con los
  horarios y precios del perfil), el directorio de Apps (Google Sheets y Excel), la presentación
  en PowerPoint, rutinas, Bandeja, los avisos por WhatsApp (un teléfono con los avisos reales de Atendel: cada
  uno llega cuando la voz lo nombra, a lo largo de los días: Miércoles, Ayer, Hoy) y el cierre. Las pantallas van a pantalla completa y el título
  abajo, encima, con una sombra suave. Los tiempos están medidos sobre la voz.
- `src/piezas/base.tsx`: cámara, cursor, tecleo, rótulo de cada paso, fragmentos del fondo
  y la transición entre pasos (acercamiento y regreso, suave).
- Tomas de la skill: palabra que rueda (vertical-word-roll-blur-cycle), título que sale del
  desenfoque (blur-slide) y recorrido con cursor (cursor-flyover).
- Efectos de sonido: Freesound, licencia CC0 (ver `public/audio/sfx/FREESOUND-CREDITS.md`).

## Video «Todo Atendel» (cine con el producto, 18 dic)

Composición `Cine` (2:52, con voz de ElevenLabs y música tranquila; 19 dic: versión calmada): todo lo que hace Atendel en 9
capítulos (chat, WhatsApp, correo, clientes, Bandeja, apps, tú decides, avisos y celular). Diseño, escaleta
y cómo rehacerlo en `cine/DISENO.md`; capturas con `cine/preparar-demo.sh`, `cine/capturar.mjs` y `cine/medir.mjs`;
tiempos en `src/cine/tiempo.ts` y sonidos en `src/cine/sonidos.ts`.
Render: `npx remotion render src/index.ts Cine out/atendel-todo.mp4` (sin música: `--props=out/props-nobgm.json`).
