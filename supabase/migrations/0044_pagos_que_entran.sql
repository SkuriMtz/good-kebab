-- 0044: los pagos que entran (src/lib/movimientos/pagos.ts).
-- Cada 10 minutos, de las cuentas con Stripe o Mercado Pago conectado y
-- «Que Atendel trabaje aunque no estés» prendido, Atendel revisa los pagos
-- nuevos: te avisa al momento y los anota en tu hoja «Pagos — Atendel» de
-- Google Sheets (si la tienes conectada; la crea la primera vez).
-- - pagos_vistos: cada pago se revisa una sola vez (la primera vuelta solo
--   guarda los que ya había, sin avisar).
-- - hojas_atendel: la hoja que Atendel creó para eso (para seguir escribiendo
--   en la misma; si la borras o le cambias el nombre, crea otra).
-- Las dos son solo del servidor (cliente de servicio, siempre por owner_id).
-- - pedir_trabajo(): además pide /api/trabajo?que=pagos.

create table if not exists public.pagos_vistos (
  owner_id uuid not null references auth.users(id) on delete cascade,
  proveedor text not null check (proveedor in ('stripe', 'mercadopago')),
  pago_id text not null check (char_length(pago_id) between 1 and 200),
  visto_en timestamptz not null default now(),
  primary key (owner_id, proveedor, pago_id)
);
create index if not exists pagos_vistos_limpiar on public.pagos_vistos (visto_en);
alter table public.pagos_vistos enable row level security;
revoke all on public.pagos_vistos from anon, authenticated;

create table if not exists public.hojas_atendel (
  owner_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('pagos', 'clientes')),
  spreadsheet_id text not null check (spreadsheet_id ~ '^[A-Za-z0-9_-]{10,200}$'),
  nombre text not null check (char_length(nombre) between 1 and 150),
  creado_en timestamptz not null default now(),
  primary key (owner_id, tipo)
);
alter table public.hojas_atendel enable row level security;
revoke all on public.hojas_atendel from anon, authenticated;

create or replace function public.pedir_trabajo()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  llave text;
  hay_revisiones boolean;
  hay_tareas boolean := exists (select 1 from public.tareas t where t.activa and t.proxima <= now());
  hay_correos boolean := exists (select 1 from public.conexiones c where c.estado = 'activa' and c.apps && array['gmail', 'outlook']::text[]);
  hay_agenda boolean := exists (select 1 from public.conexiones c where c.estado = 'activa' and c.apps && array['google_calendar', 'outlook_calendar']::text[]);
  hay_pagos boolean := exists (select 1 from public.conexiones c where c.estado = 'activa' and c.apps && array['stripe', 'mercado_pago']::text[]);
  hay_avisos boolean := exists (select 1 from public.avisos_salida a where a.app = 'pendiente' and a.enviar_desde <= now())
    or exists (select 1 from public.avisos_salida a where a.whatsapp = 'pendiente' and coalesce(a.wa_desde, a.enviar_desde) <= now())
    or exists (select 1 from public.informes_que_tocan());
  -- Lo que pasa afuera: una vez por hora (la primera vuelta de cada hora), si alguien tiene su WhatsApp de avisos
  hay_afuera boolean := extract(minute from now()) < 10
    and exists (select 1 from public.avisos_whatsapp w where w.confirmado_en is not null and w.numero is not null and not w.pausado);
begin
  -- Revisiones atoradas (la función se cortó a la mitad): se liberan UNA vez para reintentarlas.
  -- Solo las de las últimas 30 horas, con más de 10 minutos en marcha y sin ningún trabajo guardado.
  update public.revisiones r
     set trabajo_en = null, reintentos = r.reintentos + 1
   where r.trabajo_en is not null
     and r.trabajo_en < now() - interval '10 minutes'
     and r.creado_en > now() - interval '30 hours'
     and r.reintentos < 1
     and not exists (select 1 from public.trabajos t where t.revision_id = r.id);

  hay_revisiones := exists (select 1 from public.revisiones r where r.trabajo_en is null and r.creado_en > now() - interval '36 hours');

  if not hay_revisiones and not hay_tareas and not hay_correos and not hay_agenda and not hay_pagos and not hay_avisos and not hay_afuera then
    return;
  end if;
  select s.decrypted_secret into llave from vault.decrypted_secrets s where s.name = 'atendel_llave_trabajo';
  if llave is null then
    return;
  end if;
  if hay_tareas then
    perform net.http_post(
      url := 'https://good-kebab.vercel.app/api/trabajo?que=tareas',
      body := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-atendel-llave', llave),
      timeout_milliseconds := 60000
    );
  end if;
  if hay_revisiones then
    perform net.http_post(
      url := 'https://good-kebab.vercel.app/api/trabajo?que=revisiones',
      body := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-atendel-llave', llave),
      timeout_milliseconds := 60000
    );
  end if;
  if hay_correos then
    perform net.http_post(
      url := 'https://good-kebab.vercel.app/api/trabajo?que=correos',
      body := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-atendel-llave', llave),
      timeout_milliseconds := 60000
    );
  end if;
  if hay_agenda then
    perform net.http_post(
      url := 'https://good-kebab.vercel.app/api/trabajo?que=agenda',
      body := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-atendel-llave', llave),
      timeout_milliseconds := 60000
    );
  end if;
  if hay_pagos then
    perform net.http_post(
      url := 'https://good-kebab.vercel.app/api/trabajo?que=pagos',
      body := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-atendel-llave', llave),
      timeout_milliseconds := 60000
    );
  end if;
  if hay_avisos then
    perform net.http_post(
      url := 'https://good-kebab.vercel.app/api/trabajo?que=avisos',
      body := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-atendel-llave', llave),
      timeout_milliseconds := 60000
    );
  end if;
  if hay_afuera then
    perform net.http_post(
      url := 'https://good-kebab.vercel.app/api/trabajo?que=afuera',
      body := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-atendel-llave', llave),
      timeout_milliseconds := 60000
    );
  end if;
end;
$$;
revoke execute on function public.pedir_trabajo() from public, anon, authenticated;
