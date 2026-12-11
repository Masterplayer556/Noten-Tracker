// Einfaches Dialogfenster: auf dem Handy als Blatt von unten, am Computer in der Mitte.
// Esc oder Tippen daneben schliesst es.

import { useEffect, useId, useRef, type ReactNode } from 'react'

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const titleId = useId()
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Nur das oberste Fenster schliessen (z. B. die Rückfrage über dem Notenformular)
      const dialogs = document.querySelectorAll('[role="dialog"]')
      if (e.key === 'Escape' && dialogs[dialogs.length - 1] === panel.current) onClose()
    }
    document.addEventListener('keydown', onKey)
    // Erstes Eingabefeld fokussieren (oder das Fenster selbst)
    const first = panel.current?.querySelector<HTMLElement>('[data-autofocus], input, select, textarea')
    ;(first ?? panel.current)?.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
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
          <button className="btn h-10 min-h-10 w-10 p-0 text-2xl leading-none" aria-label="Schliessen" onClick={onClose}>
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
