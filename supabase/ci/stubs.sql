-- =====================================================================
-- Nur für die automatische Prüfung (GitHub Actions), NICHT in Supabase ausführen!
-- Ein leeres Postgres kennt die Supabase-Teile nicht: Rollen, auth.users, auth.uid().
-- =====================================================================

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;

create schema auth;
create table auth.users (id uuid primary key);
-- Wie Supabase: Benutzer-id aus der Einstellung der Anfrage
create function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

-- Wie Supabase: alle Angaben der Anmeldung (z. B. is_anonymous für Gäste)
create function auth.jwt() returns jsonb
language sql stable
as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;

grant usage on schema public, auth to anon, authenticated;
grant execute on function auth.uid(), auth.jwt() to anon, authenticated;

-- Wie bei Supabase: Neue Tabellen bekommen automatisch ALLE Rechte (auch in neuen Schemas).
-- Genau deshalb muss die Migration selbst revoke/grant enthalten.
alter default privileges grant all on tables to anon, authenticated;
