// Karte eines Fachs: Schnitt, Zeugnisnote, Ziel, Graph, Notenliste und Notenrechner.

import { useState, type CSSProperties } from 'react'
import { formatDate, formatShort, type DateKey } from '../lib/dates'
import { totalWeight, upcomingPhrase } from '../lib/exams'
import { formatGrade, roundToHalf, weightedAverage } from '../lib/grades'
import { runningAverage } from '../lib/gradeStats'
import { reportThreshold, targetStatus } from '../lib/targets'
import type { Exam, Grade, Subject } from '../types'
import { Calculator } from './Calculator'
import { GradeChart, type ChartDot } from './GradeChart'
import { TargetPicker } from './TargetPicker'
import { Delta, Dot, GradeBadge, ReportStamp } from './ui'

export function SubjectCard({
  subject,
  grades,
  upcoming,
  planGrades,
  planScope,
  planEnd,
  range,
  index,
  target,
  onTarget,
  onAddGrade,
  onOpenGrade,
}: {
  subject: Subject
  grades: Grade[]
  upcoming: Exam[]
  /** Noten, mit denen Ziel und Rechner rechnen (null = abgeschlossenes Semester: nichts mehr zu planen) */
  planGrades: Grade[] | null
  /** Bei "Alle Noten": für welches Semester Ziel und Rechner gelten */
  planScope?: string
  /** Ende des Halbjahrs, bis zu dem die kommenden Prüfungen zählen */
  planEnd?: DateKey
  range: [DateKey, DateKey] | undefined
  index: number
  target: number | undefined
  onTarget: (v: number | null) => void
  onAddGrade: () => void
  onOpenGrade: (id: string) => void
}) {
  const [showCalc, setShowCalc] = useState(false)
  const [showList, setShowList] = useState(false)
  const avg = weightedAverage(grades)!
  const sorted = [...grades].sort((a, b) => b.date.localeCompare(a.date))
  const line = runningAverage(grades)
  const dots: ChartDot[] = grades.map((g) => ({
    id: g.id,
    date: g.date,
    value: g.grade,
    weight: g.weight,
    label: `${g.title}: ${formatGrade(g.grade)} (${formatDate(g.date)})`,
  }))
  const delta = line.length > 1 ? line[line.length - 1].value - line[line.length - 2].value : null
  // Kommende Prüfungen zählen mit ihrem Gewicht; ohne geplante: eine normale Prüfung
  const status = target && planGrades ? targetStatus(planGrades, target, upcoming.length ? totalWeight(upcoming) : 1) : null
  const next = upcomingPhrase(upcoming.length)

  return (
    <li className="sheet fade-in flex min-w-0 flex-col p-4 md:p-5" style={{ '--i': index } as CSSProperties}>
      <div className="flex items-start gap-3">
        <span className="mt-1.5">
          <Dot color={subject.color} size={14} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg leading-tight font-extrabold">{subject.name}</h3>
          <div className="muted mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span>
              Schnitt <strong className="num text-(--ink)">{avg.toFixed(2)}</strong> · {grades.length} {grades.length === 1 ? 'Note' : 'Noten'}
            </span>
            <Delta value={delta} />
          </div>
        </div>
        <ReportStamp value={roundToHalf(avg)} />
      </div>

      <div className="mt-3 flex min-h-9 flex-wrap items-center gap-2">
        <TargetPicker value={target} onChange={onTarget} label={`Notenziel ${subject.name}`} />
        {status?.state === 'reached' && (
          <>
            <span className="tone-good rounded-full px-2.5 py-1 text-xs font-bold">Ziel erreicht</span>
            <span className="text-sm font-semibold">
              {status.keep === null ? (
                'hält auch mit einer 1'
              ) : (
                <>
                  halten: {next} <span className="num ink-accent">≥ {formatGrade(status.keep)}</span>
                </>
              )}
            </span>
          </>
        )}
        {status?.state === 'needs' && (
          <span className="text-sm font-semibold">
            {next} <span className="num ink-accent">≥ {formatGrade(status.grade)}</span>
          </span>
        )}
        {status?.state === 'out-of-reach' && (
          <span className="tone-bad rounded-full px-2.5 py-1 text-xs font-bold">
            {upcoming.length > 1 ? `mit ${upcoming.length} Prüfungen nicht erreichbar` : 'mit einer Prüfung nicht erreichbar'}
          </span>
        )}
      </div>

      <div className="-mx-1 mt-2">
        <GradeChart
          line={line}
          dots={dots}
          color={subject.color}
          height={150}
          range={range}
          label={chartLabel(subject.name, line)}
          onDot={onOpenGrade}
          // Für die Zeugnisnote reicht ein Schnitt 0.25 darunter (wird aufgerundet)
          target={target ? { value: reportThreshold(target), label: `Ziel ${formatGrade(target)}` } : null}
        />
      </div>

      {upcoming.length > 0 && (
        <p className="muted mt-1 px-1 text-xs font-semibold">
          Nächste Prüfung: <span className="num">{formatShort(upcoming[0].date)}</span> · {upcoming[0].title}
          {upcoming.length > 1 && ` (+${upcoming.length - 1})`}
        </p>
      )}

      <div className={`mt-3 grid gap-2 ${planGrades ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {/* aria-label mit Fachname: VoiceOver las sonst nur «+ Note, Liste, Rechner» – bei jedem Fach gleich */}
        <button className="btn-secondary px-2 text-sm" aria-label={`Note eintragen in ${subject.name}`} onClick={onAddGrade}>
          + Note
        </button>
        <button className="btn-secondary px-2 text-sm" aria-label={`Noten ${subject.name}`} aria-expanded={showList} onClick={() => setShowList(!showList)}>
          Liste
        </button>
        {planGrades && (
          <button
            className="btn-secondary px-2 text-sm"
            aria-label={`Notenrechner ${subject.name}`}
            aria-expanded={showCalc}
            onClick={() => setShowCalc(!showCalc)}
          >
            Rechner
          </button>
        )}
      </div>

      {showList && (
        <ul className="mt-3 divide-y divide-(--line)">
          {sorted.map((g) => (
            <li key={g.id}>
              <button className="flex min-h-11 w-full items-center gap-3 py-1 text-left" onClick={() => onOpenGrade(g.id)}>
                <span className="num muted w-14 shrink-0 text-sm">{formatShort(g.date)}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{g.title}</span>
                {g.weight !== 1 && <span className="num muted text-xs">{formatGrade(g.weight)}×</span>}
                <GradeBadge value={g.grade} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {/* key: Neues Ziel im Chip → Rechner startet mit diesem Ziel */}
      {showCalc && planGrades && <Calculator key={target ?? 'kein Ziel'} grades={planGrades} initialTarget={target} upcoming={upcoming} until={planEnd} scope={planScope} />}
    </li>
  )
}

/** Was VoiceOver beim Graphen vorliest: nicht nur «Notenverlauf», sondern wie sich der Schnitt entwickelt hat */
export function chartLabel(name: string, line: { value: number }[]): string {
  if (line.length === 0) return `Notenverlauf ${name}: noch keine Noten`
  const last = line[line.length - 1].value.toFixed(2)
  if (line.length === 1) return `Notenverlauf ${name}: Schnitt ${last}`
  return `Notenverlauf ${name}: Schnitt von ${line[0].value.toFixed(2)} auf ${last}`
}
