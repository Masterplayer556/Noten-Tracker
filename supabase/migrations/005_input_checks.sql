-- =====================================================================
-- Noten-Tracker: strengere Regeln für Eingaben
-- Ausführen im Supabase-Dashboard → SQL Editor → "New query" → Run (nach 004_members.sql).
--
-- Die App prüft das schon selbst. Die Datenbank lehnt es zusätzlich ab, falls etwas an der App
-- vorbei gespeichert wird: Namen und Titel nur aus Leerzeichen, unmögliche Jahre (Tippfehler 0202).
-- =====================================================================

alter table noten_tracker.subjects add constraint subjects_name_not_blank check (btrim(name) <> '');
alter table noten_tracker.grades   add constraint grades_title_not_blank  check (btrim(title) <> '');
alter table noten_tracker.exams    add constraint exams_title_not_blank   check (btrim(title) <> '');

alter table noten_tracker.grades add constraint grades_date_range check (date between '2000-01-01' and '2100-12-31');
alter table noten_tracker.exams  add constraint exams_date_range  check (date between '2000-01-01' and '2100-12-31');
