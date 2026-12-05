-- medicOS · pruebas de la base (esquema ventriculos)
--
-- Comprueban, con los roles reales, lo que el esquema promete: cada cuenta ve
-- solo lo suyo, gana la última edición, no hay bajas físicas, y el limitador
-- de altas y el tope de preguntas a Tex cortan donde dicen. Se corren dentro de una transacción que se
-- revierte, así no dejan nada:
--
--   begin;
--   \i supabase/tests/ventriculos_rls.sql
--   rollback;
--
-- La consulta final devuelve una línea por comprobación; todas deben decir "true"/"t".

create temp table _r (line text) on commit drop;

do $t$
declare
  a  uuid := '00000000-0000-4000-8000-0000000000a1';
  b  uuid := '00000000-0000-4000-8000-0000000000b2';
  p1 uuid := '11111111-1111-4111-8111-111111111111';
  pb uuid := '11111111-1111-4111-8111-1111111111bb';
  x1 uuid := '22222222-2222-4222-8222-222222222222';
  n  integer;
  v  text;
  o  uuid;
  t1 timestamptz;
  t2 timestamptz;
  u  timestamptz;
  res text := '';
begin
  insert into auth.users (id, aud, role, email) values
    (a, 'authenticated', 'authenticated', 'zz-dryrun-a@u.ventriculos.local'),
    (b, 'authenticated', 'authenticated', 'zz-dryrun-b@u.ventriculos.local');

  -- ── as account A ──
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);

  insert into ventriculos.patients (id, alias, scenario, note, archived_at, deleted_at, created_at, updated_at)
  values (p1, 'Cama 4', 'sepsis', '', null, null, now() - interval '2 hours', now() - interval '2 hours');
  select count(*) into n from ventriculos.patients where id = p1 and owner_id = a;
  res := res || format(E'01 insert takes owner from the session: %s\n', n = 1);

  insert into ventriculos.patients (id, alias, scenario, note, archived_at, deleted_at, created_at, updated_at)
  values (p1, 'Cama 5', 'sepsis', '', null, null, now() - interval '2 hours', now() - interval '30 minutes')
  on conflict (id) do update set alias = excluded.alias, scenario = excluded.scenario, note = excluded.note,
    archived_at = excluded.archived_at, deleted_at = excluded.deleted_at, created_at = excluded.created_at, updated_at = excluded.updated_at;
  select alias into v from ventriculos.patients where id = p1;
  res := res || format(E'02 newer edit wins: %s\n', v = 'Cama 5');

  insert into ventriculos.patients (id, alias, scenario, note, archived_at, deleted_at, created_at, updated_at)
  values (p1, 'Vieja', 'sepsis', '', null, null, now() - interval '2 hours', now() - interval '45 minutes')
  on conflict (id) do update set alias = excluded.alias, scenario = excluded.scenario, note = excluded.note,
    archived_at = excluded.archived_at, deleted_at = excluded.deleted_at, created_at = excluded.created_at, updated_at = excluded.updated_at;
  select alias into v from ventriculos.patients where id = p1;
  res := res || format(E'03 stale edit changes nothing: %s\n', v = 'Cama 5');

  select synced_at, updated_at into t1, u from ventriculos.patients where id = p1;
  insert into ventriculos.patients (id, alias, scenario, note, archived_at, deleted_at, created_at, updated_at)
  values (p1, 'Cama 5', 'sepsis', '', null, null, now() - interval '9 hours', u)
  on conflict (id) do update set alias = excluded.alias, scenario = excluded.scenario, note = excluded.note,
    archived_at = excluded.archived_at, deleted_at = excluded.deleted_at, created_at = excluded.created_at, updated_at = excluded.updated_at;
  select synced_at into t2 from ventriculos.patients where id = p1;
  res := res || format(E'04 same version again is not re-stamped: %s\n', t1 = t2);

  insert into ventriculos.patients (id, alias, scenario, note, archived_at, deleted_at, created_at, updated_at)
  values (p1, 'Cama 6', 'sepsis', '', null, null, now() - interval '2 hours', now() + interval '2 days')
  on conflict (id) do update set alias = excluded.alias, scenario = excluded.scenario, note = excluded.note,
    archived_at = excluded.archived_at, deleted_at = excluded.deleted_at, created_at = excluded.created_at, updated_at = excluded.updated_at;
  select alias, updated_at, synced_at into v, u, t2 from ventriculos.patients where id = p1;
  res := res || format(E'05 clock two days ahead is clamped and the edit kept: %s\n', v = 'Cama 6' and u <= clock_timestamp() and t2 > t1);

  update ventriculos.patients set owner_id = b, updated_at = clock_timestamp() where id = p1;
  select owner_id into o from ventriculos.patients where id = p1;
  res := res || format(E'06 a row cannot change hands: %s\n', o = a);

  insert into ventriculos.assessments (id, patient_id, measured_at, sbp, dbp, sv, ef, pet, tet, context, ea, ees, vac, phenotype, engine_version, actions, note, voided_at, deleted_at, created_at, updated_at)
  values (x1, p1, now(), 100, 40, 32.5, 29, 63, 350, '{"vasopressor":true,"hr":null}'::jsonb, 2.77, 1.82, 1.52, 'pump', 'single-beat-chen2001/1', array['inotrope_up'], '', null, null, now(), now());
  select count(*) into n from ventriculos.assessments where id = x1 and owner_id = a and patient_id = p1;
  res := res || format(E'07 assessment linked to own patient: %s\n', n = 1);

  begin
    insert into ventriculos.patients (id, owner_id, alias, created_at, updated_at) values (gen_random_uuid(), b, 'Ajena', now(), now());
    res := res || E'08 insert for another owner: FAIL (accepted)\n';
  exception when others then
    res := res || format(E'08 insert for another owner is refused: true (%s)\n', sqlstate);
  end;

  begin
    delete from ventriculos.patients where id = p1;
    res := res || E'09 delete: FAIL (accepted)\n';
  exception when others then
    res := res || format(E'09 delete is not granted: true (%s)\n', sqlstate);
  end;

  begin
    insert into ventriculos.assessments (id, measured_at, sbp, dbp, sv, ef, pet, tet, context, ea, ees, vac, phenotype, engine_version, created_at, updated_at)
    values (gen_random_uuid(), now(), 100, 40, 32.5, 29, 63, 350, jsonb_build_object('x', repeat('a', 5000)), 2.77, 1.82, 1.52, 'pump', 'v', now(), now());
    res := res || E'10 oversized context: FAIL (accepted)\n';
  exception when others then
    res := res || format(E'10 oversized context is refused: true (%s)\n', sqlstate);
  end;

  begin
    perform ventriculos.signup_allowed('0123456789abcdef0123456789abcdef');
    res := res || E'11 limiter callable by a signed-in user: FAIL\n';
  exception when others then
    res := res || format(E'11 limiter not callable by a signed-in user: true (%s)\n', sqlstate);
  end;

  begin
    insert into ventriculos.patients (id, alias, created_at, updated_at)
    select gen_random_uuid(), 'q' || g, now(), now() from generate_series(1, 2000) g;
    res := res || E'12 quota: FAIL (2001 patients accepted)\n';
  exception when others then
    res := res || format(E'12 patient 2001 is refused: true (%s)\n', sqlstate);
  end;
  select count(*) into n from ventriculos.patients;
  res := res || format(E'13 the refused batch left nothing behind: %s\n', n = 1);

  -- ── as account B ──
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);

  select count(*) into n from ventriculos.patients;
  res := res || format(E'14 B sees none of A''s patients: %s\n', n = 0);
  select count(*) into n from ventriculos.assessments;
  res := res || format(E'15 B sees none of A''s assessments: %s\n', n = 0);

  update ventriculos.patients set alias = 'hack', updated_at = clock_timestamp() where id = p1;
  get diagnostics n = row_count;
  res := res || format(E'16 B cannot update A''s patient: %s\n', n = 0);

  begin
    insert into ventriculos.patients (id, alias, scenario, note, archived_at, deleted_at, created_at, updated_at)
    values (p1, 'hack', null, '', null, null, now(), now())
    on conflict (id) do update set alias = excluded.alias, updated_at = excluded.updated_at;
    res := res || E'17 B upserts over A''s id: FAIL (accepted)\n';
  exception when others then
    res := res || format(E'17 B upserting over A''s id is refused: true (%s)\n', sqlstate);
  end;

  insert into ventriculos.patients (id, alias, created_at, updated_at) values (pb, 'Cama B', now(), now());
  begin
    insert into ventriculos.assessments (id, patient_id, measured_at, sbp, dbp, sv, ef, pet, tet, ea, ees, vac, phenotype, engine_version, created_at, updated_at)
    values (gen_random_uuid(), p1, now(), 100, 40, 32.5, 29, 63, 350, 2.77, 1.82, 1.52, 'pump', 'v', now(), now());
    res := res || E'18 B hangs an assessment on A''s patient: FAIL (accepted)\n';
  exception when others then
    res := res || format(E'18 B cannot hang an assessment on A''s patient: true (%s)\n', sqlstate);
  end;

  -- ── without a session ──
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
  begin
    select count(*) into n from ventriculos.patients;
    res := res || E'19 anon reads: FAIL (allowed)\n';
  exception when others then
    res := res || format(E'19 anon cannot reach the schema: true (%s)\n', sqlstate);
  end;

  -- ── service role: the sign-up limiter ──
  -- Each phase starts from an empty table and undoes its own marks.
  perform set_config('role', 'none', true);

  begin
    perform set_config('role', 'service_role', true);
    n := 0;
    for i in 1..60 loop
      if ventriculos.signup_allowed('0123456789abcdef0123456789abcdef') then n := n + 1; end if;
    end loop;
    res := res || format(E'20 a whole room (60) passes from one address: %s\n', n = 60);
    res := res || format(E'21 number 61 from that address is refused: %s\n', not ventriculos.signup_allowed('0123456789abcdef0123456789abcdef'));
    res := res || format(E'22 another address still passes: %s\n', ventriculos.signup_allowed('fedcba9876543210fedcba9876543210'));
    raise exception 'undo' using errcode = 'ZZ001';
  exception when sqlstate 'ZZ001' then null;
  end;

  begin
    insert into ventriculos_private.signup_attempts (ip_hash, created_at)
    select md5('h' || g), now() - interval '10 minutes' from generate_series(1, 239) g;
    perform set_config('role', 'service_role', true);
    res := res || format(E'23 sign-up 240 of the hour passes: %s\n', ventriculos.signup_allowed('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'));
    res := res || format(E'24 sign-up 241 of the hour is refused, whatever the address: %s\n', not ventriculos.signup_allowed('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'));
    raise exception 'undo' using errcode = 'ZZ001';
  exception when sqlstate 'ZZ001' then null;
  end;

  begin
    insert into ventriculos_private.signup_attempts (ip_hash, created_at)
    select md5('d' || g), now() - interval '5 hours' from generate_series(1, 1499) g;
    perform set_config('role', 'service_role', true);
    res := res || format(E'25 marks older than an hour do not count for the hour (sign-up 1500 of the day passes): %s\n', ventriculos.signup_allowed('cccccccccccccccccccccccccccccccc'));
    res := res || format(E'26 sign-up 1501 of the day is refused: %s\n', not ventriculos.signup_allowed('dddddddddddddddddddddddddddddddd'));
    raise exception 'undo' using errcode = 'ZZ001';
  exception when sqlstate 'ZZ001' then null;
  end;

  begin
    insert into ventriculos_private.signup_attempts (ip_hash, created_at)
    select md5('o' || g), now() - interval '25 hours' from generate_series(1, 1600) g;
    perform set_config('role', 'service_role', true);
    v := ventriculos.signup_allowed('eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee')::text;
    select count(*) into n from ventriculos_private.signup_attempts;
    res := res || format(E'27 marks older than a day are forgotten and dropped: %s\n', v = 'true' and n = 1);
    raise exception 'undo' using errcode = 'ZZ001';
  exception when sqlstate 'ZZ001' then null;
  end;

  select count(*) into n from ventriculos_private.signup_attempts;
  res := res || format(E'28 the phases left no marks behind: %s\n', n = 0);

  select count(*) into n from ventriculos.patients where owner_id = a and alias = 'Cama 6';
  res := res || format(E'29 A''s row is intact at the end: %s\n', n = 1);

  -- ── service role: the cap on questions to Tex ──
  -- Same shape as above: each phase starts empty and undoes its own marks.
  begin
    perform set_config('role', 'service_role', true);
    n := 0;
    for i in 1..20 loop
      if ventriculos.tex_allowed(a) then n := n + 1; end if;
    end loop;
    res := res || format(E'30 an account asks Tex 20 times within the hour: %s\n', n = 20);
    res := res || format(E'31 its question 21 of the hour is refused: %s\n', not ventriculos.tex_allowed(a));
    res := res || format(E'32 another account still gets its answer: %s\n', ventriculos.tex_allowed(b));
    raise exception 'undo' using errcode = 'ZZ001';
  exception when sqlstate 'ZZ001' then null;
  end;

  begin
    insert into ventriculos_private.tex_questions (user_id, created_at)
    select a, now() - interval '5 hours' from generate_series(1, 79);
    perform set_config('role', 'service_role', true);
    res := res || format(E'33 question 80 of the day passes (older ones do not count for the hour): %s\n', ventriculos.tex_allowed(a));
    res := res || format(E'34 question 81 of the day is refused: %s\n', not ventriculos.tex_allowed(a));
    raise exception 'undo' using errcode = 'ZZ001';
  exception when sqlstate 'ZZ001' then null;
  end;

  begin
    insert into ventriculos_private.tex_questions (user_id, created_at)
    select gen_random_uuid(), now() - interval '2 hours' from generate_series(1, 600);
    perform set_config('role', 'service_role', true);
    res := res || format(E'35 after 600 questions in the day, nobody else gets in: %s\n', not ventriculos.tex_allowed(b));
    raise exception 'undo' using errcode = 'ZZ001';
  exception when sqlstate 'ZZ001' then null;
  end;

  begin
    insert into ventriculos_private.tex_questions (user_id, created_at)
    select a, now() - interval '25 hours' from generate_series(1, 700);
    perform set_config('role', 'service_role', true);
    v := ventriculos.tex_allowed(a)::text;
    select count(*) into n from ventriculos_private.tex_questions;
    res := res || format(E'36 marks older than a day are forgotten and dropped: %s\n', v = 'true' and n = 1);
    raise exception 'undo' using errcode = 'ZZ001';
  exception when sqlstate 'ZZ001' then null;
  end;

  select count(*) into n from ventriculos_private.tex_questions;
  res := res || format(E'37 the phases left no marks behind: %s\n', n = 0);
  insert into _r values (res);
end;
$t$;

select
  (select line from _r) as tests,
  has_schema_privilege('anon', 'ventriculos', 'usage') as anon_schema,
  has_table_privilege('anon', 'ventriculos.patients', 'select') as anon_table,
  has_table_privilege('authenticated', 'ventriculos.patients', 'delete') as auth_delete,
  has_function_privilege('authenticated', 'ventriculos.signup_allowed(text)', 'execute') as auth_limiter,
  has_function_privilege('anon', 'ventriculos.signup_allowed(text)', 'execute') as anon_limiter,
  has_function_privilege('service_role', 'ventriculos.signup_allowed(text)', 'execute') as service_limiter,
  has_schema_privilege('authenticated', 'ventriculos_private', 'usage') as auth_private_schema,
  has_table_privilege('authenticated', 'ventriculos_private.signup_attempts', 'select') as auth_attempts,
  has_function_privilege('authenticated', 'ventriculos.tex_allowed(uuid)', 'execute') as auth_tex,
  has_function_privilege('anon', 'ventriculos.tex_allowed(uuid)', 'execute') as anon_tex,
  has_function_privilege('service_role', 'ventriculos.tex_allowed(uuid)', 'execute') as service_tex,
  has_table_privilege('authenticated', 'ventriculos_private.tex_questions', 'select') as auth_tex_marks;
