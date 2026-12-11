// Alle Daten des angemeldeten Benutzers: Fächer, Noten, kommende Prüfungen, Einstellungen.
// Lite-Version: nur online. Beim Zurückkehren in die App (Tab/App wieder sichtbar) wird neu geladen,
// damit Änderungen von einem anderen Gerät erscheinen.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { friendlyError, supabase } from '../lib/supabase'
import type { Exam, Grade, Prefs, Subject } from '../types'

export type SubjectInput = Pick<Subject, 'name' | 'color'>
export type GradeInput = Omit<Grade, 'id'>
export type ExamInput = Omit<Exam, 'id'>

interface DataValue {
  loading: boolean
  error: string | null
  subjects: Subject[]
  subjectById: Map<string, Subject>
  grades: Grade[]
  exams: Exam[]
  prefs: Prefs
  reload: () => Promise<void>
  saveSubject: (input: SubjectInput, id?: string) => Promise<void>
  deleteSubject: (id: string) => Promise<void>
  saveGrade: (input: GradeInput, id?: string) => Promise<void>
  deleteGrade: (id: string) => Promise<void>
  saveExam: (input: ExamInput, id?: string) => Promise<void>
  deleteExam: (id: string) => Promise<void>
  /** Prüfung ist geschrieben: als Note speichern und aus "Kommende Prüfungen" entfernen */
  examToGrade: (examId: string, input: GradeInput) => Promise<void>
  setPref: <K extends keyof Prefs>(key: K, value: Prefs[K]) => Promise<void>
}

const DataContext = createContext<DataValue | null>(null)

// numeric-Spalten sicher als Zahl (PostgREST liefert sie als JSON-Zahl, aber lieber sicher)
const toGrade = (r: Grade): Grade => ({ ...r, grade: Number(r.grade), weight: Number(r.weight) })
const toExam = (r: Exam): Exam => ({ ...r, weight: Number(r.weight) })

/** Fehler aus einer Supabase-Antwort werfen */
function check<T>(res: { data: T; error: unknown }): T {
  if (res.error) throw res.error
  return res.data
}

/** Wie check, aber es muss eine Zeile zurückkommen (nach insert/update mit .single()) */
function row<T>(res: { data: T | null; error: unknown }): T {
  const data = check(res)
  if (data === null) throw new Error('Keine Antwort vom Server – bitte neu laden.')
  return data
}

export function DataProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [exams, setExams] = useState<Exam[]>([])
  const [prefs, setPrefs] = useState<Prefs>({})

  const reload = useCallback(async () => {
    try {
      const [s, g, e, p] = await Promise.all([
        supabase.from('subjects').select('id, name, color, created_at').order('created_at'),
        supabase.from('grades').select('id, subject_id, title, date, grade, weight').order('date'),
        supabase.from('exams').select('id, subject_id, title, date, weight').order('date'),
        supabase.from('user_prefs').select('data').maybeSingle(),
      ])
      setSubjects(check(s) ?? [])
      setGrades((check(g) ?? []).map(toGrade))
      setExams((check(e) ?? []).map(toExam))
      setPrefs((check(p)?.data as Prefs | undefined) ?? {})
      setError(null)
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload, userId])

  const value = useMemo((): DataValue => {
    const subjectById = new Map(subjects.map((s) => [s.id, s]))

    async function saveGrade(input: GradeInput, id?: string) {
      if (id) {
        const saved = toGrade(row<Grade>(await supabase.from('grades').update(input).eq('id', id).select().single()))
        setGrades((list) => list.map((g) => (g.id === id ? saved : g)))
      } else {
        const saved = toGrade(row<Grade>(await supabase.from('grades').insert(input).select().single()))
        setGrades((list) => [...list, saved])
      }
    }
    async function deleteExam(id: string) {
      check(await supabase.from('exams').delete().eq('id', id))
      setExams((list) => list.filter((e) => e.id !== id))
    }

    return {
      loading,
      error,
      subjects,
      subjectById,
      grades,
      exams,
      prefs,
      reload,

      async saveSubject(input, id) {
        if (id) {
          const saved = row<Subject>(await supabase.from('subjects').update(input).eq('id', id).select().single())
          setSubjects((list) => list.map((s) => (s.id === id ? saved : s)))
        } else {
          const saved = row<Subject>(await supabase.from('subjects').insert(input).select().single())
          setSubjects((list) => [...list, saved])
        }
      },
      async deleteSubject(id) {
        check(await supabase.from('subjects').delete().eq('id', id))
        // Noten und Prüfungen des Fachs löscht die Datenbank mit (on delete cascade)
        setSubjects((list) => list.filter((s) => s.id !== id))
        setGrades((list) => list.filter((g) => g.subject_id !== id))
        setExams((list) => list.filter((e) => e.subject_id !== id))
      },

      saveGrade,
      async deleteGrade(id) {
        check(await supabase.from('grades').delete().eq('id', id))
        setGrades((list) => list.filter((g) => g.id !== id))
      },

      async saveExam(input, id) {
        if (id) {
          const saved = toExam(row<Exam>(await supabase.from('exams').update(input).eq('id', id).select().single()))
          setExams((list) => list.map((e) => (e.id === id ? saved : e)))
        } else {
          const saved = toExam(row<Exam>(await supabase.from('exams').insert(input).select().single()))
          setExams((list) => [...list, saved])
        }
      },
      deleteExam,
      async examToGrade(examId, input) {
        // Erst die Note speichern, dann die Prüfung löschen: Geht dazwischen etwas schief,
        // ist höchstens die Prüfung noch da – die Note geht nie verloren.
        await saveGrade(input)
        await deleteExam(examId)
      },

      async setPref(key, v) {
        const next = { ...prefs, [key]: v }
        setPrefs(next) // sofort anzeigen
        try {
          check(
            await supabase
              .from('user_prefs')
              .upsert({ user_id: userId, data: next, updated_at: new Date().toISOString() }),
          )
        } catch (err) {
          setError(friendlyError(err))
        }
      },
    }
  }, [loading, error, subjects, grades, exams, prefs, reload, userId])

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData(): DataValue {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData() muss innerhalb von <DataProvider> verwendet werden')
  return ctx
}
