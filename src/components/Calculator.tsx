// Notenrechner für ein Fach: "Welche Note brauche ich?" – auch für alle kommenden Prüfungen – und "Was wäre, wenn …"

import { useState } from 'react'
import { formatShort, type DateKey } from '../lib/dates'
import { totalWeight } from '../lib/exams'
import { aboveMax, atOrBelowMin, ceil2, formatGrade, parseNumber, requiredGrade, type Weighted } from '../lib/grades'
import { reportThreshold, whatIf } from '../lib/targets'
import type { Exam } from '../types'
import { toneClass } from './ui'

export function Calculator({
  grades,
  initialTarget,
  upcoming,
  until,
  scope,
}: {
  grades: Weighted[]
  initialTarget?: number
  upcoming: Exam[]
  /** Bis wann die kommenden Prüfungen zählen (Ende des Halbjahrs) */
  until?: DateKey
  /** Bei "Alle Noten": Semester, mit dessen Noten gerechnet wird */
  scope?: string
}) {
  const [targetText, setTargetText] = useState(formatGrade(initialTarget ?? 4.5))
  const [weightText, setWeightText] = useState(formatGrade(upcoming[0]?.weight ?? 1))
  const [forReport, setForReport] = useState(true)
  const [guessText, setGuessText] = useState('')

  const target = parseNumber(targetText)
  const weight = parseNumber(weightText)
  const valid = target >= 1 && target <= 6 && weight > 0
  // Im Zeugnis gibt es nur halbe Noten: Ziel 4.2 heisst also mindestens eine 4.5
  const reportTarget = Math.ceil(target * 2 - 1e-9) / 2
  // Für die Zeugnisnote reicht ein Schnitt, der aufgerundet wird: 5 im Zeugnis ab Schnitt 4.75
  const effective = forReport ? reportThreshold(reportTarget) : target
  const needed = valid ? requiredGrade(grades, effective, weight) : NaN
  const goal = forReport ? `für eine ${formatGrade(reportTarget)} im Zeugnis` : `für einen Schnitt von ${formatGrade(target)}`

  // Alle kommenden Prüfungen zusammen (mit ihren Gewichten): Welche Note braucht es in jeder davon?
  const upcomingWeight = totalWeight(upcoming)
  const neededAll = valid && upcoming.length > 1 ? requiredGrade(grades, effective, upcomingWeight) : NaN

  const guess = parseNumber(guessText)
  const guessValid = guess >= 1 && guess <= 6 && weight > 0
  const after = guessValid ? whatIf(grades, guess, weight) : null

  return (
    <div className="sheet-2 mt-3 space-y-4 p-4">
      {scope && <p className="muted text-xs font-semibold">Rechnet mit den Noten von {scope}.</p>}
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="label">Ziel</span>
          <input className="input num w-20" inputMode="decimal" value={targetText} onChange={(e) => setTargetText(e.target.value)} />
        </label>
        <label className="text-sm">
          <span className="label">Gewicht nächste</span>
          <input className="input num w-20" inputMode="decimal" value={weightText} onChange={(e) => setWeightText(e.target.value)} />
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className="h-5 w-5 accent-(--accent)" checked={forReport} onChange={(e) => setForReport(e.target.checked)} />
          als Zeugnisnote
        </label>
      </div>

      <div className="text-[15px]">
        {!valid && <span className="muted">Ziel zwischen 1 und 6 und Gewicht grösser als 0 eingeben.</span>}
        {valid && aboveMax(needed) && <>Mit einer Prüfung nicht erreichbar (bräuchte {formatGrade(ceil2(needed))}).</>}
        {valid && atOrBelowMin(needed) && <>Schon sicher – jede Note reicht.</>}
        {valid && !aboveMax(needed) && !atOrBelowMin(needed) && (
          <div className="flex items-center gap-4">
            <span className="num ink-accent text-5xl">{formatGrade(ceil2(needed))}</span>
            <span className="font-semibold">brauchst du mindestens in der nächsten Prüfung {goal}.</span>
          </div>
        )}
      </div>

      {upcoming.length > 0 && (
        <div className="border-t border-(--line) pt-3 text-[15px]">
          <div className="font-bold">
            Noch {upcoming.length} {upcoming.length === 1 ? 'Prüfung' : 'Prüfungen'}
            {until ? ` bis ${formatShort(until)}` : ''}
          </div>
          <ul className="muted mt-1 text-sm">
            {upcoming.map((e) => (
              <li key={e.id}>
                <span className="num">{formatShort(e.date)}</span> · {e.title}
                {e.weight !== 1 && <span className="num"> · {formatGrade(e.weight)}×</span>}
              </li>
            ))}
          </ul>
          {valid && upcoming.length > 1 && (
            <p className="mt-2 font-semibold">
              {aboveMax(neededAll) ? (
                `Auch mit allen ${upcoming.length} Prüfungen nicht erreichbar (bräuchte je ${formatGrade(ceil2(neededAll))}).`
              ) : atOrBelowMin(neededAll) ? (
                `Mit den ${upcoming.length} Prüfungen schon sicher – jede Note reicht.`
              ) : (
                <>
                  Noch {upcoming.length} Prüfungen → je mindestens <span className="num ink-accent text-lg">{formatGrade(ceil2(neededAll))}</span> {goal}.
                </>
              )}
            </p>
          )}
        </div>
      )}

      <div className="border-t border-(--line) pt-3 text-[15px]">
        <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          Was wäre, wenn ich als Nächstes eine
          <input
            className="input num w-20"
            inputMode="decimal"
            placeholder="5"
            aria-label="Erwartete Note"
            value={guessText}
            onChange={(e) => setGuessText(e.target.value)}
          />
          schreibe?
        </label>
        {after && (
          <p className="mt-2">
            Neuer Schnitt <strong className="num">{after.average.toFixed(2)}</strong> → Zeugnis{' '}
            <span className={`num rounded-md px-2 py-0.5 ${toneClass(after.report)}`}>{formatGrade(after.report)}</span>
          </p>
        )}
        {guessText.trim() !== '' && !guessValid && <p className="muted mt-2 text-sm">Note zwischen 1 und 6 eingeben.</p>}
      </div>
    </div>
  )
}
