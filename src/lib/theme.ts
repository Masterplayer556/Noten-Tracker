// Darstellung (Schweizer Stil): wie das Gerät (System), immer hell (weiss) oder immer dunkel (schwarz).
// Gilt pro Gerät (localStorage), damit es schon vor dem Anmelden und ohne Laden stimmt.
// index.html setzt data-theme schon vor dem ersten Bild (kein Aufblitzen); hier wird es beim Umschalten geändert.

export type Theme = 'system' | 'light' | 'dark'

export const THEME_KEY = 'noten-tracker-theme'
export const THEMES: Theme[] = ['system', 'light', 'dark']
export const THEME_LABEL: Record<Theme, string> = { system: 'wie das Gerät', light: 'hell', dark: 'dunkel' }

/** Farbe der Statusleiste (wie --paper in index.css) */
const BAR_COLOR = { light: '#ffffff', dark: '#0b0b0b' }

export function loadTheme(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY)
    return t === 'light' || t === 'dark' ? t : 'system'
  } catch {
    return 'system'
  }
}

export function nextTheme(t: Theme): Theme {
  return THEMES[(THEMES.indexOf(t) + 1) % THEMES.length]
}

export function applyTheme(t: Theme): void {
  try {
    if (t === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, t)
  } catch {
    /* ohne Speicher gilt es nur bis zum Neuladen */
  }
  const root = document.documentElement
  if (t === 'system') delete root.dataset.theme
  else root.dataset.theme = t
  // Statusleiste (iPhone/Android): bei fester Wahl beide Einträge auf diese Farbe, sonst je nach System
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const systemColor = (meta.getAttribute('media') ?? '').includes('dark') ? BAR_COLOR.dark : BAR_COLOR.light
    meta.content = t === 'system' ? systemColor : BAR_COLOR[t]
  }
}
