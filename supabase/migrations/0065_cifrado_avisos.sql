-- 27 dic: también se cifra lo que repite los datos de los clientes (src/lib/cifrado-datos.ts): el texto
-- de los avisos, quién mandó cada correo visto y su asunto, los títulos de la agenda, los trabajos del
-- equipo y los envíos. Como en 0062 y 0063, cada revisión de largo acepta además el texto cifrado
-- ("d_.…", hasta 6 veces el largo + 64). Las listas (trabajos.partes, envios.destinatarios) se guardan
-- como [{"_c": "d2.…"}], que ya pasa sus revisiones.

alter table public.avisos_salida drop constraint if exists avisos_salida_texto_check;
alter table public.avisos_salida add constraint avisos_salida_texto_check check (
  char_length(texto) between 1 and 400 or (texto like 'd_.%' and char_length(texto) <= 2464));

alter table public.correos_vistos drop constraint if exists correos_vistos_de_check;
alter table public.correos_vistos add constraint correos_vistos_de_check check (
  de is null or char_length(de) <= 160 or (de like 'd_.%' and char_length(de) <= 1024));
alter table public.correos_vistos drop constraint if exists correos_vistos_asunto_check;
alter table public.correos_vistos add constraint correos_vistos_asunto_check check (
  asunto is null or char_length(asunto) <= 200 or (asunto like 'd_.%' and char_length(asunto) <= 1264));

alter table public.agenda_vista drop constraint if exists agenda_vista_titulo_check;
alter table public.agenda_vista add constraint agenda_vista_titulo_check check (
  titulo is null or char_length(titulo) <= 200 or (titulo like 'd_.%' and char_length(titulo) <= 1264));

alter table public.trabajos drop constraint if exists trabajos_titulo_check;
alter table public.trabajos add constraint trabajos_titulo_check check (
  char_length(titulo) between 1 and 160 or (titulo like 'd_.%' and char_length(titulo) <= 1024));
alter table public.trabajos drop constraint if exists trabajos_detalle_check;
alter table public.trabajos add constraint trabajos_detalle_check check (
  detalle is null or char_length(detalle) <= 300 or (detalle like 'd_.%' and char_length(detalle) <= 1864));

alter table public.envios drop constraint if exists envios_mensaje_check;
alter table public.envios add constraint envios_mensaje_check check (
  char_length(mensaje) between 1 and 1000 or (mensaje like 'd_.%' and char_length(mensaje) <= 6064));
alter table public.envios drop constraint if exists envios_error_check;
alter table public.envios add constraint envios_error_check check (
  error is null or char_length(error) <= 500 or (error like 'd_.%' and char_length(error) <= 3064));
