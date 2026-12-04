-- ventriculOS · esquema
--
-- Todo lo de esta app vive en dos esquemas propios y no toca nada de las otras
-- apps del proyecto:
--   ventriculos          expuesto por la Data API; cada tabla es solo de su dueño (RLS)
--   ventriculos_private  nunca expuesto: funciones de trigger y el limitador de altas
--
-- La app guarda todo en el dispositivo y usa estas tablas como copia en la
-- nube. Las filas llegan por upsert, las bajas viajan como lápidas (deleted_at)
-- y, si dos dispositivos editaron lo mismo, gana la edición más reciente.

create schema ventriculos;
create schema ventriculos_private;

comment on schema ventriculos is
  'ventriculOS: evolución del acoplamiento ventrículo-arterial. Expuesto por la Data API; cada fila es solo de su dueño (RLS).';
comment on schema ventriculos_private is
  'ventriculOS: funciones de trigger y limitador de altas. No expuesto por la Data API.';

-- Sin privilegios para anon: la app solo habla con la base con sesión iniciada.
grant usage on schema ventriculos to authenticated, service_role;
grant usage on schema ventriculos_private to service_role;

-- Las funciones nuevas de estos esquemas no quedan ejecutables por cualquiera.
alter default privileges in schema ventriculos revoke execute on functions from public;
alter default privileges in schema ventriculos_private revoke execute on functions from public;

-- ───────────────────────────────────────────────────────────── tablas ──

-- Un paciente es un alias (una cama, un apodo), nunca una identidad: sin
-- nombre, documento, fecha de nacimiento ni historia clínica.
create table ventriculos.patients (
  id          uuid primary key,
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  alias       text not null,
  scenario    text,
  note        text not null default '',
  archived_at timestamptz,
  deleted_at  timestamptz,
  created_at  timestamptz not null,
  updated_at  timestamptz not null,
  -- Reloj del servidor en cada escritura: el cursor con el que los dispositivos piden lo nuevo.
  synced_at   timestamptz not null default clock_timestamp(),
  constraint patients_id_owner_key unique (id, owner_id),
  constraint patients_text_small check (
    char_length(alias) <= 80 and char_length(note) <= 2000 and (scenario is null or char_length(scenario) <= 40)
  )
);

comment on table ventriculos.patients is 'Pacientes de cada cuenta, identificados solo por un alias que elige el médico.';

create table ventriculos.assessments (
  id             uuid primary key,
  owner_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  patient_id     uuid,
  measured_at    timestamptz not null,
  -- Los seis datos de entrada.
  sbp            double precision not null,
  dbp            double precision not null,
  sv             double precision not null,
  ef             double precision not null,
  pet            double precision not null,
  tet            double precision not null,
  -- Soporte en curso, signos y límites del método marcados al medir.
  context        jsonb not null default '{}'::jsonb,
  -- El resultado tal como se leyó, con la versión del motor que lo calculó.
  ea             double precision not null,
  ees            double precision not null,
  vac            double precision not null,
  phenotype      text not null,
  engine_version text not null,
  actions        text[] not null default '{}',
  note           text not null default '',
  voided_at      timestamptz,
  deleted_at     timestamptz,
  created_at     timestamptz not null,
  updated_at     timestamptz not null,
  synced_at      timestamptz not null default clock_timestamp(),
  -- Una medición solo puede colgar de un paciente de la misma cuenta.
  constraint assessments_patient_fkey foreign key (patient_id, owner_id)
    references ventriculos.patients (id, owner_id) on delete set null (patient_id),
  -- Cordura, no fisiología: los rangos clínicos los valida la app.
  constraint assessments_inputs_sane check (
    sbp > 0 and sbp < 1000 and dbp > 0 and dbp < 1000 and sv > 0 and sv < 1000
    and ef > 0 and ef <= 100 and pet > 0 and pet < 5000 and tet > 0 and tet < 5000
  ),
  constraint assessments_results_finite check (abs(ea) < 1e6 and abs(ees) < 1e6 and abs(vac) < 1e6),
  constraint assessments_context_small check (jsonb_typeof(context) = 'object' and octet_length(context::text) <= 4096),
  constraint assessments_actions_small check (
    cardinality(actions) <= 16 and octet_length(array_to_string(actions, ',')) <= 512
  ),
  constraint assessments_text_small check (
    char_length(note) <= 2000 and char_length(phenotype) <= 40 and char_length(engine_version) <= 60
  )
);

comment on table ventriculos.assessments is 'Mediciones de acoplamiento: los seis datos, el contexto y el resultado leído en el momento.';

-- La app pide "lo que cambió desde el cursor" de una cuenta.
create index patients_owner_synced_idx on ventriculos.patients (owner_id, synced_at);
create index assessments_owner_synced_idx on ventriculos.assessments (owner_id, synced_at);
-- Cubre la clave foránea compuesta.
create index assessments_patient_idx on ventriculos.assessments (patient_id, owner_id);

-- ─────────────────────────────────────────────────────────── triggers ──

-- Sella cada escritura con el reloj del servidor y resuelve los conflictos:
-- gana la última edición. Corre con los permisos de quien escribe.
create function ventriculos_private.stamp_row()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  server_now timestamptz := clock_timestamp();
begin
  -- Un dispositivo con el reloj adelantado no puede ganar todos los conflictos futuros.
  if new.updated_at > server_now + interval '5 minutes' then
    new.updated_at := server_now;
  end if;

  if tg_op = 'UPDATE' then
    -- Una fila no cambia de dueño ni de fecha de alta.
    new.owner_id := old.owner_id;
    new.created_at := old.created_at;
    -- Una edición más vieja que la guardada no cambia nada.
    if new.updated_at < old.updated_at then
      return null;
    end if;
    -- La misma versión enviada otra vez (un reintento) tampoco es un cambio.
    new.synced_at := old.synced_at;
    if new is not distinct from old then
      return null;
    end if;
  end if;

  new.synced_at := server_now;
  return new;
end;
$$;

create trigger patients_stamp
  before insert or update on ventriculos.patients
  for each row execute function ventriculos_private.stamp_row();

create trigger assessments_stamp
  before insert or update on ventriculos.assessments
  for each row execute function ventriculos_private.stamp_row();

-- Tope de filas por cuenta: el proyecto es compartido y el alta es abierta.
-- Se revisa una vez por sentencia y solo cuenta las filas realmente insertadas.
create function ventriculos_private.enforce_patient_quota()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if exists (
    select 1
      from ventriculos.patients p
     where p.owner_id in (select distinct i.owner_id from inserted i)
     group by p.owner_id
    having count(*) > 2000
  ) then
    raise exception 'ventriculos: se alcanzó el límite de 2000 pacientes por cuenta'
      using errcode = '54000';
  end if;
  return null;
end;
$$;

create function ventriculos_private.enforce_assessment_quota()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if exists (
    select 1
      from ventriculos.assessments a
     where a.owner_id in (select distinct i.owner_id from inserted i)
     group by a.owner_id
    having count(*) > 20000
  ) then
    raise exception 'ventriculos: se alcanzó el límite de 20000 mediciones por cuenta'
      using errcode = '54000';
  end if;
  return null;
end;
$$;

create trigger patients_quota
  after insert on ventriculos.patients
  referencing new table as inserted
  for each statement execute function ventriculos_private.enforce_patient_quota();

create trigger assessments_quota
  after insert on ventriculos.assessments
  referencing new table as inserted
  for each statement execute function ventriculos_private.enforce_assessment_quota();

-- ──────────────────────────────────────────────── seguridad por fila ──

alter table ventriculos.patients enable row level security;
alter table ventriculos.assessments enable row level security;

create policy "patients: el dueño lee" on ventriculos.patients
  for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "patients: el dueño crea" on ventriculos.patients
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "patients: el dueño edita" on ventriculos.patients
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "assessments: el dueño lee" on ventriculos.assessments
  for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "assessments: el dueño crea" on ventriculos.assessments
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "assessments: el dueño edita" on ventriculos.assessments
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Sin DELETE: las bajas son lápidas, así ningún dispositivo resucita una fila.
grant select, insert, update on ventriculos.patients, ventriculos.assessments to authenticated;
grant all on ventriculos.patients, ventriculos.assessments to service_role;

-- ───────────────────────────────────────────────── limitador de altas ──

-- Cada intento de alta que pasa la validación deja una marca con la IP
-- resumida (nunca la IP). La función de alta consulta acá antes de crear la cuenta.
create table ventriculos_private.signup_attempts (
  id         bigint generated always as identity primary key,
  ip_hash    text not null check (char_length(ip_hash) between 16 and 128),
  created_at timestamptz not null default now()
);

create index signup_attempts_ip_time_idx on ventriculos_private.signup_attempts (ip_hash, created_at desc);
create index signup_attempts_time_idx on ventriculos_private.signup_attempts (created_at desc);

-- Sin políticas a propósito: solo la usa el rol de servicio, que no pasa por RLS.
alter table ventriculos_private.signup_attempts enable row level security;
grant select, insert, delete on ventriculos_private.signup_attempts to service_role;

-- Devuelve si se puede crear una cuenta más y, si se puede, anota el intento.
-- Vive en el esquema expuesto porque la función de alta la llama por la Data
-- API, pero solo el rol de servicio puede ejecutarla.
create function ventriculos.signup_allowed(p_ip_hash text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  per_ip  integer;
  overall integer;
begin
  delete from ventriculos_private.signup_attempts where created_at < now() - interval '1 day';

  select count(*) into per_ip
    from ventriculos_private.signup_attempts
   where ip_hash = p_ip_hash and created_at > now() - interval '1 hour';

  select count(*) into overall
    from ventriculos_private.signup_attempts
   where created_at > now() - interval '1 hour';

  if per_ip >= 20 or overall >= 120 then
    return false;
  end if;

  insert into ventriculos_private.signup_attempts (ip_hash) values (p_ip_hash);
  return true;
end;
$$;

revoke execute on function ventriculos.signup_allowed(text) from public, anon, authenticated;
grant execute on function ventriculos.signup_allowed(text) to service_role;
