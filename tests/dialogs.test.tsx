// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { ConfirmProvider } from '../src/components/Confirm'
import { GradeDialog, parseWeight, SubjectsDialog } from '../src/components/dialogs'
import type { AllData, Backend } from '../src/data/backend'
import { DataProvider, useData } from '../src/data/DataProvider'
import { demoBackend } from '../src/data/demo'

afterEach(cleanup)

const START: AllData = {
  subjects: [{ id: 'm', name: 'Mathe', color: '#2f4bd8', created_at: '1' }],
  grades: [],
  exams: [{ id: 'e1', subject_id: 'm', title: 'Test Brüche', date: '2026-12-01', weight: 1 }],
  prefs: {},
}

/** Demo-Backend mit festen Startdaten; `failRemove` lässt das nächste Löschen scheitern */
function testBackend(start: AllData = START) {
  localStorage.setItem('noten-tracker-demo', JSON.stringify(start))
  const inner = demoBackend()
  const state = { failRemove: 0 }
  const backend: Backend = {
    ...inner,
    async remove(table, id) {
      if (state.failRemove > 0) {
        state.failRemove--
        throw new Error('Failed to fetch')
      }
      return inner.remove(table, id)
    },
  }
  return { backend, state, inner }
}

function Loaded({ children }: { children: ReactNode }) {
  const { loading } = useData()
  return loading ? null : <>{children}</>
}

describe('Note eintragen aus einer Prüfung', () => {
  it('legt nach einem gescheiterten Löschen beim zweiten Versuch keine doppelte Note an (B1)', async () => {
    const { backend, state, inner } = testBackend()
    state.failRemove = 1
    let closed = false
    render(
      <ConfirmProvider>
        <DataProvider backend={backend}>
          <Loaded>
            <GradeDialog state={{ kind: 'grade', examId: 'e1' }} onClose={() => (closed = true)} />
          </Loaded>
        </DataProvider>
      </ConfirmProvider>,
    )
    await userEvent.type(await screen.findByPlaceholderText('5.5'), '5')
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await screen.findByText(/Keine Verbindung/)
    expect(closed).toBe(false)

    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(closed).toBe(true))
    const data = await inner.load()
    expect(data.grades).toHaveLength(1)
    expect(data.exams).toHaveLength(0)
  })

  it('auch nicht, wenn nur die Antwort auf das Löschen verloren ging und danach neu geladen wurde (NT-B3)', async () => {
    const { backend, inner } = testBackend()
    let lost = false
    const remove: Backend['remove'] = async (table, id) => {
      await inner.remove(table, id)
      if (!lost) {
        lost = true
        throw new Error('Failed to fetch')
      }
    }
    let closed = false
    function Reload() {
      const { reload, exams } = useData()
      return <button onClick={() => void reload()}>neu laden ({exams.length})</button>
    }
    render(
      <ConfirmProvider>
        <DataProvider backend={{ ...backend, remove }}>
          <Loaded>
            <GradeDialog state={{ kind: 'grade', examId: 'e1' }} onClose={() => (closed = true)} />
            <Reload />
          </Loaded>
        </DataProvider>
      </ConfirmProvider>,
    )
    await userEvent.type(await screen.findByPlaceholderText('5.5'), '5')
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await screen.findByText(/Keine Verbindung/)
    await userEvent.click(screen.getByText('neu laden (1)'))
    await screen.findByText('neu laden (0)')

    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(closed).toBe(true))
    expect((await inner.load()).grades).toHaveLength(1)
  })
})

describe('Fächer verwalten', () => {
  it('zeigt einen Fehler beim Löschen eines Fachs an (B6)', async () => {
    const { backend, state } = testBackend()
    state.failRemove = 1
    render(
      <ConfirmProvider>
        <DataProvider backend={backend}>
          <Loaded>
            <SubjectsDialog onClose={() => {}} />
          </Loaded>
        </DataProvider>
      </ConfirmProvider>,
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Mathe löschen' }))
    await userEvent.click(within(screen.getAllByRole('dialog').at(-1)!).getByRole('button', { name: 'Löschen' }))
    expect(await screen.findByText(/Keine Verbindung/)).toBeTruthy()
  })
})

describe('parseWeight (B20)', () => {
  it('rundet auf zwei Stellen und verlangt 0.01 bis 100', () => {
    expect(parseWeight('0,5')).toBe(0.5)
    expect(parseWeight('0.001')).toBeNull()
    expect(parseWeight('150')).toBeNull()
    expect(parseWeight('')).toBeNull()
  })
})

describe('Note, die inzwischen woanders gelöscht wurde (B25)', () => {
  it('zeigt einen Hinweis und legt beim Speichern keine neue Note an', async () => {
    const grade = { id: 'g1', subject_id: 'm', title: 'Test 1', date: '2026-12-01', grade: 4, weight: 1 }
    const { backend, inner } = testBackend({ ...START, grades: [grade] })
    function DeleteElsewhere() {
      const { deleteGrade } = useData()
      return <button onClick={() => void deleteGrade('g1')}>anderswo löschen</button>
    }
    render(
      <ConfirmProvider>
        <DataProvider backend={backend}>
          <Loaded>
            <GradeDialog state={{ kind: 'grade', gradeId: 'g1' }} onClose={() => {}} />
            <DeleteElsewhere />
          </Loaded>
        </DataProvider>
      </ConfirmProvider>,
    )
    await userEvent.click(await screen.findByText('anderswo löschen'))
    expect(await screen.findByText(/gibt es nicht mehr/)).toBeTruthy()
    expect(screen.getByText('Note bearbeiten')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Speichern' }) as HTMLButtonElement).disabled).toBe(true)
    expect((await inner.load()).grades).toHaveLength(0)
  })
})
