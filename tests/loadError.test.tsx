// @vitest-environment jsdom
// Mit Offline-Kopie heisst nur ein Netzfehler "Ohne Verbindung"; andere Ladefehler stehen im Klartext da (NT-B5).
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

const mocks = vi.hoisted(() => ({ load: vi.fn() }))
vi.mock('../src/lib/supabase', async (original) => ({
  ...(await original<typeof import('../src/lib/supabase')>()),
  supabaseConfigured: true,
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'a@example.com' } } }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
  },
}))
vi.mock('../src/data/backend', () => ({
  NotMemberError: class extends Error {},
  supabaseBackend: () => ({ load: mocks.load }),
}))

const { default: App } = await import('../src/App')
const { saveSnapshot } = await import('../src/lib/cache')

beforeEach(() => {
  saveSnapshot('u1', { subjects: [{ id: 'm', name: 'Mathe', color: '#2f4bd8', created_at: '1' }], grades: [], exams: [], prefs: {} })
})
afterEach(() => {
  cleanup()
  localStorage.clear()
})

it('nennt den wahren Grund, wenn der Server antwortet', async () => {
  mocks.load.mockRejectedValue(new Error('Service for this project is restricted due to: exceed_egress_quota.'))
  render(<App />)
  expect(await screen.findByText(/Gratis-Kontingent/)).toBeTruthy()
  expect(screen.getByText(/Du siehst den Stand vom/)).toBeTruthy()
  expect(screen.queryByText(/Ohne Verbindung/)).toBeNull()
})

it('zeigt bei einem Netzfehler den Offline-Hinweis', async () => {
  mocks.load.mockRejectedValue(new TypeError('Failed to fetch'))
  render(<App />)
  expect(await screen.findByText(/Ohne Verbindung/)).toBeTruthy()
})
