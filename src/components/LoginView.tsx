// Anmelden. Konten werden nicht in der App erstellt, sondern vom Einrichter im Supabase-Dashboard
// (siehe README). Nach dem Anmelden bleibt man auf dem Gerät angemeldet.

import { useState, type FormEvent } from 'react'
import { useAuth } from '../data/AuthProvider'
import { friendlyError } from '../lib/supabase'
import { Logo } from './Logo'
import { Notice } from './ui'

export function LoginView() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(email.trim(), password)
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <form onSubmit={submit} className="sheet margin-rule w-full max-w-sm space-y-4 py-7 pr-6 pl-11">
        <div>
          <Logo big />
          <p className="muted mt-2">Alle Noten, Schnitte und Ziele – auf jedem Gerät gleich.</p>
        </div>
        <p className="text-xs font-extrabold tracking-[0.08em] uppercase">Anmelden</p>
        <label className="block">
          <span className="label">E-Mail</span>
          <input type="email" autoComplete="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block">
          <span className="label">Passwort</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && <Notice kind="error">{error}</Notice>}
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? 'Bitte warten …' : 'Anmelden'}
        </button>
        <p className="muted text-center text-xs">Einmal anmelden genügt – danach bleibst du auf diesem Gerät angemeldet.</p>
      </form>
    </div>
  )
}
