import { expect, it } from 'vitest'
import { chartLabel } from '../src/components/SubjectCard'

it('beschreibt den Verlauf für VoiceOver (B42)', () => {
  expect(chartLabel('Mathe', [{ value: 4.5 }, { value: 5.125 }])).toBe('Notenverlauf Mathe: Schnitt von 4.50 auf 5.13')
  expect(chartLabel('Mathe', [{ value: 5 }])).toBe('Notenverlauf Mathe: Schnitt 5.00')
  expect(chartLabel('Mathe', [])).toBe('Notenverlauf Mathe: noch keine Noten')
})
