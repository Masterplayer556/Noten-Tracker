// @vitest-environment jsdom
// Konto-Fenster: Solange das Passwort gespeichert wird, lässt es sich nicht schliessen (sonst ginge ein Fehler verloren).
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const auth = vi.hoisted(() => ({ release: () => {} }))
vi.mock('../src/data/AuthProvider', () => ({
  useAuth: () => ({
    recovery: false,
    signOut: async () => {},
    changePassword: () => new Promise<void>((resolve) => (auth.release = resolve)),
  }),
}))
vi.mock('../src/lib/supabase', () => ({ friendlyError: (e: unknown) => String(e) }))
const { AccountDialog } = await import('../src/components/AccountDialog')

afterEach(cleanup)

it('bleibt offen, solange das Passwort gespeichert wird', async () => {
  const onClose = vi.fn()
  render(<AccountDialog email="a@b.ch" onClose={onClose} />)
  await userEvent.type(screen.getByLabelText('Neues Passwort'), 'geheim123')
  await userEvent.type(screen.getByLabelText('Nochmals'), 'geheim123')
  await userEvent.keyboard('{Enter}')
  await userEvent.keyboard('{Escape}')
  expect(onClose).not.toHaveBeenCalled()
  expect((screen.getByRole('button', { name: 'Schliessen' }) as HTMLButtonElement).disabled).toBe(true)
  auth.release()
})
