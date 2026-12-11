// Kleine Bausteine: Note als Kästchen, Zeugnis-Stempel, Veränderung (▲/▼), Farbpunkt.

import type { CSSProperties, ReactNode } from 'react'
import { formatGrade, gradeTone } from '../lib/grades'

export const toneClass = (x: number) => `tone-${gradeTone(x)}`

/** Note als farbiges Kästchen */
export function GradeBadge({ value, className = '' }: { value: number; className?: string }) {
  return (
    <span className={`num inline-flex h-8 min-w-11 items-center justify-center rounded-md px-1.5 text-[15px] font-medium ${toneClass(value)} ${className}`}>
      {formatGrade(value)}
    </span>
  )
}

/** Zeugnisnote als Stempel (Rahmen in Notenfarbe, leicht schräg) */
export function ReportStamp({ value, size = 'md' }: { value: number; size?: 'md' | 'lg' }) {
  const tone = `var(--${gradeTone(value)})`
  return (
    <span
      className={`stamp ${size === 'lg' ? 'h-16 min-w-16 px-2 text-3xl' : 'h-12 min-w-12 px-1.5 text-xl'}`}
      style={{ color: tone, background: `var(--${gradeTone(value)}-bg)` }}
      title={`Zeugnisnote ${formatGrade(value)}`}
    >
      {formatGrade(value)}
      <span className="mt-0.5 font-sans text-[8px] font-extrabold tracking-[0.12em] uppercase">Zeugnis</span>
    </span>
  )
}

/** Veränderung des Schnitts: ▲ 0.25 bzw. ▼ 0.10 (nichts bei 0) */
export function Delta({ value }: { value: number | null }) {
  if (value === null || Math.abs(value) < 0.01) return null
  return (
    <span className={`num shrink-0 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${value > 0 ? 'tone-good' : 'tone-bad'}`}>
      {value > 0 ? '▲' : '▼'} {Math.abs(value).toFixed(2)}
    </span>
  )
}

/** Farbpunkt eines Fachs */
export function Dot({ color, size = 10 }: { color: string; size?: number }) {
  const style: CSSProperties = { width: size, height: size, background: color, boxShadow: `0 0 0 3px color-mix(in srgb, ${color} 20%, transparent)` }
  return <span aria-hidden className="inline-block shrink-0 rounded-full" style={style} />
}

/** Fehlermeldung oder Hinweis */
export function Notice({ kind, children }: { kind: 'error' | 'info'; children: ReactNode }) {
  return (
    <p role={kind === 'error' ? 'alert' : 'status'} className={`rounded-lg p-3 text-sm font-medium ${kind === 'error' ? 'tone-bad' : 'tone-good'}`}>
      {children}
    </p>
  )
}
