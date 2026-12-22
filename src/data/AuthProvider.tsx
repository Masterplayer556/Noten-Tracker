// Login-Zustand. Supabase speichert die Sitzung im Browser und erneuert sie selbst:
// Man meldet sich einmal an und bleibt auf dem Gerät angemeldet.

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { isAuthNetworkError, storedUser, supabase } from '../lib/supabase'
import { clearSnapshot } from '../lib/cache'

interface AuthValue {
  session: Session | null
  loading: boolean
  /** Ohne Internet gestartet und die Anmeldung ist abgelaufen: wessen Offline-Kopie gezeigt wird (nur lesen) */
  offlineUser: Pick<User, 'id' | 'email' | 'is_anonymous'> | null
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
  // Supabase versucht eine abgelaufene Anmeldung (nach 1 Stunde) erst etwa 25 Sekunden lang zu erneuern. Weiss
  // der Browser schon, dass er offline ist, erscheint die Kopie sofort.
  const [offlineUser, setOfflineUser] = useState(() => (navigator.onLine ? null : storedUser()))
  const [loading, setLoading] = useState(!offlineUser)
  const [recovery, setRecovery] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      setSession(data.session)
      // Nur bei einem Netzfehler: Nach dem Abmelden oder einer Ablehnung durch den Server erscheint die Anmeldung
      setOfflineUser(isAuthNetworkError(error) ? storedUser() : null)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (event === 'SIGNED_OUT') setRecovery(false)
      if (s || event === 'SIGNED_OUT') setOfflineUser(null)
      setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const value: AuthValue = {
    session,
    loading,
    offlineUser,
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
      const user = session?.user ?? offlineUser
      if (user) clearSnapshot(user.id)
      setOfflineUser(null)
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
