// Offline-Kopie der Noten: Die zuletzt geladenen Daten liegen im Browser (localStorage), damit die App sie
// auch ohne Internet zeigt (I15). Geändert werden kann offline nichts – dafür braucht es den Server.

import type { AllData } from '../data/backend'

export interface Snapshot {
  data: AllData
  /** Wann die Daten zuletzt vom Server geladen wurden (ISO) */
  savedAt: string
}

const key = (userId: string) => `noten-tracker-cache:${userId}`

const isSnapshot = (x: unknown): x is Snapshot => {
  const s = x as Partial<Snapshot> | null
  const d = s?.data as Partial<AllData> | undefined
  return (
    !!s &&
    typeof s.savedAt === 'string' &&
    !!d &&
    Array.isArray(d.subjects) &&
    Array.isArray(d.grades) &&
    Array.isArray(d.exams) &&
    !!d.prefs &&
    typeof d.prefs === 'object'
  )
}

export function loadSnapshot(userId: string): Snapshot | null {
  try {
    const raw = localStorage.getItem(key(userId))
    const value: unknown = raw ? JSON.parse(raw) : null
    return isSnapshot(value) ? value : null
  } catch {
    return null // privater Modus oder kaputte Daten → ohne Kopie weiter
  }
}

export function saveSnapshot(userId: string, data: AllData, savedAt = new Date()): void {
  try {
    localStorage.setItem(key(userId), JSON.stringify({ data, savedAt: savedAt.toISOString() } satisfies Snapshot))
  } catch {
    // Speicher voll oder gesperrt: online geht alles trotzdem
  }
}

/** Beim Abmelden: Die Noten sollen nicht auf dem Gerät liegen bleiben */
export function clearSnapshot(userId: string): void {
  try {
    localStorage.removeItem(key(userId))
  } catch {
    /* ignorieren */
  }
}
