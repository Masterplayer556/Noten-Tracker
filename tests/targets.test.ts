import { describe, expect, it } from 'vitest'
import { asTargets, closestToNextStep, missingHalfSteps, reportThreshold, targetStatus, whatIf, withTarget } from '../src/lib/targets'

describe('targetStatus', () => {
  it('Ziel erreicht, wenn die Zeugnisnote reicht (4.8 → 5)', () => {
    // Ziel bleibt aktiv: (4.8 + x) / 2 = 4.75 → x = 4.7 zum Halten
    expect(targetStatus([{ grade: 4.8, weight: 1 }], 5)).toEqual({ state: 'reached', keep: 4.7 })
  })
  it('Ziel hält auch mit einer 1', () => {
    expect(targetStatus([{ grade: 6, weight: 3 }], 4)).toEqual({ state: 'reached', keep: null })
  })
  it('nötige Note für die nächste Prüfung (mit Ziel − 0.25 gerechnet)', () => {
    // Schnitt 4.5 bei 2 Noten; für 5 im Zeugnis reicht Schnitt 4.75 → (9 + x) / 3 = 4.75 → x = 5.25
    expect(targetStatus([{ grade: 4, weight: 1 }, { grade: 5, weight: 1 }], 5)).toEqual({ state: 'needs', grade: 5.25 })
  })
  it('nicht erreichbar mit einer Prüfung', () => {
    expect(targetStatus([{ grade: 3, weight: 2 }], 6)).toEqual({ state: 'out-of-reach' })
  })
})

describe('targetStatus mit kommenden Prüfungen (Summe der Gewichte)', () => {
  it('zwei Prüfungen mit Gewicht 1: nötige Note für jede', () => {
    // (4 + 5 + 2x) / 4 = 4.75 → x = 5
    expect(targetStatus([{ grade: 4, weight: 1 }, { grade: 5, weight: 1 }], 5, 2)).toEqual({ state: 'needs', grade: 5 })
  })
  it('Gewichte zählen: eine doppelte + eine normale Prüfung = Gewicht 3', () => {
    // (6 + 3x) / 5 = 4.75 → x = 5.92
    expect(targetStatus([{ grade: 3, weight: 2 }], 5, 3)).toEqual({ state: 'needs', grade: 5.92 })
  })
  it('mit mehr Prüfungen wird ein Ziel erreichbar', () => {
    expect(targetStatus([{ grade: 3, weight: 2 }], 5, 1)).toEqual({ state: 'out-of-reach' })
  })
  it('Gewicht 0 zählt wie eine nächste Prüfung', () => {
    expect(targetStatus([{ grade: 4, weight: 1 }], 5, 0)).toEqual(targetStatus([{ grade: 4, weight: 1 }], 5, 1))
  })
})

describe('reportThreshold', () => {
  it('5 im Zeugnis ab Schnitt 4.75', () => {
    expect(reportThreshold(5)).toBe(4.75)
  })
})

describe('whatIf', () => {
  it('neuer Schnitt und Zeugnisnote', () => {
    expect(whatIf([{ grade: 4, weight: 1 }, { grade: 4.5, weight: 1 }], 5, 1)).toEqual({ average: 4.5, report: 4.5 })
  })
  it('mit Gewicht', () => {
    // (4 + 6·2) / 3 = 5.33 → 5.5
    const r = whatIf([{ grade: 4, weight: 1 }], 6, 2)
    expect(r.average).toBeCloseTo(5.333, 2)
    expect(r.report).toBe(5.5)
  })
})

describe('Gesamtschnitt-Ziel: fehlende halbe Noten', () => {
  it('Ziel erreicht → 0', () => {
    expect(missingHalfSteps([5, 5, 5.5], 5)).toBe(0)
  })
  it('genau eine halbe Note fehlt', () => {
    // 3 Fächer, Ziel 5 → Summe 15 nötig, jetzt 14.5
    expect(missingHalfSteps([4.5, 5, 5], 5)).toBe(1)
  })
  it('aufrunden: 0.6 fehlen → 2 halbe Noten', () => {
    // 5 Fächer, Ziel 4.8 → Summe 24 nötig, jetzt 23.4
    expect(missingHalfSteps([4.5, 4.5, 4.5, 5, 4.9], 4.8)).toBe(2)
  })
  it('ohne Fächer → 0', () => {
    expect(missingHalfSteps([], 5)).toBe(0)
  })
})

describe('closestToNextStep', () => {
  it('sortiert nach Abstand zur nächsten halben Note, ohne Fächer mit 6', () => {
    const r = closestToNextStep([
      { id: 'mathe', average: 4.68 }, // Zeugnis 4.5 → 5 ab 4.75: fehlen 0.07
      { id: 'deutsch', average: 4.3 }, // Zeugnis 4.5 → 5 ab 4.75: fehlen 0.45
      { id: 'sport', average: 5.9 }, // Zeugnis 6 → fällt weg
      { id: 'franz', average: 4.2 }, // Zeugnis 4 → 4.5 ab 4.25: fehlen 0.05
    ])
    expect(r.map((x) => x.id)).toEqual(['franz', 'mathe', 'deutsch'])
    expect(r[0].gap).toBeCloseTo(0.05)
    expect(r[1].next).toBe(5)
  })
})

describe('gespeicherte Ziele', () => {
  it('ungültige Werte werden ignoriert', () => {
    expect(asTargets({ a: 5, b: 'x', c: 9 })).toEqual({ a: 5 })
    expect(asTargets(null)).toEqual({})
    expect(asTargets([1])).toEqual({})
  })
  it('setzen und entfernen', () => {
    expect(withTarget({ a: 5 }, 'b', 4.5)).toEqual({ a: 5, b: 4.5 })
    expect(withTarget({ a: 5 }, 'a', null)).toEqual({})
  })
})

describe('Rundungsfehler an den Grenzen 1 und 6', () => {
  it('"erreichbar", wenn genau eine 6 reicht (6.000000000000007 statt 6)', () => {
    const grades = [
      { grade: 5, weight: 2 },
      { grade: 3.2, weight: 2 },
      { grade: 5.8, weight: 0.5 },
      { grade: 3.2, weight: 1 },
    ]
    expect(targetStatus(grades, 4.5, 0.5)).toEqual({ state: 'needs', grade: 6 })
  })
})
