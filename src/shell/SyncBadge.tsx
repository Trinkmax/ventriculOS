import { Cloud, CloudAlert, CloudOff, HardDrive, RefreshCw } from 'lucide-react'
import { usePendingCount } from '@/data/repo.ts'
import { useSync } from '@/data/sync.ts'
import { fmtAgo } from '@/engine/format.ts'
import { useNow, useOnline } from '@/lib/hooks.ts'

export interface SyncView {
  icon: typeof Cloud
  label: string
  detail: string
  spinning: boolean
  attention: boolean
}

/** Where the chart is right now, in words: on this device, in the cloud, or waiting for network. */
export function useSyncView(): SyncView {
  const sync = useSync()
  const pending = usePendingCount()
  const online = useOnline()
  const now = useNow()

  if (!sync.userId) {
    return {
      icon: HardDrive,
      label: 'En este dispositivo',
      detail: online ? 'Sin cuenta: los datos no salen de acá.' : 'Sin conexión. Todo sigue funcionando.',
      spinning: false,
      attention: false,
    }
  }
  if (!online || sync.phase === 'offline') {
    return {
      icon: CloudOff,
      label: 'Sin conexión',
      detail: pending > 0 ? `${pending} sin subir. Se envían cuando vuelva la red.` : 'Todo guardado en el dispositivo.',
      spinning: false,
      attention: pending > 0,
    }
  }
  if (sync.phase === 'syncing') {
    return { icon: RefreshCw, label: 'Sincronizando', detail: 'Subiendo cambios…', spinning: true, attention: false }
  }
  if (sync.phase === 'error') {
    return {
      icon: CloudAlert,
      label: 'No se pudo sincronizar',
      detail: 'Tus datos están a salvo en el dispositivo. Reintentamos solos.',
      spinning: false,
      attention: true,
    }
  }
  return {
    icon: Cloud,
    label: 'Sincronizado',
    detail: sync.lastSyncedAt ? `Última vez ${fmtAgo(sync.lastSyncedAt, now)}.` : 'Al día.',
    spinning: false,
    attention: false,
  }
}
