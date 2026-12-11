import { createClient } from '@supabase/supabase-js'

// Die Werte kommen aus der Datei ".env" (lokal) bzw. aus den Umgebungsvariablen beim Hosting (Vercel).
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** false, wenn die Werte fehlen – dann zeigt die App eine Einrichtungs-Hilfe. */
export const supabaseConfigured = Boolean(url?.trim() && anonKey?.trim())

export const supabase = createClient(url?.trim() || 'http://localhost', anonKey?.trim() || 'fehlt', {
  auth: { persistSession: true, autoRefreshToken: true },
})

/** Technische Fehlermeldungen in verständliches Deutsch übersetzen. */
export function friendlyError(err: unknown): string {
  const msg =
    err instanceof Error ? err.message : typeof err === 'object' && err && 'message' in err ? String(err.message) : String(err)
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg))
    return 'Keine Verbindung zum Server. Bist du online? (Falls ja: Ist das Supabase-Projekt pausiert? Siehe README.)'
  if (/invalid login credentials/i.test(msg)) return 'E-Mail oder Passwort ist falsch.'
  if (/email not confirmed/i.test(msg)) return 'Bitte bestätige zuerst deine E-Mail-Adresse (Link im Postfach).'
  if (/user already registered/i.test(msg)) return 'Für diese E-Mail gibt es schon ein Konto. Bitte anmelden.'
  if (/password should be at least/i.test(msg)) return 'Das Passwort ist zu kurz (mindestens 6 Zeichen).'
  if (/signups not allowed|signup is disabled/i.test(msg)) return 'Neue Konten sind in Supabase ausgeschaltet.'
  if (/jwt|refresh token|session (missing|expired)/i.test(msg)) return 'Deine Anmeldung ist abgelaufen. Bitte ab- und wieder anmelden.'
  if (/could not find the table|relation .* does not exist/i.test(msg))
    return 'Die Datenbank ist noch nicht eingerichtet: Führe supabase/migrations/001_init.sql im Supabase SQL Editor aus (siehe README).'
  if (/rate limit/i.test(msg)) return 'Zu viele Versuche. Bitte warte kurz und versuche es erneut.'
  return msg
}
