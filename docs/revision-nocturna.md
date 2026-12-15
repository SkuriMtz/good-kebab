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
| Resumen diario para el dueño | **Ya en el panel** (Revisión diaria); por WhatsApp cuando esté el número de Atendel |
| Cobrar anticipos al agendar | **A medias**: manda link de pago si el cliente quiere pagar (con tu precio). Falta pedir el anticipo solo al agendar. |
| Lista de espera / llenar huecos | **Falta** |
| Encuesta después de la cita y reseña | **A medias**: pide reseña (plantilla, con tu aprobación). Falta la encuesta antes. |
| Notas de voz | **Hecho esta noche** |
| Instrucciones antes y después del tratamiento | **A medias**: las contesta si están en tus Reglas o tu Perfil. Falta mandarlas solas al agendar. |
| Promociones solo a quien quiere | **Ya** (avisos con tu aprobación y baja automática con «Ya no quiero mensajes») |
| Varias sucursales y doctores | **Falta** |
| Reporte de ventas perdidas | **A medias**: Rigel puede buscar a quien preguntó y no agendó si se lo pides; falta el reporte solo |
| Listo en 5 minutos (aprender de tu historial de WhatsApp) | **Falta**: lo propongo como lo siguiente (ver abajo) |
| Cobrar por resultado | **Decisión tuya.** El dato ya existe: cada cita que Atendel agenda por WhatsApp queda registrada, así que se puede contar. |

## 7. Lo que te toca (en orden)

1. **Correo propio para los códigos (15 min, gratis, urgente).** Crea una cuenta en **Resend** (resend.com, 3,000 correos al mes gratis) o en **Brevo** (300 al día gratis). Te dan datos SMTP (servidor, usuario y contraseña). En Supabase: **Authentication → Emails → SMTP Settings** → prende «Enable custom SMTP» y pégalos ahí (no aquí). Con un dominio propio sale mejor; mientras, funciona con el de ellos.
2. **WhatsApp:** termina el paso 3 (la dirección de regreso en «Facebook Login for Business») y la prueba con tu celular.
3. **Protección contra robots (10 min, gratis):** en Cloudflare → Turnstile → «Add site» con good-kebab.vercel.app. Te da dos llaves: ponlas en Vercel como `NEXT_PUBLIC_TURNSTILE_SITE_KEY` y `TURNSTILE_SECRET` y haz Redeploy.
4. **Google para todos:** hoy solo entran con Google tus «usuarios de prueba». Para abrirlo, en Google Cloud → Público → «Publicar app». Entrar con Google (solo nombre y correo) no necesita la verificación larga; Gmail y Calendar sí, y esa la hacemos juntos.
5. **Microsoft:** registrar la app (te guío como con Meta) y se prenden 6 apps de golpe.
6. **Vercel:** revisamos juntos los 3 proyectos y dejamos uno.

## 8. Lo que propongo hacer después

1. **«Listo en 5 minutos»:** subes el chat exportado de tu WhatsApp (en WhatsApp: Más → Exportar chat) y Atendel saca tus servicios, precios, preguntas frecuentes y tu forma de hablar, y te los propone para tu Perfil y tus Reglas (tú los apruebas).
2. **Llenar huecos solo:** cada tarde ve los huecos de mañana y les escribe (con tu aprobación) a la lista de espera o a quien ya debe volver.
3. **Instrucciones antes y después:** por servicio («ven en ayunas»), que salgan solas al agendar y después de la cita.
4. **Anticipo al agendar:** opción en Ajustes para que, al agendar ciertos servicios, mande el link de pago del anticipo.
5. **Encuesta de 1 a 5 después de la cita:** si contesta 4 o 5, le pide la reseña en Google; si contesta menos, te avisa a ti.
