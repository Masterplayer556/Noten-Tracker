import { describe, expect, it } from 'vitest'
import { smoothPath } from '../src/components/GradeChart'

/** y-Werte aller Kontrollpunkte der Bézier-Kurven ("C x1,y1 x2,y2 x,y") */
function controlYs(d: string): number[][] {
  return [...d.matchAll(/C([\d.e+-]+),([\d.e+-]+) ([\d.e+-]+),([\d.e+-]+) ([\d.e+-]+),([\d.e+-]+)/g)].map((m) => [Number(m[2]), Number(m[4])])
}

describe('smoothPath', () => {
  it('schiesst nicht über die Punkte hinaus (flach und lang, dann steil und kurz)', () => {
    // Noten 4 (Tag 0), 4.5 (Tag 30), 6 (Tag 32) – y nach unten wie im SVG
    const pts: [number, number][] = [
      [0, 200],
      [300, 175],
      [320, 100],
    ]
    const ys = controlYs(smoothPath(pts))
    expect(ys).toHaveLength(2)
    ys.forEach(([y1, y2], i) => {
      const lo = Math.min(pts[i][1], pts[i + 1][1])
      const hi = Math.max(pts[i][1], pts[i + 1][1])
      for (const y of [y1, y2]) {
        expect(y).toBeGreaterThanOrEqual(lo - 1e-9)
        expect(y).toBeLessThanOrEqual(hi + 1e-9)
      }
    })
  })
})
