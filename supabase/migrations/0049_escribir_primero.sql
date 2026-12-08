-- 0049: Atendel le escribe primero a tus clientes por WhatsApp (pedir reseña, invitar a
-- regresar, un aviso o promoción), con plantillas que Meta aprueba y botón de baja.
--
-- - acciones.categoria: faltaban 'pagos' y 'equipo' (ya se usaban: un mensaje a tu equipo
--   que esperaba tu aprobación no se podía guardar) y entra 'masivos' (mensajes a varios
--   clientes a la vez: siempre con tu aprobación).
-- - clientes_whatsapp.baja_en: el cliente pidió no recibir más mensajes (tocó «Ya no quiero
--   mensajes» o escribió BAJA). A esos nunca se les manda una plantilla de promoción.
-- - whatsapp_mensajes.plantilla: qué plantilla salió (para no mandarle a nadie más de una
--   promoción por semana).

alter table public.acciones drop constraint if exists acciones_categoria_check;
alter table public.acciones add constraint acciones_categoria_check
  check (categoria in ('preguntas', 'citas', 'seguimiento', 'precios', 'pagos', 'dinero', 'nuevo', 'correos', 'apps', 'equipo', 'masivos'));

alter table public.clientes_whatsapp add column if not exists baja_en timestamptz;

alter table public.whatsapp_mensajes add column if not exists plantilla text
  check (plantilla is null or plantilla ~ '^[a-z0-9_]{1,60}$');

create index if not exists whatsapp_mensajes_plantilla_idx
  on public.whatsapp_mensajes (owner_id, telefono, creado_en desc)
  where plantilla is not null;
