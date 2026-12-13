# Logos de las apps conectables

Cada tarjeta de **Tu negocio → Apps conectadas** muestra el logo de su marca (archivo en `public/apps`,
mapa en `src/lib/conexiones/logos.ts`). Las marcas y logos son de sus dueños; aquí se usan solo para que
la persona reconozca la app que conecta con su propia cuenta. No se usan para decir que esas empresas
recomiendan Atendel ni son clientes.

## De dónde sale cada uno

| Origen | Licencia | Apps |
|---|---|---|
| [gilbarbara/logos](https://github.com/gilbarbara/logos) (paquete `@iconify-json/logos` 1.2.19) | CC0 1.0 | Gmail, Google Calendar, Google Drive, Google (Contactos y Perfil de Negocio), Microsoft (Outlook, Calendario de Outlook, Excel y Contactos de Outlook), OneDrive, WhatsApp, Instagram, Messenger, Telegram, Slack, Zoom, Notion, Dropbox, Airtable, Trello, Shopify, PayPal, Square, Typeform, Mailchimp, Facebook |
| [Simple Icons](https://simpleicons.org) (paquete `simple-icons` 16.37.0) | CC0 1.0 (la marca sigue siendo de su dueño) | Google Sheets, Google Forms, Calendly, HubSpot, Stripe, Mercado Pago, Zoho (Books y CRM), QuickBooks, Conekta |
| El ícono oficial que publica cada empresa en su propio sitio (favicon o apple-touch-icon), pasado a PNG de 64 px | Marca de su dueño | Mercado Libre, Tiendanube, Clip, Facturapi (Facturas CFDI), AgendaPro, Fresha, Booksy, Doctoralia, Acuity Scheduling, SimplyBook.me, Setmore, Openpay, Facturama, Alegra, Holded, Kommo, Pipedrive |

| Íconos oficiales de producto que publica Google (gstatic.com/images/branding/product) | Marca de Google | Hojas de cálculo, Formularios, Tareas, Contactos y Perfil de Negocio de Google |
| Íconos oficiales de producto de Microsoft (Fluent, res-1.cdn.office.net) | Marca de Microsoft | Outlook (correo, calendario y contactos), Excel y OneDrive |
| Wikimedia Commons, «Microsoft To-Do icon.svg», pasado a PNG de 128 px | Marca de Microsoft | Microsoft To Do |
| gilbarbara/logos (`@iconify-json/logos`, CC0 1.0), versión a color | CC0 1.0 | Zoho (Books y CRM), Todoist |
| Apps con un clic (13 dic): gilbarbara/logos (`@iconify-json/logos` 1.2.19, CC0 1.0) | CC0 1.0 | monday.com, Hootsuite, Basecamp, Linear, Descript, ClickUp, Miro, Wix |
| Apps con un clic (13 dic): Simple Icons (`simple-icons` 16.37.0, CC0 1.0, con el color de cada marca) | CC0 1.0 (la marca sigue siendo de su dueño) | TickTick, Akiflow, Fathom, Twenty, Kit, BigCommerce, Atlassian (Jira y Confluence), Evernote, Baserow, Lucid, Framer, Hostinger, DeepL, Greenhouse, Make, Webflow |
| Apps con un clic (13 dic): el ícono oficial de cada empresa en su propio sitio (apple-touch-icon o favicon; si no publica uno grande, el que muestra Google para su dominio), pasado a PNG de 64 px | Marca de su dueño | Cal.com, SavvyCal, TidyCal, Sunsama, Fireflies, Otter, tl;dv, Read AI, Granola, Krisp, Attio, Close, Insightly, folk, HighLevel, Jotform, Tally, Fillout, Klaviyo, MailerLite, GetResponse, beehiiv, AWeber, EmailOctopus, Flodesk, Metricool, Planoly, Agorapulse, Bird, Sinch, Quo, Kixie, GoCardless, Kajabi, Podia, Craft, Mem, pCloud, NocoDB, PandaDoc, BoldSign, Whimsical, Duda, HeyGen, Synthesia, Factorial, Workable, Teamtailor, Harvest, Everhour, TimeCamp |
| Segunda tanda con un clic (13 dic): gilbarbara/logos (CC0 1.0) | CC0 1.0 | Help Scout, Unbounce, Survicate, Composio |
| Segunda tanda con un clic (13 dic): Simple Icons 16.37.0 (CC0 1.0, color de la marca) | CC0 1.0 (la marca sigue siendo de su dueño) | Linktree, Sellfy, iLovePDF, ONLYOFFICE, Icons8, Slides, Hive, Feedly, VEED, Wistia, Bitly |
| Segunda tanda con un clic (13 dic): el ícono oficial de su sitio (apple-touch-icon o favicon; si no hay uno grande, el que muestra Google para su dominio), PNG de 64 px | Marca de su dueño | Las otras 100 de `src/lib/conexiones/apps-un-clic.ts` (de Zeeg a viaSocket) |

Notas:
- Desde noviembre de 2026 cada producto de Google y de Microsoft lleva su propio ícono oficial (antes iban la
  "G" de Google o el logo de Microsoft). El calendario y los contactos de Outlook llevan el ícono de Outlook.
- Los logos que vienen de los sitios se guardaron como PNG (no como SVG) para que no lleven código.
- Si una empresa pide quitar o cambiar su logo, basta con cambiar su archivo en `public/apps`.
