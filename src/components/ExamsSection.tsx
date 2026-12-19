// Liste "Kommende Prüfungen": Fach, Datum, Gewicht. Vorbei → "Note eintragen" macht daraus eine Note.

import { formatShort, formatWeekday, relativeDay } from '../lib/dates'
import { isPast } from '../lib/exams'
import { formatGrade } from '../lib/grades'
import type { Exam, Subject } from '../types'
import { Dot } from './ui'

export function ExamsSection({
  exams,
  subjectById,
  today,
  onAdd,
  onOpen,
  onGrade,
}: {
  exams: Exam[]
  subjectById: Map<string, Subject>
  today: string
  onAdd: () => void
  onOpen: (id: string) => void
  onGrade: (id: string) => void
}) {
  const sorted = [...exams].sort((a, b) => a.date.localeCompare(b.date))
  return (
    <section className="sheet fade-in p-4 md:p-5" aria-label="Kommende Prüfungen">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold">
          <span className="marker">Kommende Prüfungen</span>
        </h2>
        <button className="btn-secondary px-3 text-sm" onClick={onAdd}>
          + Prüfung
        </button>
      </div>
      {sorted.length === 0 ? (
        <p className="muted mt-3 text-sm">
          Trag hier ein, welche Prüfungen noch kommen. Dann rechnet der Notenrechner aus, was du in jeder davon brauchst.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-(--line)">
          {sorted.map((e) => {
            const subject = subjectById.get(e.subject_id)
            const past = isPast(e, today)
            return (
              <li key={e.id} className="flex min-h-14 items-center gap-3 py-1.5">
                <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => onOpen(e.id)}>
                  <span className="num w-16 shrink-0 text-sm leading-tight">
                    <span className="muted block text-xs">{formatWeekday(e.date)}</span>
                    {formatShort(e.date)}
                  </span>
                  <Dot color={subject?.color ?? 'var(--muted)'} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{e.title}</span>
                    <span className="muted block truncate text-xs">
                      {subject?.name} · {relativeDay(e.date, today)}
                      {e.weight !== 1 && <span className="num"> · Gewicht {formatGrade(e.weight)}</span>}
                    </span>
                  </span>
                </button>
                {past && (
                  <button className="btn-primary min-h-9 px-3 text-sm pointer-coarse:min-h-11" onClick={() => onGrade(e.id)}>
                    Note eintragen
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
