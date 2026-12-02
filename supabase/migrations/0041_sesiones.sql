-- Dónde iniciaste sesión (Ajustes › Privacidad y seguridad), de verdad:
-- - Las sesiones son las de Supabase (auth.sessions): cuándo empezó cada una,
--   cuándo se usó por última vez y desde qué navegador. Las lee solo el
--   servidor con sesiones_de(), siempre con el dueño de la sesión.
-- - sesiones_lugar: por sesión, la ciudad aproximada que da Vercel cuando
--   abres el panel (no se guarda la IP). Se borra sola cuando la sesión se cierra.

create table if not exists public.sesiones_lugar (
  sesion uuid primary key references auth.sessions(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  ciudad text check (ciudad is null or char_length(ciudad) between 1 and 80),
  region text check (region is null or region ~ '^[A-Z0-9]{1,3}$'),
  pais text check (pais is null or pais ~ '^[A-Z]{2}$'),
  visto_en timestamptz not null default now()
);
create index if not exists sesiones_lugar_dueno on public.sesiones_lugar (owner_id);
alter table public.sesiones_lugar enable row level security;
revoke all on public.sesiones_lugar from anon, authenticated;

-- Las sesiones abiertas de un dueño. Solo la llama el servidor (cliente de
-- servicio), con el id del dueño que ya verificó con getUser().
create or replace function public.sesiones_de(p_dueno uuid)
returns table (id uuid, creada timestamptz, activa timestamptz, navegador text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.id,
    s.created_at,
    greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'utc'),
    left(coalesce(s.user_agent, ''), 400)
  from auth.sessions s
  where s.user_id = p_dueno
    and (s.not_after is null or s.not_after > now())
  order by 3 desc
  limit 50;
$$;
revoke execute on function public.sesiones_de(uuid) from public, anon, authenticated;
grant execute on function public.sesiones_de(uuid) to service_role;
