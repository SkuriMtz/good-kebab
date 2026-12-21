-- ============================================================
-- SOLICITUDES: solo el servidor las escribe (21 dic)
-- ============================================================
-- Hasta ahora anon y authenticated podían INSERTAR en `solicitudes`
-- (lista de espera y contacto). La clave anon es pública (va en el sitio),
-- así que cualquiera podía llenar la tabla directo en Supabase, saltándose
-- el límite de 5 envíos por hora y el campo trampa de /api/lista.
-- Ahora /api/lista guarda con el cliente de servicio y nadie más escribe.
--
-- IMPORTANTE: correr DESPUÉS de publicar el cambio de /api/lista (si se corre
-- antes, el formulario de contacto y la lista de espera dejan de guardar).
-- ============================================================

revoke insert on table public.solicitudes from anon, authenticated;
revoke insert (tipo, correo, nombre, negocio, mensaje) on table public.solicitudes from anon, authenticated;
drop policy if exists "solicitudes: cualquiera puede anotarse" on public.solicitudes;

-- RLS sigue prendido y sin políticas: desde el sitio nadie lee ni escribe.
alter table public.solicitudes enable row level security;
