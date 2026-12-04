import { createStore, useStore } from '@/lib/store.ts'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export interface InstallState {
  /** The browser offered an install prompt we can trigger. */
  canPrompt: boolean
  /** Already running as an installed app. */
  standalone: boolean
  /** iPhone or iPad in the browser: installing is a manual step from the share menu. */
  ios: boolean
}

const isStandalone = (): boolean =>
  (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches) ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

const isIos = (): boolean =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  // iPadOS reports itself as a Mac with a touch screen.
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

let deferred: BeforeInstallPromptEvent | null = null

export const installStore = createStore<InstallState>({
  canPrompt: false,
  standalone: typeof window !== 'undefined' ? isStandalone() : false,
  ios: typeof window !== 'undefined' ? isIos() : false,
})

export const useInstall = (): InstallState => useStore(installStore)

export function initInstall(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    installStore.set((s) => ({ ...s, canPrompt: true }))
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    installStore.set((s) => ({ ...s, canPrompt: false, standalone: true }))
  })
  matchMedia('(display-mode: standalone)').addEventListener('change', () => {
    installStore.set((s) => ({ ...s, standalone: isStandalone() }))
  })
}

/** Shows the browser's install prompt. Resolves to true when the app was installed. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  await deferred.prompt()
  const { outcome } = await deferred.userChoice
  deferred = null
  installStore.set((s) => ({ ...s, canPrompt: false }))
  return outcome === 'accepted'
}
