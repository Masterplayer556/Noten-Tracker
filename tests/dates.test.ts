import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, formatDate, formatShort, isDateKey, relativeDay } from '../src/lib/dates'

describe('dates', () => {
  it('addDays über Monats- und Jahreswechsel', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
  })
  it('daysBetween über die Zeitumstellung', () => {
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2)
  })
  it('Anzeige', () => {
    expect(formatDate('2026-12-11')).toBe('11.12.2026')
    expect(formatShort('2026-12-11')).toBe('11.12.')
  })
  it('relativeDay', () => {
    expect(relativeDay('2026-12-11', '2026-12-11')).toBe('heute')
    expect(relativeDay('2026-12-12', '2026-12-11')).toBe('morgen')
    expect(relativeDay('2026-12-16', '2026-12-11')).toBe('in 5 Tagen')
    expect(relativeDay('2026-12-09', '2026-12-11')).toBe('vor 2 Tagen')
  })
  it('isDateKey', () => {
    expect(isDateKey('2026-12-11')).toBe(true)
    expect(isDateKey('11.12.2026')).toBe(false)
    expect(isDateKey('')).toBe(false)
  })
})

describe('isDateKey: nur echte Daten zwischen 2000 und 2100 (B23)', () => {
  it('verwirft Tippfehler-Jahre und unmögliche Tage', () => {
    expect(isDateKey('0202-03-01')).toBe(false)
    expect(isDateKey('2026-02-31')).toBe(false)
    expect(isDateKey('2101-01-01')).toBe(false)
    expect(isDateKey('2028-02-29')).toBe(true)
  })
})
