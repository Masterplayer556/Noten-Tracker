// @vitest-environment jsdom
// Offline-Start mit abgelaufener Anmeldung (NT-B1): die Noten sind lesbar, solange die Anmeldung noch gespeichert
// ist und nur das Netz fehlt. Läuft mit dem echten Supabase-Client, nur fetch ist ersetzt.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { loadSnapshot, saveSnapshot } from '../src/lib/cache'

const AUTH = 'noten-tracker-auth'
const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=/g, '')
const user = { id: 'u1', email: 'a@example.com', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' }

function storeSession(over: object = {}) {
  const exp = Math.floor(Date.now() / 1000) - 60 // vor einer Minute abgelaufen
  const token = `${b64({ alg: 'HS256' })}.${b64({ exp, sub: 'u1' })}.x`
  localStorage.setItem(
    AUTH,
    JSON.stringify({ access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user: { ...user, ...over } }),
  )
}

async function start(respond: (url: string) => Promise<Response>, onLine: boolean) {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} }) // fehlt in jsdom
  vi.stubGlobal('fetch', (input: RequestInfo | URL) => respond(String(input instanceof Request ? input.url : input)))
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(onLine)
  vi.resetModules() // jeder Start mit frischem Supabase-Client
  const { default: App } = await import('../src/App')
  render(<App />)
}
const offline = async () => Promise.reject(new TypeError('Failed to fetch'))
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://supabase.test')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'k')
  storeSession()
  saveSnapshot('u1', { subjects: [{ id: 'm', name: 'Mathe', color: '#2f4bd8', created_at: '1' }], grades: [{ id: 'g1', subject_id: 'm', title: 'Test Brüche', date: new Date().toISOString().slice(0, 10), grade: 5, weight: 1 }], exams: [], prefs: {} })
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

// Die ersten zwei stehen vorne, damit kein Client aus einem anderen Test mitmischt (alle teilen sich den localStorage)
it('ist das Konto nicht mehr freigeschaltet, verschwinden Noten und Kopie', async () => {
  const token = `${b64({ alg: 'HS256' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600, sub: 'u1' })}.x`
  await start(
    async (url) =>
      url.includes('/token') ? json({ access_token: token, refresh_token: 'r2', token_type: 'bearer', expires_in: 3600, user }) : json([]), // members: keine Zeile
    true,
  )
  expect(await screen.findByText(/nicht freigeschaltet/)).toBeTruthy()
  await waitFor(() => expect(screen.queryByText('Mathe')).toBeNull())
  expect(loadSnapshot('u1')).toBeNull()
})

it('meldet der Browser fälschlich «online», erscheinen die Noten nach dem gescheiterten Erneuern', async () => {
  await start(offline, true)
  expect(await screen.findAllByText('Mathe', {}, { timeout: 40_000 })).not.toHaveLength(0)
}, 45_000)

it('zeigt offline sofort die gespeicherten Noten statt der Anmeldung', async () => {
  await start(offline, false)
  expect(await screen.findAllByText('Mathe')).not.toHaveLength(0)
  expect(screen.queryByText(/Einmal anmelden/)).toBeNull()
})

it('Abmelden im Offline-Modus löscht die Kopie', async () => {
  await start(offline, false)
  fireEvent.click(await screen.findByRole('button', { name: 'Konto' }))
  fireEvent.click(screen.getByRole('button', { name: 'Abmelden' }))
  expect(await screen.findByText(/Einmal anmelden/)).toBeTruthy()
  expect(loadSnapshot('u1')).toBeNull()
})

it('nach dem Abmelden (keine gespeicherte Anmeldung) nie', async () => {
  localStorage.removeItem(AUTH)
  await start(offline, false)
  expect(await screen.findByText(/Einmal anmelden/)).toBeTruthy()
})

it('auch nicht für einen anonymen Gast', async () => {
  storeSession({ is_anonymous: true })
  await start(offline, false)
  expect(await screen.findByText(/Einmal anmelden/)).toBeTruthy()
})

it('auch nicht, wenn der Server die Anmeldung ablehnt (gesperrt)', async () => {
  await start(async () => json({ code: 'user_banned', message: 'User is banned' }, 403), true)
  expect(await screen.findByText(/Einmal anmelden/)).toBeTruthy()
  expect(screen.queryByText('Mathe')).toBeNull()
})
