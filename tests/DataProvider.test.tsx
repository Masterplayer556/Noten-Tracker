// @vitest-environment jsdom
import { useEffect } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import type { AllData, Backend } from '../src/data/backend'
import { DataProvider, useData } from '../src/data/DataProvider'
import type { Prefs } from '../src/types'

afterEach(cleanup)

const EMPTY: AllData = { subjects: [], grades: [], exams: [], prefs: {} }

/** Backend, bei dem jede Anfrage einzeln freigegeben wird (zum Nachstellen langsamer Verbindungen) */
function slowBackend(start: AllData = EMPTY) {
  const calls: string[] = []
  const pending: { resolve: () => void; reject: (e: Error) => void }[] = []
  const wait = () => new Promise<void>((resolve, reject) => pending.push({ resolve, reject }))
  const backend: Backend = {
    load: async () => structuredClone(start),
    insert: async () => {
      throw new Error('nicht gebraucht')
    },
    update: async () => {
      throw new Error('nicht gebraucht')
    },
    remove: async () => {},
    async setPref(key, value) {
      calls.push(`start ${key}=${JSON.stringify(value)}`)
      await wait()
      calls.push(`ende ${key}`)
    },
    async setTarget(key, value) {
      calls.push(`start Ziel ${key}=${JSON.stringify(value)}`)
      await wait()
      calls.push(`ende Ziel ${key}`)
    },
  }
  return { backend, calls, pending }
}

const box: { current: ReturnType<typeof useData> | null } = { current: null }
function Grab() {
  const d = useData()
  useEffect(() => {
    box.current = d
  })
  return null
}
const data = new Proxy({} as ReturnType<typeof useData>, { get: (_, k) => box.current![k as keyof ReturnType<typeof useData>] })

async function mount(backend: Backend) {
  render(
    <DataProvider backend={backend}>
      <Grab />
    </DataProvider>,
  )
  await waitFor(() => expect(data.loading).toBe(false))
}

describe('Einstellungen speichern (B8)', () => {
  it('speichert nacheinander, nicht gleichzeitig', async () => {
    const { backend, calls, pending } = slowBackend()
    await mount(backend)
    act(() => {
      void data.setPref('targets', { gesamt: 5 })
      void data.setPref('semester', '2026-1')
    })
    await waitFor(() => expect(calls).toEqual(['start targets={"gesamt":5}']))
    await act(async () => pending.shift()!.resolve())
    await waitFor(() => expect(calls).toEqual(['start targets={"gesamt":5}', 'ende targets', 'start semester="2026-1"']))
    await act(async () => pending.shift()!.resolve())
    expect(data.prefs).toEqual<Prefs>({ targets: { gesamt: 5 }, semester: '2026-1' })
  })

  it('zeigt bei einem Fehler wieder den alten Wert, und die Meldung verschwindet nach dem nächsten Erfolg', async () => {
    const { backend, pending } = slowBackend({ ...EMPTY, prefs: { semester: '2025-2' } })
    await mount(backend)
    act(() => void data.setPref('semester', '2026-1'))
    expect(data.prefs.semester).toBe('2026-1')
    await waitFor(() => expect(pending).toHaveLength(1))
    await act(async () => pending.shift()!.reject(new Error('Failed to fetch')))
    await waitFor(() => expect(data.prefs.semester).toBe('2025-2'))
    expect(data.error).toMatch(/Keine Verbindung/)

    act(() => void data.setPref('semester', '2026-1'))
    await waitFor(() => expect(pending).toHaveLength(1))
    await act(async () => pending.shift()!.resolve())
    await waitFor(() => expect(data.error).toBeNull())
    expect(data.prefs.semester).toBe('2026-1')
  })
})

describe('Zwei Änderungen scheitern nacheinander (NT-B4)', () => {
  it('zeigt danach das gespeicherte Ziel, nicht das erste gescheiterte', async () => {
    const { backend, pending } = slowBackend({ ...EMPTY, prefs: { targets: { m: 4 } } })
    await mount(backend)
    await act(async () => void data.setTarget('m', 5))
    await act(async () => void data.setTarget('m', 5.5))
    for (let i = 0; i < 2; i++) {
      await waitFor(() => expect(pending).toHaveLength(1))
      await act(async () => pending.shift()!.reject(new Error('Failed to fetch')))
    }
    expect(data.prefs.targets).toEqual({ m: 4 })
  })

  it('gilt auch für die übrigen Einstellungen', async () => {
    const { backend, pending } = slowBackend({ ...EMPTY, prefs: { semester: '2025-2' } })
    await mount(backend)
    await act(async () => void data.setPref('semester', '2026-1'))
    await act(async () => void data.setPref('semester', 'alle'))
    for (let i = 0; i < 2; i++) {
      await waitFor(() => expect(pending).toHaveLength(1))
      await act(async () => pending.shift()!.reject(new Error('Failed to fetch')))
    }
    expect(data.prefs.semester).toBe('2025-2')
  })

  it('geht auf die erste Änderung zurück, wenn nur die zweite scheitert', async () => {
    const { backend, pending } = slowBackend({ ...EMPTY, prefs: { targets: { m: 4 } } })
    await mount(backend)
    await act(async () => void data.setTarget('m', 5))
    await act(async () => void data.setTarget('m', 5.5))
    await waitFor(() => expect(pending).toHaveLength(1))
    await act(async () => pending.shift()!.resolve())
    await waitFor(() => expect(pending).toHaveLength(1))
    await act(async () => pending.shift()!.reject(new Error('Failed to fetch')))
    expect(data.prefs.targets).toEqual({ m: 5 })
  })
})

describe('Neu laden (B16)', () => {
  it('eine veraltete Antwort blendet eine gerade gespeicherte Note nicht aus', async () => {
    const grade = { id: 'g1', subject_id: 'm', title: 'Test', date: '2026-12-01', grade: 5, weight: 1 }
    let releaseLoad: (d: AllData) => void = () => {}
    let slow = false
    const backend: Backend = {
      load: () => (slow ? new Promise<AllData>((r) => (releaseLoad = r)) : Promise.resolve(structuredClone(EMPTY))),
      insert: async () => grade as never,
      update: async () => grade as never,
      remove: async () => {},
      setPref: async () => {},
      setTarget: async () => {},
    }
    await mount(backend)
    slow = true
    act(() => void data.reload()) // z. B. App wieder sichtbar
    await act(async () => data.saveGrade({ subject_id: 'm', title: 'Test', date: '2026-12-01', grade: 5, weight: 1 }))
    expect(data.grades).toHaveLength(1)
    await act(async () => releaseLoad(structuredClone(EMPTY))) // Antwort von vor dem Speichern
    expect(data.grades).toHaveLength(1)
  })
})

describe('Fach löschen (B32)', () => {
  it('entfernt auch das Ziel des Fachs aus den Einstellungen', async () => {
    const saved: Record<string, unknown> = {}
    const backend: Backend = {
      load: async () => ({ ...structuredClone(EMPTY), prefs: { targets: { m: 5, gesamt: 5 } } }),
      insert: async () => {
        throw new Error('nicht gebraucht')
      },
      update: async () => {
        throw new Error('nicht gebraucht')
      },
      remove: async () => {},
      setPref: async () => {},
      setTarget: async (key, value) => void (saved[key] = value),
    }
    await mount(backend)
    await act(async () => data.deleteSubject('m'))
    expect(saved).toEqual({ m: null })
    expect(data.prefs.targets).toEqual({ gesamt: 5 })
  })
})

describe('Ziele (B38)', () => {
  it('schickt nur das geänderte Ziel, nicht alle (ein anderes Gerät überschreibt so nichts)', async () => {
    const sent: unknown[] = []
    const backend: Backend = {
      load: async () => ({ ...structuredClone(EMPTY), prefs: { targets: { gesamt: 5 } } }),
      insert: async () => {
        throw new Error('nicht gebraucht')
      },
      update: async () => {
        throw new Error('nicht gebraucht')
      },
      remove: async () => {},
      setPref: async (key, value) => void sent.push(['pref', key, value]),
      setTarget: async (key, value) => void sent.push(['ziel', key, value]),
    }
    await mount(backend)
    await act(async () => data.setTarget('m', 5.5))
    expect(sent).toEqual([['ziel', 'm', 5.5]])
    expect(data.prefs.targets).toEqual({ gesamt: 5, m: 5.5 })
  })
})
