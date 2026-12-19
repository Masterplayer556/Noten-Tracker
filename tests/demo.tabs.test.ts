// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { demoBackend } from '../src/data/demo'

describe('Demo in zwei Tabs (B39)', () => {
  it('überschreibt die Änderung des anderen Tabs nicht', async () => {
    localStorage.clear()
    const tabA = demoBackend()
    const tabB = demoBackend()
    const fromA = await tabA.insert('subjects', { name: 'Aus Tab A', color: '#2f4bd8' })
    await tabB.insert('subjects', { name: 'Aus Tab B', color: '#2f4bd8' })
    const names = (await tabA.load()).subjects.map((s) => s.name)
    expect(names).toContain('Aus Tab A')
    expect(names).toContain('Aus Tab B')
    expect((await tabB.load()).subjects.some((s) => s.id === fromA.id)).toBe(true)
    localStorage.clear()
  })
})
