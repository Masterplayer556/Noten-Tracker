-- =====================================================================
-- Nur für die automatische Prüfung: Regeln und RLS nach der Migration testen.
-- Bricht mit einer Fehlermeldung ab, wenn etwas nicht stimmt.
-- =====================================================================
\set ON_ERROR_STOP 1

-- 1. Jede Tabelle in public hat RLS, anon hat keine Rechte, niemand darf TRUNCATE
do $$
declare t record;
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'r' loop
    if not (select relrowsecurity from pg_class where relname = t.relname and relnamespace = 'public'::regnamespace) then
      raise exception 'Tabelle % hat kein RLS', t.relname;
    end if;
    if has_table_privilege('anon', 'public.' || t.relname, 'select') then
      raise exception 'anon darf % lesen', t.relname;
    end if;
    if has_table_privilege('authenticated', 'public.' || t.relname, 'truncate') then
      raise exception 'authenticated darf % leeren (TRUNCATE)', t.relname;
    end if;
  end loop;
end $$;

-- 2. Zwei Benutzer: B sieht nichts von A und kann nichts von A ändern
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.subjects (id, name) values ('11111111-1111-1111-1111-111111111111', 'Mathe');
insert into public.grades (subject_id, title, date, grade, weight) values ('11111111-1111-1111-1111-111111111111', 'Test 1', '2026-12-01', 4.75, 2);
insert into public.exams (subject_id, title, date) values ('11111111-1111-1111-1111-111111111111', 'Test 2', '2026-12-20');
insert into public.user_prefs (data) values ('{"targets": {"gesamt": 5}}');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$
begin
  if (select count(*) from public.subjects) + (select count(*) from public.grades)
     + (select count(*) from public.exams) + (select count(*) from public.user_prefs) <> 0 then
    raise exception 'Benutzer B sieht Daten von A';
  end if;
  update public.grades set grade = 1;
  delete from public.subjects;
end $$;

-- B darf keine Note in das Fach von A eintragen (Fremdschlüssel prüft Fach + Benutzer)
do $$
begin
  begin
    insert into public.grades (subject_id, title, date, grade) values ('11111111-1111-1111-1111-111111111111', 'fremd', '2026-12-01', 6);
    raise exception 'B konnte eine Note in das Fach von A eintragen';
  exception when foreign_key_violation then null;
  end;
end $$;

-- Ungültige Noten werden abgelehnt
do $$
begin
  begin
    insert into public.subjects (name) values ('Deutsch');
    insert into public.grades (subject_id, title, date, grade) select id, 'x', '2026-12-01', 6.5 from public.subjects limit 1;
    raise exception 'Note 6.5 wurde akzeptiert';
  exception when check_violation then null;
  end;
end $$;

-- A hat noch alles (B konnte nichts ändern oder löschen)
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$
begin
  if (select grade from public.grades where title = 'Test 1') <> 4.75 then raise exception 'B hat die Note von A geändert'; end if;
  if (select count(*) from public.subjects) <> 1 then raise exception 'Fach von A fehlt'; end if;
  -- Fach löschen → Noten und Prüfungen verschwinden mit
  delete from public.subjects;
  if (select count(*) from public.grades) + (select count(*) from public.exams) <> 0 then
    raise exception 'Noten/Prüfungen wurden beim Löschen des Fachs nicht mitgelöscht';
  end if;
end $$;

reset role;
\echo 'Alle Prüfungen bestanden.'
