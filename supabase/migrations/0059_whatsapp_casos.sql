-- 0059 (capa 2, 17 dic): lo que el dueño pidió para el WhatsApp de sus clientes.
-- 1. Visión: el id de la foto que mandó el cliente (Aura la ve al contestar; la foto no se guarda).
-- 2. CRM: cada plática se guarda sola como un CASO del cliente: qué trae (el carro, la mascota, el
--    equipo…), qué pidió, cómo quedó y, si se le cotizó, cuánto. Lo llena una IA sin herramientas
--    con la plática como DATO.
-- 3. Seguimiento: lo cotizado que se queda en «lo pienso» (cuántos mensajes se le mandaron y cuándo).
-- 4. Pase a humano: lo que decide el dueño (desde cuándo y el resumen que se le pasó). Mientras
--    tanto, Aura no le contesta a ese cliente.
-- Solo los usa el servidor (cliente de servicio, siempre filtrando por owner_id).

alter table public.whatsapp_mensajes
  add column if not exists imagen_id text check (imagen_id is null or imagen_id ~ '^[0-9]{5,40}$');

create table if not exists public.clientes_casos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  telefono text not null check (telefono ~ '^[0-9]{6,20}$'),
  nombre text check (nombre is null or char_length(nombre) <= 80),
  que_trae text check (que_trae is null or char_length(que_trae) <= 160),
  pidio text check (pidio is null or char_length(pidio) <= 300),
  quedo text check (quedo is null or char_length(quedo) <= 300),
  estado text not null default 'abierto' check (estado in ('abierto', 'cotizado', 'agendado', 'cerrado', 'perdido', 'con_el_dueno')),
  monto numeric(12, 2) check (monto is null or (monto >= 0 and monto < 100000000)),
  abierto_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  -- Hasta qué mensaje ya se leyó la plática (el siguiente resumen empieza ahí)
  revisado_hasta timestamptz,
  ultimo_del_cliente timestamptz,
  cotizado_en timestamptz,
  seguimientos smallint not null default 0 check (seguimientos between 0 and 5),
  ultimo_seguimiento timestamptz,
  con_el_dueno_desde timestamptz,
  resumen_dueno text check (resumen_dueno is null or char_length(resumen_dueno) <= 1200)
);
create index if not exists clientes_casos_owner_tel_idx on public.clientes_casos (owner_id, telefono, abierto_en desc);
create index if not exists clientes_casos_cotizado_idx on public.clientes_casos (owner_id, estado) where estado in ('cotizado', 'con_el_dueno');
alter table public.clientes_casos enable row level security;
revoke all on public.clientes_casos from anon, authenticated;
