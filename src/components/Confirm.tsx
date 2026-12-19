// Eigene Rückfrage statt window.confirm(): sieht aus wie die App und funktioniert auch dort,
// wo der Browser confirm() blockiert (z. B. in eingebetteten Ansichten).
//   const ask = useConfirm()
//   if (await ask({ text: 'Note löschen?', ok: 'Löschen', danger: true })) …

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Modal } from './Modal'

interface Question {
  title?: string
  text: string
  ok?: string
  danger?: boolean
}

const ConfirmContext = createContext<((q: Question) => Promise<boolean>) | null>(null)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [question, setQuestion] = useState<Question | null>(null)
  const resolver = useRef<((v: boolean) => void) | null>(null)

  const ask = useCallback((q: Question) => {
    resolver.current?.(false) // eine offene Frage gilt als abgebrochen
    setQuestion(q)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  const answer = (v: boolean) => {
    resolver.current?.(v)
    resolver.current = null
    setQuestion(null)
  }

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {question && (
        <Modal title={question.title ?? 'Sicher?'} onClose={() => answer(false)}>
          <p>{question.text}</p>
          <div className="mt-5 flex gap-2">
            {/* Bei gefährlichen Fragen (Löschen) liegt der Fokus auf «Abbrechen»: Ein doppeltes Enter, das schon
                den Löschen-Knopf gedrückt hat, darf nicht gleich auch die Rückfrage bestätigen. */}
            <button className="btn-secondary flex-1" onClick={() => answer(false)} data-autofocus={question.danger ? true : undefined}>
              Abbrechen
            </button>
            <button
              className={`flex-1 ${question.danger ? 'btn-danger' : 'btn-primary'}`}
              onClick={() => answer(true)}
              data-autofocus={question.danger ? undefined : true}
            >
              {question.ok ?? 'OK'}
            </button>
          </div>
        </Modal>
      )}
    </ConfirmContext.Provider>
  )
}

export function useConfirm(): (q: Question) => Promise<boolean> {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm() muss innerhalb von <ConfirmProvider> verwendet werden')
  return ctx
}
