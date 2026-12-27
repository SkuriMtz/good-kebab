-- 27 dic: lo cifrado se amarra también a su dueño (src/lib/cifrado-datos.ts, formato "d2."). Las
-- revisiones de largo que aceptaban el texto cifrado "d1.…" (migraciones 0062 y 0063) aceptan ahora
-- cualquier versión del formato ("d_."). Nada más cambia: los largos son los mismos.
do $$
declare
  r record;
begin
  for r in
    select c.conrelid::regclass as tabla, c.conname, pg_get_constraintdef(c.oid) as def
    from pg_constraint c
    where c.contype = 'c' and c.connamespace = 'public'::regnamespace and pg_get_constraintdef(c.oid) like '%''d1.\%''%'
  loop
    execute format('alter table %s drop constraint %I', r.tabla, r.conname);
    execute format('alter table %s add constraint %I %s', r.tabla, r.conname, replace(r.def, '''d1.%''', '''d_.%'''));
  end loop;
end;
$$;
