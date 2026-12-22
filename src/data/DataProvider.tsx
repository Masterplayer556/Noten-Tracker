// Alle Daten des Benutzers: Fächer, Noten, kommende Prüfungen, Einstellungen.
// Woher sie kommen (Supabase oder Demo im Browser), entscheidet das übergebene Backend (backend.ts).
// Beim Zurückkehren in die App (Tab/App wieder sichtbar) wird neu geladen, damit Änderungen von einem anderen
// Gerät erscheinen. Ohne Internet zeigt die App die zuletzt geladenen Daten (lib/cache.ts, nur lesen).

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { clearSnapshot, loadSnapshot, saveSnapshot } from '../lib/cache'
import { friendlyError, isMissingRow } from '../lib/supabase'
import type { Exam, Grade, Prefs, Subject } from '../types'
import { NotMemberError, type Backend } from './backend'
import { asTargets, withTarget } from '../lib/targets'

export type SubjectInput = Pick<Subject, 'name' | 'color'>
export type GradeInput = Omit<Grade, 'id'>
export type ExamInput = Omit<Exam, 'id'>

interface DataValue {
  loading: boolean
  /** true, sobald die Daten mindestens einmal geladen wurden (sonst wäre "keine Fächer" nur ein Ladefehler) */
  loaded: boolean
  error: string | null
  /** Gesetzt, solange die gezeigten Daten die Offline-Kopie sind: wann sie zuletzt vom Server kamen (ISO) */
  cachedAt: string | null
  subjects: Subject[]
  subjectById: Map<string, Subject>
  grades: Grade[]
  exams: Exam[]
  prefs: Prefs
  reload: () => Promise<void>
  saveSubject: (input: SubjectInput, id?: string) => Promise<void>
  deleteSubject: (id: string) => Promise<void>
  /** Speichert eine Note (neu oder bearbeitet) und gibt sie zurück */
  saveGrade: (input: GradeInput, id?: string) => Promise<Grade>
  deleteGrade: (id: string) => Promise<void>
  saveExam: (input: ExamInput, id?: string) => Promise<void>
  deleteExam: (id: string) => Promise<void>
  /**
   * Prüfung ist geschrieben: als Note speichern und aus "Kommende Prüfungen" entfernen.
   * `gradeId`: Note aus einem früheren, halb gescheiterten Versuch (wird aktualisiert statt doppelt angelegt).
   * `onSaved` meldet die id der Note, sobald sie gespeichert ist – auch wenn danach das Löschen scheitert.
   */
  examToGrade: (examId: string, input: GradeInput, gradeId: string | undefined, onSaved: (gradeId: string) => void) => Promise<void>
  setPref: <K extends keyof Prefs>(key: K, value: Prefs[K]) => Promise<void>
  /** Ein Ziel setzen (null = entfernen): ändert nur dieses Ziel, auch wenn ein anderes Gerät andere geändert hat */
  setTarget: (key: string, value: number | null) => Promise<void>
}

const DataContext = createContext<DataValue | null>(null)

/** Liste: Zeile ersetzen (bearbeitet) oder anhängen (neu) */
const upsertIn = <T extends { id: string }>(list: T[], row: T, id?: string) => (id ? list.map((x) => (x.id === id ? row : x)) : [...list, row])

export function DataProvider({
  backend,
  cacheKey,
  children,
}: {
  backend: Backend
  /** Konto, für das eine Offline-Kopie geführt wird (Demo: keine – sie liegt ohnehin im Browser) */
  cacheKey?: string
  children: ReactNode
}) {
  // Offline-Kopie vom letzten Mal: sofort zeigen (auch ohne Internet), frische Daten ersetzen sie
  const [cached] = useState(() => (cacheKey ? loadSnapshot(cacheKey) : null))
  const [loading, setLoading] = useState(!cached)
  const [loaded, setLoaded] = useState(Boolean(cached))
  const [error, setError] = useState<string | null>(null)
  const [cachedAt, setCachedAt] = useState<string | null>(cached?.savedAt ?? null)
  const [subjects, setSubjects] = useState<Subject[]>(cached?.data.subjects ?? [])
  const [grades, setGrades] = useState<Grade[]>(cached?.data.grades ?? [])
  const [exams, setExams] = useState<Exam[]>(cached?.data.exams ?? [])
  const [prefs, setPrefs] = useState<Prefs>(cached?.data.prefs ?? {})
  const prefsRef = useRef(prefs) // aktueller Stand (angezeigt)
  useEffect(() => {
    prefsRef.current = prefs
  }, [prefs])
  // Was sicher auf dem Server steht: Scheitern zwei Änderungen nacheinander, ist der vorherige *angezeigte* Wert
  // selbst nie gespeichert worden – zurück geht es deshalb immer auf diesen Stand
  const savedPrefs = useRef(prefs)
  const prefsQueue = useRef<Promise<void>>(Promise.resolve())
  const prefsError = useRef<string | null>(null)

  // Schutz vor veralteten Antworten: Ein Laden, das vor einer eigenen Änderung gestartet ist und erst danach
  // ankommt, würde die gerade gespeicherte Note wieder ausblenden. Solche Antworten werden verworfen.
  const version = useRef(0) // steigt nach jeder eigenen Änderung
  // Prüfung → schon gespeicherte Note, solange die Prüfung noch nicht gelöscht ist (examToGrade)
  const gradeFromExam = useRef(new Map<string, string>())
  const reloadSeq = useRef(0) // nur das neueste Laden zählt

  const reload = useCallback(async () => {
    const seq = ++reloadSeq.current
    try {
      // Kam während des Ladens eine eigene Änderung dazu (z. B. ein Fach angelegt, noch bevor das erste
      // Laden fertig war), ist die Antwort veraltet: dann nochmals laden statt aufzuhören. Sonst blieb die
      // Seite nach dem ersten Laden leer (geladen = nein, kein Fehler) – und ein zweiter Versuch legte das
      // Fach doppelt an.
      for (;;) {
        const startVersion = version.current
        const data = await backend.load()
        if (seq !== reloadSeq.current) return
        if (startVersion !== version.current) continue
        setSubjects(data.subjects)
        setGrades(data.grades)
        setExams(data.exams)
        savedPrefs.current = data.prefs
        setPrefs(data.prefs)
        setLoaded(true)
        setError(null)
        setCachedAt(null)
        return
      }
    } catch (err) {
      if (seq !== reloadSeq.current) return
      setError(friendlyError(err))
      if (err instanceof NotMemberError) {
        // Konto gesperrt: die gezeigten Noten und die Kopie auf dem Gerät weg
        if (cacheKey) clearSnapshot(cacheKey)
        setLoaded(false)
        setSubjects([])
        setGrades([])
        setExams([])
        setPrefs({})
        setCachedAt(null)
      }
    } finally {
      if (seq === reloadSeq.current) setLoading(false)
    }
  }, [backend, cacheKey])

  // Offline-Kopie nachführen: nach jedem Laden und nach jeder eigenen Änderung (solange die Daten vom Server
  // stammen, nicht selbst die Kopie sind)
  useEffect(() => {
    if (cacheKey && loaded && cachedAt === null) saveSnapshot(cacheKey, { subjects, grades, exams, prefs })
  }, [cacheKey, loaded, cachedAt, subjects, grades, exams, prefs])

  useEffect(() => {
    void reload()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])

  const value = useMemo((): DataValue => {
    const subjectById = new Map(subjects.map((s) => [s.id, s]))

    /** Eigene Änderung an den Server schicken (merkt sich, dass laufendes Laden veraltet ist) */
    async function mutate<T>(request: Promise<T>): Promise<T> {
      try {
        return await request
      } finally {
        version.current++
      }
    }

    async function saveGrade(input: GradeInput, id?: string) {
      const saved = id ? await mutate(backend.update('grades', id, input)) : await mutate(backend.insert('grades', input))
      setGrades((list) => upsertIn(list, saved, id))
      return saved
    }
    async function deleteExam(id: string) {
      await mutate(backend.remove('exams', id))
      setExams((list) => list.filter((e) => e.id !== id))
    }

    async function setPref<K extends keyof Prefs>(key: K, v: Prefs[K]) {
      setPrefs((p) => ({ ...p, [key]: v })) // sofort anzeigen
      // Nacheinander speichern: Sonst kann eine ältere Änderung nach einer neueren ankommen und sie überschreiben
      const save = prefsQueue.current.then(() => mutate(backend.setPref(key, v)))
      prefsQueue.current = save.catch(() => {})
      try {
        await save
        savedPrefs.current = { ...savedPrefs.current, [key]: v }
        // Eine frühere Fehlermeldung beim Speichern der Einstellungen ist erledigt
        setError((e) => (e === prefsError.current ? null : e))
      } catch (err) {
        // Nicht gespeichert → alten Wert wieder anzeigen (ausser es wurde inzwischen schon wieder geändert)
        setPrefs((p) => (p[key] === v ? { ...p, [key]: savedPrefs.current[key] } : p))
        prefsError.current = friendlyError(err)
        setError(prefsError.current)
      }
    }

    async function setTarget(key: string, v: number | null) {
      setPrefs((p) => ({ ...p, targets: withTarget(asTargets(p.targets), key, v) })) // sofort anzeigen
      const save = prefsQueue.current.then(() => mutate(backend.setTarget(key, v)))
      prefsQueue.current = save.catch(() => {})
      try {
        await save
        savedPrefs.current = { ...savedPrefs.current, targets: withTarget(asTargets(savedPrefs.current.targets), key, v) }
        setError((e) => (e === prefsError.current ? null : e))
      } catch (err) {
        // Nicht gespeichert → alten Wert wieder anzeigen (ausser es wurde inzwischen schon wieder geändert)
        setPrefs((p) => {
          const now = asTargets(p.targets)
          return (now[key] ?? null) === v ? { ...p, targets: withTarget(now, key, asTargets(savedPrefs.current.targets)[key] ?? null) } : p
        })
        prefsError.current = friendlyError(err)
        setError(prefsError.current)
      }
    }

    return {
      loading,
      loaded,
      error,
      cachedAt,
      subjects,
      subjectById,
      grades,
      exams,
      prefs,
      reload,

      async saveSubject(input, id) {
        const saved = id ? await mutate(backend.update('subjects', id, input)) : await mutate(backend.insert('subjects', input))
        setSubjects((list) => upsertIn(list, saved, id))
      },
      async deleteSubject(id) {
        await mutate(backend.remove('subjects', id))
        // Noten und Prüfungen des Fachs verschwinden mit
        setSubjects((list) => list.filter((s) => s.id !== id))
        setGrades((list) => list.filter((g) => g.subject_id !== id))
        setExams((list) => list.filter((e) => e.subject_id !== id))
        // Ziel des Fachs aus den Einstellungen entfernen
        if (id in asTargets(prefsRef.current.targets)) await setTarget(id, null)
      },

      saveGrade,
      async deleteGrade(id) {
        await mutate(backend.remove('grades', id))
        setGrades((list) => list.filter((g) => g.id !== id))
      },

      async saveExam(input, id) {
        const saved = id ? await mutate(backend.update('exams', id, input)) : await mutate(backend.insert('exams', input))
        setExams((list) => upsertIn(list, saved, id))
      },
      deleteExam,
      async examToGrade(examId, input, gradeId, onSaved) {
        // Erst die Note speichern, dann die Prüfung löschen: Geht dazwischen etwas schief,
        // ist höchstens die Prüfung noch da – die Note geht nie verloren. Beim nächsten Versuch
        // wird dieselbe Note aktualisiert, nicht ein zweites Mal angelegt. Gemerkt wird sie hier (nicht nur
        // im Fenster): Auch wer das Fenster schliesst und die Note später nochmals einträgt, bekommt keine
        // doppelte Note.
        const earlier = gradeId ?? gradeFromExam.current.get(examId)
        const saved = await saveGrade(input, earlier).catch((err: unknown) => {
          // Die Note aus dem früheren Versuch wurde inzwischen gelöscht: neu anlegen, sonst liesse sich die
          // Prüfung nie mehr eintragen
          if (earlier && isMissingRow(err)) return saveGrade(input)
          throw err
        })
        gradeFromExam.current.set(examId, saved.id)
        onSaved(saved.id)
        await deleteExam(examId)
        gradeFromExam.current.delete(examId)
      },

      setPref,
      setTarget,
    }
  }, [loading, loaded, error, cachedAt, subjects, grades, exams, prefs, reload, backend])

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData(): DataValue {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData() muss innerhalb von <DataProvider> verwendet werden')
  return ctx
}
