// Datumslogik. Ein Tag wird überall als Text "JJJJ-MM-TT" (ein "DateKey") weitergegeben:
// keine Zeitzonen-Überraschungen, Textvergleich = Datumsvergleich, genau das Format von Postgres "date".

export type DateKey = string

const pad = (n: number) => String(n).padStart(2, '0')

/** Date-Objekt (lokale Zeit) → "JJJJ-MM-TT" */
export function toDateKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** "JJJJ-MM-TT" → Date um 00:00 Uhr lokaler Zeit */
export function parseDateKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function todayKey(): DateKey {
  return toDateKey(new Date())
}

/** Gültiges Datum "JJJJ-MM-TT" zwischen 2000 und 2100 (kein 31. Februar, kein Tippfehler-Jahr wie 0202) */
export function isDateKey(value: string | undefined): value is DateKey {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const year = Number(value.slice(0, 4))
  return year >= 2000 && year <= 2100 && toDateKey(parseDateKey(value)) === value
}

export function addDays(key: DateKey, days: number): DateKey {
  const d = parseDateKey(key)
  d.setDate(d.getDate() + days)
  return toDateKey(d)
}

/** Ganze Tage von a bis b (b später → positiv). Über Mittag gerechnet, damit Sommer-/Winterzeit nicht stört. */
export function daysBetween(a: DateKey, b: DateKey): number {
  const ms = (k: DateKey) => {
    const [y, m, d] = k.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((ms(b) - ms(a)) / 86_400_000)
}

/** "2026-12-11" → "11.12.2026" */
export function formatDate(key: DateKey): string {
  const [y, m, d] = key.split('-')
  return `${d}.${m}.${y}`
}

/** "2026-12-11" → "11.12." */
export function formatShort(key: DateKey): string {
  return formatDate(key).slice(0, 6)
}

const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

/** "2026-12-11" → "Fr" */
export function formatWeekday(key: DateKey): string {
  return WEEKDAYS[parseDateKey(key).getDay()]
}

/** "heute", "morgen", "in 5 Tagen", "vor 2 Tagen" */
export function relativeDay(key: DateKey, today: DateKey): string {
  const n = daysBetween(today, key)
  if (n === 0) return 'heute'
  if (n === 1) return 'morgen'
  if (n === -1) return 'gestern'
  return n > 0 ? `in ${n} Tagen` : `vor ${-n} Tagen`
}
