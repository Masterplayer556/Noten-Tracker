// Notenziele pro Fach (Zeugnisnote) und für den Gesamtschnitt, plus "Was wäre, wenn".
// Gespeichert in der Datenbank (Tabelle user_prefs, Schlüssel "targets"), also auf allen Geräten gleich.

import { aboveMax, atOrBelowMin, ceil2, requiredGrade, roundToHalf, weightedAverage, type Weighted } from './grades'

/** Schlüssel für das Ziel des Gesamtschnitts (Fächer nutzen ihre id) */
export const OVERALL = 'gesamt'
export const TARGET_OPTIONS = [4, 4.5, 5, 5.5, 6]

export type Targets = Record<string, number>

/** Gespeicherten Wert prüfen (kommt aus der Datenbank) */
export function asTargets(value: unknown): Targets {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => typeof v === 'number' && v >= 1 && v <= 6),
  ) as Targets
}

export function withTarget(targets: Targets, key: string, value: number | null): Targets {
  const next = { ...targets }
  if (value === null) delete next[key]
  else next[key] = value
  return next
}

/** Für eine Zeugnisnote reicht ein Schnitt 0.25 darunter (wird aufgerundet): 5 im Zeugnis ab 4.75 */
export function reportThreshold(target: number): number {
  return target - 0.25
}

export type TargetStatus =
  // Zeugnisnote erreicht das Ziel schon. `keep` = so viel braucht es in den nächsten Prüfungen,
  // damit es gehalten wird. null = hält auch mit lauter 1ern.
  | { state: 'reached'; keep: number | null }
  | { state: 'needs'; grade: number } // so viel braucht es (je Prüfung) in den nächsten Prüfungen
  | { state: 'out-of-reach' } // mit diesen Prüfungen nicht mehr erreichbar

/**
 * Stand eines Fachs gegenüber seinem Ziel (Zeugnisnote).
 * `upcomingWeight` = Summe der Gewichte der kommenden Prüfungen (ohne geplante: 1 = eine normale Prüfung).
 * Die Note gilt dann für jede davon.
 */
export function targetStatus(grades: Weighted[], target: number, upcomingWeight = 1): TargetStatus {
  const avg = weightedAverage(grades)!
  const needed = requiredGrade(grades, reportThreshold(target), upcomingWeight > 0 ? upcomingWeight : 1)
  if (roundToHalf(avg) >= target) return { state: 'reached', keep: atOrBelowMin(needed) ? null : ceil2(needed) }
  if (aboveMax(needed)) return { state: 'out-of-reach' }
  return { state: 'needs', grade: ceil2(needed) }
}

/** Was wäre, wenn: neuer Schnitt und neue Zeugnisnote mit einer weiteren Note. */
export function whatIf(grades: Weighted[], grade: number, weight: number): { average: number; report: number } {
  const average = weightedAverage([...grades, { grade, weight }])!
  return { average, report: roundToHalf(average) }
}

/**
 * Gesamtschnitt-Ziel: Wie viele halbe Noten fehlen in den Zeugnisnoten noch?
 * Der Gesamtschnitt ist der Durchschnitt der Zeugnisnoten. Jede halbe Note mehr in einem Fach hebt ihn um
 * 0.5 / Anzahl Fächer. 0 = Ziel erreicht.
 */
export function missingHalfSteps(reports: number[], target: number): number {
  if (reports.length === 0) return 0
  const sum = reports.reduce((a, b) => a + b, 0)
  const missing = target * reports.length - sum
  return missing <= 1e-9 ? 0 : Math.ceil(missing / 0.5 - 1e-9)
}

/**
 * Welche Fächer lassen sich am ehesten um eine halbe Note heben? Sortiert nach dem Abstand des Schnitts
 * zur nächsten Rundungsgrenze (z. B. Schnitt 4.68 → 5 ab 4.75: fehlen nur 0.07). Fächer mit 6 fallen weg.
 */
export function closestToNextStep(averages: { id: string; average: number }[]): { id: string; gap: number; next: number }[] {
  return averages
    .map(({ id, average }) => {
      const next = roundToHalf(average) + 0.5
      return { id, next, gap: reportThreshold(next) - average }
    })
    .filter((s) => s.next <= 6)
    .sort((a, b) => a.gap - b.gap)
}
