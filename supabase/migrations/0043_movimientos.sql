-- 0043: Atendel se mueve solo entre tus apps (src/lib/movimientos).
-- Cuando un cliente pide una cita por WhatsApp, Atendel la pone en tu
-- calendario conectado (Google u Outlook), le confirma y te avisa.
-- - citas_whatsapp: las citas que Atendel agendó por WhatsApp y de quién son
--   (su número). Así un cliente SOLO puede mover o cancelar la suya, y se le
--   puede recordar un día antes.
-- - clientes_whatsapp: los números que ya se guardaron como cliente en tus
--   contactos o tu CRM (para no guardarlos dos veces).
-- Las dos son solo del servidor (cliente de servicio, siempre filtrando por
-- owner_id): nadie desde el navegador las lee ni las escribe.

create table if not exists public.citas_whatsapp (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  telefono text not null check (telefono ~ '^[0-9]{6,20}$'),
  nombre text check (nombre is null or char_length(nombre) <= 80),
  servicio text check (servicio is null or char_length(servicio) <= 80),
  app text not null check (app in ('google_calendar', 'outlook_calendar')),
  evento_id text check (evento_id is null or char_length(evento_id) <= 400),
  titulo text not null check (char_length(titulo) between 1 and 200),
  dia text not null check (dia ~ '^\d{4}-\d{2}-\d{2}$'),
  hora text not null check (hora ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  inicio timestamptz not null,
  estado text not null default 'activa' check (estado in ('activa', 'cancelada')),
  -- El recordatorio del día antes: salió, no se pudo (WhatsApp solo deja escribir 24 h después del último mensaje) o falló
  recordatorio text check (recordatorio is null or recordatorio in ('enviado', 'fuera_de_ventana', 'fallo', 'apartado', 'omitido')),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index if not exists citas_whatsapp_cliente on public.citas_whatsapp (owner_id, telefono, estado, inicio);
create index if not exists citas_whatsapp_recordar on public.citas_whatsapp (inicio) where estado = 'activa' and recordatorio is null;
alter table public.citas_whatsapp enable row level security;
revoke all on public.citas_whatsapp from anon, authenticated;

create table if not exists public.clientes_whatsapp (
  owner_id uuid not null references auth.users(id) on delete cascade,
  telefono text not null check (telefono ~ '^[0-9]{6,20}$'),
  app text check (app is null or char_length(app) <= 40),
  guardado_en timestamptz not null default now(),
  primary key (owner_id, telefono)
);
alter table public.clientes_whatsapp enable row level security;
revoke all on public.clientes_whatsapp from anon, authenticated;

-- El resumen de la noche, prendido por omisión a las 20:00 (lo pidió el dueño el 7 dic:
-- «lo importante al momento y un resumen en la noche»). Las cuentas que lo tenían
-- apagado con la hora de siempre (19:00, nunca lo tocaron) lo prenden a las 20:00;
-- quien eligió otra hora se queda como estaba.
update public.ajustes_cuenta
   set datos = jsonb_set(jsonb_set(datos, '{avisos,resumen}', 'true'::jsonb), '{avisos,horaResumen}', '"20:00"'::jsonb)
 where jsonb_typeof(datos -> 'avisos') = 'object'
   and coalesce(datos -> 'avisos' ->> 'resumen', 'false') = 'false'
   and coalesce(datos -> 'avisos' ->> 'horaResumen', '19:00') = '19:00';

create or replace function public.informes_que_tocan()
returns table (owner_id uuid, tipo text)
language sql
stable
security definer
set search_path = ''
as $$
  with cuentas as (
    select
      u.id as owner_id,
      coalesce(a.datos -> 'avisos', '{}'::jsonb) as av,
      (now() at time zone public.zona_segura(a.datos ->> 'zonaHoraria')) as local
    from auth.users u
    left join public.ajustes_cuenta a on a.owner_id = u.id
    where u.deleted_at is null
      and coalesce(u.is_anonymous, false) = false
      and (u.banned_until is null or u.banned_until < now())
  )
  select c.owner_id, 'informe_semana'::text
  from cuentas c
  where coalesce(c.av ->> 'informe', 'true') <> 'false'
    and extract(isodow from c.local) = case when (c.av ->> 'diaInforme') ~ '^[1-7]$' then (c.av ->> 'diaInforme')::int else 1 end
    and c.local::time >= case when (c.av ->> 'horaInforme') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then (c.av ->> 'horaInforme')::time else time '09:00' end
    and not exists (select 1 from public.avisos_salida s where s.owner_id = c.owner_id and s.tipo = 'informe_semana' and s.creado_en > now() - interval '6 days')
  union all
  select c.owner_id, 'resumen_dia'::text
  from cuentas c
  where coalesce(c.av ->> 'resumen', 'true') <> 'false'
    and c.local::time >= case when (c.av ->> 'horaResumen') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then (c.av ->> 'horaResumen')::time else time '20:00' end
    and not exists (select 1 from public.avisos_salida s where s.owner_id = c.owner_id and s.tipo = 'resumen_dia' and s.creado_en > now() - interval '20 hours');
$$;
revoke execute on function public.informes_que_tocan() from public, anon, authenticated;
grant execute on function public.informes_que_tocan() to service_role;

-- Una misma cita activa por número, día y hora (si llegan dos mensajes juntos, no se duplica)
create unique index if not exists citas_whatsapp_una on public.citas_whatsapp (owner_id, telefono, dia, hora) where estado = 'activa';
-- Para seguir los cambios que haces en tu calendario (src/lib/vigilar-agenda.ts)
create index if not exists citas_whatsapp_evento on public.citas_whatsapp (owner_id, app, evento_id) where evento_id is not null;
