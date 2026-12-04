import { useEffect } from 'react'
import { toast } from 'sonner'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { initInstall } from './install.ts'

let installReady = false

/**
 * Service-worker life cycle, in the clinician's terms: "ready to work offline"
 * once, and "there is a new version" with a button, never a silent reload under
 * a half-typed measurement.
 */
export function PwaPrompts() {
  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      // A phone left open on the ward for days still learns about new versions.
      setInterval(() => {
        if (navigator.onLine) void registration.update()
      }, 60 * 60 * 1000)
    },
  })

  useEffect(() => {
    if (installReady) return
    installReady = true
    initInstall()
  }, [])

  useEffect(() => {
    if (!offlineReady) return
    toast('Lista para usar sin conexión', {
      description: 'Ya podés abrir y calcular aunque no haya red.',
    })
    setOfflineReady(false)
  }, [offlineReady, setOfflineReady])

  useEffect(() => {
    if (!needRefresh) return
    toast('Hay una versión nueva', {
      id: 'actualizacion',
      description: 'Tus datos y lo que estés tipeando se conservan.',
      duration: Infinity,
      action: { label: 'Actualizar', onClick: () => void updateServiceWorker(true) },
    })
  }, [needRefresh, updateServiceWorker])

  return null
}
