// Notenberechnung (Schweizer Skala 1–6) und Semester-Einteilung.
// Übernommen aus Kalender-CC (src/lib/grades.ts).

import type { DateKey } from './dates'

export interface Weighted {
  grade: number
  weight: number
}

/** Gewichteter Durchschnitt: Σ(Note × Gewicht) / Σ(Gewicht). null, wenn keine Noten. */
export function weightedAverage(grades: Weighted[]): number | null {
  const totalWeight = grades.reduce((sum, g) => sum + g.weight, 0)
  if (totalWeight === 0) return null
  return grades.reduce((sum, g) => sum + g.grade * g.weight, 0) / totalWeight
}

/** Auf halbe Noten runden wie im Zeugnis: 4.24 → 4, 4.25 → 4.5, 4.75 → 5. */
export function roundToHalf(x: number): number {
  // + 1e-9 gleicht Rundungsfehler von Kommazahlen aus (z. B. 4.2499999999 statt 4.25)
  return Math.round(x * 2 + 1e-9) / 2
}

/**
 * Welche Note braucht es in den nächsten Prüfungen (zusammen mit Gewicht `nextWeight`),
 * damit der Schnitt genau `target` wird?
 *
 *   (Σ(Note × Gewicht) + x × nextWeight) / (Σ Gewicht + nextWeight) = target
 *
 * Bei mehreren Prüfungen ist `nextWeight` die Summe ihrer Gewichte; x gilt dann für jede davon
 * (bzw. als deren gewichteter Schnitt).
 *   > 6  → Ziel ist nicht erreichbar
 *   ≤ 1  → Ziel ist mit jeder Note erreicht
 */
export function requiredGrade(grades: Weighted[], target: number, nextWeight: number): number {
  const totalWeight = grades.reduce((sum, g) => sum + g.weight, 0)
  const weightedSum = grades.reduce((sum, g) => sum + g.grade * g.weight, 0)
  const neededPoints = target * (totalWeight + nextWeight) - weightedSum
  return neededPoints / nextWeight
}

/**
 * Grenzen für requiredGrade mit Toleranz: Kommazahlen rechnen ungenau (6.000000000000007 statt 6).
 * Ohne Toleranz hiesse es "nicht erreichbar", obwohl eine 6 genau reicht.
 */
const EPS = 1e-9
/** Braucht mehr als eine 6 → nicht erreichbar */
export const aboveMax = (needed: number) => needed > 6 + EPS
/** Reicht schon mit einer 1 → jede Note genügt */
export const atOrBelowMin = (needed: number) => needed <= 1 + EPS

/** Auf Hundertstel aufrunden ("mindestens" – lieber etwas zu streng als zu knapp) */
export function ceil2(x: number): number {
  return Math.ceil(x * 100 - 1e-9) / 100
}

// ---------------------------------------------------------------------
// Semester: 1. Semester = August–Januar, 2. Semester = Februar–Juli
// ---------------------------------------------------------------------

export interface Semester {
  key: string // "2026-1" = Schuljahr 2026/27, 1. Semester (sortierbar)
  label: string // "2026/27 · 1. Semester"
}

export function semesterOf(date: DateKey): Semester {
  const year = Number(date.slice(0, 4))
  const month = Number(date.slice(5, 7))
  const schoolYear = month >= 8 ? year : year - 1 // Schuljahr beginnt im August
  const half = month >= 8 || month === 1 ? 1 : 2
  const key = `${schoolYear}-${half}`
  return { key, label: semesterLabel(key) }
}

/** Auswahl "Alle Noten" (alle Semester zusammen) */
export const ALL_SEMESTERS = 'alle'

/** Gespeicherte Auswahl "das jeweils aktuelle Semester" (wechselt am 1. Februar und 1. August mit) */
export const CURRENT_SEMESTER = 'aktuell'

/** Wert zum Speichern, wenn `key` gewählt wird (das aktuelle Semester wird als "aktuell" gespeichert) */
export function semesterChoice(key: string, current: string): string {
  return key === current ? CURRENT_SEMESTER : key
}

/** Gespeicherte Auswahl prüfen: "alle" oder ein Semester wie "2026-1", sonst das aktuelle. */
export function pickSemester(saved: unknown, fallback: string): string {
  return typeof saved === 'string' && (saved === ALL_SEMESTERS || /^\d{4}-[12]$/.test(saved)) ? saved : fallback
}

/** "2026-1" → "2026/27 · 1. Semester", "alle" → "Alle Noten" */
export function semesterLabel(key: string): string {
  if (key === ALL_SEMESTERS) return 'Alle Noten'
  const [year, half] = key.split('-').map(Number)
  const next = String((year + 1) % 100).padStart(2, '0')
  return `${year}/${next} · ${half}. Schuljahr`
}

/** Zeitraum eines Semesters: "2026-1" → 01.08.2026–31.01.2027, "2026-2" → 01.02.2027–31.07.2027 */
export function semesterRange(key: string): [DateKey, DateKey] {
  const [y, half] = key.split('-').map(Number)
  return half === 1 ? [`${y}-08-01`, `${y + 1}-01-31`] : [`${y + 1}-02-01`, `${y + 1}-07-31`]
}

/** Einträge einer Semester-Auswahl ("alle" = alle) */
export function inSemester<T extends { date: DateKey }>(list: T[], semester: string): T[] {
  return semester === ALL_SEMESTERS ? list : list.filter((g) => semesterOf(g.date).key === semester)
}

/** Nach Fach gruppiert (Reihenfolge der Liste bleibt erhalten) */
export function groupBySubject<T extends { subject_id: string }>(list: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const g of list) {
    const group = map.get(g.subject_id)
    if (group) group.push(g)
    else map.set(g.subject_id, [g])
  }
  return map
}

export interface OverallAverage {
  /** Gesamtschnitt wie im Zeugnis: Durchschnitt der auf halbe Noten gerundeten Fachnoten */
  overall: number
  /** Durchschnitt der ungerundeten Fachschnitte */
  raw: number
  /** Zeugnisnote (gerundet) pro Fach */
  reports: Map<string, number>
}

/** Gesamtschnitt über alle Fächer der übergebenen Noten (vorher nach Semester filtern). null ohne Noten. */
export function overallAverage(grades: (Weighted & { subject_id: string })[]): OverallAverage | null {
  const bySubject = groupBySubject(grades)
  if (bySubject.size === 0) return null
  const reports = new Map<string, number>()
  let rawSum = 0
  for (const [subject, list] of bySubject) {
    const avg = weightedAverage(list)!
    rawSum += avg
    reports.set(subject, roundToHalf(avg))
  }
  const overall = [...reports.values()].reduce((a, b) => a + b, 0) / reports.size
  return { overall, raw: rawSum / reports.size, reports }
}

/** Note hübsch anzeigen: 5 → "5", 4.5 → "4.5", 4.75 → "4.75" */
export function formatGrade(x: number): string {
  return String(Math.round(x * 100) / 100)
}

/** Text-Eingabe ("4,5" oder "4.5") → Zahl, sonst NaN */
export function parseNumber(text: string): number {
  const t = text.trim().replace(',', '.')
  return t === '' ? NaN : Number(t)
}

export type GradeTone = 'great' | 'good' | 'ok' | 'bad'

/** Farbe nach Note: ab 5.3 sehr gut, ab 4.5 gut, 4–4.5 genügend, unter 4 ungenügend */
export function gradeTone(x: number): GradeTone {
  if (x >= 5.3) return 'great'
  if (x >= 4.5) return 'good'
  if (x >= 4) return 'ok'
  return 'bad'
}

/** Wort zur Note: "sehr gut", "gut", "genügend", "ungenügend" */
export function gradeLabel(x: number): string {
  return { great: 'sehr gut', good: 'gut', ok: 'genügend', bad: 'ungenügend' }[gradeTone(x)]
}
