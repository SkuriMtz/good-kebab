-- 20 dic: los datos de los clientes se guardan cifrados (src/lib/cifrado-datos.ts).
-- El texto cifrado ("d1.<iv>.<tag>.<datos>") es más largo que el original, así que cada revisión de
-- largo acepta, además de lo de siempre, un texto cifrado de hasta 6 veces el largo + 64. El código
-- no cifra lo que pasa del largo de siempre: eso lo sigue rechazando la base igual que antes.

alter table public.whatsapp_mensajes drop constraint if exists whatsapp_mensajes_texto_check;
alter table public.whatsapp_mensajes add constraint whatsapp_mensajes_texto_check check (
  char_length(texto) between 1 and 4096 or (texto like 'd1.%' and char_length(texto) <= 24640));
alter table public.whatsapp_mensajes drop constraint if exists whatsapp_mensajes_borrador_check;
alter table public.whatsapp_mensajes add constraint whatsapp_mensajes_borrador_check check (
  borrador is null or char_length(borrador) <= 4096 or (borrador like 'd1.%' and char_length(borrador) <= 24640));
alter table public.whatsapp_mensajes drop constraint if exists whatsapp_mensajes_nombre_check;
alter table public.whatsapp_mensajes add constraint whatsapp_mensajes_nombre_check check (
  nombre is null or char_length(nombre) <= 120 or (nombre like 'd1.%' and char_length(nombre) <= 784));
alter table public.whatsapp_mensajes drop constraint if exists whatsapp_mensajes_motivo_check;
alter table public.whatsapp_mensajes add constraint whatsapp_mensajes_motivo_check check (
  motivo is null or char_length(motivo) <= 300 or (motivo like 'd1.%' and char_length(motivo) <= 1864));

alter table public.clientes_casos drop constraint if exists clientes_casos_nombre_check;
alter table public.clientes_casos add constraint clientes_casos_nombre_check check (
  nombre is null or char_length(nombre) <= 80 or (nombre like 'd1.%' and char_length(nombre) <= 544));
alter table public.clientes_casos drop constraint if exists clientes_casos_que_trae_check;
alter table public.clientes_casos add constraint clientes_casos_que_trae_check check (
  que_trae is null or char_length(que_trae) <= 160 or (que_trae like 'd1.%' and char_length(que_trae) <= 1024));
alter table public.clientes_casos drop constraint if exists clientes_casos_pidio_check;
alter table public.clientes_casos add constraint clientes_casos_pidio_check check (
  pidio is null or char_length(pidio) <= 300 or (pidio like 'd1.%' and char_length(pidio) <= 1864));
alter table public.clientes_casos drop constraint if exists clientes_casos_quedo_check;
alter table public.clientes_casos add constraint clientes_casos_quedo_check check (
  quedo is null or char_length(quedo) <= 300 or (quedo like 'd1.%' and char_length(quedo) <= 1864));
alter table public.clientes_casos drop constraint if exists clientes_casos_resumen_dueno_check;
alter table public.clientes_casos add constraint clientes_casos_resumen_dueno_check check (
  resumen_dueno is null or char_length(resumen_dueno) <= 1200 or (resumen_dueno like 'd1.%' and char_length(resumen_dueno) <= 7264));

alter table public.citas_whatsapp drop constraint if exists citas_whatsapp_nombre_check;
alter table public.citas_whatsapp add constraint citas_whatsapp_nombre_check check (
  nombre is null or char_length(nombre) <= 80 or (nombre like 'd1.%' and char_length(nombre) <= 544));
alter table public.citas_whatsapp drop constraint if exists citas_whatsapp_servicio_check;
alter table public.citas_whatsapp add constraint citas_whatsapp_servicio_check check (
  servicio is null or char_length(servicio) <= 80 or (servicio like 'd1.%' and char_length(servicio) <= 544));
alter table public.citas_whatsapp drop constraint if exists citas_whatsapp_titulo_check;
alter table public.citas_whatsapp add constraint citas_whatsapp_titulo_check check (
  char_length(titulo) between 1 and 200 or (titulo like 'd1.%' and char_length(titulo) <= 1264));

alter table public.puentes_avisos drop constraint if exists puentes_avisos_titulo_check;
alter table public.puentes_avisos add constraint puentes_avisos_titulo_check check (
  char_length(titulo) between 1 and 200 or (titulo like 'd1.%' and char_length(titulo) <= 1264));
alter table public.puentes_avisos drop constraint if exists puentes_avisos_texto_check;
alter table public.puentes_avisos add constraint puentes_avisos_texto_check check (
  char_length(texto) <= 4000 or (texto like 'd1.%' and char_length(texto) <= 24064));

alter table public.memoria drop constraint if exists memoria_texto_check;
alter table public.memoria add constraint memoria_texto_check check (
  char_length(texto) between 1 and 400 or (texto like 'd1.%' and char_length(texto) <= 2464));
