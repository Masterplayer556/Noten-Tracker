// @vitest-environment jsdom
// Lösch-Rückfrage: Ein doppeltes Enter darf nicht gleich auch bestätigen.
import { afterEach, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { ConfirmProvider, useConfirm } from '../src/components/Confirm'

afterEach(cleanup)

function Host({ danger }: { danger: boolean }) {
  const ask = useConfirm()
  const [answer, setAnswer] = useState('offen')
  return (
    <>
      <button onClick={async () => setAnswer((await ask({ text: 'Fach löschen?', ok: 'Löschen', danger })) ? 'ja' : 'nein')}>Fach löschen</button>
      <span data-testid="answer">{answer}</span>
    </>
  )
}

it('fokussiert bei gefährlichen Fragen «Abbrechen»: zweimal Enter löscht nicht', async () => {
  render(<ConfirmProvider><Host danger /></ConfirmProvider>)
  screen.getByRole('button', { name: 'Fach löschen' }).focus()
  await userEvent.keyboard('{Enter}')
  expect(document.activeElement?.textContent).toBe('Abbrechen')
  await userEvent.keyboard('{Enter}')
  expect(screen.getByTestId('answer').textContent).toBe('nein')
})

it('fokussiert bei harmlosen Fragen weiterhin «OK»', async () => {
  render(<ConfirmProvider><Host danger={false} /></ConfirmProvider>)
  await userEvent.click(screen.getByRole('button', { name: 'Fach löschen' }))
  expect(document.activeElement?.textContent).toBe('Löschen')
})
