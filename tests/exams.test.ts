import { describe, expect, it } from 'vitest'
import { isPast, totalWeight, upcomingBySubject, upcomingPhrase } from '../src/lib/exams'

const e = (id: string, date: string, subject_id = 'm', weight = 1) => ({ id, date, subject_id, weight })

describe('upcomingBySubject', () => {
  const exams = [
    e('spaet', '2026-12-20'),
    e('frueh', '2026-12-14'),
    e('vorbei', '2026-12-01'),
    e('naechstesSemester', '2027-02-10'),
    e('deutsch', '2026-12-15', 'd'),
  ]
  it('ab heute bis Semesterende, pro Fach nach Datum sortiert', () => {
    const map = upcomingBySubject(exams, '2026-12-11', '2027-01-31')
    expect(map.get('m')!.map((x) => x.id)).toEqual(['frueh', 'spaet'])
    expect(map.get('d')!.map((x) => x.id)).toEqual(['deutsch'])
    expect(map.size).toBe(2)
  })
  it('heute zählt noch als kommend', () => {
    expect(upcomingBySubject([e('heute', '2026-12-11')], '2026-12-11', '2027-01-31').get('m')).toHaveLength(1)
  })
})

describe('Hilfsfunktionen', () => {
  it('Summe der Gewichte', () => {
    expect(totalWeight([e('a', '2026-12-12', 'm', 2), e('b', '2026-12-13', 'm', 0.5)])).toBe(2.5)
  })
  it('vorbei erst ab dem Tag danach', () => {
    expect(isPast({ date: '2026-12-10' }, '2026-12-11')).toBe(true)
    expect(isPast({ date: '2026-12-11' }, '2026-12-11')).toBe(false)
  })
  it('Text', () => {
    expect(upcomingPhrase(1)).toBe('nächste Prüfung')
    expect(upcomingPhrase(0)).toBe('nächste Prüfung')
    expect(upcomingPhrase(2)).toBe('nächste 2 Prüfungen je')
  })
})
