// @vitest-environment jsdom
// Lesen ohne Internet (I15): Die zuletzt geladenen Daten erscheinen auch, wenn der Server nicht erreichbar ist.
import { afterEach, expect, it } from 'vitest'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import type { AllData, Backend } from '../src/data/backend'
import { DataProvider, useData } from '../src/data/DataProvider'
import { clearSnapshot, loadSnapshot } from '../src/lib/cache'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const DATA: AllData = {
  subjects: [{ id: 'm', name: 'Mathe', color: '#2f4bd8', created_at: '1' }],
  grades: [{ id: 'g1', subject_id: 'm', title: 'Test', date: '2026-12-01', grade: 5, weight: 1 }],
  exams: [],
  prefs: { targets: { m: 5 } },
}

const box: { current: ReturnType<typeof useData> | null } = { current: null }
function Grab() {
  const d = useData()
  useEffect(() => {
    box.current = d
  })
  return null
}

function backendWith(load: () => Promise<AllData>): Backend {
  const no = async () => {
    throw new Error('nicht gebraucht')
  }
  return { load, insert: no, update: no, remove: no, setPref: no, setTarget: no }
}

const mount = (backend: Backend) =>
  render(
    <DataProvider backend={backend} cacheKey="u1">
      <Grab />
    </DataProvider>,
  )

it('merkt sich die geladenen Daten und zeigt sie beim nächsten Start ohne Internet', async () => {
  mount(backendWith(async () => structuredClone(DATA)))
  await waitFor(() => expect(box.current?.loaded).toBe(true))
  expect(loadSnapshot('u1')?.data.grades).toHaveLength(1)
  cleanup()

  // Nächster Start: Server nicht erreichbar
  mount(backendWith(async () => Promise.reject(new TypeError('Failed to fetch'))))
  expect(box.current!.loaded).toBe(true) // sofort, ohne auf den Server zu warten
  expect(box.current!.grades.map((g) => g.title)).toEqual(['Test'])
  await waitFor(() => expect(box.current!.error).not.toBeNull())
  expect(box.current!.cachedAt).not.toBeNull()
  expect(box.current!.subjects.map((s) => s.name)).toEqual(['Mathe'])
})

it('ersetzt die Kopie durch frische Daten, sobald der Server antwortet', async () => {
  mount(backendWith(async () => structuredClone(DATA)))
  await waitFor(() => expect(box.current?.loaded).toBe(true))
  cleanup()
  const fresh = { ...structuredClone(DATA), grades: [] }
  mount(backendWith(async () => fresh))
  await waitFor(() => expect(box.current!.cachedAt).toBeNull())
  expect(box.current!.grades).toEqual([])
  expect(loadSnapshot('u1')?.data.grades).toEqual([])
})

it('ohne Kopie (z. B. nach dem Abmelden) bleibt es beim Ladefehler', async () => {
  clearSnapshot('u1')
  mount(backendWith(async () => Promise.reject(new TypeError('Failed to fetch'))))
  await waitFor(() => expect(box.current!.loading).toBe(false))
  expect(box.current!.loaded).toBe(false)
  await act(async () => {})
})
