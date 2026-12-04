import { useEffect, useState, useSyncExternalStore } from 'react'

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (fn) => {
      const mq = matchMedia(query)
      mq.addEventListener('change', fn)
      return () => mq.removeEventListener('change', fn)
    },
    () => matchMedia(query).matches,
    () => false,
  )
}

/** Wide layout: rail on the left, entry and result side by side. */
export const useWide = (): boolean => useMediaQuery('(min-width: 64rem)')

/** Finger-first device: the on-screen keypad replaces the system keyboard. */
export const useTouch = (): boolean => useMediaQuery('(pointer: coarse)')

export function useOnline(): boolean {
  return useSyncExternalStore(
    (fn) => {
      window.addEventListener('online', fn)
      window.addEventListener('offline', fn)
      return () => {
        window.removeEventListener('online', fn)
        window.removeEventListener('offline', fn)
      }
    },
    () => navigator.onLine,
    () => true,
  )
}

/** Re-renders on an interval so "hace 5 min" stays true while the screen is open. */
export function useNow(everyMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), everyMs)
    return () => clearInterval(id)
  }, [everyMs])
  return now
}

export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title ? `${title} · ventriculOS` : 'ventriculOS · Acoplamiento ventrículo-arterial'
  }, [title])
}
