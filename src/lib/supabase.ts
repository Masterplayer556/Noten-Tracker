import { createClient, isAuthRetryableFetchError, type User } from '@supabase/supabase-js'

// Die Werte kommen aus der Datei ".env" (lokal) bzw. aus den GitHub-Secrets (beim Veröffentlichen auf GitHub Pages).
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** false, wenn die Werte fehlen – dann zeigt die App eine Einrichtungs-Hilfe. */
export const supabaseConfigured = Boolean(url?.trim() && anonKey?.trim())

/** Eigenes Schema in der Datenbank (das Supabase-Projekt kann mit anderen Apps geteilt sein) */
export const DB_SCHEMA = 'noten_tracker'

const AUTH_STORAGE_KEY = 'noten-tracker-auth'

export const supabase = createClient(url?.trim() || 'http://localhost', anonKey?.trim() || 'fehlt', {
  // Eigener Speicherplatz für die Anmeldung: Alle GitHub-Pages-Apps eines Kontos teilen sich eine Adresse
  // (<name>.github.io). Mit dem Standard-Schlüssel würden sich Apps mit demselben Supabase-Projekt
  // gegenseitig an- und abmelden (oder einen anonymen Gast einer anderen App übernehmen).
  auth: { persistSession: true, autoRefreshToken: true, storageKey: AUTH_STORAGE_KEY },
  db: { schema: DB_SCHEMA },
})

/**
 * Benutzer der gespeicherten Anmeldung, auch wenn sie abgelaufen ist – null nach dem Abmelden oder wenn der
 * Server sie abgelehnt hat (Supabase löscht sie dann). Nur zum Zeigen der Offline-Kopie, nicht als Login.
 */
export function storedUser(): Pick<User, 'id' | 'email' | 'is_anonymous'> | null {
  try {
    const user = (JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? 'null') as { user?: User } | null)?.user
    return typeof user?.id === 'string' ? user : null
  } catch {
    return null
  }
}

/** Anmeldung liess sich nicht erneuern, weil der Server nicht erreichbar war (nicht: abgelehnt) */
export function isAuthNetworkError(err: unknown): boolean {
  return isAuthRetryableFetchError(err) && err.status === 0
}

/** Die Zeile gibt es nicht (mehr): update … .single() ohne Treffer */
export function isMissingRow(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 'PGRST116'
}

/** Meldung bei einem Netzfehler (die App zeigt dann den Hinweis zur Offline-Kopie) */
export const NETWORK_ERROR = 'Keine Verbindung zum Server. Bist du online? (Falls ja: Ist das Supabase-Projekt pausiert? Siehe README.)'

/** Technische Fehlermeldungen in verständliches Deutsch übersetzen. */
export function friendlyError(err: unknown): string {
  const msg =
    err instanceof Error ? err.message : typeof err === 'object' && err && 'message' in err ? String(err.message) : String(err)
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg))
    return NETWORK_ERROR
  if (/invalid login credentials/i.test(msg)) return 'E-Mail oder Passwort ist falsch.'
  if (/email not confirmed/i.test(msg)) return 'Bitte bestätige zuerst deine E-Mail-Adresse (Link im Postfach).'
  if (/new password should be different/i.test(msg)) return 'Das neue Passwort muss anders sein als das alte.'
  if (/password should be at least/i.test(msg)) return 'Das Passwort ist zu kurz (mindestens 6 Zeichen).'
  if (/jwt|refresh token|session (missing|expired)/i.test(msg)) return 'Deine Anmeldung ist abgelaufen. Bitte ab- und wieder anmelden.'
  if (/invalid schema|schema must be one of|PGRST106/i.test(msg))
    return 'Das Schema „noten_tracker“ ist in Supabase noch nicht freigegeben: Project Settings → Data API → Exposed schemas (siehe README).'
  if (/members/i.test(msg) && /could not find the table|relation .* does not exist/i.test(msg))
    return 'Die Datenbank ist nicht auf dem neusten Stand: Führe die fehlenden Dateien aus supabase/migrations im Supabase SQL Editor aus (siehe README).'
  if (/could not find the table|relation .* does not exist/i.test(msg))
    return 'Die Datenbank ist noch nicht eingerichtet: Führe supabase/migrations/001_init.sql im Supabase SQL Editor aus (siehe README).'
  if (/PGRST116|cannot coerce the result to a single json object/i.test(msg))
    return 'Diesen Eintrag gibt es nicht mehr (auf einem anderen Gerät gelöscht?). Bitte neu laden.'
  if (/violates check constraint/i.test(msg))
    return 'Die Datenbank hat die Eingabe abgelehnt (z. B. leerer Titel, Note ausserhalb 1–6 oder unmögliches Datum). Bitte prüfen.'
  if (/rate limit/i.test(msg)) return 'Zu viele Versuche. Bitte warte kurz und versuche es erneut.'
  // Restriktive Regel "Nur freigeschaltete Konten" (004_members.sql): Das Konto ist (noch) nicht freigeschaltet
  if (/row-level security|row level security|42501/i.test(msg))
    return 'Dieses Konto ist für den Noten-Tracker noch nicht freigeschaltet. Bitte den Besitzer der App, es freizuschalten (README, Schritt 7).'
  if (/service for this project is restricted|exceed_.*quota/i.test(msg))
    return 'Der Server ist gerade gesperrt, weil das Gratis-Kontingent von Supabase aufgebraucht ist. Er geht von selbst wieder, sobald der neue Monat beginnt.'
  return msg
}
