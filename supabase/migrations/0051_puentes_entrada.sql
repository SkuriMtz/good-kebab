-- 0051: tus apps le avisan a Atendel (Zapier, Make, n8n…). Cada cuenta tiene UNA dirección
-- secreta de entrada; aquí solo se guarda su huella (sha256), nunca la dirección. Lo que llega
-- se guarda en puentes_avisos (son DATOS de fuera) y se te avisa.

create table if not exists public.puentes_entrada (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  clave_hash text not null unique check (clave_hash ~ '^[0-9a-f]{64}$'),
  creado_en timestamptz not null default now()
);
alter table public.puentes_entrada enable row level security;
revoke all on public.puentes_entrada from anon, authenticated;

create table if not exists public.puentes_avisos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 200),
  texto text not null check (char_length(texto) <= 4000),
  creado_en timestamptz not null default now()
);
create index if not exists puentes_avisos_owner_idx on public.puentes_avisos (owner_id, creado_en desc);
alter table public.puentes_avisos enable row level security;
revoke all on public.puentes_avisos from anon, authenticated;
