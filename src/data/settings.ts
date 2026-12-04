import { createStore, readJson, useStore, writeJson } from '@/lib/store.ts'

export type ThemeChoice = 'light' | 'dark' | 'auto'

export interface Settings {
  theme: ThemeChoice
  /** The keypad moves to the next cell by itself once a value cannot grow. */
  autoAdvance: boolean
  /** Short vibration on keypad keys, where the device supports it. */
  haptics: boolean
  /** The welcome was read and the disclaimer accepted. */
  onboarded: boolean
  /** The install nudge was dismissed. */
  installDismissed: boolean
}

const KEY = 'ventriculos.settings'
const THEME_KEY = 'ventriculos.theme'

const DEFAULTS: Settings = {
  theme: 'light',
  autoAdvance: true,
  haptics: true,
  onboarded: false,
  installDismissed: false,
}

const SHELL = { light: '#0f4a3c', dark: '#071f19' } as const

export function resolveTheme(choice: ThemeChoice): 'light' | 'dark' {
  if (choice !== 'auto') return choice
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function applyTheme(choice: ThemeChoice): void {
  const theme = resolveTheme(choice)
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', SHELL[theme])
  try {
    // Read by the inline script in index.html before first paint.
    localStorage.setItem(THEME_KEY, choice)
  } catch {
    // ignore
  }
}

export const settingsStore = createStore<Settings>(readJson(KEY, DEFAULTS), (s) => {
  writeJson(KEY, s)
  applyTheme(s.theme)
})

export const useSettings = (): Settings => useStore(settingsStore)

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
  settingsStore.set((prev) => ({ ...prev, [key]: value }))
}

export function initSettings(): void {
  applyTheme(settingsStore.get().theme)
  if (typeof matchMedia === 'function') {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (settingsStore.get().theme === 'auto') applyTheme('auto')
    })
  }
}

/** One tap between day and night: the control a dim unit needs within reach. */
export function toggleTheme(): void {
  const current = resolveTheme(settingsStore.get().theme)
  setSetting('theme', current === 'dark' ? 'light' : 'dark')
}

export function buzz(ms = 8): void {
  if (!settingsStore.get().haptics) return
  try {
    navigator.vibrate?.(ms)
  } catch {
    // unsupported
  }
}
