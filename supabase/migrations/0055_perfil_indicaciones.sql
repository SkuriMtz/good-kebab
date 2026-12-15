-- Indicaciones por servicio (15 dic): lo que el cliente debe saber antes o después de cada
-- servicio («Limpieza facial: ven sin maquillaje»). Las escribe el dueño en Tu negocio → Perfil;
-- Aura las manda al confirmar una cita por WhatsApp (src/lib/movimientos/motor.ts) y las usa al
-- contestar. Mismas reglas que los demás temas del perfil (texto, máximo 2000) y el mismo
-- permiso de tabla (RLS: cada quien solo el suyo).
alter table public.perfil_negocio
  add column if not exists indicaciones text not null default '' check (char_length(indicaciones) <= 2000);
