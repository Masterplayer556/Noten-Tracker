import { useState, type FormEvent } from 'react'
import { useAuth } from '../data/AuthProvider'
import { friendlyError } from '../lib/supabase'
import { Logo } from './Logo'
import { Notice } from './ui'

export function LoginView() {
  const { signIn, signUp } = useAuth()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      if (mode === 'login') await signIn(email.trim(), password)
      else {
        const { needsConfirmation } = await signUp(email.trim(), password)
        if (needsConfirmation) {
          setMessage({ kind: 'info', text: 'Fast geschafft! Öffne den Bestätigungslink in deiner E-Mail und melde dich dann an.' })
          setMode('login')
        }
      }
    } catch (err) {
      setMessage({ kind: 'error', text: friendlyError(err) })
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
        <p className="text-xs font-extrabold tracking-[0.08em] uppercase">{mode === 'login' ? 'Anmelden' : 'Neues Konto'}</p>
        <label className="block">
          <span className="label">E-Mail</span>
          <input type="email" autoComplete="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block">
          <span className="label">Passwort</span>
          <input
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            required
            minLength={6}
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {message && <Notice kind={message.kind}>{message.text}</Notice>}
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? 'Bitte warten …' : mode === 'login' ? 'Anmelden' : 'Konto erstellen'}
        </button>
        <button
          type="button"
          className="btn ink-accent w-full text-sm"
          onClick={() => {
            setMode(mode === 'login' ? 'signup' : 'login')
            setMessage(null)
          }}
        >
          {mode === 'login' ? 'Noch kein Konto? Konto erstellen' : 'Schon ein Konto? Anmelden'}
        </button>
      </form>
    </div>
  )
}
