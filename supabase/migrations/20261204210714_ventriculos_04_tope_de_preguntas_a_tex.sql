-- medicOS · Tex con IA: tope de preguntas
--
-- Cada pregunta a Tex gasta la clave de Anthropic que cargó el dueño del
-- proyecto. La función ventriculos-tex pasa por acá antes de llamar al modelo:
-- 20 preguntas por cuenta y por hora, 80 por cuenta y por día, y 600 por día
-- entre todas las cuentas, para que el gasto de un día tenga techo.
-- Se anota quién preguntó y cuándo, nunca qué preguntó ni qué se le respondió.

create table ventriculos_private.tex_questions (
  id         bigint generated always as identity primary key,
  user_id    uuid not null,
  created_at timestamptz not null default now()
);

create index tex_questions_user_time_idx on ventriculos_private.tex_questions (user_id, created_at desc);
create index tex_questions_time_idx on ventriculos_private.tex_questions (created_at desc);

-- Sin políticas a propósito: solo la usa el rol de servicio, que no pasa por RLS.
alter table ventriculos_private.tex_questions enable row level security;
grant select, insert, delete on ventriculos_private.tex_questions to service_role;

comment on table ventriculos_private.tex_questions is
  'Una marca por pregunta a Tex (cuenta y momento, sin contenido). Se borran al día.';

-- Devuelve si esa cuenta puede hacer una pregunta más y, si puede, la anota.
-- Vive en el esquema expuesto porque la función la llama por la Data API,
-- pero solo el rol de servicio puede ejecutarla.
create function ventriculos.tex_allowed(p_user uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  user_hour   integer;
  user_day    integer;
  overall_day integer;
begin
  -- Una decisión a la vez: dos preguntas simultáneas no ocupan juntas el último lugar.
  perform pg_advisory_xact_lock(4018627390112244);

  delete from ventriculos_private.tex_questions where created_at < now() - interval '1 day';

  select count(*) filter (where user_id = p_user and created_at > now() - interval '1 hour'),
         count(*) filter (where user_id = p_user),
         count(*)
    into user_hour, user_day, overall_day
    from ventriculos_private.tex_questions;

  if user_hour >= 20 or user_day >= 80 or overall_day >= 600 then
    return false;
  end if;

  insert into ventriculos_private.tex_questions (user_id) values (p_user);
  return true;
end;
$$;

comment on function ventriculos.tex_allowed(uuid) is
  'Tope de preguntas a Tex: 20 por cuenta y por hora, 80 por cuenta y por día, 600 por día en total. Solo lo ejecuta el rol de servicio.';

revoke execute on function ventriculos.tex_allowed(uuid) from public, anon, authenticated;
grant execute on function ventriculos.tex_allowed(uuid) to service_role;
