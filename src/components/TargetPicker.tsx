import { formatGrade } from '../lib/grades'
import { TARGET_OPTIONS } from '../lib/targets'

/** Ziel wählen: sieht aus wie ein Chip, ist aber ein natives Auswahlfeld (gut bedienbar auf dem Handy) */
export function TargetPicker({ value, onChange, label = 'Notenziel' }: { value: number | undefined; onChange: (v: number | null) => void; label?: string }) {
  return (
    <label className={`chip relative cursor-pointer ${value ? 'border-(--accent) text-(--accent-text)' : ''}`}>
      <span aria-hidden>◎</span>
      {value ? `Ziel ${formatGrade(value)}` : 'Ziel setzen'}
      <select
        className="absolute inset-0 cursor-pointer opacity-0"
        aria-label={label}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">kein Ziel</option>
        {TARGET_OPTIONS.map((t) => (
          <option key={t} value={t}>
            Ziel {formatGrade(t)}
          </option>
        ))}
      </select>
    </label>
  )
}
