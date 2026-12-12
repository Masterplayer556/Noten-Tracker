// Einfaches Dialogfenster: auf dem Handy als Blatt von unten, am Computer in der Mitte.
// Esc oder Tippen daneben schliesst es (nicht, solange `locked`, z. B. während gespeichert wird).
// Tab bleibt im Fenster; nach dem Schliessen ist der Fokus wieder dort, wo er vorher war.

import { useEffect, useId, useRef, type ReactNode } from 'react'

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function Modal({ title, onClose, locked = false, children }: { title: string; onClose: () => void; locked?: boolean; children: ReactNode }) {
  const titleId = useId()
  const panel = useRef<HTMLDivElement>(null)
  // Aktuelle Werte für die Ereignisse, ohne den Effekt neu zu starten (sonst springt der Fokus bei jeder Datenänderung)
  const close = useRef(onClose)
  const isLocked = useRef(locked)
  useEffect(() => {
    close.current = onClose
    isLocked.current = locked
  })
  const tryClose = () => {
    if (!isLocked.current) close.current()
  }

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const isTop = () => {
      const dialogs = document.querySelectorAll('[role="dialog"]')
      return dialogs[dialogs.length - 1] === panel.current
    }
    const onKey = (e: KeyboardEvent) => {
      // Nur das oberste Fenster reagiert (z. B. die Rückfrage über dem Notenformular)
      if (!isTop() || !panel.current) return
      if (e.key === 'Escape') {
        if (!isLocked.current) close.current()
      } else if (e.key === 'Tab') {
        const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
        if (!items.length) return
        const first = items[0]
        const last = items[items.length - 1]
        const active = document.activeElement
        if (e.shiftKey && (active === first || !panel.current.contains(active))) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && (active === last || !panel.current.contains(active))) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    // Erstes Eingabefeld fokussieren (oder das Fenster selbst) – nur beim Öffnen
    const first = panel.current?.querySelector<HTMLElement>('[data-autofocus], input, select, textarea')
    ;(first ?? panel.current)?.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      // Fokus zurück, wo er vor dem Öffnen war (z. B. auf den Knopf, der das Fenster geöffnet hat)
      if (before && document.contains(before)) before.focus()
    }
  }, [])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) tryClose()
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="sheet fade-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-b-none p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] outline-none sm:rounded-b-[12px]"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-xl font-extrabold">
            <span className="marker">{title}</span>
          </h2>
          <button className="btn h-10 min-h-10 w-10 p-0 text-2xl leading-none" aria-label="Schliessen" onClick={tryClose} disabled={locked}>
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
