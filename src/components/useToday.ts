// Das heutige Datum, das sich um Mitternacht (und beim Zurückkehren in die App) selbst erneuert.
// Sonst blieb «heute» auf dem Tag stehen, an dem die Seite geöffnet wurde – z. B. galt ein Test von heute
// am nächsten Morgen noch als kommend.

import { useEffect, useState } from 'react'
import { todayKey, type DateKey } from '../lib/dates'

export function useToday(): DateKey {
  const [today, setToday] = useState(todayKey)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const update = () => {
      setToday(todayKey())
      clearTimeout(timer)
      const now = new Date()
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1)
      timer = setTimeout(update, midnight.getTime() - now.getTime())
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') update()
    }
    update()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
  return today
}
