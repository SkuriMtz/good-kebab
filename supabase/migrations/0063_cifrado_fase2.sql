-- 27 dic: fase 2 del cifrado (src/lib/cifrado-datos.ts): el chat, los títulos de las pláticas, los
-- correos resumidos, las acciones y los encargos del equipo se guardan cifrados.
--
-- 1. Cada revisión de largo acepta, además de lo de siempre, el texto cifrado ("d1.…", hasta 6 veces
--    el largo + 64). El código no cifra lo que pasa del largo de siempre: eso lo sigue rechazando la
--    base igual que antes. `acciones.args` (jsonb) se guarda como {"_c": "d1.…"}.
-- 2. resumenes_correo.con_accion: si el correo espera respuesta. La base ya no puede leer
--    accion_sugerida (va cifrada), así que lo calcula el código al guardar y la base solo cuenta.
-- 3. armar_revision cuenta los correos que esperan respuesta con con_accion.

alter table public.mensajes drop constraint if exists mensajes_contenido_check;
alter table public.mensajes add constraint mensajes_contenido_check check (
  char_length(contenido) <= 40000 or (contenido like 'd1.%' and char_length(contenido) <= 240064));

alter table public.conversaciones drop constraint if exists conversaciones_titulo_check;
alter table public.conversaciones add constraint conversaciones_titulo_check check (
  char_length(titulo) <= 120 or (titulo like 'd1.%' and char_length(titulo) <= 784));
alter table public.conversaciones drop constraint if exists conversaciones_tema_check;
alter table public.conversaciones add constraint conversaciones_tema_check check (
  tema is null or char_length(tema) <= 120 or (tema like 'd1.%' and char_length(tema) <= 784));

alter table public.acciones drop constraint if exists acciones_args_check;
alter table public.acciones add constraint acciones_args_check check (
  jsonb_typeof(args) = 'object' and (pg_column_size(args) <= 40000 or (args ? '_c' and pg_column_size(args) <= 60000)));
alter table public.acciones drop constraint if exists acciones_resumen_check;
alter table public.acciones add constraint acciones_resumen_check check (
  char_length(resumen) between 1 and 500 or (resumen like 'd1.%' and char_length(resumen) <= 3064));
alter table public.acciones drop constraint if exists acciones_motivo_check;
alter table public.acciones add constraint acciones_motivo_check check (
  motivo is null or char_length(motivo) <= 300 or (motivo like 'd1.%' and char_length(motivo) <= 1864));
alter table public.acciones drop constraint if exists acciones_resultado_check;
alter table public.acciones add constraint acciones_resultado_check check (
  resultado is null or char_length(resultado) <= 2000 or (resultado like 'd1.%' and char_length(resultado) <= 12064));

alter table public.encargos drop constraint if exists encargos_titulo_check;
alter table public.encargos add constraint encargos_titulo_check check (
  char_length(titulo) between 1 and 120 or (titulo like 'd1.%' and char_length(titulo) <= 784));
alter table public.encargos drop constraint if exists encargos_resultado_check;
alter table public.encargos add constraint encargos_resultado_check check (
  resultado is null or char_length(resultado) <= 4000 or (resultado like 'd1.%' and char_length(resultado) <= 24064));

alter table public.resumenes_correo add column if not exists con_accion boolean not null default false;
-- Lo que ya estaba guardado (en texto normal): la misma regla que esperaRespuesta() en el código
update public.resumenes_correo
set con_accion = coalesce(trim(accion_sugerida), '') <> '' and lower(trim(accion_sugerida)) !~ '^(ningun[ao]|nada)\M'
where accion_sugerida is not null and accion_sugerida not like 'd1.%';

create or replace function public.armar_revision(dueno uuid)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare
  apps text[];
  con_google boolean;
  n integer;
  perfil record;
  faltan_datos text[] := '{}';
  lola jsonb := '[]';
  clara jsonb := '[]';
  victor jsonb := '[]';
  iris jsonb := '[]';
  item jsonb;
begin
  select coalesce(array_agg(distinct x), '{}') into apps
  from public.conexiones c, unnest(c.apps) x
  where c.owner_id = dueno and c.estado = 'activa';

  select coalesce((u.raw_app_meta_data -> 'providers') ? 'google', false) into con_google
  from auth.users u where u.id = dueno;

  if not ('whatsapp_business' = any(apps)) then
    lola := lola || jsonb_build_object('texto', 'Conecta WhatsApp para que conteste a tus clientes y lleve tus citas.', 'href', '/panel?vista=negocio&tab=apps&app=whatsapp_business');
  end if;
  if not ('google_calendar' = any(apps)) then
    lola := lola || jsonb_build_object('texto', 'Conecta tu calendario para que sepa qué horas tienes libres.', 'href', '/panel?vista=negocio&tab=apps&app=google_calendar');
  end if;

  for item in
    select jsonb_build_object('agente', e.agente, 'por_aprobar', count(*) filter (where e.estado = 'por_aprobar'), 'fallaron', count(*) filter (where e.estado = 'error' and e.creado_en > now() - interval '7 days')) as x
    from public.envios e
    where e.owner_id = dueno and e.agente is not null
    group by e.agente
  loop
    declare
      a text := item ->> 'agente';
      pa integer := (item ->> 'por_aprobar')::int;
      fa integer := (item ->> 'fallaron')::int;
      lista jsonb := '[]';
    begin
      if pa > 0 then
        lista := lista || jsonb_build_object('texto', case when pa = 1 then '1 mensaje espera tu visto bueno para enviarse.' else pa || ' mensajes esperan tu visto bueno para enviarse.' end, 'href', '/panel?vista=pendientes');
      end if;
      if fa > 0 then
        lista := lista || jsonb_build_object('texto', case when fa = 1 then '1 envío no se pudo mandar esta semana.' else fa || ' envíos no se pudieron mandar esta semana.' end, 'href', '/panel?vista=pendientes');
      end if;
      if a = 'lola' then lola := lola || lista;
      elsif a = 'clara' then clara := clara || lista;
      elsif a = 'victor' then victor := victor || lista;
      elsif a = 'iris' then iris := iris || lista;
      end if;
    end;
  end loop;

  if not con_google and not ('gmail' = any(apps)) and not ('outlook' = any(apps)) then
    clara := clara || jsonb_build_object('texto', 'Conecta tu correo para que lo lea y te diga qué es urgente.', 'href', '/panel?vista=correo#gmail');
  end if;
  -- accion_sugerida va cifrada: con_accion lo calcula el código al guardar (cifrado-datos.ts)
  select count(*) into n
  from public.resumenes_correo r
  join public.negocios g on g.id = r.negocio_id
  where g.owner_id = dueno
    and r.creado_en > now() - interval '3 days'
    and r.con_accion;
  if n > 0 then
    clara := clara || jsonb_build_object('texto', case when n = 1 then '1 correo de estos días espera respuesta.' else n || ' correos de estos días esperan respuesta.' end, 'href', '/panel?vista=pendientes&tipo=correos');
  end if;

  if not ('google_business' = any(apps)) then
    victor := victor || jsonb_build_object('texto', 'Conecta Google Business para que lea tus reseñas y te proponga respuestas.', 'href', '/panel?vista=negocio&tab=apps&app=google_business');
  end if;

  select count(*) into n from public.archivos a where a.owner_id = dueno and a.revision = 'revisar';
  if n > 0 then
    iris := iris || jsonb_build_object('texto', case when n = 1 then '1 archivo espera tu revisión en la Oficina.' else n || ' archivos esperan tu revisión en la Oficina.' end, 'href', '/panel?vista=oficina');
  end if;
  select count(*) into n from public.documentos d where d.owner_id = dueno and d.estado = 'error';
  if n > 0 then
    iris := iris || jsonb_build_object('texto', case when n = 1 then '1 documento no se pudo leer: vuelve a subirlo.' else n || ' documentos no se pudieron leer: vuelve a subirlos.' end, 'href', '/panel?vista=negocio&tab=documentos');
  end if;
  select count(*) into n from public.documentos d where d.owner_id = dueno;
  if n = 0 then
    iris := iris || jsonb_build_object('texto', 'Sube tus documentos (precios, políticas, preguntas frecuentes) para que todos contesten mejor.', 'href', '/panel?vista=negocio&tab=documentos');
  end if;
  select * into perfil from public.perfil_negocio p where p.owner_id = dueno;
  if coalesce(trim(perfil.a_que_se_dedica), '') = '' then faltan_datos := array_append(faltan_datos, 'a qué se dedica'); end if;
  if coalesce(trim(perfil.servicios_y_precios), '') = '' then faltan_datos := array_append(faltan_datos, 'servicios y precios'); end if;
  if coalesce(trim(perfil.horarios), '') = '' then faltan_datos := array_append(faltan_datos, 'horario'); end if;
  if coalesce(trim(perfil.ubicacion), '') = '' then faltan_datos := array_append(faltan_datos, 'ubicación'); end if;
  if coalesce(trim(perfil.formas_de_pago), '') = '' then faltan_datos := array_append(faltan_datos, 'formas de pago'); end if;
  if cardinality(faltan_datos) > 0 then
    iris := iris || jsonb_build_object('texto', 'Faltan datos de tu negocio: ' || array_to_string(faltan_datos, ', ') || '.', 'href', '/panel?vista=ajustes&seccion=negocio');
  end if;

  return jsonb_build_array(
    jsonb_build_object('agente', 'lola', 'faltan', lola),
    jsonb_build_object('agente', 'clara', 'faltan', clara),
    jsonb_build_object('agente', 'victor', 'faltan', victor),
    jsonb_build_object('agente', 'iris', 'faltan', iris)
  );
end;
$function$;
