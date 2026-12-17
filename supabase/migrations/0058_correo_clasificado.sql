-- 0058 (capa 2, 17 dic): el filtro «solo lo del negocio» en el correo. Aquí se guarda lo que el
-- dueño corrige en el chat («lo de udem es personal», «eso sí es del negocio»), por remitente:
-- la dirección exacta o «@dominio». Lo que no está aquí lo decide una IA aparte, sin herramientas.
-- Solo la usa el servidor (cliente de servicio, siempre filtrando por owner_id). Máximo 300 por
-- cuenta (lo revisa el código).

create table if not exists public.correo_clasificado (
  owner_id uuid not null references auth.users(id) on delete cascade,
  clave text not null check (char_length(clave) between 3 and 254 and clave = lower(clave) and clave ~ '^[^\s<>"]*@[a-z0-9.-]+\.[a-z]{2,}$'),
  tipo text not null check (tipo in ('negocio', 'personal')),
  actualizado_en timestamptz not null default now(),
  primary key (owner_id, clave)
);
alter table public.correo_clasificado enable row level security;
revoke all on public.correo_clasificado from anon, authenticated;
