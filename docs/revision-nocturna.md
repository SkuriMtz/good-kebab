# Revisión nocturna de Atendel (15 dic 2026)

Lo que revisé, lo que cambié y lo que nos toca. Escrito en español sencillo.

## 1. El mensaje: «Atendel, el asistente de tu negocio»

**Lo que encontré:** el sitio decía «Tu socio de IA» y, en la segunda pantalla de la portada,
«Tu negocio necesita más que un asistente», justo lo contrario de lo que queremos decir. El video sí
decía «El asistente de tu negocio».

**Lo que cambié (en los 7 idiomas):**
- Título grande de la portada: **«El asistente de tu negocio.»**
- Segunda pantalla: «Que ningún cliente se quede sin respuesta.» (la frase que antes era el título).
- Debajo de las caras del equipo: «Con su equipo, siempre en línea» (antes «Tu equipo de IA, en línea»).
- Título de la pestaña y descripción para Google, lema del pie de página y el cierre: «Tu negocio ya tiene asistente. Deja que Atendel atienda.»
- La guía «Cómo se usa»: «Escríbele como a tu asistente» (antes «como a un socio»).
- Lo que la IA dice de sí misma en informes, cosechas y tareas: «el asistente de tu negocio» (antes «socio de IA»).

## 2. Textos que no eran correctos

- **«Cómo se usa» decía que al entrar «te llega un enlace».** En realidad llega un **código de 6 dígitos**. Corregido en los 7 idiomas, con los pasos reales (Entrar → Crea una).
- **«Preguntas frecuentes»** en la página de privacidad (la lección 16 dice: nada de «preguntas frecuentes» mientras no haya clientes). Ahora: «Preguntas sobre privacidad». En francés, la página de ayuda también decía «Questions fréquentes».
- **La portada mostraba conectores técnicos** («Conector MCP» y «Zapier, Make o n8n») junto a las apps normales. Confundían: ya no salen en la portada (siguen en Tu negocio → Apps).

## 3. Funciones nuevas

### Notas de voz de WhatsApp
**Antes:** si un cliente mandaba un audio, Atendel solo veía «[Mandó un audio]» y no sabía qué pedía.
**Ahora:** antes de contestar, Aura pasa a texto las notas de voz del cliente (con ElevenLabs, el mismo
proveedor de voz que ya usa el modo plática) y contesta a lo que dijo. El audio no se guarda; en tu
Bandeja ves «[Nota de voz] …» con lo que dijo. Topes: 3 por respuesta, 60 por hora, audios de hasta 8 MB.
Se avisa en Proveedores (los 7 idiomas). Migración 0053 aplicada.

### Recordatorios de un toque y recordatorio del mismo día
**Antes:** Atendel mandaba un recordatorio el día anterior, como texto, y el cliente tenía que escribir.
**Ahora:**
- El recordatorio del día antes trae dos botones: **«Confirmo»** y **«Cambiar cita»**.
- Si toca «Confirmo», la cita queda **confirmada** y Aura le contesta «¡Gracias! Quedó confirmada tu cita…» al momento, sin gastar IA.
- Si toca «Cambiar cita», Aura le pregunta el nuevo horario y la mueve, como cualquier cambio.
- **Nuevo: un segundo recordatorio el mismo día**, entre 1 y 4 horas antes de la cita (solo de 8:00 a 21:00), también con los botones.
- Sigue tus reglas de siempre: «Autonomía», tus Reglas y la ventana de 24 horas de WhatsApp (fuera de ella, con la plantilla de recordatorio, que ahora también trae los botones).
Migración 0054 aplicada.

## 4. Bugs y riesgos que encontré

| Qué | Qué tan grave | Qué hacer |
|---|---|---|
| **El correo con el código para entrar está limitado.** Supabase manda los correos con su servicio gratis, que solo deja unos pocos por hora (ya pasó una vez: `over_email_send_rate_limit`). Si llegan varias personas a crear cuenta, se quedan sin código. | **Urgente antes de abrir a clientes** | Te toca: poner un servicio de correo propio en Supabase (gratis). Ver «Lo que te toca», punto 1. |
| **Crear cuenta no tiene la protección contra robots.** El código ya la trae (Cloudflare Turnstile), pero faltan sus dos llaves en Vercel. | Media | Te toca: ver punto 3. |
| **La Agenda del panel siempre decía «Todavía no hay citas»**, aunque Aura ya guardaba las citas que agenda por WhatsApp. Y tenía un enlace a la demo, que ya llevaba al inicio. | Alta | **Arreglado:** ahora muestra tus citas reales (ver sección 9). |
| **«Cómo va» decía «Se llena cuando conectes WhatsApp»** aunque ya hubiera mensajes y citas de WhatsApp. | Alta | **Arreglado:** ya cuenta clientes de WhatsApp, lo que contestó Aura y las citas que agendó. |
| **Cuando se acaban los correos con código, la persona veía «Demasiados intentos»** (confunde: no fue culpa suya). | Media | **Arreglado:** ahora dice «Ahorita no pudimos mandarte el código. Intenta en unos minutos o entra con Google», en los 7 idiomas. El arreglo de fondo es el punto 1 de «Lo que te toca». |
| Recorrí las 20 pantallas del panel en computadora y en celular (40 en total): ninguna con errores ni con cosas que se salen de la pantalla. | Ninguna | Nada. |
| **Tienes 3 proyectos en Vercel con el mismo código** (good-kebab, good-kebab-wbw8 y good-kebab-ttwd). Cada cambio se construye 3 veces y confunde cuál es el bueno. | Baja | Lo revisamos juntos y apagamos los que sobran. |
| Seguridad de la base de datos (revisor de Supabase): todo bien. Las 22 tablas «sin reglas» son a propósito (solo las usa el servidor) y las 3 funciones que marcó solo dejan a cada quien sumar a su propio uso. | Ninguna | Nada. |
| Recorrí las 25 páginas públicas en español: ninguna da error, ningún enlace roto, la consola limpia. | Ninguna | Nada. |

## 5. Las apps: cuáles faltan por configurar

**Ya funcionan:** Google (Gmail, Calendar, Drive, Sheets, Contactos, Forms, Tareas), las 190 apps de un clic
(Notion, Canva, Zapier, Make, Cal.com, monday.com, Jotform, Klaviyo, Bitrix24, ManyChat, iLovePDF…) y las de
llave (Stripe, PayPal, Conekta, Openpay, Airtable, Trello, Todoist, Holded, Alegra, Facturama, Facturas CFDI,
Acuity, SimplyBook, Telegram).

**Les falta su app en Vercel (hoy tus clientes las ven como «Muy pronto»):**
- **Microsoft** (Outlook, Calendario de Outlook, To Do, OneDrive, Excel y Contactos: 6 apps con una sola configuración): la más importante.
- **Mercado Pago** y **Mercado Libre** (muy usadas en México).
- Calendly, Zoom, Dropbox, Slack, HubSpot, Shopify, Tiendanube, Zoho, Pipedrive, Kommo, Typeform, Mailchimp, Square, QuickBooks y Asana.
- **WhatsApp, Instagram, Messenger y Reseñas de Facebook**: ya pusiste las llaves de Meta; falta terminar la configuración y la revisión de Meta.

## 6. Tu lista de funciones: qué ya hace Atendel

| Función | Estado |
|---|---|
| Contestar WhatsApp 24/7 con precios, horarios, ubicación y preguntas | **Ya** (con tu Perfil y tus Reglas; falta terminar Meta) |
| Agendar, mover y cancelar citas en tu calendario | **Ya** (Google Calendar u Outlook) |
| Recordatorios con confirmación de un toque | **Hecho esta noche** (día antes + mismo día, con botones) |
| Recuperar pacientes que no han vuelto | **A medias**: «Escríbeles primero» con la plantilla de regreso, con tu aprobación. Falta que Atendel detecte solo quién ya debe volver según su tratamiento. |
| Pasar a una persona (queja, pregunta médica, pide hablar con alguien) | **Ya**: nunca contesta solo; te avisa y te toca a ti |
| Resumen diario para el dueño | **Ya** (a las 20:00 en «Avisos de Atendel»: mensajes, citas, lo que hizo y lo que espera). **Esta noche** le sumé quién confirmó su cita con un toque. |
| Cobrar anticipos al agendar | **A medias**: manda link de pago si el cliente quiere pagar (con tu precio). Falta pedir el anticipo solo al agendar. |
| Lista de espera / llenar huecos | **Hecho (15 dic, mediodía):** cada tarde te propone ofrecer los horarios libres de mañana (ver sección 10) |
| Encuesta después de la cita y reseña | **A medias**: pide reseña (plantilla, con tu aprobación). Falta la encuesta antes. |
| Notas de voz | **Hecho esta noche** |
| Instrucciones antes y después del tratamiento | **Hecho:** tema nuevo «Indicaciones por servicio» en tu Perfil; Aura manda la que toca al confirmar la cita |
| Promociones solo a quien quiere | **Ya** (avisos con tu aprobación y baja automática con «Ya no quiero mensajes») |
| Varias sucursales y doctores | **Falta** |
| Reporte de ventas perdidas | **Hecho esta noche**: pregúntale «¿quién escribió y no agendó?» y te da la lista; el informe del lunes dice cuántos fueron. Luego le pides «escríbeles para invitarlos a agendar» (con tu aprobación). |
| Listo en 5 minutos (aprender de tu historial de WhatsApp) | **Hecho esta noche** (ver sección 9) |
| Cobrar por resultado | **Decisión tuya.** Ya se cuenta: «Cómo va» muestra las citas que agendó Aura en el periodo, y la Agenda las lista una por una. |

## 7. Lo que te toca (en orden)

1. ~~**Correo propio para los códigos.**~~ **Hecho (16 dic):** Gmail de Atendel con contraseña de aplicación en Supabase (SMTP propio) y tope de 100 correos por hora. Probado: el código llega a un correo que no es del equipo.
2. **WhatsApp:** termina el paso 3 (la dirección de regreso en «Facebook Login for Business») y la prueba con tu celular.
3. **Protección contra robots (10 min, gratis):** en Cloudflare → Turnstile → «Add site» con good-kebab.vercel.app. Te da dos llaves: ponlas en Vercel como `NEXT_PUBLIC_TURNSTILE_SITE_KEY` y `TURNSTILE_SECRET` y haz Redeploy.
4. **Google para todos:** hoy solo entran con Google tus «usuarios de prueba». Para abrirlo, en Google Cloud → Público → «Publicar app». Entrar con Google (solo nombre y correo) no necesita la verificación larga; Gmail y Calendar sí, y esa la hacemos juntos.
5. **Microsoft:** registrar la app (te guío como con Meta) y se prenden 6 apps de golpe.
6. **Vercel:** revisamos juntos los 3 proyectos y dejamos uno.

## 8. Lo que propongo hacer después

1. ~~Llenar huecos solo~~ (hecho, sección 10). cada tarde ve los huecos de mañana y les escribe (con tu aprobación) a la lista de espera o a quien ya debe volver.
2. ~~Instrucciones antes y después~~ (hecho, sección 10). por servicio («ven en ayunas»), que salgan solas al agendar y después de la cita.
3. **Anticipo al agendar:** opción en Ajustes para que, al agendar ciertos servicios, mande el link de pago del anticipo.
4. **Encuesta de 1 a 5 después de la cita:** si contesta 4 o 5, le pide la reseña en Google; si contesta menos, te avisa a ti.
5. **Varias sucursales y doctores:** que Aura sepa quién atiende qué y en qué sucursal hay espacio.
6. **Simplificar «Tu negocio»:** hoy hay tres lugares para enseñarle cosas a Atendel (Perfil, Reglas y Memoria). Para alguien nuevo puede confundir; te propongo juntarlos o explicarlos mejor, pero solo si te late (te enseño una muestra antes).

## 9. Lo que hice en la segunda parte de la noche

- **«Listo en 5 minutos»** (Tu negocio → Perfil → «Llenar con mis chats de WhatsApp»): subes de 3 a 5 chats exportados de WhatsApp (en el chat: ⋮ → Más → Exportar chat → Sin archivos; también el .zip del iPhone), eliges quién eres tú y Atendel llena los temas vacíos de tu Perfil: servicios y precios, horarios, dónde estás, formas de pago, políticas, cómo le hablas a tus clientes y lo que más te preguntan. **Nada se guarda solo:** queda marcado «Lo saqué de tus chats: revísalo» y tú tocas Guardar. Antes de leerlos se quitan teléfonos, correos y enlaces, los nombres se cambian por «Negocio» y «Cliente», el chat no se guarda, y una regla fija borra cualquier precio que tú no hayas escrito (para que un cliente no pueda meter un precio falso). Hasta 5 veces al día.
- **La Agenda del panel ya muestra tus citas reales:** la semana con cuántas citas tiene cada día, el día con filtros (por confirmar, confirmadas, canceladas), si ya le llegó el recordatorio, y al tocar una cita, Atendel te ayuda a escribirle. Con el mismo diseño que ya conocías del ejemplo.
- **«Cómo va» ya cuenta WhatsApp:** clientes que escribieron (cada uno por su número), lo que contestó Aura y las citas que agendó. Esto sirve para «cobrar por resultado».
- **Ventas perdidas:** «¿quién escribió y no agendó?» en el chat, y el número en el informe del lunes.
- **Resumen de la noche:** ahora dice cuántos clientes confirmaron su cita con un toque.
- **Entrar:** aviso claro cuando se acaban los correos con código (y que entren con Google).
- **Primeros pasos:** «Completa tu negocio» ahora dice que lo puedes llenar con tus chats de WhatsApp.
- Pruebas automáticas nuevas para todo esto (ahora son 431 y pasan todas), revisión de seguridad propia (todo lo que lee citas lo hace solo para tu cuenta) y revisión de las 40 pantallas del panel.

## 10. Lo que hice en la mañana (15 dic)

- **Indicaciones por servicio:** en Tu negocio → Perfil hay un tema nuevo. Escribes una por renglón («Limpieza facial: ven sin maquillaje», «Todas: llega 10 minutos antes») y Aura manda la que toca en la confirmación de la cita por WhatsApp. También las usa para contestar, y «Llenar con mis chats» te las propone.
- **Llenar huecos solo:** cada tarde (entre 4 y 7) Atendel revisa tu horario y tu calendario. Si mañana tienes horarios libres, te deja en la Bandeja: «Mañana tienes libre a las 10:00, 13:00 y 18:00. ¿Se los ofrezco a 8 clientes?». Esos 8 son quienes escribieron y no agendaron, y quienes vinieron hace 1 a 6 meses y no han vuelto. Si apruebas, les llega por WhatsApp: «Hola Ana, en Estudio Luna tenemos espacio mañana jueves a las 10:00, 13:00 o 18:00. ¿Te gustaría apartarlo? Contéstanos por aquí y te lo guardamos.» Lo que contesten, Aura lo agenda como siempre.
  - Necesita WhatsApp y tu Google Calendar u Outlook conectados, y tu horario escrito en el Perfil.
  - Nunca sale sin tu aprobación. Si apruebas cuando ese horario ya empezó, no sale.
  - Se apaga en Ajustes → Notificaciones → «Llenar huecos de mañana».
  - La primera vez, Meta tiene que aprobar el mensaje (de minutos a un día). Atendel se lo pide desde que te hace la primera propuesta.
- **Limpieza:** 33 piezas que ya nadie usaba se guardaron en `componentes-pendientes/sin-usar-dic/`. No se borró nada.
- Pruebas: 438 y todas pasan.

## 11. Una IA más lista (16 dic, ideas de OpenUltron)

Le pedí a OpenUltron solo las ideas de su IA (no su voz). Lo que se agregó a Atendel:

- **Se acuerda solo:** cuando le escribes algo que vale para siempre («a Dental Norte le pagamos los viernes», «Ana prefiere la tarde»), después de contestarte lo guarda solo en Tu negocio → Memoria. Solo lee lo que tú escribiste, nunca correos ni clientes. Nunca guarda contraseñas, tarjetas, cuentas de banco, datos de salud ni órdenes. Como máximo 10 recuerdos al día, y lo que ya sabe no lo repite.
- **Usa la memoria que importa:** antes solo veía tus 80 recuerdos más nuevos. Ahora, si tienes más, también busca los viejos que tienen que ver con lo que le preguntas.
- **No se queda dando vueltas:** si en un mismo mensaje intenta hacer otra vez lo mismo con los mismos datos, no lo repite. Una acción (agendar, mandar) nunca se hace dos veces, y si falló no la reintenta igual porque pudo quedar a medias.
- **Aprende de tus correcciones:** cuando cambias lo que Aura iba a contestar por WhatsApp (por ejemplo, el precio), saca la Regla que enseña tu cambio. La deja en Tu negocio → Reglas «Por aprobar» y te avisa. No cuenta hasta que la apruebes con un toque. Solo acepta Reglas que salgan de lo que TÚ escribiste: si el número o el tema venía de lo que propuso Aura o de un cliente, no la propone.
- **Tapa secretos:** si un correo, un chat o una app trae contraseñas, códigos de acceso, llaves o números de tarjeta, Atendel los ve como «[oculto]».
- Pruebas: 455 y todas pasan.

## 12. Capas y una IA entrenada (noche del 16 dic)

- **Lo de antes manda (capa 1):** todo lo que Atendel ya hacía quedó igual. Sigue leyendo tus correos, tu WhatsApp y tus apps, mandando mensajes, haciendo tus hojas y moviéndose entre apps. La frase «solo lee lo que tú le escribes» era solo de la memoria nueva, no de todo Atendel.
- **Lo nuevo solo suma (capa 2):** va en un bloque aparte, después de lo de siempre. Si algo choca, gana lo de siempre.
- **Regresé a como estaba** lo que lo nuevo había cambiado:
  - Atendel vuelve a ver tus correos completos. Antes tapaba códigos y contraseñas, y por eso no te podía decir un código que te llegó.
  - El freno de vueltas ya solo corta un ciclo sin fin.
  - Lo que Atendel aprende solo vive aparte («Lo aprendió solo» en Memoria) y nunca borra tu memoria.
- **Revisa y razona:**
  - «¿Qué falta por hacer?» y «¿Qué hago hoy?» los contesta revisando tu cuenta de verdad.
  - «¿Están bien estos números?», «¿Cuadra?», «¿Quién me debe?», «Revisa esta cotización» y «¿Cuál proveedor me conviene?»: consigue los datos y hace las cuentas con una calculadora exacta (nunca de cabeza). Te dice qué está bien, qué no, el número correcto y de dónde salió.
- **20 situaciones de un buen asistente**, como en Claude Duet:
  - Compromisos («le dije a Laura que hoy le mando…» → te deja el borrador y te lo recuerda).
  - Seguimiento a proveedores.
  - Antes de una cita.
  - Cuando estás saturada.
  - Lista de pendientes (cada uno queda en algún lado).
  - Primer borrador de una idea.
  - Resumen de un cliente.
  - Cliente molesto.
  - El siguiente paso.
  - Guardar como Regla lo que se repite.
  - Nada sale sin tu OK.
- **Entrenamiento:** 24 situaciones de una clínica de ejemplo, con 69 puntos de «pasa / no pasa».
  - Con lo de antes solo: 52 de 69.
  - Con lo nuevo: 67 de 69. Arreglé las 2 fallas y pasó todo, sin romper nada de lo de siempre.
  - Todo quedó en la carpeta `evals/` para repetirlo con la IA de verdad.

## 13. Traer de vuelta a quien dejó de venir (16 dic, idea del dueño)

Como el flujo de un gimnasio, pero para cualquier negocio (capa 2, sin cambiar lo de siempre):

1. **Detector:** con las citas de cada cliente, Atendel ve su ritmo (cada cuántos días viene). Si lleva el doble de su ritmo sin venir (y por lo menos 7 días; nunca más de 6 meses), dejó de venir. Ejemplo: venía cada semana y lleva 3 sin venir.
2. **«Te extrañamos» por WhatsApp:** «Hola Ana, en tu negocio te extrañamos. ¿Cómo has estado? Si quieres volver, contéstanos por aquí y te buscamos un horario que te acomode.»
   - **Sale solo** (lo elegiste el 17 dic): uno por cliente, hasta 5 al día, y te avisa a quién le escribió.
   - Si prefieres aprobarlo antes, apaga «Que el te extrañamos salga solo» en Ajustes → Notificaciones; entonces te lo propone en tu Bandeja con un botón de aprobar.
   - Nunca a quien pidió su baja. A nadie dos veces en 30 días.
   - La primera vez, Meta tiene que aprobar el mensaje (de minutos a un día).
3. **Horarios que le acomoden:** si contesta («ahora salgo tarde del trabajo»), Aura ve tus horarios libres reales de los próximos 7 días (tu horario y tu calendario) y le ofrece 2 o 3 que le queden. Como no está en tus Reglas, esa respuesta te pide el OK antes de salir (un toque). Si escoge uno, Aura lo agenda como siempre.
4. **Aviso para llamar:** si en 3 días no contestó, te avisa para que le llames.
5. **Reporte de los lunes:** a cuántos les escribió, cuántos contestaron y cuántos volvieron a agendar.

Se apaga en Ajustes → Notificaciones («Traer de vuelta a quien dejó de venir»). Por ahora usa las citas que conoce Atendel (las de WhatsApp). Si tu negocio registra entradas en una hoja (como un gimnasio), eso se puede conectar después.
