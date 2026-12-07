-- 0047: las hojas de Atendel también en Excel (OneDrive), para quien usa
-- Microsoft en vez de Google (src/lib/movimientos/hojas.ts).
-- - hojas_atendel.app: en qué app está la hoja (google_sheets o excel).
-- - El id de un archivo de OneDrive puede traer «!» y ser más largo.

alter table public.hojas_atendel
  add column if not exists app text not null default 'google_sheets' check (app in ('google_sheets', 'excel'));
alter table public.hojas_atendel drop constraint if exists hojas_atendel_spreadsheet_id_check;
alter table public.hojas_atendel add constraint hojas_atendel_spreadsheet_id_check check (spreadsheet_id ~ '^[A-Za-z0-9_!.=-]{5,400}$');
