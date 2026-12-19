// @vitest-environment jsdom
// «heute» erneuert sich um Mitternacht (B41)
import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { useToday } from '../src/components/useToday'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('springt nach Mitternacht auf den neuen Tag', () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 18, 23, 59, 0) })
  const { result } = renderHook(() => useToday())
  expect(result.current).toBe('2026-12-18')
  act(() => vi.advanceTimersByTime(2 * 60_000))
  expect(result.current).toBe('2026-12-19')
})
