# Video «Así se usa Atendel»

Se graba del negocio de ejemplo (`/pruebalo`) con Playwright y se arma con ffmpeg.

1. `npm run build && npx next start -p 3107`
2. `node scripts/video/grabar.js <carpeta>` — graba cada escena (cuadros JPG con su hora) y las marcas de cada transición.
3. `python3 scripts/video/armar.py <carpeta>` — une las escenas con un fundido en el acercamiento y deja `final.mp4`.
4. Copia `final.mp4` a `public/video/como-se-usa.mp4` y un cuadro de la portada a `public/video/como-se-usa.jpg`.

Voz (ElevenLabs, voz «Sarah» de la cuenta: en el plan gratis la API no deja usar voces de la biblioteca):
- `python3 scripts/video/voz.py <carpeta>` genera l0.mp3…l6.mp3 y `voz/duraciones.json` (la clave sale de `ELEVENLABS_API_KEY`, nunca del código).
- `node scripts/video/grabar.js <carpeta> <carpeta>/voz/duraciones.json` hace que cada escena dure lo que su voz.
- `python3 scripts/video/armar.py <carpeta> <carpeta>/voz` mezcla la voz al inicio de cada escena.
