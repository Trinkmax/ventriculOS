-- ventriculOS · limitador de altas: topes pensados para una sala
--
-- Un curso o un ateneo registra a decenas de médicos en la misma hora y desde
-- la misma red, es decir, desde una sola dirección pública. Los topes
-- anteriores (20 por dirección y 120 en total por hora) cortaban ese caso.
-- Ahora: 60 por dirección y 240 en total por hora, y 1500 en total por día,
-- para que el alta abierta no pueda llenar un proyecto que es compartido.

create or replace function ventriculos.signup_allowed(p_ip_hash text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  per_ip_hour  integer;
  overall_hour integer;
  overall_day  integer;
begin
  -- Una decisión a la vez: dos altas simultáneas no ocupan juntas el último lugar.
  perform pg_advisory_xact_lock(4018627390112233);

  delete from ventriculos_private.signup_attempts where created_at < now() - interval '1 day';

  select count(*) filter (where ip_hash = p_ip_hash and created_at > now() - interval '1 hour'),
         count(*) filter (where created_at > now() - interval '1 hour'),
         count(*)
    into per_ip_hour, overall_hour, overall_day
    from ventriculos_private.signup_attempts;

  if per_ip_hour >= 60 or overall_hour >= 240 or overall_day >= 1500 then
    return false;
  end if;

  insert into ventriculos_private.signup_attempts (ip_hash) values (p_ip_hash);
  return true;
end;
$$;

comment on function ventriculos.signup_allowed(text) is
  'Limitador de altas de ventriculOS: 60 por dirección y 240 en total por hora, 1500 por día. Solo lo ejecuta el rol de servicio.';

-- Reemplazar la función conserva los permisos; se repiten para que se lean acá.
revoke execute on function ventriculos.signup_allowed(text) from public, anon, authenticated;
grant execute on function ventriculos.signup_allowed(text) to service_role;
