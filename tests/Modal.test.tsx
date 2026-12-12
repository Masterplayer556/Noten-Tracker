// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { Modal } from '../src/components/Modal'

afterEach(cleanup)

function Host({ locked = false }: { locked?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Öffnen</button>
      {open && (
        // jedes Mal eine neue Funktion – wie in App.tsx
        <Modal title="Test" onClose={() => setOpen(false)} locked={locked}>
          <input aria-label="Erstes" />
          <input aria-label="Zweites" />
        </Modal>
      )}
    </>
  )
}

describe('Modal (B13, B26)', () => {
  it('Fokus springt beim Neu-Rendern nicht aufs erste Feld zurück', async () => {
    const { rerender } = render(<Host />)
    await userEvent.click(screen.getByText('Öffnen'))
    await userEvent.click(screen.getByLabelText('Zweites'))
    rerender(<Host />) // Elternteil rendert neu, onClose ist eine neue Funktion
    expect(document.activeElement).toBe(screen.getByLabelText('Zweites'))
  })

  it('Tab bleibt im Fenster, nach dem Schliessen ist der Fokus wieder auf dem Knopf', async () => {
    render(<Host />)
    await userEvent.click(screen.getByText('Öffnen'))
    expect(document.activeElement).toBe(screen.getByLabelText('Erstes'))
    await userEvent.tab()
    await userEvent.tab() // Zweites → zurück zum ersten Element im Fenster (×)
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true)
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByText('Öffnen'))
  })

  it('lässt sich nicht schliessen, solange gespeichert wird', async () => {
    render(<Host locked />)
    await userEvent.click(screen.getByText('Öffnen'))
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect((screen.getByLabelText('Schliessen') as HTMLButtonElement).disabled).toBe(true)
  })
})
