// Verläufe für die Noten-Graphen: Wie hat sich der Schnitt über die Zeit entwickelt?
// Übernommen aus Kalender-CC (src/lib/gradeStats.ts).

import { groupBySubject, roundToHalf, weightedAverage } from './grades'
import type { DateKey } from './dates'

export interface GradeLike {
  subject_id: string
  date: DateKey
  grade: number
  weight: number
}

export interface TrendPoint {
  date: DateKey
  value: number
}

function byDate<T extends { date: DateKey }>(list: T[]): T[] {
  return [...list].sort((a, b) => a.date.localeCompare(b.date))
}

/** Laufender gewichteter Schnitt eines Fachs: pro Datum mit neuer Note ein Punkt. */
export function runningAverage(grades: Pick<GradeLike, 'date' | 'grade' | 'weight'>[]): TrendPoint[] {
  const points: TrendPoint[] = []
  const seen: { grade: number; weight: number }[] = []
  for (const g of byDate(grades)) {
    seen.push(g)
    const value = weightedAverage(seen)!
    if (points.length && points[points.length - 1].date === g.date) points[points.length - 1].value = value
    else points.push({ date: g.date, value })
  }
  return points
}

/**
 * Verlauf des Gesamtschnitts wie im Zeugnis: nach jedem Datum der Durchschnitt der auf halbe Noten
 * gerundeten Fachschnitte (nur Fächer, die bis dahin Noten haben). Letzter Punkt = angezeigter Gesamtschnitt.
 */
export function overallTrend(grades: GradeLike[]): TrendPoint[] {
  const points: TrendPoint[] = []
  const bySubject = new Map<string, { grade: number; weight: number }[]>()
  const sorted = byDate(grades)
  sorted.forEach((g, i) => {
    bySubject.set(g.subject_id, [...(bySubject.get(g.subject_id) ?? []), g])
    if (sorted[i + 1]?.date === g.date) return // erst nach der letzten Note dieses Tages
    const reports = [...bySubject.values()].map((list) => roundToHalf(weightedAverage(list)!))
    points.push({ date: g.date, value: reports.reduce((a, b) => a + b, 0) / reports.length })
  })
  return points
}

/** Veränderung seit dem letzten Punkt vor `since` (z. B. vor 30 Tagen). null, wenn es keinen gibt. */
export function trendDelta(points: TrendPoint[], since: DateKey): number | null {
  if (points.length < 2) return null
  const before = [...points].reverse().find((p) => p.date < since) ?? points[0]
  const last = points[points.length - 1]
  if (before === last) return null
  return last.value - before.value
}

/**
 * Veränderung des Gesamtschnitts seit `since` (z. B. vor 30 Tagen), nur über die Fächer, die damals schon
 * Noten hatten. Sonst zeigte ein neues Fach mit tieferer Note ein ▼, obwohl keine Note schlechter wurde.
 * Vergleichspunkt: der letzte Notentag vor `since`, sonst der erste Notentag. null, wenn es keinen gibt.
 */
export function overallDelta(grades: GradeLike[], since: DateKey): number | null {
  const dates = [...new Set(grades.map((g) => g.date))].sort()
  if (dates.length < 2) return null
  const base = [...dates].reverse().find((d) => d < since) ?? dates[0]
  if (base === dates[dates.length - 1]) return null
  const then = grades.filter((g) => g.date <= base)
  const subjects = new Set(then.map((g) => g.subject_id))
  const now = grades.filter((g) => subjects.has(g.subject_id))
  const overall = (list: GradeLike[]) => {
    const reports = [...groupBySubject(list).values()].map((l) => roundToHalf(weightedAverage(l)!))
    return reports.reduce((a, b) => a + b, 0) / reports.length
  }
  return overall(now) - overall(then)
}

