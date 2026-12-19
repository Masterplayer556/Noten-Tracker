import { expect, it } from 'vitest'
import { friendlyError } from '../src/lib/supabase'

it('übersetzt die RLS-Meldung für nicht freigeschaltete Konten (B40)', () => {
  const err = { code: '42501', message: 'new row violates row-level security policy for table "subjects"' }
  expect(friendlyError(err)).toMatch(/nicht freigeschaltet/)
})

it('erklärt die Sperre wegen aufgebrauchtem Kontingent', () => {
  expect(friendlyError(new Error('Service for this project is restricted due to the following violations: exceed_egress_quota.'))).toMatch(/Gratis-Kontingent/)
})
