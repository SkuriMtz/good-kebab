-- Capa 2 (16 dic, ideas de OpenUltron): lo que Atendel aprende SOLO de tus mensajes va con su
-- propia fuente, «aprendido», para no mezclarse con la memoria de siempre (capa 1: lo que guardas
-- tú, lo que el chat guarda con «recordar» y lo del trabajo). La capa 1 no la lee; el chat la usa
-- aparte y vale menos que tus Reglas, tu Perfil y tu Memoria. Se ve y se borra en Tu negocio → Memoria.
alter table public.memoria drop constraint if exists memoria_fuente_check;
alter table public.memoria add constraint memoria_fuente_check check (fuente in ('dueño', 'chat', 'trabajo', 'aprendido'));
