# Video «Así se usa Atendel»

Hecho con código en Remotion (método de la skill video-shotcraft): capturas reales
del negocio de ejemplo (`/pruebalo`) a 2x, una cámara que se mueve sobre ellas y
animaciones encima. Nada de la página se redibuja a mano: lo que se ve son las
capturas.

## Pasos

1. Levanta el sitio: `npm run build && npx next start -p 3107`.
2. En esta carpeta: `npm ci`.
3. Capturas y medidas: `node capturar.mjs`, `node medir.mjs`, `node capturar2.mjs` y `node medir3.mjs`
   (dejan `public/tex/*.png` y `src/layout.json`).
4. Voz: `python3 voz.py <carpeta>` y copia `l0.mp3`…`l6.mp3` a `public/voz/`
   (ElevenLabs, voz «Sarah» de la cuenta; la clave sale de `ELEVENLABS_API_KEY`, nunca del código).
5. Letra: copia `src/fonts/GeistVF.woff2` y `GeistMonoVF.woff2` del sitio a `public/fuentes/`.
6. Música (opcional): `public/audio/house-vibez.mp3` (Mixkit, licencia libre; viene en la skill video-shotcraft).
7. Render: `npx remotion render src/index.ts ComoSeUsa out/sin-musica.mp4 --props='{"bgm":false}'`
   (con `"bgm":true` sale con música de fondo).
8. Copia el resultado a `public/video/como-se-usa.mp4` y un cuadro de la portada a `public/video/como-se-usa.jpg`.

## Cómo está armado

- `src/escenas/Escenas.tsx`: portada, tu equipo, chat, correo, reporte, rutinas, «cuando no estás»,
  Bandeja, qué hace solo, reglas, cómo va y el cierre. Los tiempos están medidos
  sobre la voz (cada frase entra en el cuadro 15 de su escena).
- `src/piezas/base.tsx`: cámara, cursor, tecleo, rótulo de cada paso, fragmentos del fondo
  y la transición entre pasos (acercamiento y regreso, suave).
- Tomas de la skill: título que sale del desenfoque (blur-slide), recorrido con cursor
  (cursor-flyover), subida tipo grúa (crane-rise-reveal), renglón que baja y se encaja
  (row-embed), el selector en grande (segmented-thumb-hero) y el cierre que se despeja
  (ui-strip-away-outro).
- Efectos de sonido: Freesound, licencia CC0 (ver `public/audio/sfx/FREESOUND-CREDITS.md`).
