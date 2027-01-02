# Pendientes de Atendel

Revisado el 19 dic 2026 (WhatsApp y Google, el 31 dic) contra el sitio en vivo (variables de Vercel), la base de datos, los errores
de producción de los últimos 7 días y `docs/revision-nocturna.md`. Cuando algo se termine, se tacha aquí.

**Meta del dueño (19 dic):** mandarlo a negocios para pruebas y feedback **lo antes posible**, pero
**después de terminar de conectar todo**.

## 1. Conectar todo (antes de la prueba con negocios)

**Orden propuesto para hacerlo paso a paso (31 dic).** Los números de la tabla son los de siempre; este es el orden:

1. ~~Esperar a que Meta revise la página web~~ (2 ene): la franja roja («Account Restricted», error 131031) sigue. Al empezar la verificación del negocio, Meta **rechazó good-kebab.vercel.app** («common website domain»): no acepta direcciones prestadas, y puede que por eso no se haya quitado la franja.
2. **Dominio propio (8): es lo que sigue.** Sin él no se puede ni terminar el formulario de Meta. Precios en Vercel el 2 ene, por año: .com 11.90 USD, .com.mx 33.99 USD, .mx 49.99 USD. Falta revisar qué nombres están libres.
3. Terminar la verificación del negocio en Meta con el dominio nuevo (negocio de una persona, «no registrado»). Si no encuentra un registro oficial, pide documentos: ahí puede hacer falta el RFC. Antes de darse de alta conviene platicarlo con un contador (trae declaraciones cada mes).
4. Probar otra vez que la respuesta de Aura llegue al celular (2a).
5. Revisión de la app en Meta y número real sin salir del celular (2b).
6. Número de Atendel para los avisos (3).
7. Mientras Meta revisa, lo que no depende de Meta: ~~robots (4)~~, Mercado Pago y Mercado Libre (6), Vercel (9). Microsoft (5), cuando un negocio lo pida.
8. Prueba con 3 a 5 negocios (sección 2) y, después, precios y cobro (sección 3).

| # | Qué | Cómo está hoy | Quién |
|---|---|---|---|
| 1 | ~~**Google:** publicar la app y volver a conectar Google~~ | **Hecho (dic 2026):** la app está «En producción» y la conexión está activa | — |
| 2a | **WhatsApp del negocio, prueba** (Aura contesta desde el número de prueba gratis de Meta): falta que Meta quite la restricción y escribirle otra vez desde tu celular | Tus mensajes llegan y Aura contesta bien (31 dic), pero **Meta no entrega la respuesta: cuenta restringida** (error 131031; franja roja en el Administrador de WhatsApp). El 31 dic se agregó la página web que faltaba en Meta; está en revisión | Tú (yo te guío) |
| 2b | **WhatsApp del negocio, número real sin salir de tu celular** («Coexistence» de Meta): verificar el negocio en Meta, pasar la revisión de la app para ser «Tech Provider» y cambiar en Atendel la forma de conectar (Embedded Signup con `whatsapp_business_app_onboarding`; hoy es el permiso normal de Facebook, que no sirve para esto) | No empezado. **No conectar el número real con el alta normal de Meta:** esa lo pasa a la API y deja de funcionar en la app del celular | Tú: verificación y revisión. Yo: el código |
| 3 | **WhatsApp de Atendel** (los avisos al dueño): número propio de Atendel en Meta, plantillas aprobadas y sus variables en Vercel (`WHATSAPP_ENVIO_TOKEN`, `WHATSAPP_ENVIO_TELEFONO_ID`, `WHATSAPP_PLANTILLA_*`) | **No están:** los avisos por WhatsApp todavía no salen | Tú (yo te guío) |
| 4 | ~~**Protección contra robots** (Cloudflare Turnstile)~~ | **Hecho (31 dic):** activa en entrar y crear cuenta; el dueño ya entró con su correo. Al cambiar de dominio (8), agregarlo también en Cloudflare | — |
| 5 | **Microsoft** (Outlook, su calendario, To Do, OneDrive, Excel y Contactos): registrar la app → `MICROSOFT_CLIENT_ID` y `MICROSOFT_CLIENT_SECRET` | **Para después (2 ene, decisión del dueño).** Microsoft ya pide una cuenta de Azure (gratis, con teléfono y tarjeta no prepagada) para registrar apps. Se hace si un negocio de la prueba usa Outlook; mientras, se ven como «Muy pronto» | Tú, cuando haga falta |
| 6 | **Mercado Pago y Mercado Libre** (muy usadas en México): registrar sus apps (pasos en `docs/apps/proveedores-2.md`) | **Mercado Pago en pausa (2 ene):** al crear la cuenta pide identificación; se retoma cuando el dueño la tenga a la mano. Mercado Libre, después | Tú (yo te guío) |
| 7 | **Las demás apps que piden registro:** Calendly, Zoom, Dropbox, Slack, HubSpot, Shopify, Tiendanube, Zoho, Pipedrive, Kommo, Typeform, Mailchimp, Square, QuickBooks y Asana | Se ven como «Muy pronto» | Tú, cuando haga falta |
| 8 | **Dominio propio** (atendel.mx). Después hay que poner sus direcciones de regreso en Google, Meta y Supabase y la variable `NEXT_PUBLIC_SITIO_URL` | Se usa good-kebab.vercel.app. Es necesario para la verificación completa de Google | Tú compras; yo conecto |
| 9 | **Vercel:** dejar un solo proyecto (hoy hay 3) | Pendiente | Juntos |
| 10 | **Elegir archivos de Drive** (opcional): `NEXT_PUBLIC_GOOGLE_API_KEY` y `NEXT_PUBLIC_GOOGLE_APP_ID` | No están | Tú |

**Cuenta de apps (2 ene, con el catálogo del código y los nombres de variables de Vercel):** 220 se pueden conectar hoy (sin probar una por una), 25 esperan un registro del dueño (filas 5, 6, 7 y 10) y 6 no tienen forma pública de conectarse (Setmore, AgendaPro, Fresha, Booksy, Doctoralia y Clip).

**Ya hecho:**
- Correo propio para los códigos de entrada (Gmail de Atendel en Supabase, 16 dic).
- Tareas programadas en la base: 4 activas y 0 fallas en las últimas 24 h.
- El único error de producción de la semana (límite de correos del 14 dic) ya no pasa con el correo propio.

## 2. Prueba con negocios (pruebas y feedback) — lo antes posible

Se puede empezar en cuanto estén **1 a 4** (del WhatsApp, también el 2b: es lo que deja que cada negocio conecte el suyo). Microsoft y Mercado Pago, si los negocios los usan.

- **Elegir 3 a 5 negocios:** consultorio, clínica, estética o taller.
  - Que usen WhatsApp todos los días.
  - Que tengan una persona que responda tus preguntas.
- **Plan de la prueba:** sin cobro.
  - El plan lo pones tú desde el servidor; el usuario no puede cambiarlo.
  - Duración y qué pasa al terminar: decides tú.
- **Google sin verificación completa** deja hasta 100 usuarios de prueba, que ven una pantalla de advertencia. Alcanza para la prueba.
- **Lo que puedo preparar yo** (dime si sí):
  - Un botón «Mándanos tu opinión» en el panel.
  - Una guía corta de bienvenida para los negocios.
  - Una lista de alta: perfil, precios, reglas y conectar WhatsApp.
  - Revisar de punta a punta con una cuenta de prueba que todo funcione.
- **Feedback:**
  - Una plática por semana con cada negocio.
  - Ver su uso en «Cómo va».
  - Cada falla real que reporten se vuelve una situación nueva en las pruebas de la IA (`evals/`).

## 3. Decisiones tuyas

- **Precios.** Después: cobro con Stripe (checkout y portal alojados, precio por id de plan, el plan solo cambia con el webhook firmado; ver «Cobro sin huecos» en CLAUDE.md).
- **Video «Todo Atendel»:** se borró el 19 dic y se hace después. El código queda en el historial (commit `0cfe3aa`) por si se quiere retomar.

## 4. Funciones a medias (propuestas, de `docs/revision-nocturna.md`)

- Pedir el anticipo al agendar ciertos servicios (hoy manda el link de pago solo si el cliente quiere pagar).
- Encuesta de 1 a 5 después de la cita: si contesta 4 o 5, le pide la reseña; si contesta menos, te avisa.
- Varias sucursales y doctores.
- Simplificar «Tu negocio», que tiene Perfil, Reglas y Memoria. Primero te enseño una muestra.

## 5. Ofrecidos (solo si los pides)

- Pruebas de situaciones (`evals/`) para lo nuevo de la capa 2: correo «solo lo del negocio», fotos, pase al dueño, seguimiento y ficha del cliente.
- Revisión pasiva del dominio antes de lanzar (skill web-perimeter-owasp-2025-audit).
- Aviso de «sin internet» en el panel (hay muestra pendiente).
- Avisar a las cuentas de los cambios legales del 18 dic, si ya hay usuarios reales (hoy hay 3 cuentas).
