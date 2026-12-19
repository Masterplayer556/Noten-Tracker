// Login-Zustand. Supabase speichert die Sitzung im Browser und erneuert sie selbst:
// Man meldet sich einmal an und bleibt auf dem Gerät angemeldet.

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { clearSnapshot } from '../lib/cache'

interface AuthValue {
  session: Session | null
  loading: boolean
  /** true, wenn man über einen "Passwort zurücksetzen"-Link gekommen ist → neues Passwort setzen */
  recovery: boolean
  signIn: (email: string, password: string) => Promise<void>
  changePassword: (password: string) => Promise<void>
  /** "Neues Passwort"-Modus beenden (Konto-Fenster ohne neues Passwort geschlossen) */
  endRecovery: () => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [recovery, setRecovery] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (event === 'SIGNED_OUT') setRecovery(false)
      setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const value: AuthValue = {
    session,
    loading,
    recovery,
    async signIn(email, password) {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
    },
    async changePassword(password) {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      setRecovery(false)
    },
    endRecovery() {
      setRecovery(false)
    },
    async signOut() {
      // Die Offline-Kopie der Noten soll nicht auf dem Gerät liegen bleiben
      if (session) clearSnapshot(session.user.id)
      // Nur auf diesem Gerät abmelden (Standard wäre "global": alle Geräte und alle Apps im Projekt).
      // Klappt auch offline.
      await supabase.auth.signOut({ scope: 'local' })
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth() muss innerhalb von <AuthProvider> verwendet werden')
  return ctx
}
