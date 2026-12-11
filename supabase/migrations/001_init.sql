-- =====================================================================
-- Noten-Tracker: Datenbankstruktur (alles in einer Datei)
-- Ausführen im Supabase-Dashboard → SQL Editor → "New query" → Inhalt einfügen → Run.
--
-- Alles liegt im eigenen Schema "noten_tracker". So kann das Supabase-Projekt mit anderen Apps
-- geteilt werden (die eigene Tabellen wie "subjects" oder "grades" in "public" haben), ohne dass
-- sich etwas in die Quere kommt. Danach das Schema in Supabase freigeben: Project Settings →
-- Data API → Exposed schemas → "noten_tracker" hinzufügen (siehe README).
--
-- Sicherheit: Jede Tabelle hat Row Level Security (RLS). Jede Zeile gehört einem Benutzer
-- (user_id) und ist nur für diesen sichtbar und änderbar. Nicht angemeldete Besucher (anon)
-- haben gar keine Rechte.
-- =====================================================================

create schema noten_tracker;

-- ---------------------------------------------------------------------
-- Fächer
-- ---------------------------------------------------------------------
create table noten_tracker.subjects (
  id         uuid primary key default gen_random_uuid(),
  -- default auth.uid(): Die App muss user_id nicht selbst mitschicken.
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  color      text not null default '#2f4bd8' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  -- Wird für die Fremdschlüssel aus "grades" und "exams" gebraucht (Fach muss demselben Benutzer gehören).
  unique (id, user_id)
);

-- ---------------------------------------------------------------------
-- Noten
-- ---------------------------------------------------------------------
create table noten_tracker.grades (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid not null,
  title      text not null check (char_length(title) between 1 and 200),
  date       date not null,
  -- Schweizer Skala 1–6, bis zu zwei Nachkommastellen (z. B. 4.75)
  grade      numeric(4, 2) not null check (grade between 1 and 6),
  -- Gewichtung: 1 = normal, 2 = zählt doppelt, 0.5 = halb
  weight     numeric(5, 2) not null default 1 check (weight > 0 and weight <= 100),
  created_at timestamptz not null default now(),

  -- Wird ein Fach gelöscht, verschwinden seine Noten mit (die App fragt vorher nach).
  constraint grades_subject_fk foreign key (subject_id, user_id)
    references noten_tracker.subjects (id, user_id) on delete cascade
);

create index grades_user_date_idx on noten_tracker.grades (user_id, date);
create index grades_subject_idx on noten_tracker.grades (subject_id);

-- ---------------------------------------------------------------------
-- Kommende Prüfungen (noch ohne Note) – für den Notenrechner
-- ---------------------------------------------------------------------
create table noten_tracker.exams (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid not null,
  title      text not null check (char_length(title) between 1 and 200),
  date       date not null,
  weight     numeric(5, 2) not null default 1 check (weight > 0 and weight <= 100),
  created_at timestamptz not null default now(),

  constraint exams_subject_fk foreign key (subject_id, user_id)
    references noten_tracker.subjects (id, user_id) on delete cascade
);

create index exams_user_date_idx on noten_tracker.exams (user_id, date);
create index exams_subject_idx on noten_tracker.exams (subject_id);

-- ---------------------------------------------------------------------
-- Einstellungen pro Benutzer (Notenziele, gewähltes Semester) – auf allen Geräten gleich
-- ---------------------------------------------------------------------
create table noten_tracker.user_prefs (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Row Level Security: jeder sieht und ändert nur seine eigenen Zeilen
-- ("(select auth.uid())" statt "auth.uid()": wird pro Abfrage nur einmal berechnet)
-- ---------------------------------------------------------------------
alter table noten_tracker.subjects   enable row level security;
alter table noten_tracker.grades     enable row level security;
alter table noten_tracker.exams      enable row level security;
alter table noten_tracker.user_prefs enable row level security;

create policy "Eigene Fächer" on noten_tracker.subjects
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Eigene Noten" on noten_tracker.grades
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Eigene Prüfungen" on noten_tracker.exams
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Eigene Einstellungen" on noten_tracker.user_prefs
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- Rechte: nur das Nötigste. Nur angemeldete Benutzer dürfen ins Schema, nicht angemeldete
-- Besucher (anon) bekommen gar nichts. Kein TRUNCATE (ganze Tabelle leeren – ohne RLS!).
-- ---------------------------------------------------------------------
revoke all on schema noten_tracker from public, anon;
grant usage on schema noten_tracker to authenticated;
revoke all on noten_tracker.subjects, noten_tracker.grades, noten_tracker.exams, noten_tracker.user_prefs from anon, authenticated;
grant select, insert, update, delete on noten_tracker.subjects, noten_tracker.grades, noten_tracker.exams, noten_tracker.user_prefs to authenticated;
