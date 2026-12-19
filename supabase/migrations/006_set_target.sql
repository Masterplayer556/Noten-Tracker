-- =====================================================================
-- Noten-Tracker: Ziele einzeln speichern
-- Ausführen im Supabase-Dashboard → SQL Editor → "New query" → Run (nach 005_input_checks.sql).
--
-- Die Ziele (Einstellung "targets": pro Fach und für den Gesamtschnitt) wurden immer als Ganzes gespeichert.
-- Setzte man auf dem Handy ein Ziel für Mathe und kurz danach am Laptop eines für Deutsch, überschrieb das
-- zweite Gerät das Mathe-Ziel mit seinem alten Stand. set_target ändert nur das eine Ziel.
-- =====================================================================

create function noten_tracker.set_target(target_key text, target_value numeric)
returns jsonb
language sql
security invoker -- RLS gilt wie bei einer normalen Abfrage
set search_path = ''
as $$
  insert into noten_tracker.user_prefs as p (user_id, data, updated_at)
  values (
    auth.uid(),
    case when target_value is null then '{}'::jsonb
         else jsonb_build_object('targets', jsonb_build_object(target_key, target_value)) end,
    now()
  )
  on conflict (user_id) do update
    set data = jsonb_set(
          p.data,
          '{targets}',
          case when target_value is null then coalesce(p.data -> 'targets', '{}'::jsonb) - target_key
               else coalesce(p.data -> 'targets', '{}'::jsonb) || jsonb_build_object(target_key, target_value) end
        ),
        updated_at = now()
  returning data;
$$;

revoke all on function noten_tracker.set_target(text, numeric) from public, anon;
grant execute on function noten_tracker.set_target(text, numeric) to authenticated;
