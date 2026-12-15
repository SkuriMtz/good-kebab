-- Recordatorios de un toque (15 dic): el cliente confirma su cita con un botón («Confirmo» o
-- «Cambiar cita»), y un segundo recordatorio sale unas horas antes de la cita.
-- - whatsapp_mensajes.boton: qué botón tocó (y de qué cita, si el botón lo dice). Nunca texto libre.
-- - citas_whatsapp.confirmada_en: cuándo la confirmó.
-- - citas_whatsapp.recordatorio_horas: el recordatorio del mismo día (igual que el del día antes).
alter table public.whatsapp_mensajes
  add column if not exists boton text check (boton is null or boton ~ '^cita_(confirmar|cambiar)(:[0-9a-f-]{36})?$');
alter table public.citas_whatsapp
  add column if not exists confirmada_en timestamptz,
  add column if not exists recordatorio_horas text check (recordatorio_horas is null or recordatorio_horas in ('enviado', 'fuera_de_ventana', 'fallo', 'apartado', 'omitido'));
