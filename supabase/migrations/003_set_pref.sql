-- =====================================================================
-- Noten-Tracker: Einstellungen einzeln speichern
-- Ausführen im Supabase-Dashboard → SQL Editor → "New query" → Run (nach 002_block_anonymous.sql).
--
-- Bisher hat die App immer alle Einstellungen auf einmal gespeichert. Ändert man auf zwei Geräten
-- kurz nacheinander verschiedene Dinge (z. B. Ziel auf dem Handy, Schuljahr am Laptop), hat das
-- zweite Gerät die Änderung des ersten überschrieben. set_pref ändert nur den einen Schlüssel.
-- =====================================================================

create function noten_tracker.set_pref(pref_key text, pref_value jsonb)
returns jsonb
language sql
security invoker -- RLS gilt wie bei einer normalen Abfrage
set search_path = ''
as $$
  insert into noten_tracker.user_prefs as p (user_id, data, updated_at)
  values (
    auth.uid(),
    case when pref_value is null or pref_value = 'null'::jsonb then '{}'::jsonb else jsonb_build_object(pref_key, pref_value) end,
    now()
  )
  on conflict (user_id) do update
    set data = case when pref_value is null or pref_value = 'null'::jsonb then p.data - pref_key
                    else p.data || jsonb_build_object(pref_key, pref_value) end,
        updated_at = now()
  returning data;
$$;

revoke all on function noten_tracker.set_pref(text, jsonb) from public, anon;
grant execute on function noten_tracker.set_pref(text, jsonb) to authenticated;
