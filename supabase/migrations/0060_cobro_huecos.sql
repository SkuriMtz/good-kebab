-- 0060 (17 dic): cerrar los huecos por donde alguien usa Atendel de paga sin pagar
-- (el dueño mandó «12 ways people get your paid app for free»).
--
-- 1. «Cancelado y nadie revisa» / «reembolso y sigue con acceso»: el plan de paga tiene fecha
--    de vencimiento (pagado_hasta). Vencido, se baja solo a Free cada 15 minutos (y la app ya lo
--    trata como Free en cuanto vence: src/lib/cuenta.ts). Null = no vence (Free, o lo que el dueño
--    dé a mano sin fecha).
-- 2. «nombre+1@»: el mismo correo con +algo o con puntos (Gmail) cuenta como el mismo para crear
--    otra cuenta gratis. Aquí solo se guarda su huella (HMAC), nunca el correo.

alter table public.suscripciones add column if not exists pagado_hasta timestamptz;

create or replace function public.vencer_planes()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  update public.suscripciones
     set plan = 'free', pagado_hasta = null, actualizado_en = now()
   where plan <> 'free' and pagado_hasta is not null and pagado_hasta < now();
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.vencer_planes() from public, anon, authenticated;

select cron.schedule('atendel-vencer-planes', '*/15 * * * *', $$select public.vencer_planes()$$);

create table if not exists public.correos_canonicos (
  huella text primary key check (huella ~ '^[0-9a-f]{64}$'),
  correo_hash text not null check (correo_hash ~ '^[0-9a-f]{64}$'),
  owner_id uuid references auth.users(id) on delete cascade,
  creado_en timestamptz not null default now()
);
create index if not exists correos_canonicos_owner_idx on public.correos_canonicos (owner_id);
alter table public.correos_canonicos enable row level security;
revoke all on public.correos_canonicos from anon, authenticated;
