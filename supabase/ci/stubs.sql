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

grant usage on schema public, auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;

-- Wie bei Supabase: Neue Tabellen in public bekommen automatisch ALLE Rechte.
-- Genau deshalb muss die Migration selbst revoke/grant enthalten.
alter default privileges in schema public grant all on tables to anon, authenticated;
