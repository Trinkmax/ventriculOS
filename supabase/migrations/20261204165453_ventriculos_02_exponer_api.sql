-- ventriculOS · exponer el esquema en la Data API
--
-- ADITIVO: agrega 'ventriculos' a la lista que ya tiene el proyecto, leyéndola
-- en el momento, así no pisa los esquemas de las otras apps.
-- Antes de esta migración: 'public, workos, graphql_public, laceleste, shangai'.

do $$
declare
  current_list text;
begin
  select split_part(c, '=', 2)
    into current_list
    from pg_roles r, unnest(r.rolconfig) c
   where r.rolname = 'authenticator' and c like 'pgrst.db_schemas=%';

  if current_list is null then
    raise exception 'pgrst.db_schemas no está definido en el rol authenticator: hay que agregar ventriculos a mano';
  end if;

  if not exists (
    select 1 from unnest(string_to_array(current_list, ',')) s where trim(s) = 'ventriculos'
  ) then
    execute format('alter role authenticator set pgrst.db_schemas = %L', current_list || ', ventriculos');
  end if;
end;
$$;

notify pgrst, 'reload config';
notify pgrst, 'reload schema';
