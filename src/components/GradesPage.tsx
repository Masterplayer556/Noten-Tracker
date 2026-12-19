// Hauptseite: Semester-Auswahl, Gesamtschnitt, eine Karte pro Fach und die kommenden Prüfungen.

import { useMemo } from 'react'
import { useData } from '../data/DataProvider'
import { addDays, type DateKey } from '../lib/dates'
import { upcomingBySubject } from '../lib/exams'
import {
  ALL_SEMESTERS,
  groupBySubject,
  inSemester,
  overallAverage,
  pickSemester,
  semesterChoice,
  semesterLabel,
  semesterOf,
  semesterRange,
  weightedAverage,
} from '../lib/grades'
import { overallDelta, overallTrend } from '../lib/gradeStats'
import { OVERALL, asTargets } from '../lib/targets'
import type { DialogState } from './dialogs'
import { ExamsSection } from './ExamsSection'
import { OverallCard } from './OverallCard'
import { SubjectCard } from './SubjectCard'
import { Dot } from './ui'
import type { Exam } from '../types'
import { useToday } from './useToday'

export function GradesPage({ open }: { open: (d: DialogState) => void }) {
  const { subjects, subjectById, grades, exams, prefs, setPref, setTarget: saveTarget } = useData()
  const today = useToday() // erneuert sich um Mitternacht
  const current = semesterOf(today)
  const semester = pickSemester(prefs.semester, current.key)
  const targets = asTargets(prefs.targets)
  // Nur dieses eine Ziel speichern: Ein anderes Gerät überschreibt so nicht die übrigen Ziele
  const setTarget = (key: string, v: number | null) => void saveTarget(key, v)

  // Alle Semester mit Noten plus das aktuelle und das gewählte (auch wenn dort keine Noten mehr sind) – neueste zuerst
  const semesterOptions = useMemo(() => {
    const map = new Map([[current.key, current.label]])
    if (semester !== ALL_SEMESTERS) map.set(semester, semesterLabel(semester))
    for (const g of grades) {
      const s = semesterOf(g.date)
      map.set(s.key, s.label)
    }
    return [...map].sort((a, b) => b[0].localeCompare(a[0]))
  }, [grades, current.key, current.label, semester])

  const visible = inSemester(grades, semester)
  const bySubject = groupBySubject(visible)
  const withGrades = subjects.filter((s) => bySubject.has(s.id))
  const withoutGrades = subjects.filter((s) => !bySubject.has(s.id))
  const average = overallAverage(withGrades.flatMap((s) => bySubject.get(s.id)!))
  const averages = new Map(withGrades.map((s) => [s.id, weightedAverage(bySubject.get(s.id)!)!]))
  const trend = overallTrend(visible)
  const delta = overallDelta(visible, addDays(today, -30))

  // Planen (Ziele, Rechner, kommende Prüfungen) geht nur fürs laufende oder ein kommendes Semester.
  // "Alle Noten" plant mit dem aktuellen Semester; ein vergangenes Semester ist abgeschlossen.
  const planSemester = semester === ALL_SEMESTERS ? current.key : semester
  const [planStart, planEnd] = semesterRange(planSemester)
  const planning = planEnd >= today
  const upcoming = planning ? upcomingBySubject(exams, planStart > today ? planStart : today, planEnd) : new Map<string, Exam[]>()
  const planBySubject = semester === ALL_SEMESTERS ? groupBySubject(inSemester(grades, current.key)) : bySubject

  // Gemeinsame Zeitachse für alle Graphen: erste Note bis heute (höchstens Semesterende)
  const range = useMemo((): [DateKey, DateKey] | undefined => {
    if (!visible.length) return undefined
    const dates = visible.map((g) => g.date).sort()
    let end = dates[dates.length - 1] > today ? dates[dates.length - 1] : today
    if (semester !== ALL_SEMESTERS && end > semesterRange(semester)[1]) end = semesterRange(semester)[1]
    return [dates[0], end]
  }, [visible, today, semester])

  if (subjects.length === 0) {
    return (
      <div className="sheet mx-auto mt-6 max-w-md p-6 text-center">
        <p className="text-lg font-extrabold">
          <span className="marker">Willkommen!</span>
        </p>
        <p className="muted mt-2">Lege zuerst deine Fächer an, dann kannst du Noten eintragen.</p>
        <button className="btn-primary mt-4" onClick={() => open({ kind: 'subjects' })}>
          Fächer anlegen
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select
          className="input w-auto font-semibold"
          value={semester}
          aria-label="Schuljahr"
          onChange={(e) => void setPref('semester', semesterChoice(e.target.value, current.key))}
        >
          {semesterOptions.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
              {key === current.key ? ' (aktuell)' : ''}
            </option>
          ))}
          <option value={ALL_SEMESTERS}>Alle Noten</option>
        </select>
        {withoutGrades.length > 0 && withGrades.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-sm">
            <span className="muted">Noch ohne Noten:</span>
            {withoutGrades.map((s) => (
              <button key={s.id} className="chip" onClick={() => open({ kind: 'grade', subjectId: s.id })}>
                <Dot color={s.color} size={8} />
                {s.name} +
              </button>
            ))}
          </div>
        )}
      </div>

      {average && (
        <OverallCard
          average={average}
          subjects={withGrades}
          averages={averages}
          trend={trend}
          delta={delta}
          range={range}
          gradeCount={visible.length}
          target={targets[OVERALL]}
          onTarget={(v) => setTarget(OVERALL, v)}
          planning={planning && semester !== ALL_SEMESTERS}
        />
      )}

      {withGrades.length === 0 && (
        <div className="sheet p-6 text-center">
          <p className="muted">Noch keine Noten in diesem Zeitraum.</p>
          <button className="btn-primary mt-3" onClick={() => open({ kind: 'grade' })}>
            + Erste Note eintragen
          </button>
        </div>
      )}

      <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
        {withGrades.map((s, i) => (
          <SubjectCard
            key={s.id}
            subject={s}
            grades={bySubject.get(s.id)!}
            upcoming={upcoming.get(s.id) ?? []}
            planGrades={planning ? (planBySubject.get(s.id) ?? null) : null}
            planScope={semester === ALL_SEMESTERS ? current.label : undefined}
            planEnd={planEnd}
            range={range}
            index={i + 1}
            target={targets[s.id]}
            onTarget={(v) => setTarget(s.id, v)}
            onAddGrade={() => open({ kind: 'grade', subjectId: s.id })}
            onOpenGrade={(id) => open({ kind: 'grade', gradeId: id })}
          />
        ))}
      </ul>

      <ExamsSection
        exams={exams}
        subjectById={subjectById}
        today={today}
        onAdd={() => open({ kind: 'exam' })}
        onOpen={(id) => open({ kind: 'exam', examId: id })}
        onGrade={(id) => open({ kind: 'grade', examId: id })}
      />
    </div>
  )
}
