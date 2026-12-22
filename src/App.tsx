import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { AuthProvider, useAuth } from './data/AuthProvider'
import { supabaseBackend } from './data/backend'
import { DataProvider, useData } from './data/DataProvider'
import { demoBackend, isDemo, leaveDemo, resetDemo } from './data/demo'
import { AccountDialog } from './components/AccountDialog'
import { ConfirmProvider, useConfirm } from './components/Confirm'
import { ExamDialog, GradeDialog, SubjectsDialog, type DialogState } from './components/dialogs'
import { GradesPage } from './components/GradesPage'
import { LoginView } from './components/LoginView'
import { Logo } from './components/Logo'
import { SetupView } from './components/SetupView'
import { ThemeButton } from './components/ThemeButton'
import { Notice } from './components/ui'
import { NETWORK_ERROR, supabaseConfigured } from './lib/supabase'

export default function App() {
  return <ConfirmProvider>{isDemo() ? <Demo /> : !supabaseConfigured ? <SetupView /> : <AuthProvider><Gate /></AuthProvider>}</ConfirmProvider>
}

// ---------------------------------------------------------------------
// Normal: mit Login und Supabase
// ---------------------------------------------------------------------

function Gate() {
  const { session, offlineUser, loading } = useAuth()
  // Anonyme Gäste (aus einer anderen App im selben Projekt) zählen nicht als angemeldet
  const anyUser = session?.user ?? offlineUser
  const user = anyUser?.is_anonymous ? null : anyUser
  const userId = user?.id
  const signedIn = Boolean(session)
  // signedIn: Ist die Anmeldung nach einem Offline-Start wieder gültig, gleich neu laden (neues Backend)
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const backend = useMemo(() => (userId ? supabaseBackend() : null), [userId, signedIn])
  if (loading) return <Loading />
  if (!user || !backend) return <LoginView />
  return (
    // key: Bei einem anderen Konto ganz frisch starten
    <DataProvider key={user.id} backend={backend} cacheKey={user.id}>
      <SignedIn email={user.email ?? ''} />
    </DataProvider>
  )
}

function SignedIn({ email }: { email: string }) {
  const { recovery, endRecovery } = useAuth()
  const [account, setAccount] = useState(false)
  // Über einen "Passwort zurücksetzen"-Link gekommen: gleich das Konto-Fenster öffnen
  useEffect(() => {
    if (recovery) setAccount(true)
  }, [recovery])

  return (
    <Main
      headerButton={
        <button className="btn px-3 text-sm" title={email} onClick={() => setAccount(true)}>
          Konto
        </button>
      }
    >
      {account && (
        <AccountDialog
          email={email}
          onClose={() => {
            setAccount(false)
            endRecovery() // sonst öffnet sich "Neues Passwort" nach jedem Anmelden wieder
          }}
        />
      )}
    </Main>
  )
}

// ---------------------------------------------------------------------
// Demo: ohne Login, Beispieldaten nur in diesem Browser
// ---------------------------------------------------------------------

function Demo() {
  const backend = useMemo(() => demoBackend(), [])
  const ask = useConfirm()
  return (
    <DataProvider backend={backend}>
      <Main
        banner={
          <div className="sheet-2 mb-4 flex items-center gap-2 py-1.5 pr-1.5 pl-3 text-sm">
            <span className="tone-ok shrink-0 rounded-full px-2.5 py-0.5 text-xs font-extrabold tracking-wide uppercase">Demo</span>
            <span className="min-w-0 flex-1 truncate font-medium">
              <span className="hidden sm:inline">Beispielnoten zum Ausprobieren – Änderungen bleiben nur in diesem Browser</span>
            </span>
            <button
              className="btn min-h-9 shrink-0 px-2 text-sm pointer-coarse:min-h-11"
              onClick={async () => {
                if (await ask({ title: 'Demo zurücksetzen?', text: 'Alle Änderungen verwerfen und mit den Beispielnoten neu starten?', ok: 'Zurücksetzen' })) {
                  resetDemo()
                  window.location.reload()
                }
              }}
            >
              Zurücksetzen
            </button>
            {import.meta.env.VITE_DEMO !== '1' && (
              <button className="btn min-h-9 shrink-0 px-2 text-sm pointer-coarse:min-h-11" onClick={leaveDemo}>
                Beenden
              </button>
            )}
          </div>
        }
      />
    </DataProvider>
  )
}

// ---------------------------------------------------------------------
// Gemeinsam
// ---------------------------------------------------------------------

function Loading() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <span className="muted animate-pulse font-semibold">Laden …</span>
    </div>
  )
}

function Main({ headerButton, banner, children }: { headerButton?: ReactNode; banner?: ReactNode; children?: ReactNode }) {
  const { loading, loaded, error, cachedAt, subjects, reload } = useData()
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const close = () => setDialog(null)

  return (
    // Seitlicher Abstand für die Notch im Querformat (viewport-fit=cover)
    <div className="min-h-dvh pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <header className="sticky top-0 z-20 border-b border-(--line) bg-(--paper)/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5 md:px-6">
          <Logo />
          <span className="flex-1" />
          <ThemeButton />
          <button className="btn px-3 text-sm" onClick={() => setDialog({ kind: 'subjects' })}>
            Fächer
          </button>
          {headerButton}
          {subjects.length > 0 && (
            <button className="btn-primary hidden px-4 text-sm sm:inline-flex" onClick={() => setDialog({ kind: 'grade' })}>
              + Note
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-6">
        {banner}
        {error === NETWORK_ERROR && cachedAt ? (
          // Ohne Verbindung, aber mit der Offline-Kopie: lesen geht, ändern nicht
          <div className="mb-4 space-y-2">
            <Notice kind="info">
              Ohne Verbindung – du siehst den Stand vom {formatStand(cachedAt)}. Ändern geht erst wieder mit Internet.
            </Notice>
            <button className="btn-secondary text-sm" onClick={() => void reload()}>
              Erneut versuchen
            </button>
          </div>
        ) : error && (
          <div className="mb-4 space-y-2">
            <Notice kind="error">{error}</Notice>
            {cachedAt && <Notice kind="info">Du siehst den Stand vom {formatStand(cachedAt)}.</Notice>}
            <button className="btn-secondary text-sm" onClick={() => void reload()}>
              Erneut versuchen
            </button>
          </div>
        )}
        {/* Erstes Laden gescheitert (z. B. offline): nur die Fehlermeldung, nicht "Willkommen, lege Fächer an" */}
        {loading ? <Loading /> : loaded && <GradesPage open={setDialog} />}
      </main>

      {/* Handy: runder Knopf unten rechts für eine neue Note */}
      {!loading && subjects.length > 0 && (
        <button
          className="btn-primary fixed right-[calc(1rem+env(safe-area-inset-right))] bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 h-14 w-14 rounded-full p-0 text-3xl shadow-lg sm:hidden"
          aria-label="Neue Note"
          onClick={() => setDialog({ kind: 'grade' })}
        >
          +
        </button>
      )}

      {children}
      {dialog?.kind === 'grade' && <GradeDialog state={dialog} onClose={close} />}
      {dialog?.kind === 'exam' && <ExamDialog state={dialog} onClose={close} />}
      {dialog?.kind === 'subjects' && <SubjectsDialog onClose={close} />}
    </div>
  )
}

/** «18.12.2026, 21:05 Uhr» */
function formatStand(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())} Uhr`
}
