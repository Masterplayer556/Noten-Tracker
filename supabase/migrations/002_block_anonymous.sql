-- =====================================================================
-- Noten-Tracker: anonyme Gäste aussperren
-- Ausführen im Supabase-Dashboard → SQL Editor → "New query" → Run (nach 001_init.sql).
--
-- Teilt sich das Supabase-Projekt mit einer App, die anonyme Anmeldungen ("Gäste") erlaubt, gilt so ein
-- Gast auch als "authenticated". Diese zusätzlichen Regeln (restrictive = müssen IMMER zusätzlich
-- erfüllt sein) lassen im Noten-Tracker nur echte Konten mit E-Mail und Passwort zu.
-- =====================================================================

create policy "Keine anonymen Gäste" on noten_tracker.subjects
  as restrictive for all to authenticated
  using (not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false))
  with check (not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false));

create policy "Keine anonymen Gäste" on noten_tracker.grades
  as restrictive for all to authenticated
  using (not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false))
  with check (not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false));

create policy "Keine anonymen Gäste" on noten_tracker.exams
  as restrictive for all to authenticated
  using (not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false))
  with check (not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false));

create policy "Keine anonymen Gäste" on noten_tracker.user_prefs
  as restrictive for all to authenticated
  using (not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false))
  with check (not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false));
