# Atendel — instrucciones para Claude

Atendel es una suscripción de agentes de IA para microempresas mexicanas
(clínicas, consultorios, estéticas y negocios de servicios). Cuatro agentes:
**Aura** (Atención, WhatsApp y citas), **Altair** (Correo), **Rigel** (Clientes)
e **Mira** (Oficina). Stack: Next.js 15 (App Router), TypeScript, Tailwind v3,
Supabase. El dueño del proyecto no es técnico y habla español: explica todo en
español sencillo.

## Reglas que nunca se rompen

- Nunca pedir que se pegue la clave de Anthropic: va solo en Vercel como `ANTHROPIC_API_KEY`.
- Nunca poner la service role key de Supabase en el código.
- Nada inventado: ni testimonios, ni cifras, ni clientes, ni logos de clientes, ni certificaciones.
- El usuario no puede cambiar su propio plan.
- El chat de demostración del sitio público no llama a la API de IA (es guion local).
- No borrar nada de `componentes-pendientes/`.
- Nada de la marca GitHub: ni su logo, ni el Octocat, ni sus mascotas, ni su nombre, ni sus textos o ilustraciones. Se toma solo el estilo.
- Todo rediseño conserva los "muebles": páginas, contenido, los 4 agentes, sus personajes (blobs), el chat con grupos y PromptBar, formularios, navegación, modo claro/oscuro y la escena 3D de partículas. Si algo no encaja, se avisa en lugar de quitarlo.

## Guía de estilo vigente

**Prioridad del dueño: que se vea como el sitio de GitHub.** El estilo se respeta tal cual; lo propio de Atendel es el contenido (agentes, conversaciones, personajes).

**Dirección vigente (8 oct, palabras del dueño: "quiero literalmente GitHub, algo profesional que no se vea genérico… como el GitHub dashboard"):**
- El **panel** (`/panel/*`) es un dashboard con la arquitectura de información del dashboard de GitHub (barra superior fija con buscador, menú lateral, actividad al centro, columna derecha) y el refinamiento visual de Apple (`diseno/apple/DESIGN.md`): aire, bordes suaves, tipografía limpia, esquinas redondeadas, sombras mínimas. `/pruebalo` lleva al inicio (lección 19).
- El **sitio público**: oscuro = Dala y claro = Vercel, como dice la lección 16 (`src/estilos/landing.css`).
- **Acento azul** tipo Apple/GitHub, solo donde hace falta; los colores de los 4 agentes viven en sus personajes.
- **Oscuro primero**, con modo claro elegante como opción.
- Detalle completo en `diseno/guia.md` ("Actualización: dashboard").

La casa actual es el estilo de GitHub: `diseno/github/` (DESIGN.md, tokens.json,
theme.css, variables.css) y el resumen con contradicciones resueltas en
`diseno/guia.md`. **Léelos antes de tocar cualquier cosa visual.** El plan de
cada página está en `diseno/plan.md`. No se inventan colores, tamaños ni
componentes fuera de la base común (`src/app/globals.css` + `src/components/base/`);
si falta algo, se agrega a la base.

## Lecciones de diseño

Cada vez que el dueño rechace algo, agrega aquí la lección.

### Lo que no le gustó (dicho por él)
1. El sitio se veía **apretado**, con poco espacio entre elementos. → Respeta la separación de 64–96px entre secciones y 16–24px entre elementos; ante la duda, más aire.
2. Un botón o cartel que decía **"Menú"** se veía feo y fuera de lugar. → Nunca un botón con la palabra "Menú"; en celular, ícono de hamburguesa con `aria-label`.
3. El **chat con la IA se veía feo: puros cuadrados y cajas.** → Cada elemento del chat con jerarquía, aire y estados; nada de cajas sin intención.
4. Una versión se veía claramente **"hecha por IA"** y genérica. → Evita los patrones con nombre de «Reglas anti-genéricas» (abajo); si sale otro patrón por defecto que el dueño rechace, se agrega ahí con su nombre.
5. Un rediseño a partir de un archivo de diseño **se sentía como plantilla.** → El archivo de estilo es materia prima, no un molde: la composición tiene que ser propia de Atendel.
6. Al replicar un video de referencia, quedó parecido pero **sin precisión en el movimiento.** → Medir tiempos, curvas y posiciones cuadro por cuadro; no aproximar.
7. **Las partículas brillaban demasiado.** → Brillo bajo, opacidad 0.5–0.8, sin bloom, pocos blancos.
8. Faltaba el **fondo fijo** mientras solo se mueve el contenido con el scroll.
9. El **modo claro era solo blanco y negro**, sin matices. → Usar grises cálidos y superficies secundarias (#f6f8fa), no solo #fff y #000.
10. (Escena 3D) Transiciones entre figuras que **cruzaban la pantalla en desorden** y un **"agujero negro"/círculo** visible. → Morphs cortos y ordenados espacialmente; nada de cascarones de polvo con hueco.
11. (Escena 3D) **Demasiados fragmentos opacaban la pantalla.** → Pocas partículas sueltas; el texto siempre legible.
12. (8 oct) **"No quiero ya nada genérico… quiero literalmente GitHub, algo profesional"; "no idéntico, pero parecido; como el GitHub dashboard".** → La app se organiza como el dashboard de GitHub (no como página de marketing) y se pule con el lenguaje de Apple. Nada de layouts de plantilla: densidad útil, jerarquía clara, datos realistas de una clínica.

13. (16 oct) **"Sigues usando fuentes genéricas… quiero que sea idéntico a GitHub (no totalmente)."** → Nada de la pila de fuentes del sistema: Mona Sans (y Mona Sans Mono para horas y números) en todo, también en el dashboard y el chat. Chat al estilo de una IA de verdad (`diseno/referencias/chat-ia-referencia.webp`): saludo grande centrado, caja amplia de escribir con "+" y controles abajo, lista de conversaciones a la izquierda, fondo plano, nada suave (sin halos, vidrio ni degradados en el producto). Dashboard (y la entrada de la portada a la app) como el home de GitHub (`diseno/referencias/dashboard-github-referencia.webp`): barra superior con menú, logo y título; buscador "Type / to search"; botones de ícono con borde; lateral con Home/Feed y "Top" lista; al centro "Bienvenida" + caja grande para pedir algo + fila de botones de acción con borde (como Debug/Agent/Create issue); tarjeta de "Primeros pasos" con barra de progreso. Solo el estilo: sin logo, nombre ni textos de GitHub ni de Claude. Además (16 oct): "nada muy exagerado, minimalismo, pero sí mantén el toque de los fragmentos al fondo" → minimalista y sobrio, pero se conservan las partículas/fragmentos de fondo, discretas (lecciones 7 y 11), también detrás del dashboard y el chat.

14. (21 oct) **"La landing se ve genérica… el chat parece IA de hace 20 años… no lo hagas tan complicado"; "gastas mucho límite".** → Manda sobre la 13 donde choque. **Letra: Geist y Geist Mono en todo** (ya no Mona Sans). **Landing** (sitio público) con el estilo de `diseno/vercel/` (DESIGN.md, theme.css, variables.css, tokens.json): monocromo sobrio, líneas finas, Geist 450 con tracking cerrado en títulos, etiquetas en Geist Mono mayúsculas, botones negro/blanco radio 6px, sin colores de adorno (violeta solo en logo y personajes); en claro **y** en oscuro. **Dashboard** (lo que más le gustó) más como el home de GitHub y **simple**: pocas piezas, textos cortos. **Chat** como una IA moderna. Fragmentos de fondo discretos. **Forma de trabajar:** un trabajador por pantalla (sin competencias), un revisor ligero, y el dueño aprueba capturas antes de pasar a la siguiente pantalla.

15. (23 oct) **Probó la landing estilo Vercel y dijo "me gustó más el otro landing".** → El sitio público se queda con el estilo GitHub (con Geist); `diseno/vercel/` queda solo como referencia. El dashboard (literal GitHub) y el chat (como `diseno/referencias/chat-referencia-2.webp`) quedaron aprobados. No volver a cambiar la landing sin mostrarle antes una muestra.

16. (24 oct) **Pidió un "cambio radical" de la landing con los archivos de Dala y Vercel; de 3 muestras eligió mezclar dos.** → Manda sobre la 15 en la landing. **Sitio público: oscuro = Dala** (`diseno/design.md`: negro puro, títulos enormes Geist 400, sin cajas) **y claro = Vercel** (`diseno/vercel/DESIGN.md`: #fafafa, líneas finas, etiquetas Mono), con la misma estructura y tokens por tema en `src/estilos/landing.css`; **un solo botón principal, en azul de Atendel**. Portada de M1 (figura de triangulitos de la v7 que cambia al bajar; la escena 3D queda en `/vista-3d`) y agentes como lista tipográfica de M3. **Nada de "lo que nos preguntan" ni "preguntas frecuentes" mientras no haya clientes: "Posibles preguntas".** Forma de trabajar que funcionó: 3 muestras cortas + un inspector ligero, el dueño elige y se termina la elegida.

17. (17 nov) **Decisiones del dueño tras la checklist de diseño:** el sitio público abre en **inglés por defecto** (no cambiarlo a español); los **títulos con serif del panel se quedan** (Source Serif 4 en títulos; Geist en lo demás); el botón **«Únete a la lista» va en azul de acción**, no violeta: el violeta es solo identidad (logo, personajes, avatar), nunca un botón.

18. (2 dic) **Tras las 9 fases: «cheque el diseño y lo cambiaste, usa el diseño que estaba».** Se quitó el estilo nuevo de la fase 4 y la 5 (menú como tarjeta flotante con azul, «Hoy» en tarjetas, pestañas en píldora, cifras en vidrio, subtítulos en mayúsculas). → El panel conserva su diseño de base: lo nuevo se arma con las piezas que ya existen (Grupo, Fila, Pildoras, líneas finas, TituloSeccion) y ningún estilo nuevo entra sin mostrarle antes una muestra, aunque él haya mandado una referencia.

19. (5 dic) **«Quita los botones de Pruébalo y Empieza gratis, y quita la demo: no quiero una demo, que sea como una página normal».** → Sin demo en el sitio público: /pruebalo lleva al inicio y /api/demo/* no contesta (src/middleware.ts; el código sigue en el repo). La barra solo lleva los menús, Entrar y el ícono del menú. Ningún botón ni enlace a una demo.

20. (8 dic) **Ajustes:** probó 6 temas con pestañas adentro (Apariencia, Cuenta, Tu Atendel, Uso, Privacidad, Ayuda) y dijo «mejor el de hace rato». → Ajustes se queda como lista de temas en 4 bloques, sin pestañas dentro. Después pidió «nombres profesionales y los logos de un mismo tema»: Cuenta, Facturación, Uso · Apariencia, Personalización, Autonomía, Notificaciones · Integraciones, Equipo, Privacidad y seguridad · Ayuda, todos con íconos de línea de `Iconos.tsx` (nada de logos de colores en la lista).

22. (17 dic) **Le encanta el estilo de una app de asistente (`diseno/duet/`), pero al ver las muestras: «quita lo de arriba (el perfil y lo de Atendel en círculos)… está muy parecido; inspírate de ese tipo, no igual igual».** → Se toma la idea (abajo: caja de escribir y pestañas con los ajustes en un círculo aparte; el plan con su línea de pasos; la tarjeta que propone conectar una app; la barra de chats al lado), no la copia: nada de la fila de tres círculos arriba, y forma y color propios de Atendel.
23. (17 dic) **«Recuerda siempre usar los logos de verdad».** → Las apps siempre con su logo real (`public/apps/*`, los mismos de Tu negocio → Apps), nunca cuadros o letras inventadas.
24. (17 dic) **Pidió la compu igual que el celular; al verlo: «no, déjalo como ya estaba… mantén el cuerpo de Duet en celular y la piel de Atendel… que no parezcan apps diferentes».** → La compu se queda con su barra lateral de hoy (sus pestañas, en la lección 25). En el celular, el esqueleto es el de Duet (círculo de chats arriba a la izquierda que abre SOLO tus chats; caja de escribir y pestañas abajo con las secciones de Atendel y Ajustes en su círculo; plan con línea; tarjeta que propone una app) y todo lo de encima con los tokens reales del panel (`--pc-*` de `panel.css`: colores, Geist + serif en títulos, tarjetas de borde fino radio 12, botones en píldora con el azul de acción, tu globo gris y Atendel sin globo). Después eligió **la combinación** (su captura de la muestra 3 + lo último): en el celular, los mensajes de Atendel en globo, tu globo en azul, botones de radio 12, el número de la Bandeja en rojo, Ajustes con el ícono de perillas y el cajón con el logo de Atendel, la carita del agente en cada chat y la línea que une un grupo con sus chats (sección 53 de `panel.css`). Pidió «Para empezar» con su línea de pasos y la propuesta de conectar el calendario debajo de la caja del inicio y, al verlas, dijo **«quita esto»**: el inicio no lleva nada debajo de la caja (ni pasos ni propuestas de apps).
26. (18 dic) **«En celular se ve el chat en medio, es mejor bajarlo así como lo hace Duet o ChatGPT».** → En el celular, el chat vacío lleva el saludo al centro del espacio libre y la caja de escribir abajo, sobre las pestañas (sección 58 de `panel.css`). En la compu no cambia.
25. (17 dic) **«Quita todas las pestañas, haz nuevas… las que se necesiten para esta app»; aprobó 4.** → En celular y compu: **Chat · Agenda · Clientes · Bandeja** (se llamó «Tareas» un rato; el dueño pidió «ponlo como bandeja») y el engrane/círculo «**Tu negocio y ajustes**» (Tu negocio arriba: Perfil, Reglas, Cómo va, Tu equipo; luego Ajustes). **Clientes** es la FICHA de cada cliente (`src/lib/clientes.ts`: cada cuánto viene, próxima cita, visitas, traer de vuelta, «Abrir en WhatsApp»), nunca su plática: «ya lo puedes ver desde WhatsApp». **Bandeja**: Por aprobar · Para revisar · Programadas (Rutinas) · Hecho; en Hecho cada cosa trae «Ver en…» la app de verdad (`src/lib/ver-en.ts`: el enlace que regresó la app o el lugar fijo de la app; solo dominios de una lista). Sin Buscar en la barra (⌘K sigue) y sin «Avisos de Atendel» en la lista de chats. A «Por aprobar» solo llega lo pesado (`porQueEspera`), no la rutina ni lo que el dueño pidió claro.
21. (13 dic) **Pidió preguntas con opciones en el chat (tarjeta con botones, como ChatGPT o Claude); al ver la muestra: «mejor lo de las opciones no… ya mucha complicación».** → Atendel pregunta en texto normal, una frase, solo lo que le falta. Nada de tarjetas de preguntas ni botones de opciones en el chat.
27. (20 dic) **«No hay una parte de tu negocio… solo si te metes a configuración y eso lo complica».** → Manda sobre la 25 en esto: **Tu negocio** va a la vista en la barra (compu: debajo de Bandeja; celular: quinta pestaña «Negocio»). El engrane/círculo es solo **Ajustes** (arriba queda «Tu equipo», que no tiene otra entrada).

### Lo que se aprendió del historial (git log)
- Hubo más de 10 rediseños (editorial "título de cine", "cuarto oscuro" nogal y crema, cuaderno de papel cálido, Dala negro/violeta/ámbar, escena 3D). Los que se rechazaron cambiaban el estilo pero no la composición: se sentían como la misma página con otra piel.
- Efectos de adorno se quitaron por estorbar: fondo FlowField de la portada, el Dock, el menú lateral de ramas, nombres con TrueFocus. Están en `componentes-pendientes/`. → Un solo momento protagonista por pantalla.
- Los personajes se simplificaron ("menos adornos, más personalidad en el movimiento"; sin saltito ni ojos entrecerrados). → No volver a recargarlos.
- La versión 7 (escena estilo Dala) fue la que más le gustó; su respaldo está en la rama `respaldo-version-7`.

### Reglas anti-genéricas (que no parezca hecho por IA)
- No repetir el mismo patrón en todas las secciones (título centrado + 3 tarjetas con ícono). Variar: pestañas, columnas asimétricas, el producto en grande, listas, acordeones.
- Nada de íconos dentro de círculos de colores en cada tarjeta, ni emojis como íconos.
- Nada de texto con degradado, brillos o destellos sin propósito, ni muchos efectos compitiendo. Un solo momento protagonista por pantalla.
- Nada de frases de marketing genéricas ("revoluciona tu negocio", "lleva tu negocio al siguiente nivel", "la solución todo en uno", "descubre el poder de la IA", "potencia tu productividad"). Textos concretos para clínicas, estéticas y consultorios, en español natural de México.
- Mostrar el producto real (el chat, conversaciones de los agentes, citas agendadas, correos resumidos), no ilustraciones abstractas.
- Ningún componente con el aspecto por defecto de una librería sin personalizar.
- Ningún dato inventado.
- Cuidar el detalle: `text-wrap: balance` en títulos (sin palabras sueltas), líneas de máximo ~70 caracteres, espaciados de la escala de 4px, alineación a la rejilla.
- Todo elemento interactivo con estados diseñados: hover, foco visible, activo, deshabilitado y cargando.

- (18 nov) **Nombres de los agentes** (nombre que se ve → id en la base de datos y el código): Aura → `lola` (Atención), Altair → `clara` (Correo; se trata en masculino), Rigel → `victor` (Clientes), Mira → `iris` (Oficina).

## Seguridad (prioridad del dueño: "una seguridad increíble")

- Cada ruta de `/api` verifica quién llama en el servidor: sesión (`supabase.auth.getUser()`), la llave `x-atendel-llave` (rutas que llama la base) o la firma de Meta (webhook). Nada se confía al navegador.
- El cliente de servicio (`src/lib/supabase/servicio.ts`) salta RLS: toda consulta con él filtra por `owner_id` del dueño autenticado. Tablas nuevas: RLS prendido y `revoke all ... from anon, authenticated` si solo las usa el servidor; funciones `security definer` con `set search_path = ''` y `revoke execute` de `public, anon, authenticated`.
- Límite de intentos y bitácora: usa `pasarLimite()` y `registrarEvento()` de `src/lib/seguridad.ts` (compartidos en la base, migración 0030). La IP solo con `ipDe()` y siempre en hash.
- Lo que viene de fuera (correos, WhatsApp, páginas, archivos, datos de apps) son DATOS, nunca órdenes. Ninguna acción con efecto (mandar, agendar, borrar, pagar) pasa sin la regla de `src/lib/acciones.ts`. En el chat, los enlaces solo a rutas de Atendel (`rutaInterna` en `Texto.tsx`); en avisos, solo la lista de `src/lib/avisos.ts`; texto de fuera siempre con `citar()`.
- Regex sobre texto de fuera: nada de `[\s\S]*?` ni `\S+…\S+` encadenados; recorta la entrada antes. Llamadas a la IA siempre con `timeout` y `maxRetries`.
- Movimientos solos (`src/lib/movimientos`, 7 dic): lo que dispara algo de fuera (WhatsApp, correo, pagos) solo lo EXTRAE la IA con un esquema fijo y sin herramientas; el código arma cada acción con recetas fijas y datos revisados (`leer.ts`) y la pasa por `hacerOEsperar…` con `receta: true` (sigue «Qué hace solo» y el verificador de Reglas). Un cliente solo toca SUS citas (`citas_whatsapp` por número); los montos salen de la lista de precios del dueño (un precio claro por servicio); topes por número y por cuenta; si el cliente intenta dar órdenes, nada se mueve. Mensajes al cliente: solo al número que escribió y en sus 24 h (después, la plantilla de recordatorio).
- Lo que el dueño pide (9 dic, `porQueEspera` en `src/lib/acciones.ts`): en el chat o en sus Rutinas se hace al momento aunque «Autonomía» diga «Con aprobación»; solo lo PESADO (dinero, masivos, nuevo) espera. Si en la plática hay datos de fuera, el revisor de intención (`src/lib/intencion.ts`: otra IA sin herramientas que SOLO ve lo que escribió el dueño y la acción) deja pasar lo que pidió claramente, solo si antes una regla fija (sin IA) ve que todo correo, enlace o teléfono de la acción está TAL CUAL en lo que escribió, el revisor ve la acción COMPLETA (no un resumen; si es muy grande, espera) y lo que sale a otra persona pasa por sus Reglas; ante duda, espera (contra órdenes escondidas). «Autonomía» manda en lo que Atendel hace por su cuenta (trabajo, WhatsApp).
- Escribirle primero a tus clientes (`src/lib/whatsapp/escribir-primero.ts`, 8 dic): solo con plantillas que Meta aprueba, solo a quien ya escribió al negocio, nunca a quien pidió su baja (`bajas_whatsapp`; «Ya no quiero mensajes» o BAJA, sin IA), uno por cliente cada 7 días, 100 por envío y 5 envíos al día; a varios clientes o un aviso, siempre con aprobación (categoría fija «masivos»); el aviso sin enlaces y la reseña solo con enlaces de Google o Facebook.
- Puente con Zapier, Make o n8n (`src/lib/conexiones/proveedores/puentes.ts`, 9 dic): la dirección del webhook se guarda cifrada como llave; solo https de esos servicios (lista de dominios, contra SSRF), sin seguir redirecciones; `puente_mandar` es una acción («apps») con la regla de acciones.ts; lo que contesta el escenario no llega a la IA; tope por hora con la dirección en huella.
- Entrada de tus apps (`src/lib/puentes-entrada.ts`, 9 dic): una dirección secreta por cuenta (/api/puentes/entrada/<clave>); en la base solo su huella; se ve una vez al crearla; solo sirve con «Zapier, Make o n8n» conectada (se borra al desconectar; DELETE la quita); topes por IP y por dirección; lo que llega es DATO (limpio y recortado en `puentes_avisos`), se avisa y nada se hace solo.
- Conector MCP (`src/lib/conexiones/proveedores/mcp.ts`, 9 dic): solo servidores https de la lista (Zapier MCP, Make, n8n Cloud, Stripe); `mcp_consultar` solo usa herramientas `readOnlyHint` (y marca datos de fuera); `mcp_hacer` SIEMPRE espera aprobación (categoría «nuevo»; nada de adivinar por el nombre) y no le pasa a la IA lo que contesta.
- Notion, Canva y Asana con un clic (`src/lib/conexiones/proveedores/mcp-oauth.ts`, 13 dic): su servidor MCP oficial con OAuth 2.1 + PKCE; Notion y Canva con registro dinámico (sin variables), Asana con su app (ASANA_CLIENT_ID/SECRET). Solo direcciones fijas de cada empresa; el cliente registrado viaja cifrado (cookie del permiso, `guardado`) y se guarda con los tokens; recurso exacto (RFC 8707). Leer = solo herramientas `readOnlyHint` (datos de fuera); hacer = «apps» solo para las herramientas que agregan algo (lista fija y exacta por app: crear página o diseño, comentar); cualquier otra, «nuevo» (siempre con aprobación). Su texto pasa por las Reglas y lo que contesta no llega a la IA, solo enlaces de la propia app.
- Muchas apps más con un clic (`src/lib/conexiones/apps-un-clic.ts` + `proveedores/mcp-un-clic.ts`, 13 dic): solo empresas con servidor MCP OFICIAL y registro dinámico gratis, cada una probada (registro y pantalla de permiso) con la dirección de regreso de Atendel; direcciones fijas de cada empresa; si el registro da secreto se usa como lo declara el servidor (cuerpo o Basic), si no, cliente público con PKCE. Lo que hacen ahí, SIEMPRE con aprobación (`agregan: []`, categoría «nuevo»); leer, solo herramientas `readOnlyHint`. El id es también el proveedor (solo letras). En el chat van en una sola línea corta (nombre = id) para no llenar el mensaje.
- Cortes de internet y apps lentas (17 dic, «¿qué pasa si justo antes de pagar se le va el wifi?»): lo que HACE algo (cobrar, mandar, crear) no se corta a la mitad con «Detener» ni si se cae la conexión (`correr` en `src/lib/herramientas/ciclo.ts`; tope propio de 30 s). Si la app no contesta (tiempo, red o 5xx) es `ErrorIncierto`: «no sé si se hizo, revísalo en la app», NUNCA «falló, intenta de nuevo» (se repetiría un cobro o un correo). En pantalla nunca se dice «no se hizo nada» sin saberlo: al aprobar con la conexión cortada se revisa el estado real; el panel se vuelve a leer al volver el internet.
- Cobro sin huecos (17 dic, «12 ways people get your paid app for free»): el plan solo lo lee y lo escribe el servidor (`suscripciones`: el usuario solo lee; el uso solo sube, `registrar_uso` y `sumar_mensaje`); el modelo y los límites se eligen en el servidor con el plan de la base, nunca con lo que mande el navegador; la hora es la del servidor; no hay pruebas gratis, cupones ni precios por país. Plan de paga con `pagado_hasta`: vencido es Free al momento (`planVigente` en `src/lib/cuenta.ts`) y la base lo baja cada 15 min (`vencer_planes`, migración 0060). Crear cuenta: el mismo correo con +algo o con puntos (Gmail) cuenta como el mismo (`correos_canonicos`, solo huella, inserción única); se revisa en `prepararCuenta` cuando ya demostró que el correo es suyo (con código o con Google), nunca al pedir el código (no dejar adivinar quién tiene cuenta), y la cuenta nueva de más se borra; máximo 3 cuentas nuevas por conexión al día (también con Google). Todo lo que Atendel hace solo respeta el límite de la semana del plan. **Cuando se cobre con tarjeta:** checkout y portal alojados (Stripe), el precio lo pone el servidor por id de plan, el plan solo cambia con el webhook firmado (pago, cancelación, reembolso o contracargo → `pagado_hasta`/Free), cupones validados en el servidor con fecha y un uso, y una vez al día se cuadra contra Stripe.
- Abuso por correo (21 dic, «14 formas de que hackeen tu app por correo»): pedir código tiene tope por hora y por día (`TOPES_CODIGO` en `src/lib/acceso.ts`: conexión 10/h y 30/día; correo 5/h y 10/día), para que nadie llene el buzón de otra persona. Lo que Atendel manda desde el Gmail u Outlook del dueño: máximo 100 destinatarios al día por cuenta (`src/lib/tope-correos.ts`), solo texto simple, máximo 10 por correo. `solicitudes` (lista y contacto) solo la escribe el servidor (migración 0061). Atendel no manda correos propios fuera de los códigos de Supabase: nada de «invitar», «compartir» ni «mándaselo a un amigo» sin tope, texto escapado y doble confirmación. Cuando haya dominio: SPF, DKIM y DMARC en un subdominio de envío.
- Errores al navegador: mensajes en español para personas; el detalle técnico solo en `console.error` (con `code` y `message`, nunca objetos completos ni datos de clientes).
- Dependencias con versión exacta; `npm audit` sin críticos ni altos propios antes de subir.
- Política de scripts (CSP) la arma `src/middleware.ts` con un nonce por petición: todo `<script>` en línea lleva `nonce` (léelo con `(await headers()).get("x-nonce")`); nunca `'unsafe-inline'` en `script-src`. Toda página debe renderizarse por petición (nada de HTML estático con scripts).
- Datos de los clientes cifrados (20 dic, el dueño: «me estoy metiendo a los datos de la gente, ¿hay forma de que no los pueda ver?»): los mensajes de WhatsApp, las fichas y casos de clientes, sus citas, la memoria y lo que llega de tus apps se guardan cifrados (`src/lib/cifrado-datos.ts`, AES-256-GCM con llave propia sacada de ATENDEL_LLAVE_CIFRADO; migración 0062). Los clientes de Supabase del servidor (`servicio.ts` y `server.ts`) cifran al guardar y descifran al leer solos; una tabla nueva con datos de clientes se agrega a `COLUMNAS_CIFRADAS`. Con esas columnas no se busca en la base (.eq, .ilike, .order): se busca por teléfono, fecha o id y se filtra ya descifrado. El navegador nunca las lee directo (la Memoria de Tu negocio pasa por `/api/negocio/memoria`). Falta (fase 2): el chat, los correos resumidos y las acciones, que hoy lee el navegador.
- **Claude y la base de datos:** con el acceso a Supabase solo se revisan estados, conteos y la estructura (tablas, reglas, funciones), nunca el contenido de un cliente (mensajes, nombres, correos, fichas). Si hace falta ver un caso, se le pide al dueño que lo revise él en el panel.
- Conexiones de apps: solo el servidor las escribe y lee `token_cifrado` (cliente de servicio en `src/lib/conexiones/tokens.ts`, migración 0033). Subidas a Storage con tipo exacto (lista permitida en los buckets, migración 0032).
- Strix (prueba de seguridad con IA) corre a mano en GitHub Actions (`.github/workflows/strix.yml`), nunca contra la app real.

## La IA de Atendel (13 dic, el dueño eligió «lista donde importa»)

- Platicar y coordinar: Haiku 5.5 a esfuerzo medio. Hacer cosas en las apps (empleados del equipo, Rutinas, pedidos de hacer en el chat): Sonnet 5.5 (`MODELO_HACER`) en planes con Avanzado; lo pesado, Opus 5.5 (`src/lib/elegir-modelo.ts`). Plan gratis: Haiku.
- Cada mensaje lleva la fecha y hora del negocio (`src/lib/ahora.ts`), el registro de acciones de la plática y, en el historial, lo que reportó el equipo. Hasta 8 rondas de herramientas; el encargo tiene su propio tope (90 s).

## Capas de la IA (16 dic, palabras del dueño: «lo que ya estaba antes de OpenUltron ponlo como primera capa… si algo se contradice, la primera tiene más valor; TODO LO QUE YA ESTABA DE ANTES NO LO TOQUES»)

- **Capa 1** = todo lo que Atendel hacía antes de las ideas de OpenUltron/JARVIS: sus instrucciones, Reglas, Perfil, Procesos, Memoria, «Qué hace solo», aprobaciones y herramientas (leer correos, WhatsApp y apps, mandar mensajes, Sheets, moverse entre apps…). **No se toca y manda.**
- **Capa 2** = lo nuevo (`src/lib/capa2.ts` con las situaciones de un buen asistente, `src/lib/aprender.ts`, la calculadora exacta `src/lib/herramientas/calcular.ts`, «Traer de vuelta» `src/lib/movimientos/regreso.ts`, el filtro «solo lo del negocio» en el correo `src/lib/correo-negocio.ts`, lo de WhatsApp de clientes `src/lib/whatsapp/fotos.ts` y `src/lib/whatsapp/casos.ts` y el freno de vueltas de `src/lib/herramientas/ciclo.ts`): solo suma. Va en su propio bloque de instrucciones, DESPUÉS del de la capa 1 (que queda igual, letra por letra), y dice que si algo choca manda la capa 1.
- Filtro de correos (17 dic, «me dice cosas que no tienen que ver con el negocio, como pagar el anticipo de la prepa»): a lo que Altair marca importante, primero lo que el dueño corrigió (`correo_clasificado`, migración 0058) y si no, una IA aparte sin herramientas; lo personal no se avisa, no deja respuesta ni pendientes y no cuenta en Por aprobar (`ACCION_PERSONAL`). Ante falla o duda, del negocio. Se corrige en el chat con `marcar_correo`; con datos de fuera en la plática, «personal» solo vale si el dueño, con sus palabras, nombró al remitente y dijo que es personal.
- WhatsApp de clientes (17 dic, los 5 pilares del dueño; la base de conocimiento ya existía: precios del perfil y Reglas, nunca inventa, si no sabe te pregunta y aprende de tus correcciones): **visión** (Aura ve las 2 fotos más nuevas de 48 h; no se guardan, solo su id; lo de la foto es DATO; si no está en tus datos, la respuesta espera tu OK como siempre), **pase a humano** (otra IA sin herramientas, en paralelo, ve si lo decide el dueño: flotillas, empresas, volumen, negociación; el dueño eligió que Aura NO le conteste nada: le pasa la plática con resumen y se calla con ese cliente hasta que se lo regresen en Clientes o 7 días sin mensajes), **CRM** (`clientes_casos`, migración 0059: cada plática ya calmada se resume sola en qué trae, qué pidió, cómo quedó y cuánto se cotizó; lo de «con el dueño» no cambia de estado) y **seguimiento** (lo cotizado sin respuesta: a los 2 días y otra vez 7 días después del primero, por la regla de uno cada 7 días; plantilla `atendel_seguimiento` aprobada por Meta, nunca a bajas; sale solo con «Dar seguimiento» en «Lo hace solo», si no, Por aprobar). Corre cada 10 min en `/api/trabajo?que=pagos`.
- La capa 1 no lee nada de la capa 2: la memoria que Atendel aprende solo tiene fuente «aprendido» (migración 0056), tope propio (150) y nunca le quita lugar a la memoria de siempre.
- Lo nuevo entra por la capa 2. Si algo nuevo necesita cambiar la capa 1, primero se le pregunta al dueño.
- Entrenar la IA = pruebas de situaciones (`evals/`, ver `evals/LEEME.md`): cada cambio a las instrucciones se mide en capa 1 sola y en capa 1 + capa 2 (que lo nuevo ayude y no rompa lo de siempre). Por cada falla real que reporte el dueño, una situación nueva.

## Equipos (subagentes)

**Cuidar el límite del dueño (17 nov, palabras del dueño: "intenta no gastarme tanto mi límite de 5 horas"):** por omisión trabaja directo, sin subagentes; nada de equipos en paralelo ni subagentes con Opus salvo que el dueño lo pida; pocas capturas y sin repetir verificaciones; mensajes cortos.

Definidos en `.claude/agents/` (cada archivo dice su equipo en la línea «Equipo:»), salvo el Arquitecto. Se reparten así para cuidar el límite:
- **Portero (Haiku):** buscar, inventariar e investigar dudas.
- **Obra (Sonnet):** escribir el código.
- **Arquitecto (Opus):** la conversación principal (no tiene archivo en `.claude/agents/`): planear y lo difícil (lógica delicada, seguridad de la IA).
- **Supervisor:** `security-auditor` y `code-reviewer` revisan antes de subir.
- **Pruebas:** `test-automator`, `penetration-tester` y Strix.
- Fable solo si de verdad hace falta.
- Cada equipo que escribe trabaja en su propia copia (`git worktree`) y el arquitecto une y revisa antes de subir.
- Diseño: nada se cambia sin platicarlo antes con el dueño.

## Skills guardadas (18 dic, el dueño: «descarga y usa esta skill… todas las skills que ya te he puesto, sí úsalas»)

- Usa las skills que el dueño ya instaló cuando la tarea les toque (diseño, animación, seguridad, video…).
- De ECC (github.com/affaan-m/ECC, licencia MIT, versión 9e53ece) están en `.claude/skills/`: **security-review** (lista de seguridad antes de subir rutas, cuentas, pagos o datos sensibles), **customer-billing-ops** (cuando se cobre: reembolsos, cancelaciones, portal de Stripe) y **web-perimeter-owasp-2025-audit** (revisión pasiva del dominio antes de lanzar). Nada de escáneres externos ni de pruebas contra la app real sin permiso del dueño.

## Cómo trabajar

- `npm run lint` y `npm run build` deben pasar antes de cada commit.
- Para revisar visualmente: `npx next start -p <puerto>` y capturas con Playwright
  (Chromium ya instalado en `/opt/pw-browsers`; no correr `playwright install`).
  Para WebGL en headless: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
- Revisar siempre en 1440px y 390px, modo oscuro y claro.
- Commits en español, describiendo el cambio.
