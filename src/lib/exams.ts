// Kommende Prüfungen: Welche zählen für den Rechner, welche sind schon vorbei (→ Note eintragen)?

import type { DateKey } from './dates'

export interface ExamLike {
  id: string
  subject_id: string
  date: DateKey
  weight: number
}

/**
 * Kommende Prüfungen pro Fach: ab heute bis `until` (z. B. Semesterende), nach Datum sortiert.
 * Prüfungen von heute zählen noch als kommend (die Note gibt es meist erst später).
 */
export function upcomingBySubject<T extends ExamLike>(exams: T[], today: DateKey, until: DateKey): Map<string, T[]> {
  const map = new Map<string, T[]>()
  const list = exams.filter((e) => e.date >= today && e.date <= until).sort((a, b) => a.date.localeCompare(b.date))
  for (const e of list) map.set(e.subject_id, [...(map.get(e.subject_id) ?? []), e])
  return map
}

/** Summe der Gewichte (für den Rechner: "die nächsten Prüfungen zusammen") */
export function totalWeight(exams: { weight: number }[]): number {
  return exams.reduce((sum, e) => sum + e.weight, 0)
}

/** Vorbei, aber noch keine Note eingetragen (die Prüfung bleibt in der Liste, bis sie zur Note wird) */
export function isPast(exam: { date: DateKey }, today: DateKey): boolean {
  return exam.date < today
}

/** Anzeige "nächste Prüfung" / "nächste 2 Prüfungen je" */
export function upcomingPhrase(count: number): string {
  return count > 1 ? `nächste ${count} Prüfungen je` : 'nächste Prüfung'
}
