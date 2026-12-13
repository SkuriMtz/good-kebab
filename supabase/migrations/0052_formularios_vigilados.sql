-- 0052: los Google Forms que Atendel vigila para avisarte cuando alguien los llena (los que
-- le diste con su link o los que él creó). Solo los usa el servidor (cliente de servicio,
-- siempre filtrando por owner_id). Máximo 20 por cuenta (lo revisa el código).

create table if not exists public.formularios_vigilados (
  owner_id uuid not null references auth.users(id) on delete cascade,
  form_id text not null check (form_id ~ '^[A-Za-z0-9_-]{20,100}$'),
  titulo text not null default '' check (char_length(titulo) <= 200),
  creado_en timestamptz not null default now(),
  primary key (owner_id, form_id)
);
alter table public.formularios_vigilados enable row level security;
revoke all on public.formularios_vigilados from anon, authenticated;
