// Konto: angemeldete E-Mail, Passwort ändern, Abmelden.
// Öffnet sich auch automatisch nach einem "Passwort zurücksetzen"-Link aus Supabase.

import { useState, type FormEvent } from 'react'
import { useAuth } from '../data/AuthProvider'
import { friendlyError } from '../lib/supabase'
import { Modal } from './Modal'
import { Notice } from './ui'

export function AccountDialog({ email, onClose }: { email: string; onClose: () => void }) {
  const { recovery, changePassword, signOut } = useAuth()
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 6) return setMessage({ kind: 'error', text: 'Das Passwort braucht mindestens 6 Zeichen.' })
    if (password !== repeat) return setMessage({ kind: 'error', text: 'Die beiden Passwörter sind nicht gleich.' })
    setBusy(true)
    setMessage(null)
    try {
      await changePassword(password)
      setPassword('')
      setRepeat('')
      setMessage({ kind: 'info', text: 'Neues Passwort gespeichert.' })
    } catch (err) {
      setMessage({ kind: 'error', text: friendlyError(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    // Gesperrt, solange das Passwort gespeichert wird: sonst ginge eine Fehlermeldung mit dem Fenster verloren
    <Modal title={recovery ? 'Neues Passwort' : 'Konto'} onClose={onClose} locked={busy}>
      <p className="muted text-sm">
        Angemeldet als <strong className="text-(--ink)">{email}</strong>
      </p>
      <form className="mt-4 space-y-3" onSubmit={submit}>
        <p className="text-xs font-extrabold tracking-[0.08em] uppercase">Passwort ändern</p>
        <label className="block">
          <span className="label">Neues Passwort</span>
          <input type="password" autoComplete="new-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label className="block">
          <span className="label">Nochmals</span>
          <input type="password" autoComplete="new-password" className="input" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
        </label>
        {message && <Notice kind={message.kind}>{message.text}</Notice>}
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? 'Speichern …' : 'Passwort speichern'}
        </button>
      </form>
      <button className="btn-danger mt-6 w-full" onClick={() => void signOut()}>
        Abmelden
      </button>
    </Modal>
  )
}
