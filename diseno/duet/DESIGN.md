# Estilo «Duet» para el panel de Atendel (referencia, 17 dic)

El dueño: «quiero que en celular se vea ASÍ… me encanta como se ve Duet: lo de abajo, configuración
separado, la forma en que te hace un plan y la línea, la forma en que te propone apps, la barra de chats
al lado… también deja el aspecto de Atendel».

**Solo se toma el estilo.** Nada del nombre «Claude» ni «Duet», ni su logo, ni su personaje (el círculo
naranja con la línea), ni sus textos. En el centro va lo de Atendel (su logo y sus agentes con sus
personajes). Igual que con GitHub: estilo sí, marca no.

Fuentes: capturas del dueño (`diseno/referencias/duet-dueno-*.jpg|png`, modo oscuro y en español),
capturas de prensa (Engadget, TechCrunch, DataCamp, ChatPRD), la ficha de la App Store, el anuncio y la
ayuda oficiales, y una reconstrucción hecha a partir del video (valores de colores y tamaños; no son
oficiales, sirven de guía).

## 1. La estructura (celular)

- **Sin barra de navegación clásica: todo flota.**
  - **Arriba, tres círculos:**
    - **Izquierda:** menú (≡, con las rayas alineadas a la izquierda), de 44 pt.
    - **Centro:** un círculo grande de 64 pt con el personaje animado. Abajo, montada sobre su borde, una **píldora de estado** («Pensándolo», «Revisando tu agenda», «Escribiendo un borrador»).
    - **Derecha:** un círculo de 44 pt con la **inicial** del usuario (cuenta y ajustes).
  - El contenido pasa por debajo con un desvanecido suave.
- **Abajo:**
  - **La caja de escribir flota** sobre la barra: «+», «Mensaje», micrófono y un círculo relleno con ondas de voz (blanco en oscuro, negro en claro). Al escribir, se convierte en «↑ enviar».
  - **Debajo, la barra de pestañas** como una píldora grande con 3 secciones: **Chat** (burbuja), **Tareas** (lista con palomita) y **Hecho/Make** (cuadro con lápiz). La elegida lleva una píldora gris que se desliza.
  - **Configuración aparte:** a la derecha de la píldora, un **círculo separado** (en Duet, una laptop para «Sesiones»). En Atendel: Ajustes / Tu negocio.
- Al bajar en el chat, la barra se **compacta**: un círculo de chat a la izquierda y la caja de escribir a lo ancho.
- Debajo del último mensaje, en gris pequeño y centrado: «… es una IA y puede cometer errores».
- Si subes en el chat, aparece un círculo con «↓» para volver al final.

## 2. El cajón de canales (la «barra de chats al lado»)

- Se abre con ≡ y entra **desde la izquierda, a ~80 % del ancho**. El chat se recorre a la derecha, con esquinas redondeadas y la orilla oscurecida.
- **Arriba:** el logo y el nombre de la app, y una línea fina debajo.
- **Primero «Todo — Tu canal principal»** (en inglés «Everything»):
  - Va con un ícono de capas en el color de la marca, dentro de una **píldora gris** cuando está elegido.
  - Debajo cuelgan los canales con **líneas de árbol grises**. Cada canal lleva un ícono de línea, el nombre y una línea de estado gris («Esperando a Tomás para firmar»).
- **«+ Nuevo canal»** abre una hoja con:
  - Ícono: una rejilla de 24 íconos.
  - Color: 9 muestras.
  - Nombre y Propósito.
- **Abajo a la izquierda:** un círculo con un ícono suelto.
- Para Atendel: «Todo» es el chat principal y los canales son las conversaciones (con el personaje del agente o el ícono del tema).

## 3. Las tarjetas (lo que más le gustó)

Todas con esquinas muy redondas (24–28 pt), relleno amplio (20 pt), fondo apenas más claro que la pantalla (oscuro #1E1E1E sobre #0C0C0C; claro blanco sobre #F4F4F4) y **sin sombras duras**.

- **Plan con línea («Herramienta del día»):**
  - Etiqueta gris pequeña arriba y título en negritas (2 renglones).
  - Una **fila de pasos**, cada uno un círculo con ícono:
    - Los hechos: círculo azul oscuro con ícono azul, unidos por una línea azul corta.
    - El de ahora: **círculo blanco** más grande, con el ícono oscuro.
    - Los que faltan: **puntos grises** unidos por una línea gris.
  - Abajo, el texto de qué toca y por qué.
- **Propone una app:**
  - Arriba, los logos de las apps (Google Calendar, Microsoft).
  - Título en negritas: «Ten claro lo que viene en tu calendario».
  - Texto grande de qué gana: «Conecta tu calendario y te busco un horario…».
  - **Botón principal: píldora blanca a todo lo ancho** («Conectar calendario»).
  - **Secundario: píldora con solo borde** («Ahora no»).
- **Borrador para aprobar** (correo/mensaje):
  - Cabecera con el ícono de la app y el tipo («Email»), con copiar y lápiz a la derecha.
  - Debajo, «Para:» y «Asunto:» en gris con líneas finas, el cuerpo y el adjunto en una ficha.
  - Botones: «Ahora no» (borde) y «Mandar» (relleno). Debajo: «Nada sale hasta que lo mandes».
  - Si se corrige por chat, lo cambiado se resalta un momento.
- **Tarea que te puedo hacer:**
  - «Una tarea con la que te puedo ayudar:», con un foco, un título y un texto.
  - Botones «Ocultar» y «Empezar».
  - Al deslizar a la derecha, se empieza.
- **Tu día de hoy:** un renglón por pendiente, con píldoras de borde («Borrador», «Agendar», «Empezar»).
- **Algo te necesita:** «Una cosa te necesita», con un botón negro a lo ancho («Abrir Slack»).
- **Respuestas rápidas:** píldoras de borde con «↪», debajo de la pregunta.
- **Pago:** el monto grande, «Vence en 8 min», el comercio, «Aprobar / Ahora no» y luego «Pagado».
- **Detener la tarea:** una píldora con borde y «↳ Detener esta tarea», arriba del trabajo en curso.

## 4. Mensajes

- **Del asistente:**
  - Burbujas grises a la izquierda (claro #E7E7E7, oscuro #1E1E1E), texto de 17 pt, esquinas de 20 pt y como mucho el 80 % del ancho.
  - Llevan listas numeradas, negritas y **enlaces a tareas en una pastilla** con su estado: un ícono pequeño y el título en azul.
- **Tuyos:**
  - Burbuja a la derecha **color durazno** (claro #F4D0BE con texto oscuro; oscuro #461A16 con texto #F3E3DD), con colita.
  - Debajo, en gris: «Visto» o «Entregado».
- **Separadores:**
  - De fecha: «Hoy 8:47».
  - «Nuevo» en naranja sobre una línea ondulada gris.
- **Mientras trabaja:**
  - Una burbuja gris «Revisando…».
  - Una tarea que nace del mensaje, unida con una línea curva.

## 5. Tareas

- **Arriba:** «Activas | Siguientes» como título doble, con ordenar y buscar a la derecha.
- **Grupos:** «Listas para revisar», «Te necesitan», «Trabajando», «Programadas» (se pliegan) y «Resueltas» (plegadas).
- **Cada renglón:** casilla cuadrada redonda, título de hasta 2 líneas, y debajo, en color, el **estado · la última novedad** («Te necesita · Aprueba el permiso de $640»).
- **Colores de estado:**
  - Listo: verde #1C760E (oscuro #38C845).
  - Te necesita: ámbar #D79100.
  - Trabajando: azul #5B86D3, con un brillo que corre.
- **Botón «+» naranja** flotando arriba de la barra.
- **Detalle de la tarea:** título grande, «Qué está haciendo» (lista de pasos), «Decisiones y novedades» y «Recursos». La caja dice «Contéstale».

## 6. Hecho (lo terminado)

- Galería con una tarjeta grande arriba y luego «Cambió hoy» (2 columnas), «Diseños», «Páginas» y «Antes».
- Lo nuevo lleva borde de color y «Recién hecho».
- **Botón «+»:** abre píldoras (Documento, Presentación, Tablero, Página).
- **Mientras se hace:** un esqueleto con una línea de progreso que recorre el borde.

## 7. El personaje del centro y sus estados

- En Duet es un círculo naranja con una línea dibujada que lo cruza. La línea **cambia de forma según lo que hace** (unos 0.5 s):
  - Ola suave: en reposo.
  - Zigzag: trabajando.
  - Letra cursiva: escribiendo.
  - Raya con punto: pensando.
  - Un anillo como Saturno: buscando.
  - Rayas de velocidad: empezando.
- Se mece apenas y la píldora de abajo cambia de texto con un fundido cada 2 s.
- **Para Atendel:** en el centro va **su logo (los 4 puntos)**. Mientras alguien trabaja, entra **el personaje del agente** que lo está haciendo (Aura, Altair, Rigel o Mira) y la píldora dice qué hace: «Aura está revisando tu agenda».

## 8. Medidas y color

- **Fondo:** claro #F4F4F4 (tarjetas blancas, líneas #E4E4E4); oscuro #0C0C0C (tarjetas #1E1E1E y círculos #2A2A2A).
- **Texto:** #141413 en claro, #F2F2F2 en oscuro; secundario #3D3D3A o gris.
- **Botones:**
  - Principal: píldora rellena (negra en claro, blanca en oscuro), de 52–56 pt de alto y a todo lo ancho menos 20 pt.
  - Secundario: píldora con borde de 1 pt.
- **Acento de Duet:** naranja #C6624B. En Atendel el acento de acción es su **azul** y el violeta queda solo para la identidad (lección 17). El color vive en los personajes.
- **Letra:** Duet usa una sans redonda y títulos serif en algunas tarjetas («Estado del lanzamiento»). En Atendel: **Geist** y los títulos con **Source Serif 4** (lección 17).
- **Tamaños:** texto grande en el celular (17 pt de cuerpo; títulos de tarjeta de 22–26 pt), círculos de 44 pt y barra de 64 pt de alto.
- **Movimiento:** resortes suaves (0.9 → 1.0), fundidos de 0.2/0.35 s y el brillo de «trabajando».
- **Claro y oscuro** siguen al sistema.

## 9. Computadora (lo que se propone)

- Duet en Mac y web usa la misma idea. En Atendel:
  - **Izquierda:** el cajón de canales siempre visible.
  - **Centro:** el chat en una columna de ~720 px, con la caja flotando abajo.
  - **Arriba:** los tres círculos.
- Las pestañas Chat · Tareas · Hecho van arriba de los canales.
- Ajustes queda en su círculo aparte, abajo a la izquierda.
