import { useEffect, useState } from 'react'
import { AuthProvider, useAuth } from './data/AuthProvider'
import { DataProvider, useData } from './data/DataProvider'
import { AccountDialog } from './components/AccountDialog'
import { ExamDialog, GradeDialog, SubjectsDialog, type DialogState } from './components/dialogs'
import { GradesPage } from './components/GradesPage'
import { LoginView } from './components/LoginView'
import { Logo } from './components/Logo'
import { SetupView } from './components/SetupView'
import { Notice } from './components/ui'
import { supabaseConfigured } from './lib/supabase'

export default function App() {
  if (!supabaseConfigured) return <SetupView />
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}

function Gate() {
  const { session, loading } = useAuth()
  if (loading) return <Loading />
  if (!session) return <LoginView />
  return (
    // key: Bei einem anderen Konto ganz frisch starten
    <DataProvider key={session.user.id} userId={session.user.id}>
      <Main email={session.user.email ?? ''} />
    </DataProvider>
  )
}

function Loading() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <span className="muted animate-pulse font-semibold">Laden …</span>
    </div>
  )
}

function Main({ email }: { email: string }) {
  const { loading, error, subjects, reload } = useData()
  const { recovery } = useAuth()
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const [account, setAccount] = useState(false)
  const close = () => setDialog(null)
  // Über einen "Passwort zurücksetzen"-Link gekommen: gleich das Konto-Fenster öffnen
  useEffect(() => {
    if (recovery) setAccount(true)
  }, [recovery])

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-(--line) bg-(--paper)/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5 md:px-6">
          <Logo />
          <span className="flex-1" />
          <button className="btn px-3 text-sm" onClick={() => setDialog({ kind: 'subjects' })}>
            Fächer
          </button>
          <button className="btn px-3 text-sm" title={email} onClick={() => setAccount(true)}>
            Konto
          </button>
          {subjects.length > 0 && (
            <button className="btn-primary hidden px-4 text-sm sm:inline-flex" onClick={() => setDialog({ kind: 'grade' })}>
              + Note
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-6">
        {error && (
          <div className="mb-4 space-y-2">
            <Notice kind="error">{error}</Notice>
            <button className="btn-secondary text-sm" onClick={() => void reload()}>
              Erneut versuchen
            </button>
          </div>
        )}
        {loading ? <Loading /> : <GradesPage open={setDialog} />}
      </main>

      {/* Handy: runder Knopf unten rechts für eine neue Note */}
      {!loading && subjects.length > 0 && (
        <button
          className="btn-primary fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 h-14 w-14 rounded-full p-0 text-3xl shadow-lg sm:hidden"
          aria-label="Neue Note"
          onClick={() => setDialog({ kind: 'grade' })}
        >
          +
        </button>
      )}

      {account && <AccountDialog email={email} onClose={() => setAccount(false)} />}
      {dialog?.kind === 'grade' && <GradeDialog state={dialog} onClose={close} />}
      {dialog?.kind === 'exam' && <ExamDialog state={dialog} onClose={close} />}
      {dialog?.kind === 'subjects' && <SubjectsDialog onClose={close} />}
    </div>
  )
}
