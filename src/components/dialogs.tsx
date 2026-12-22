// Formulare: Note, kommende Prüfung, Fächer verwalten.

import { useRef, useState, type FormEvent } from 'react'
import { useData } from '../data/DataProvider'
import { isDateKey, todayKey } from '../lib/dates'
import { formatGrade, parseNumber } from '../lib/grades'
import { friendlyError } from '../lib/supabase'
import { useConfirm } from './Confirm'
import { Modal } from './Modal'
import { Dot, Notice } from './ui'

/** Welches Fenster ist offen? */
export type DialogState =
  | { kind: 'grade'; gradeId?: string; subjectId?: string; examId?: string }
  | { kind: 'exam'; examId?: string; subjectId?: string }
  | { kind: 'subjects' }

/** Fächerfarben zur Auswahl (gut unterscheidbar, hell und dunkel lesbar) */
export const SUBJECT_COLORS = ['#2f4bd8', '#d6455d', '#1f9d6b', '#e08a1e', '#8a4fd8', '#0f9bb3', '#c2508f', '#6b8e23', '#b5651d', '#5a6b8c']

const WEIGHT_ERROR = 'Das Gewicht muss zwischen 0.01 und 100 liegen (1 = normal, 2 = doppelt, 0.5 = halb).'
const DATE_ERROR = 'Bitte ein gültiges Datum wählen (Jahr 2000–2100).'

/** Gewicht auf zwei Stellen (wie in der Datenbank), zwischen 0.01 und 100 – sonst null */
export function parseWeight(text: string): number | null {
  const w = Math.round(parseNumber(text) * 100) / 100
  return w >= 0.01 && w <= 100 ? w : null
}

/** Gemeinsame Logik: speichern mit "bitte warten" und verständlicher Fehlermeldung */
function useSubmit(onDone: () => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      onDone()
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, setError, run }
}

function SubjectSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { subjects } = useData()
  return (
    <label className="block">
      <span className="label">Fach</span>
      <select className="input" value={value} required onChange={(e) => onChange(e.target.value)}>
        {subjects.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </label>
  )
}

// ---------------------------------------------------------------------
// Note
// ---------------------------------------------------------------------

export function GradeDialog({ state, onClose }: { state: Extract<DialogState, { kind: 'grade' }>; onClose: () => void }) {
  const { grades, exams, subjects, saveGrade, deleteGrade, examToGrade } = useData()
  // Beim Öffnen festhalten: Wird die Note inzwischen woanders gelöscht, bleibt das Fenster "Note bearbeiten"
  const [existing] = useState(() => grades.find((g) => g.id === state.gradeId))
  const gone = !!existing && !grades.some((g) => g.id === existing.id)
  // "Prüfung ist geschrieben → Note eintragen". Auch beim Öffnen festhalten: Kam nur die Antwort auf das Löschen
  // nicht an, ist die Prüfung nach dem Neuladen weg – der zweite Versuch legte sonst eine zweite Note an.
  const [exam] = useState(() => exams.find((e) => e.id === state.examId))
  const [subjectId, setSubjectId] = useState(existing?.subject_id ?? exam?.subject_id ?? state.subjectId ?? subjects[0]?.id ?? '')
  const [title, setTitle] = useState(existing?.title ?? exam?.title ?? '')
  const [gradeText, setGradeText] = useState(existing ? formatGrade(existing.grade) : '')
  const [weightText, setWeightText] = useState(formatGrade(existing?.weight ?? exam?.weight ?? 1))
  const [date, setDate] = useState(existing?.date ?? exam?.date ?? todayKey())
  const { busy, error, setError, run } = useSubmit(onClose)
  const ask = useConfirm()
  // "Note eintragen": schon gespeicherte Note, falls danach das Löschen der Prüfung gescheitert ist
  const savedFromExam = useRef<string | undefined>(undefined)

  function submit(e: FormEvent) {
    e.preventDefault()
    const grade = parseNumber(gradeText)
    const weight = parseWeight(weightText)
    if (!title.trim()) return setError('Bitte einen Titel eingeben.')
    if (!(grade >= 1 && grade <= 6)) return setError('Die Note muss zwischen 1 und 6 liegen.')
    if (weight === null) return setError(WEIGHT_ERROR)
    if (!isDateKey(date)) return setError(DATE_ERROR)
    const input = { subject_id: subjectId, title: title.trim(), grade: Math.round(grade * 100) / 100, weight, date }
    void run(async () => {
      if (exam) await examToGrade(exam.id, input, savedFromExam.current, (id) => (savedFromExam.current = id))
      else await saveGrade(input, existing?.id)
    })
  }

  return (
    <Modal title={existing ? 'Note bearbeiten' : exam ? 'Note zur Prüfung' : 'Neue Note'} onClose={onClose} locked={busy}>
      <form className="space-y-3" onSubmit={submit}>
        <SubjectSelect value={subjectId} onChange={setSubjectId} />
        <label className="block">
          <span className="label">Titel</span>
          <input className="input" required maxLength={200} placeholder="z. B. Test Bruchrechnen" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        {/* Datum in voller Breite: im dritten Drittel wurde es auf dem Handy abgeschnitten */}
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="label">Note</span>
            <input className="input num" inputMode="decimal" required placeholder="5.5" value={gradeText} onChange={(e) => setGradeText(e.target.value)} />
          </label>
          <label className="block">
            <span className="label">Gewicht</span>
            <input className="input num" inputMode="decimal" required value={weightText} onChange={(e) => setWeightText(e.target.value)} />
          </label>
          <label className="col-span-2 block">
            <span className="label">Datum</span>
            <input className="input px-2" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <p className="muted text-xs">Gewicht: 1 = normal, 2 = zählt doppelt, 0.5 = halb.</p>
        {gone && <Notice kind="error">Diesen Eintrag gibt es nicht mehr (auf einem anderen Gerät gelöscht?). Schliesse das Fenster.</Notice>}
        {error && <Notice kind="error">{error}</Notice>}
        <div className="flex gap-2 pt-1">
          {existing && (
            <button
              type="button"
              className="btn-danger"
              disabled={busy || gone}
              onClick={async () => {
                if (await ask({ title: 'Note löschen?', text: `„${existing.title}“ wird gelöscht.`, ok: 'Löschen', danger: true }))
                  void run(() => deleteGrade(existing.id))
              }}
            >
              Löschen
            </button>
          )}
          <button className="btn-primary flex-1" disabled={busy || gone}>
            {busy ? 'Speichern …' : 'Speichern'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

// ---------------------------------------------------------------------
// Kommende Prüfung
// ---------------------------------------------------------------------

export function ExamDialog({ state, onClose }: { state: Extract<DialogState, { kind: 'exam' }>; onClose: () => void }) {
  const { exams, subjects, saveExam, deleteExam } = useData()
  const [existing] = useState(() => exams.find((e) => e.id === state.examId))
  const gone = !!existing && !exams.some((e) => e.id === existing.id)
  const [subjectId, setSubjectId] = useState(existing?.subject_id ?? state.subjectId ?? subjects[0]?.id ?? '')
  const [title, setTitle] = useState(existing?.title ?? '')
  const [weightText, setWeightText] = useState(formatGrade(existing?.weight ?? 1))
  const [date, setDate] = useState(existing?.date ?? '')
  const { busy, error, setError, run } = useSubmit(onClose)
  const ask = useConfirm()

  function submit(e: FormEvent) {
    e.preventDefault()
    const weight = parseWeight(weightText)
    if (weight === null) return setError(WEIGHT_ERROR)
    if (!isDateKey(date)) return setError(DATE_ERROR)
    void run(() => saveExam({ subject_id: subjectId, title: title.trim() || 'Prüfung', weight, date }, existing?.id))
  }

  return (
    <Modal title={existing ? 'Prüfung bearbeiten' : 'Kommende Prüfung'} onClose={onClose} locked={busy}>
      <form className="space-y-3" onSubmit={submit}>
        <SubjectSelect value={subjectId} onChange={setSubjectId} />
        <label className="block">
          <span className="label">Titel (optional)</span>
          <input className="input" maxLength={200} placeholder="z. B. Test Kapitel 4" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="label">Datum</span>
            <input className="input px-2" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="block">
            <span className="label">Gewicht</span>
            <input className="input num" inputMode="decimal" required value={weightText} onChange={(e) => setWeightText(e.target.value)} />
          </label>
        </div>
        <p className="muted text-xs">Der Notenrechner zählt alle kommenden Prüfungen eines Fachs bis zum Ende des Halbjahrs mit (31. Januar bzw. 31. Juli).</p>
        {gone && <Notice kind="error">Diesen Eintrag gibt es nicht mehr (auf einem anderen Gerät gelöscht?). Schliesse das Fenster.</Notice>}
        {error && <Notice kind="error">{error}</Notice>}
        <div className="flex gap-2 pt-1">
          {existing && (
            <button
              type="button"
              className="btn-danger"
              disabled={busy || gone}
              onClick={async () => {
                if (await ask({ title: 'Prüfung löschen?', text: `„${existing.title}“ wird gelöscht.`, ok: 'Löschen', danger: true }))
                  void run(() => deleteExam(existing.id))
              }}
            >
              Löschen
            </button>
          )}
          <button className="btn-primary flex-1" disabled={busy || gone}>
            {busy ? 'Speichern …' : 'Speichern'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

// ---------------------------------------------------------------------
// Fächer verwalten
// ---------------------------------------------------------------------

export function SubjectsDialog({ onClose }: { onClose: () => void }) {
  const { subjects, grades, exams, saveSubject, deleteSubject } = useData()
  const [editing, setEditing] = useState<string | 'new' | null>(subjects.length === 0 ? 'new' : null)
  const [name, setName] = useState('')
  const [color, setColor] = useState(SUBJECT_COLORS[0])
  const { busy, error, setError, run } = useSubmit(() => setEditing(null))
  const ask = useConfirm()

  function startEdit(id: string | 'new') {
    const s = subjects.find((x) => x.id === id)
    setName(s?.name ?? '')
    // Neues Fach: die erste Farbe, die noch kein Fach hat
    setColor(s?.color ?? SUBJECT_COLORS.find((c) => !subjects.some((x) => x.color === c)) ?? SUBJECT_COLORS[0])
    setError(null)
    setEditing(id)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('Bitte einen Namen eingeben.')
    void run(() => saveSubject({ name: name.trim(), color }, editing === 'new' ? undefined : editing!))
  }

  async function remove(id: string) {
    const s = subjects.find((x) => x.id === id)!
    const g = grades.filter((x) => x.subject_id === id).length
    const p = exams.filter((x) => x.subject_id === id).length
    const what = [g && `${g} ${g === 1 ? 'Note' : 'Noten'}`, p && `${p} ${p === 1 ? 'Prüfung' : 'Prüfungen'}`].filter(Boolean).join(' und ')
    const ok = await ask({
      title: 'Fach löschen?',
      text: what ? `„${s.name}“ mit ${what} löschen? Das lässt sich nicht rückgängig machen.` : `„${s.name}“ löschen?`,
      ok: 'Löschen',
      danger: true,
    })
    if (ok) void run(() => deleteSubject(id))
  }

  const form = (
    <form className="sheet-2 space-y-3 p-3" onSubmit={submit}>
      <label className="block">
        <span className="label">Name</span>
        <input className="input" maxLength={60} placeholder="z. B. Mathematik" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <fieldset>
        <legend className="label">Farbe</legend>
        <div className="flex flex-wrap gap-2">
          {SUBJECT_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Farbe ${c}`}
              aria-pressed={color === c}
              className="h-9 w-9 rounded-full border-2 transition-transform aria-pressed:scale-110"
              style={{ background: c, borderColor: color === c ? 'var(--ink)' : 'transparent' }}
              onClick={() => setColor(c)}
            />
          ))}
          <label className="relative h-9 w-9 cursor-pointer overflow-hidden rounded-full border-2 border-dashed border-(--line)" title="Eigene Farbe">
            <span className="absolute inset-0 grid place-items-center text-lg font-bold">+</span>
            <input type="color" className="absolute inset-0 opacity-0" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Eigene Farbe" />
          </label>
        </div>
      </fieldset>
      {error && <Notice kind="error">{error}</Notice>}
      <div className="flex gap-2">
        {subjects.length > 0 && (
          <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>
            Abbrechen
          </button>
        )}
        <button className="btn-primary flex-1" disabled={busy}>
          {busy ? 'Speichern …' : 'Speichern'}
        </button>
      </div>
    </form>
  )

  return (
    <Modal title="Fächer" onClose={onClose} locked={busy}>
      <ul className="divide-y divide-(--line)">
        {subjects.map((s) =>
          editing === s.id ? (
            <li key={s.id} className="py-2">
              {form}
            </li>
          ) : (
            <li key={s.id} className="flex min-h-12 items-center gap-3 py-1.5">
              <Dot color={s.color} size={12} />
              <span className="min-w-0 flex-1 truncate font-semibold">{s.name}</span>
              <button className="btn px-3 text-sm" onClick={() => startEdit(s.id)} disabled={busy}>
                Bearbeiten
              </button>
              <button className="btn px-3 text-sm text-(--bad)" onClick={() => void remove(s.id)} disabled={busy} aria-label={`${s.name} löschen`}>
                Löschen
              </button>
            </li>
          ),
        )}
      </ul>
      {/* Fehler beim Löschen (beim Bearbeiten steht er im Formular) */}
      {error && editing === null && (
        <div className="mt-3">
          <Notice kind="error">{error}</Notice>
        </div>
      )}
      <div className="mt-3">
        {editing === 'new' ? (
          form
        ) : (
          <button className="btn-secondary w-full" onClick={() => startEdit('new')}>
            + Fach hinzufügen
          </button>
        )}
      </div>
    </Modal>
  )
}
