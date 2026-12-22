// @vitest-environment jsdom
// Note aus einer Prüfung: Scheitert das Löschen der Prüfung, gibt ein späterer zweiter Versuch (auch aus
// einem neu geöffneten Fenster) keine doppelte Note.
import { afterEach, expect, it } from 'vitest'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import type { Backend } from '../src/data/backend'
import { DataProvider, useData } from '../src/data/DataProvider'
import { demoBackend } from '../src/data/demo'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const box: { current: ReturnType<typeof useData> | null } = { current: null }
function Grab() {
  const d = useData()
  useEffect(() => {
    box.current = d
  })
  return null
}

const input = { subject_id: 'm', title: 'Test Brüche', date: '2026-12-01', grade: 5, weight: 1 }

/** Eine Prüfung ohne Note; das erste Löschen der Prüfung scheitert */
async function setup() {
  localStorage.setItem(
    'noten-tracker-demo',
    JSON.stringify({
      subjects: [{ id: 'm', name: 'Mathe', color: '#2f4bd8', created_at: '1' }],
      grades: [],
      exams: [{ id: 'e1', subject_id: 'm', title: 'Test Brüche', date: '2026-12-01', weight: 1 }],
      prefs: {},
    }),
  )
  const inner = demoBackend()
  let failRemove = true
  const backend: Backend = {
    ...inner,
    remove: async (table, id) => {
      if (table === 'exams' && failRemove) {
        failRemove = false
        throw new Error('Netz weg')
      }
      return inner.remove(table, id)
    },
  }
  render(
    <DataProvider backend={backend}>
      <Grab />
    </DataProvider>,
  )
  await waitFor(() => expect(box.current?.loaded).toBe(true))
  return inner
}

it('legt die Note beim zweiten Versuch nicht doppelt an', async () => {
  const inner = await setup()
  // Erstes Fenster: Note gespeichert, Prüfung löschen scheitert
  await act(async () => {
    await expect(box.current!.examToGrade('e1', input, undefined, () => {})).rejects.toThrow('Netz weg')
  })
  // Neues Fenster (weiss nichts vom ersten Versuch)
  await act(() => box.current!.examToGrade('e1', { ...input, grade: 5.5 }, undefined, () => {}))
  const data = await inner.load()
  expect(data.grades.map((g) => g.grade)).toEqual([5.5])
  expect(data.exams).toEqual([])
})

it('legt die Note neu an, wenn sie seit dem ersten Versuch gelöscht wurde', async () => {
  const inner = await setup()
  await act(async () => {
    await expect(box.current!.examToGrade('e1', input, undefined, () => {})).rejects.toThrow('Netz weg')
  })
  await act(() => box.current!.deleteGrade(box.current!.grades[0].id))
  await act(() => box.current!.examToGrade('e1', { ...input, grade: 4.5 }, undefined, () => {}))
  const data = await inner.load()
  expect(data.grades.map((g) => g.grade)).toEqual([4.5])
  expect(data.exams).toEqual([])
  expect(box.current!.grades.map((g) => g.grade)).toEqual([4.5])
})
