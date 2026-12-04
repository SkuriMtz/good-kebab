# Video «Así se usa Atendel»

Se graba del negocio de ejemplo (`/pruebalo`) con Playwright y se arma con ffmpeg.

1. `npm run build && npx next start -p 3107`
2. `node scripts/video/grabar.js <carpeta>` — graba cada escena (cuadros JPG con su hora) y las marcas de cada transición.
3. `python3 scripts/video/armar.py <carpeta>` — une las escenas con un fundido en el acercamiento y deja `final.mp4`.
4. Copia `final.mp4` a `public/video/como-se-usa.mp4` y un cuadro de la portada a `public/video/como-se-usa.jpg`.

La voz (ElevenLabs) va aparte: la clave nunca va en el código; se usa desde el entorno.
