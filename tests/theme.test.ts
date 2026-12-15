// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { applyTheme, loadTheme, nextTheme, THEME_KEY } from '../src/lib/theme'

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
  document.head.innerHTML =
    '<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0b0b0b" media="(prefers-color-scheme: dark)">'
})

const barColors = () => [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((m) => m.content)

describe('Darstellung (I5)', () => {
  it('ohne Wahl: wie das Gerät', () => {
    expect(loadTheme()).toBe('system')
  })
  it('wechselt wie das Gerät → hell → dunkel → wie das Gerät', () => {
    expect([nextTheme('system'), nextTheme('light'), nextTheme('dark')]).toEqual(['light', 'dark', 'system'])
  })
  it('dunkel: data-theme, gespeichert, Statusleiste dunkel', () => {
    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    expect(loadTheme()).toBe('dark')
    expect(barColors()).toEqual(['#0b0b0b', '#0b0b0b'])
  })
  it('zurück zu "wie das Gerät": nichts mehr erzwungen', () => {
    applyTheme('light')
    applyTheme('system')
    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
    expect(barColors()).toEqual(['#ffffff', '#0b0b0b'])
  })
})
