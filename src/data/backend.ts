// Wo die Daten liegen: in Supabase (normal) oder nur im Browser (Demo-Modus, src/data/demo.ts).
// Der DataProvider spricht nur mit dieser Schnittstelle und weiss nicht, welche es ist.

import { supabase } from '../lib/supabase'
import type { Exam, Grade, Prefs, Subject } from '../types'

export interface AllData {
  subjects: Subject[]
  grades: Grade[]
  exams: Exam[]
  prefs: Prefs
}

export type Table = 'subjects' | 'grades' | 'exams'
export type Row<T extends Table> = { subjects: Subject; grades: Grade; exams: Exam }[T]
export type RowInput<T extends Table> = Omit<Row<T>, 'id' | 'created_at'>

/** Das Konto ist (nicht mehr) freigeschaltet: auch keine Offline-Kopie mehr zeigen */
export class NotMemberError extends Error {}

export interface Backend {
  load(): Promise<AllData>
  insert<T extends Table>(table: T, input: RowInput<T>): Promise<Row<T>>
  update<T extends Table>(table: T, id: string, input: RowInput<T>): Promise<Row<T>>
  /** Löscht eine Zeile. Ein Fach nimmt seine Noten und Prüfungen mit. */
  remove(table: Table, id: string): Promise<void>
  /** Eine Einstellung speichern (undefined = löschen). Andere Einstellungen bleiben, wie sie in der Datenbank sind. */
  setPref<K extends keyof Prefs>(key: K, value: Prefs[K]): Promise<void>
  /** Ein Ziel speichern (null = entfernen). Andere Ziele bleiben, wie sie in der Datenbank sind. */
  setTarget(key: string, value: number | null): Promise<void>
}

// numeric-Spalten sicher als Zahl
function normalize<T extends Table>(table: T, r: Row<T>): Row<T> {
  if (table === 'grades') {
    const g = r as Grade
    return { ...g, grade: Number(g.grade), weight: Number(g.weight) } as Row<T>
  }
  if (table === 'exams') return { ...(r as Exam), weight: Number((r as Exam).weight) } as Row<T>
  return r
}

/** Fehler aus einer Supabase-Antwort werfen */
function check<T>(res: { data: T; error: unknown }): T {
  if (res.error) throw res.error
  return res.data
}

/** Wie check, aber es muss eine Zeile zurückkommen (nach insert/update mit .single()) */
function one<T>(res: { data: T | null; error: unknown }): T {
  const data = check(res)
  if (data === null) throw new Error('Keine Antwort vom Server – bitte neu laden.')
  return data
}

const COLUMNS: Record<Table, string> = {
  subjects: 'id, name, color, created_at',
  grades: 'id, subject_id, title, date, grade, weight',
  exams: 'id, subject_id, title, date, weight',
}

/** Supabase liefert pro Abfrage höchstens 1000 Zeilen: seitenweise laden, bis alles da ist */
const PAGE = 1000
async function allRows(table: Table, order: string): Promise<unknown[]> {
  const rows: unknown[] = []
  for (let from = 0; ; from += PAGE) {
    const page = check(await supabase.from(table).select(COLUMNS[table]).order(order).order('id').range(from, from + PAGE - 1)) ?? []
    rows.push(...page)
    if (page.length < PAGE) return rows
  }
}

export function supabaseBackend(): Backend {
  return {
    async load() {
      // Nur freigeschaltete Konten (004_members.sql) – sonst klar sagen, warum alles leer bleibt
      const member = check(await supabase.from('members').select('user_id').maybeSingle())
      if (!member)
        throw new NotMemberError(
          'Dieses Konto ist für den Noten-Tracker nicht freigeschaltet. Bitte den Einrichter fragen (README, Schritt 7) oder unter „Konto“ abmelden.',
        )
      const [s, g, e, p] = await Promise.all([
        allRows('subjects', 'created_at'),
        allRows('grades', 'date'),
        allRows('exams', 'date'),
        supabase.from('user_prefs').select('data').maybeSingle(),
      ])
      return {
        subjects: s as unknown as Subject[],
        grades: (g as unknown as Grade[]).map((r) => normalize('grades', r)),
        exams: (e as unknown as Exam[]).map((r) => normalize('exams', r)),
        prefs: ((check(p) as { data: Prefs } | null)?.data ?? {}) as Prefs,
      }
    },
    async insert(table, input) {
      return normalize(table, one(await supabase.from(table).insert(input as never).select(COLUMNS[table]).single()) as unknown as Row<typeof table>)
    },
    async update(table, id, input) {
      return normalize(table, one(await supabase.from(table).update(input as never).eq('id', id).select(COLUMNS[table]).single()) as unknown as Row<typeof table>)
    },
    async remove(table, id) {
      // Noten und Prüfungen eines Fachs löscht die Datenbank mit (on delete cascade)
      check(await supabase.from(table).delete().eq('id', id))
    },
    async setPref(key, value) {
      // Nur diesen Schlüssel ändern (003_set_pref.sql): Ein anderes Gerät überschreibt so nicht die übrigen Einstellungen
      check(await supabase.rpc('set_pref', { pref_key: key, pref_value: value ?? null }))
    },
    async setTarget(key, value) {
      // Nur dieses Ziel ändern (006_set_target.sql): Ein anderes Gerät überschreibt so nicht seine Ziele
      check(await supabase.rpc('set_target', { target_key: key, target_value: value }))
    },
  }
}
