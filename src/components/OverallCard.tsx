// Gesamtschnitt: grosse Zahl, Ziel mit "wie viele halbe Noten fehlen noch?", Verlauf und alle Zeugnisnoten.

import type { DateKey } from '../lib/dates'
import { formatGrade, type OverallAverage } from '../lib/grades'
import type { TrendPoint } from '../lib/gradeStats'
import { closestToNextStep, missingHalfSteps } from '../lib/targets'
import type { Subject } from '../types'
import { GradeChart } from './GradeChart'
import { TargetPicker } from './TargetPicker'
import { Delta, Dot, toneClass } from './ui'

export function OverallCard({
  average,
  subjects,
  averages,
  trend,
  delta,
  range,
  gradeCount,
  target,
  onTarget,
  planning,
}: {
  average: OverallAverage
  subjects: Subject[] // Fächer mit Noten, in Anzeige-Reihenfolge
  averages: Map<string, number> // ungerundeter Schnitt pro Fach
  trend: TrendPoint[]
  delta: number | null
  range: [DateKey, DateKey] | undefined
  gradeCount: number
  target: number | undefined
  onTarget: (v: number | null) => void
  /** false = abgeschlossenes Semester oder "Alle Noten": keine Hinweise, was noch fehlt */
  planning: boolean
}) {
  const reports = subjects.map((s) => average.reports.get(s.id)!)
  const insufficient = reports.filter((x) => x < 4).length
  const missing = target ? missingHalfSteps(reports, target) : 0
  const showMissing = planning && missing > 0
  // Vorschläge: Fächer, die am nächsten an der nächsten halben Note sind
  const hints = showMissing ? closestToNextStep(subjects.map((s) => ({ id: s.id, average: averages.get(s.id)! }))).slice(0, Math.min(3, missing + 1)) : []
  const subjectName = (id: string) => subjects.find((s) => s.id === id)?.name ?? ''

  return (
    <section className="sheet margin-rule fade-in overflow-hidden py-5 pr-5 pl-10 md:py-6 md:pr-6 md:pl-12" aria-label="Gesamtschnitt">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] lg:items-start">
        <div>
          <h2 className="text-sm font-extrabold tracking-[0.08em] uppercase">
            <span className="marker">Gesamtschnitt</span>
          </h2>
          <div className="mt-1 flex items-end gap-3">
            <span className="num ink-accent text-[76px] leading-none md:text-[88px]">{average.overall.toFixed(2)}</span>
            <span className="pb-2">
              <Delta value={delta} />
            </span>
          </div>
          <div className="muted mt-2 text-sm font-semibold">
            Ø der Zeugnisnoten · ungerundet <span className="num">{average.raw.toFixed(2)}</span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <TargetPicker value={target} onChange={onTarget} label="Ziel für den Gesamtschnitt" />
            {target !== undefined &&
              (missing === 0 ? (
                <>
                  <span className="tone-good rounded-full px-2.5 py-1 text-xs font-bold">Ziel erreicht</span>
                  <span className="text-sm font-semibold">
                    Puffer <span className="num">{(average.overall - target).toFixed(2)}</span>
                  </span>
                </>
              ) : (
                <span className="text-sm font-semibold">
                  noch <span className="num">{(target - average.overall).toFixed(2)}</span> bis zum Ziel
                </span>
              ))}
          </div>
          {showMissing && (
            <div className="sheet-2 mt-3 p-3 text-sm">
              <p className="font-bold">
                Es {missing === 1 ? 'fehlt' : 'fehlen'} noch <span className="ink-accent">{missing} halbe {missing === 1 ? 'Note' : 'Noten'}</span> in den Zeugnisnoten.
              </p>
              {hints.length > 0 && (
                <ul className="muted mt-1 space-y-0.5">
                  {hints.map((h) => (
                    <li key={h.id}>
                      {subjectName(h.id)}: <span className="num">{averages.get(h.id)!.toFixed(2)}</span> → für eine{' '}
                      <span className="num">{formatGrade(h.next)}</span> fehlen <span className="num">{h.gap.toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="mt-4 flex gap-2">
            {[
              { n: subjects.length, label: 'Fächer' },
              { n: gradeCount, label: 'Noten' },
              { n: insufficient, label: 'unter 4' },
            ].map((s) => (
              <div key={s.label} className="sheet-2 flex-1 px-3 py-2">
                <div className={`num text-2xl ${s.label === 'unter 4' && s.n > 0 ? 'text-(--bad)' : ''}`}>{s.n}</div>
                <div className="muted text-xs font-semibold">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        <div>
          {trend.length > 1 ? (
            <GradeChart
              line={trend}
              color="var(--accent)"
              height={210}
              range={range}
              label="Verlauf des Gesamtschnitts"
              target={target ? { value: target, label: `Ziel ${formatGrade(target)}` } : null}
            />
          ) : (
            <p className="muted text-sm font-semibold">Der Verlauf erscheint ab der zweiten Note.</p>
          )}
        </div>
      </div>

      {/* Zeugnisnoten aller Fächer */}
      <div className="mt-5 flex flex-wrap gap-2">
        {subjects.map((s, i) => (
          <span key={s.id} className="chip gap-2 py-1 pr-1 pl-2.5">
            <Dot color={s.color} size={8} />
            {s.name}
            <span className={`num rounded-full px-2 py-0.5 ${toneClass(reports[i])}`}>{formatGrade(reports[i])}</span>
          </span>
        ))}
      </div>
    </section>
  )
}
