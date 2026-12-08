-- 0050: las bajas en su propia tabla (no en clientes_whatsapp, que aparta a cada cliente
-- nuevo para guardarlo en tus libretas: mezclarlas hacía que un cliente con baja ya no se
-- guardara). Quien está aquí pidió no recibir más avisos ni promociones por WhatsApp.

alter table public.clientes_whatsapp drop column if exists baja_en;

create table if not exists public.bajas_whatsapp (
  owner_id uuid not null references auth.users(id) on delete cascade,
  telefono text not null check (telefono ~ '^[0-9]{6,20}$'),
  creado_en timestamptz not null default now(),
  primary key (owner_id, telefono)
);
alter table public.bajas_whatsapp enable row level security;
revoke all on public.bajas_whatsapp from anon, authenticated;
