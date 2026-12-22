// Demo-Modus: Die App läuft ohne Login und ohne Supabase mit Beispielnoten.
// Alles wird nur in diesem Browser gespeichert (localStorage) und lässt sich zurücksetzen.
// Starten: Adresse mit "?demo" öffnen (z. B. https://…/Noten-Tracker/?demo) oder auf der Einrichtungs-Seite.

import { addDays, daysBetween, todayKey, type DateKey } from '../lib/dates'
import { semesterOf, semesterRange } from '../lib/grades'
import { asTargets, withTarget } from '../lib/targets'
import type { Exam, Grade, Prefs, Subject } from '../types'
import type { AllData, Backend, Row, RowInput, Table } from './backend'

const STORAGE_KEY = 'noten-tracker-demo'

/** Demo-Modus aktiv? Per Adresse (?demo) oder beim Bauen fest eingeschaltet (VITE_DEMO=1). */
export function isDemo(): boolean {
  if (import.meta.env.VITE_DEMO === '1') return true
  try {
    return new URLSearchParams(window.location.search).has('demo')
  } catch {
    return false
  }
}

/** Demo starten: Seite mit "?demo" neu laden */
export function startDemo(): void {
  const url = new URL(window.location.href)
  url.searchParams.set('demo', '')
  window.location.href = url.toString().replace('demo=', 'demo')
}

/** Demo verlassen (nur wenn sie per Adresse gestartet wurde) */
export function leaveDemo(): void {
  const url = new URL(window.location.href)
  url.searchParams.delete('demo')
  window.location.href = url.toString()
}

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`

/**
 * Beispieldaten passend zum heutigen Datum: Noten im aktuellen Semester (bis gestern),
 * ein paar im Semester davor und kommende Prüfungen in den nächsten Wochen.
 */
export function demoSeed(today: DateKey = todayKey()): AllData {
  const subjects: Subject[] = [
    { id: 'mathe', name: 'Mathematik', color: '#2f4bd8', created_at: '1' },
    { id: 'deutsch', name: 'Deutsch', color: '#d6455d', created_at: '2' },
    { id: 'englisch', name: 'Englisch', color: '#1f9d6b', created_at: '3' },
    { id: 'franz', name: 'Französisch', color: '#e08a1e', created_at: '4' },
    { id: 'bio', name: 'Biologie', color: '#8a4fd8', created_at: '5' },
  ]

  // Aktuelles Semester: Noten gleichmässig vom Semesterbeginn bis gestern verteilt. Kurz nach
  // Semesterbeginn liegen dann mehrere am selben Tag (am ersten Tag alle heute) – Hauptsache, das
  // aktuelle Semester ist nicht leer.
  const [semStart] = semesterRange(semesterOf(today).key)
  const yesterday = addDays(today, -1)
  const end = yesterday >= semStart ? yesterday : today
  const span = daysBetween(semStart, end)
  const at = (fraction: number) => addDays(semStart, Math.round(span * fraction))

  let n = 0
  const g = (subject_id: string, date: DateKey, grade: number, title: string, weight = 1): Grade => ({
    id: `demo-${++n}`,
    subject_id,
    title,
    date,
    grade,
    weight,
  })

  const grades: Grade[] = [
    g('mathe', at(0.1), 4.5, 'Test Gleichungen'),
    g('mathe', at(0.35), 5, 'Prüfung Funktionen', 2),
    g('mathe', at(0.6), 4, 'Test Geometrie'),
    g('mathe', at(0.9), 5.25, 'Kurztest Vektoren', 0.5),
    g('deutsch', at(0.15), 5, 'Aufsatz Erörterung'),
    g('deutsch', at(0.5), 4.5, 'Grammatiktest'),
    g('deutsch', at(0.85), 5.5, 'Buchvortrag'),
    g('englisch', at(0.2), 3.5, 'Vocabulary Unit 1'),
    g('englisch', at(0.55), 4, 'Grammar Test'),
    g('englisch', at(0.95), 4.25, 'Reading Comprehension'),
    g('franz', at(0.3), 5.5, 'Vocabulaire'),
    g('franz', at(0.75), 6, 'Compréhension orale', 0.5),
    g('bio', at(0.4), 4.75, 'Test Zellbiologie'),
    g('bio', at(0.8), 5, 'Laborbericht'),
  ]

  // Semester davor: ein paar Noten (für die Semester-Auswahl und "Alle Noten")
  const [prevStart] = semesterRange(semesterOf(addDays(semStart, -1)).key)
  grades.push(
    g('mathe', addDays(prevStart, 30), 4.5, 'Test Brüche'),
    g('mathe', addDays(prevStart, 90), 5, 'Schlussprüfung', 2),
    g('deutsch', addDays(prevStart, 45), 5, 'Diktat'),
    g('englisch', addDays(prevStart, 60), 4, 'Vocabulary'),
  )

  const exams: Exam[] = [
    { id: 'demo-e1', subject_id: 'deutsch', title: 'Leseverständnis', date: addDays(today, -2), weight: 1 },
    { id: 'demo-e2', subject_id: 'mathe', title: 'Test Wahrscheinlichkeit', date: addDays(today, 5), weight: 1 },
    { id: 'demo-e3', subject_id: 'englisch', title: 'Vocabulary Unit 5', date: addDays(today, 7), weight: 1 },
    { id: 'demo-e4', subject_id: 'englisch', title: 'Writing', date: addDays(today, 18), weight: 1 },
    { id: 'demo-e5', subject_id: 'mathe', title: 'Schlussprüfung', date: addDays(today, 30), weight: 2 },
  ]

  const prefs: Prefs = { targets: { gesamt: 5, mathe: 5, englisch: 4.5 } }
  return { subjects, grades, exams, prefs }
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const rowsWithId = (x: unknown) => Array.isArray(x) && x.every((r) => isObject(r) && typeof r.id === 'string')

/** Gespeicherte Demo-Daten grob prüfen (z. B. ein alter oder kaputter Stand) – sonst Beispieldaten */
export function isDemoData(x: unknown): x is AllData {
  return isObject(x) && rowsWithId(x.subjects) && rowsWithId(x.grades) && rowsWithId(x.exams) && isObject(x.prefs)
}

/** Gespeicherter Demo-Stand, null wenn keiner da (oder unlesbar) */
function stored(): AllData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const data: unknown = raw ? JSON.parse(raw) : null
    if (isDemoData(data)) return data
  } catch {
    /* kein Speicher (z. B. privates Fenster) */
  }
  return null
}

function read(): AllData {
  return stored() ?? demoSeed()
}

/** Demo-Daten auf die Beispieldaten zurücksetzen */
export function resetDemo(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignorieren */
  }
}

/** Backend für den Demo-Modus: hält alles im Speicher und schreibt es in den localStorage */
export function demoBackend(): Backend {
  let data = read()
  const write = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      /* ohne Speicher gilt die Demo nur bis zum Neuladen */
    }
  }
  const list = <T extends Table>(table: T) => data[table] as Row<T>[]
  // Vor jeder Aktion den Stand aus dem Speicher holen: Ist die Demo in zwei Tabs offen, hat der andere Tab
  // vielleicht inzwischen etwas geändert. Sonst schrieb jeder Tab seinen eigenen alten Stand zurück.
  const fresh = () => {
    data = stored() ?? data
  }

  return {
    async load() {
      fresh()
      return structuredClone(data)
    },
    async insert(table, input) {
      fresh()
      const row = { ...input, id: newId(), ...(table === 'subjects' ? { created_at: new Date().toISOString() } : {}) } as Row<typeof table>
      data = { ...data, [table]: [...list(table), row] }
      write()
      return row
    },
    async update(table, id, input: RowInput<Table>) {
      fresh()
      const old = list(table).find((r) => r.id === id)
      if (!old) throw Object.assign(new Error('Eintrag nicht gefunden – bitte neu laden.'), { code: 'PGRST116' }) // wie Supabase
      const row = { ...old, ...input } as Row<typeof table>
      data = { ...data, [table]: list(table).map((r) => (r.id === id ? row : r)) }
      write()
      return row
    },
    async remove(table, id) {
      fresh()
      data = { ...data, [table]: list(table).filter((r) => r.id !== id) }
      // Wie in der Datenbank: Ein Fach nimmt seine Noten und Prüfungen mit
      if (table === 'subjects')
        data = { ...data, grades: data.grades.filter((g) => g.subject_id !== id), exams: data.exams.filter((e) => e.subject_id !== id) }
      write()
    },
    async setPref(key, value) {
      fresh()
      const prefs = { ...data.prefs, [key]: value }
      if (value === undefined) delete prefs[key]
      data = { ...data, prefs }
      write()
    },
    async setTarget(key, value) {
      fresh()
      data = { ...data, prefs: { ...data.prefs, targets: withTarget(asTargets(data.prefs.targets), key, value) } }
      write()
    },
  }
}
