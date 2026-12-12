// Fängt Abstürze der Oberfläche ab: statt einer weissen Seite eine Meldung mit "Neu laden"
// (und in der Demo "Zurücksetzen", falls gespeicherte Demo-Daten den Absturz auslösen).

import { Component, type ReactNode } from 'react'
import { isDemo, resetDemo } from '../data/demo'

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div className="grid min-h-dvh place-items-center p-4">
        <div className="sheet max-w-md space-y-3 p-6" role="alert">
          <h1 className="text-xl font-extrabold">Da ist etwas schiefgelaufen</h1>
          <p className="muted text-sm">Deine Noten sind nicht verloren. Lade die Seite neu.</p>
          <p className="muted text-xs break-words">{error.message}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button className="btn-primary" onClick={() => window.location.reload()}>
              Neu laden
            </button>
            {isDemo() && (
              <button
                className="btn-secondary"
                onClick={() => {
                  resetDemo()
                  window.location.reload()
                }}
              >
                Demo zurücksetzen
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }
}
