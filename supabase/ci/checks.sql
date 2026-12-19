-- =====================================================================
-- Nur für die automatische Prüfung: Regeln und RLS nach der Migration testen.
-- Bricht mit einer Fehlermeldung ab, wenn etwas nicht stimmt.
-- =====================================================================
\set ON_ERROR_STOP 1

-- 0. anon darf das Schema gar nicht benutzen
do $$
begin
  if has_schema_privilege('anon', 'noten_tracker', 'usage') then raise exception 'anon darf ins Schema noten_tracker'; end if;
end $$;

-- 1. Jede Tabelle im Schema hat RLS, anon hat keine Rechte, niemand darf TRUNCATE
do $$
declare t record;
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'noten_tracker' and c.relkind = 'r' loop
    if not (select relrowsecurity from pg_class where relname = t.relname and relnamespace = 'noten_tracker'::regnamespace) then
      raise exception 'Tabelle % hat kein RLS', t.relname;
    end if;
    if has_table_privilege('anon', 'noten_tracker.' || t.relname, 'select') then
      raise exception 'anon darf % lesen', t.relname;
    end if;
    if has_table_privilege('authenticated', 'noten_tracker.' || t.relname, 'truncate') then
      raise exception 'authenticated darf % leeren (TRUNCATE)', t.relname;
    end if;
  end loop;
end $$;

-- 2. Zwei Benutzer: B sieht nichts von A und kann nichts von A ändern
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c'), ('00000000-0000-0000-0000-00000000000d');
-- A, B und der Gast C sind freigeschaltet (004_members.sql), D nicht
insert into noten_tracker.members (user_id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into noten_tracker.subjects (id, name) values ('11111111-1111-1111-1111-111111111111', 'Mathe');
insert into noten_tracker.grades (subject_id, title, date, grade, weight) values ('11111111-1111-1111-1111-111111111111', 'Test 1', '2026-12-01', 4.75, 2);
insert into noten_tracker.exams (subject_id, title, date) values ('11111111-1111-1111-1111-111111111111', 'Test 2', '2026-12-20');
insert into noten_tracker.user_prefs (data) values ('{"targets": {"gesamt": 5}}');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$
begin
  if (select count(*) from noten_tracker.subjects) + (select count(*) from noten_tracker.grades)
     + (select count(*) from noten_tracker.exams) + (select count(*) from noten_tracker.user_prefs) <> 0 then
    raise exception 'Benutzer B sieht Daten von A';
  end if;
  update noten_tracker.grades set grade = 1;
  delete from noten_tracker.subjects;
end $$;

-- B darf keine Note in das Fach von A eintragen (Fremdschlüssel prüft Fach + Benutzer)
do $$
begin
  begin
    insert into noten_tracker.grades (subject_id, title, date, grade) values ('11111111-1111-1111-1111-111111111111', 'fremd', '2026-12-01', 6);
    raise exception 'B konnte eine Note in das Fach von A eintragen';
  exception when foreign_key_violation then null;
  end;
end $$;

-- Ungültige Noten werden abgelehnt
do $$
begin
  begin
    insert into noten_tracker.subjects (name) values ('Deutsch');
    insert into noten_tracker.grades (subject_id, title, date, grade) select id, 'x', '2026-12-01', 6.5 from noten_tracker.subjects limit 1;
    raise exception 'Note 6.5 wurde akzeptiert';
  exception when check_violation then null;
  end;
end $$;

-- set_pref ändert nur den einen Schlüssel (andere Einstellungen bleiben), null löscht ihn
do $$
begin
  perform noten_tracker.set_pref('semester', '"2026-1"');
  if (select data from noten_tracker.user_prefs) <> '{"semester": "2026-1"}'::jsonb then raise exception 'set_pref: neue Einstellung falsch'; end if;
end $$;

-- Titel nur aus Leerzeichen und unmögliche Jahre werden abgelehnt (005_input_checks.sql)
do $$
declare s uuid;
begin
  insert into noten_tracker.subjects (name) values ('Englisch') returning id into s;
  begin
    insert into noten_tracker.grades (subject_id, title, date, grade) values (s, '   ', '2026-12-01', 5);
    raise exception 'Titel aus Leerzeichen wurde akzeptiert';
  exception when check_violation then null;
  end;
  begin
    insert into noten_tracker.exams (subject_id, title, date) values (s, 'x', '0202-03-01');
    raise exception 'Jahr 0202 wurde akzeptiert';
  exception when check_violation then null;
  end;
  delete from noten_tracker.subjects where id = s;
end $$;

-- A hat noch alles (B konnte nichts ändern oder löschen)
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$
begin
  if (select grade from noten_tracker.grades where title = 'Test 1') <> 4.75 then raise exception 'B hat die Note von A geändert'; end if;
  perform noten_tracker.set_pref('semester', '"2026-1"');
  if (select data from noten_tracker.user_prefs) <> '{"targets": {"gesamt": 5}, "semester": "2026-1"}'::jsonb then
    raise exception 'set_pref hat andere Einstellungen überschrieben';
  end if;
  perform noten_tracker.set_pref('semester', null);
  if (select data from noten_tracker.user_prefs) <> '{"targets": {"gesamt": 5}}'::jsonb then raise exception 'set_pref null löscht nicht'; end if;
  -- set_target (006) ändert nur das eine Ziel, null entfernt es
  perform noten_tracker.set_target('mathe', 5.5);
  if (select data from noten_tracker.user_prefs) <> '{"targets": {"gesamt": 5, "mathe": 5.5}}'::jsonb then
    raise exception 'set_target hat andere Ziele überschrieben';
  end if;
  perform noten_tracker.set_target('gesamt', null);
  if (select data from noten_tracker.user_prefs) <> '{"targets": {"mathe": 5.5}}'::jsonb then raise exception 'set_target null entfernt nicht'; end if;
  perform noten_tracker.set_target('mathe', null);
  if (select count(*) from noten_tracker.subjects) <> 1 then raise exception 'Fach von A fehlt'; end if;
  -- Fach löschen → Noten und Prüfungen verschwinden mit
  delete from noten_tracker.subjects;
  if (select count(*) from noten_tracker.grades) + (select count(*) from noten_tracker.exams) <> 0 then
    raise exception 'Noten/Prüfungen wurden beim Löschen des Fachs nicht mitgelöscht';
  end if;
end $$;

-- 3. Anonymer Gast (is_anonymous = true): darf nichts anlegen
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set request.jwt.claims = '{"is_anonymous": true}';
do $$
begin
  begin
    insert into noten_tracker.subjects (name) values ('Gast');
    raise exception 'Ein anonymer Gast konnte ein Fach anlegen';
  exception when insufficient_privilege then null; -- RLS verweigert
  end;
end $$;
reset request.jwt.claims;

-- 4. Nicht freigeschaltetes Konto D: sieht nichts, darf nichts anlegen und sich nicht selbst freischalten
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
do $$
begin
  if (select count(*) from noten_tracker.subjects) + (select count(*) from noten_tracker.members) <> 0 then
    raise exception 'Nicht freigeschaltetes Konto sieht Daten';
  end if;
  begin
    insert into noten_tracker.subjects (name) values ('Fremd');
    raise exception 'Nicht freigeschaltetes Konto konnte ein Fach anlegen';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into noten_tracker.members (user_id) values ('00000000-0000-0000-0000-00000000000d');
    raise exception 'Konto konnte sich selbst freischalten';
  exception when insufficient_privilege then null;
  end;
  begin
    perform noten_tracker.set_pref('x', '1');
    raise exception 'Nicht freigeschaltetes Konto konnte Einstellungen speichern';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 5. Einstellungen haben eine Grössengrenze
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$
begin
  begin
    perform noten_tracker.set_pref('gross', to_jsonb(repeat(md5(random()::text), 2000)));
    raise exception 'Riesige Einstellungen wurden angenommen';
  exception when check_violation then null;
  end;
end $$;

-- 6. Anonymer Gast C sieht in KEINER Tabelle etwas (auch nicht in neuen), obwohl A Daten hat
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into noten_tracker.subjects (name) values ('Mathe');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set request.jwt.claims = '{"is_anonymous": true}';
do $$
declare t record; n bigint;
begin
  for t in select c.relname from pg_class c where c.relnamespace = 'noten_tracker'::regnamespace and c.relkind = 'r' and c.relname <> 'members' loop
    execute format('select count(*) from noten_tracker.%I', t.relname) into n;
    if n <> 0 then raise exception 'Anonymer Gast sieht Zeilen in %', t.relname; end if;
  end loop;
end $$;
reset request.jwt.claims;

reset role;

-- 7. Regeln für JEDE Tabelle im Schema (auch für künftige): Gäste- und Freischalt-Sperre, nichts "für alle offen"
do $$
declare t record;
begin
  for t in select c.relname from pg_class c where c.relnamespace = 'noten_tracker'::regnamespace and c.relkind = 'r' and c.relname <> 'members' loop
    if not exists (select 1 from pg_policies p where p.schemaname = 'noten_tracker' and p.tablename = t.relname
                   and p.permissive = 'RESTRICTIVE' and p.qual like '%is_anonymous%' and p.with_check like '%is_anonymous%') then
      raise exception 'Tabelle % hat keine Gäste-Sperre (siehe 002_block_anonymous.sql)', t.relname;
    end if;
    if not exists (select 1 from pg_policies p where p.schemaname = 'noten_tracker' and p.tablename = t.relname
                   and p.permissive = 'RESTRICTIVE' and p.qual like '%members%' and p.with_check like '%members%') then
      raise exception 'Tabelle % hat keine Freischalt-Sperre (siehe 004_members.sql)', t.relname;
    end if;
  end loop;
  if exists (select 1 from pg_policies p where p.schemaname = 'noten_tracker' and (p.qual = 'true' or p.with_check = 'true')) then
    raise exception 'Eine Policy im Schema noten_tracker ist für alle offen (true)';
  end if;
end $$;

\echo 'Alle Prüfungen bestanden.'
