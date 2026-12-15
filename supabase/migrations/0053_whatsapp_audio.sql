-- Notas de voz de WhatsApp (15 dic): el id del audio en Meta, para pasarlo a texto antes de que
-- Aura conteste (ElevenLabs, el mismo proveedor de voz del modo plática). Solo el id: el audio no
-- se guarda; la transcripción queda en `texto`.
alter table public.whatsapp_mensajes
  add column if not exists audio_id text check (audio_id is null or audio_id ~ '^[0-9]{5,40}$');
