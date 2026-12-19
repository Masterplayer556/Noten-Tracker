// @vitest-environment jsdom
// Fach anlegen, noch bevor das erste Laden fertig ist: Die Seite bleibt danach nicht leer.
import { afterEach, expect, it } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { ConfirmProvider } from '../src/components/Confirm'
import { SubjectsDialog } from '../src/components/dialogs'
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

it('lädt nochmals, wenn während des ersten Ladens ein Fach angelegt wird', async () => {
  localStorage.setItem('noten-tracker-demo', JSON.stringify({ subjects: [], grades: [], exams: [], prefs: {} }))
  const inner = demoBackend()
  let release!: () => void
  const gate = new Promise<void>((r) => (release = r))
  let first = true
  const backend: Backend = {
    ...inner,
    load: async () => {
      if (first) {
        first = false
        await gate
      }
      return inner.load()
    },
  }
  render(
    <ConfirmProvider>
      <DataProvider backend={backend}>
        <Grab />
        <SubjectsDialog onClose={() => {}} />
      </DataProvider>
    </ConfirmProvider>,
  )
  await waitFor(() => expect(box.current?.loading).toBe(true))
  await userEvent.type(screen.getByPlaceholderText('z. B. Mathematik'), 'Deutsch')
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
  await waitFor(() => expect(box.current!.subjects).toHaveLength(1))
  await act(async () => release())
  await waitFor(() => expect(box.current!.loading).toBe(false))
  expect(box.current!.loaded).toBe(true)
  expect(box.current!.subjects.map((s) => s.name)).toEqual(['Deutsch'])
})
