-- 0046: los pagos que entran también de PayPal, Square, Conekta y Openpay
-- (src/lib/movimientos/pagos.ts). Mismo trato que Stripe y Mercado Pago: aviso
-- al momento y anotados en tu hoja de pagos.

alter table public.pagos_vistos drop constraint if exists pagos_vistos_proveedor_check;
alter table public.pagos_vistos add constraint pagos_vistos_proveedor_check
  check (proveedor in ('stripe', 'mercadopago', 'paypal', 'square', 'conekta', 'openpay'));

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
  hay_pagos boolean := exists (select 1 from public.conexiones c where c.estado = 'activa' and c.apps && array['stripe', 'mercado_pago', 'paypal', 'square', 'conekta', 'openpay']::text[]);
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
