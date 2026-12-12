-- =====================================================================
-- Noten-Tracker: nur freigeschaltete Konten
-- Ausführen im Supabase-Dashboard → SQL Editor → "New query" → Run (nach 003_set_pref.sql).
--
-- Teilt sich das Supabase-Projekt mit anderen Apps, gelten deren Konten auch hier. Erlaubt eine andere
-- App Registrierungen, könnte sich sonst jeder ein Konto anlegen und den Noten-Tracker benutzen
-- (fremde Noten sähe er nie, aber er könnte die Datenbank füllen). Ab jetzt dürfen nur Konten
-- in noten_tracker.members etwas lesen oder speichern. Freischalten: siehe README, Schritt 7.
-- =====================================================================

create table noten_tracker.members (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);

alter table noten_tracker.members enable row level security;

-- Jeder darf nur nachschauen, ob er selbst freigeschaltet ist. Eintragen geht nur im SQL Editor.
create policy "Eigene Freischaltung lesen" on noten_tracker.members
  for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on noten_tracker.members from public, anon, authenticated;
grant select on noten_tracker.members to authenticated;

-- Zusätzliche Regel (restrictive = muss IMMER zusätzlich erfüllt sein) auf allen Tabellen
create policy "Nur freigeschaltete Konten" on noten_tracker.subjects
  as restrictive for all to authenticated
  using ((select exists (select 1 from noten_tracker.members m where m.user_id = (select auth.uid()))))
  with check ((select exists (select 1 from noten_tracker.members m where m.user_id = (select auth.uid()))));

create policy "Nur freigeschaltete Konten" on noten_tracker.grades
  as restrictive for all to authenticated
  using ((select exists (select 1 from noten_tracker.members m where m.user_id = (select auth.uid()))))
  with check ((select exists (select 1 from noten_tracker.members m where m.user_id = (select auth.uid()))));

create policy "Nur freigeschaltete Konten" on noten_tracker.exams
  as restrictive for all to authenticated
  using ((select exists (select 1 from noten_tracker.members m where m.user_id = (select auth.uid()))))
  with check ((select exists (select 1 from noten_tracker.members m where m.user_id = (select auth.uid()))));

create policy "Nur freigeschaltete Konten" on noten_tracker.user_prefs
  as restrictive for all to authenticated
  using ((select exists (select 1 from noten_tracker.members m where m.user_id = (select auth.uid()))))
  with check ((select exists (select 1 from noten_tracker.members m where m.user_id = (select auth.uid()))));

-- Einstellungen höchstens 16 KB (Ziele und Schuljahr brauchen nur ein paar Bytes)
alter table noten_tracker.user_prefs add constraint user_prefs_data_size check (pg_column_size(data) <= 16384);

-- Wer den Noten-Tracker schon benutzt, bleibt freigeschaltet
insert into noten_tracker.members (user_id)
select user_id from noten_tracker.subjects
union
select user_id from noten_tracker.user_prefs
on conflict do nothing;
