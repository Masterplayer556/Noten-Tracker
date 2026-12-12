// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Calculator } from '../src/components/Calculator'
import type { Exam } from '../src/types'

afterEach(cleanup)

const exam = (id: string, date: string, weight = 1): Exam => ({ id, subject_id: 'm', title: `Test ${id}`, date, weight })

const renderCalc = (upcoming: Exam[] = []) =>
  render(<Calculator grades={[{ grade: 4, weight: 1 }, { grade: 5, weight: 1 }]} initialTarget={5} upcoming={upcoming} until="2027-01-31" />)

describe('Notenrechner (Oberfläche)', () => {
  it('zeigt die nötige Note für die nächste Prüfung', () => {
    renderCalc()
    // Schnitt 4.5; für 5 im Zeugnis Schnitt 4.75 → (9 + x) / 3 = 4.75 → x = 5.25
    expect(screen.getByText('5.25')).toBeTruthy()
    expect(screen.getByText(/für eine 5 im Zeugnis/)).toBeTruthy()
  })

  it('rechnet mit allen kommenden Prüfungen', () => {
    renderCalc([exam('a', '2026-12-14'), exam('b', '2026-12-20')])
    expect(screen.getByText(/Noch 2 Prüfungen bis 31.01./)).toBeTruthy()
    // (9 + 2x) / 4 = 4.75 → x = 5
    expect(screen.getByText(/Noch 2 Prüfungen → je mindestens/).textContent).toContain('5')
  })

  it('kommende Prüfungen zählen mit ihrem Gewicht', () => {
    renderCalc([exam('a', '2026-12-14', 2), exam('b', '2026-12-20')])
    // (9 + 3x) / 5 = 4.75 → x = 4.92
    expect(screen.getByText(/je mindestens/).textContent).toContain('4.92')
  })

  it('Was wäre, wenn: neue Zeugnisnote', async () => {
    renderCalc()
    await userEvent.type(screen.getByLabelText('Erwartete Note'), '6')
    // (4 + 5 + 6) / 3 = 5 → Zeugnis 5
    expect(screen.getByText(/Neuer Schnitt/).textContent).toMatch(/5\.00.*Zeugnis\s*5/)
  })

  it('ungültige Eingabe → Hinweis statt Ergebnis', async () => {
    renderCalc()
    const target = screen.getByDisplayValue('5')
    await userEvent.clear(target)
    await userEvent.type(target, '9')
    expect(screen.getByText(/Ziel zwischen 1 und 6/)).toBeTruthy()
  })
})

describe('Notenrechner: Ziel, das keine halbe Note ist (B19)', () => {
  it('Ziel 4.2 als Zeugnisnote heisst: mindestens eine 4.5 im Zeugnis', async () => {
    render(<Calculator grades={[{ grade: 4, weight: 1 }, { grade: 4, weight: 1 }]} initialTarget={4.2} upcoming={[]} />)
    // 4.5 im Zeugnis ab Schnitt 4.25 → (8 + x) / 3 = 4.25 → x = 4.75
    expect(screen.getByText('4.75')).toBeTruthy()
    expect(screen.getByText(/für eine 4.5 im Zeugnis/)).toBeTruthy()
  })
})
