import { formatGrade } from '../lib/grades'
import { TARGET_OPTIONS } from '../lib/targets'

/** Ziel wählen: sieht aus wie ein Chip, ist aber ein natives Auswahlfeld (gut bedienbar auf dem Handy) */
export function TargetPicker({ value, onChange, label = 'Notenziel' }: { value: number | undefined; onChange: (v: number | null) => void; label?: string }) {
  return (
    <label className={`chip relative cursor-pointer focus-within:ring-2 focus-within:ring-(--accent) ${value ? 'border-(--accent) text-(--accent-text)' : ''}`}>
      <span aria-hidden>◎</span>
      {value ? `Ziel ${formatGrade(value)}` : 'Ziel setzen'}
      <select
        // text-base (16px): sonst zoomt das iPhone beim Antippen hinein (unsichtbar wegen opacity-0)
        className="absolute inset-0 cursor-pointer text-base opacity-0"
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
