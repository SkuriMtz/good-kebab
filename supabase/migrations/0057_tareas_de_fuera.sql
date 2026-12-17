-- Una tarea armada con un plan de la Bandeja (17 dic): el dueño aprueba el plan y Atendel lo hace.
-- El plan lo escribió la IA con lo que leyó de tus correos y apps (datos de fuera), así que la tarea
-- arranca «con datos de fuera»: lo que HACE algo y le llega a otras personas o mueve dinero espera tu
-- aprobación, y los correos que aparecen en el plan no cuentan como «dados por el dueño».
alter table public.tareas add column if not exists de_fuera boolean not null default false;
