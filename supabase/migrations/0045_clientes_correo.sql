-- 0045: los clientes nuevos que llegan por correo (src/lib/vigilar-correos.ts).
-- Cada correo se guarda una sola vez como cliente (en tu CRM, tus contactos o
-- tu hoja «Clientes — Atendel»). Se guarda el correo en hash (HMAC del
-- servidor), no el correo: solo sirve para no repetir. Si guardarlo falla, la
-- fila se borra para reintentarlo con su siguiente correo.
-- Solo del servidor (cliente de servicio, siempre por owner_id).

create table if not exists public.clientes_correo (
  owner_id uuid not null references auth.users(id) on delete cascade,
  correo_hash text not null check (correo_hash ~ '^[0-9a-f]{32}$'),
  guardado_en timestamptz not null default now(),
  primary key (owner_id, correo_hash)
);
alter table public.clientes_correo enable row level security;
revoke all on public.clientes_correo from anon, authenticated;
