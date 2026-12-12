import { useState } from 'react'
import { applyTheme, loadTheme, nextTheme, THEME_LABEL, type Theme } from '../lib/theme'

const ICON: Record<Theme, string> = { system: '◐', light: '☀', dark: '☾' }

/** Knopf im Kopf: wechselt wie das Gerät → hell → dunkel */
export function ThemeButton() {
  const [theme, setTheme] = useState<Theme>(loadTheme)
  const next = nextTheme(theme)
  return (
    <button
      className="btn h-11 w-11 p-0 text-lg"
      title={`Darstellung: ${THEME_LABEL[theme]} (tippen für ${THEME_LABEL[next]})`}
      aria-label={`Darstellung: ${THEME_LABEL[theme]}. Wechseln zu ${THEME_LABEL[next]}`}
      onClick={() => {
        applyTheme(next)
        setTheme(next)
      }}
    >
      <span aria-hidden>{ICON[theme]}</span>
    </button>
  )
}
