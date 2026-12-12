import { describe, expect, it } from 'vitest'
import { demoBackend, demoSeed, isDemoData } from '../src/data/demo'
import { inSemester, semesterOf } from '../src/lib/grades'

describe('demoSeed', () => {
  it('Noten liegen vor heute, die meisten im aktuellen Semester', () => {
    const today = '2026-12-11'
    const { grades } = demoSeed(today)
    expect(grades.every((g) => g.date < today)).toBe(true)
    expect(inSemester(grades, semesterOf(today).key).length).toBeGreaterThanOrEqual(10)
  })
  it('auch kurz nach Semesterbeginn hat das aktuelle Semester Noten, keine in der Zukunft (B22)', () => {
    for (const today of ['2027-02-01', '2027-02-03', '2026-08-01', '2026-08-05']) {
      const { grades } = demoSeed(today)
      expect(grades.every((g) => g.date <= today)).toBe(true)
      expect(inSemester(grades, semesterOf(today).key).length).toBeGreaterThanOrEqual(10)
    }
  })
  it('eine Prüfung ist vorbei (→ Note eintragen), die anderen kommen noch', () => {
    const today = '2026-12-11'
    const { exams } = demoSeed(today)
    expect(exams.filter((e) => e.date < today)).toHaveLength(1)
    expect(exams.filter((e) => e.date > today).length).toBeGreaterThanOrEqual(3)
  })
  it('alle Noten und Prüfungen gehören zu einem Fach', () => {
    const { subjects, grades, exams } = demoSeed('2026-12-11')
    const ids = new Set(subjects.map((s) => s.id))
    expect([...grades, ...exams].every((x) => ids.has(x.subject_id))).toBe(true)
  })
})

describe('demoBackend', () => {
  it('anlegen, ändern, löschen', async () => {
    const b = demoBackend()
    const s = await b.insert('subjects', { name: 'Chemie', color: '#123456' })
    const g = await b.insert('grades', { subject_id: s.id, title: 'Test', date: '2026-12-01', grade: 5, weight: 1 })
    await b.update('grades', g.id, { subject_id: s.id, title: 'Test', date: '2026-12-01', grade: 5.5, weight: 1 })
    let data = await b.load()
    expect(data.grades.find((x) => x.id === g.id)!.grade).toBe(5.5)
    await b.remove('grades', g.id)
    data = await b.load()
    expect(data.grades.some((x) => x.id === g.id)).toBe(false)
  })
  it('Fach löschen nimmt Noten und Prüfungen mit', async () => {
    const b = demoBackend()
    await b.remove('subjects', 'mathe')
    const data = await b.load()
    expect(data.grades.some((g) => g.subject_id === 'mathe')).toBe(false)
    expect(data.exams.some((e) => e.subject_id === 'mathe')).toBe(false)
    expect(data.subjects.some((s) => s.id === 'mathe')).toBe(false)
  })
})

describe('isDemoData (gespeicherter Demo-Stand)', () => {
  it('nimmt gültige Daten an', () => {
    expect(isDemoData(demoSeed('2026-12-11'))).toBe(true)
  })
  it('verwirft alte oder kaputte Stände (B7)', () => {
    const { subjects, grades, prefs } = demoSeed('2026-12-11')
    expect(isDemoData({ subjects, grades, prefs })).toBe(false) // ohne exams
    expect(isDemoData(null)).toBe(false)
    expect(isDemoData({ subjects: [{}], grades: [], exams: [], prefs: {} })).toBe(false)
  })
})
