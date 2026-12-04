import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { initSettings } from './data/settings.ts'
import { initSync } from './data/sync.ts'
import './styles/index.css'

initSettings()
initSync()

// Ask the browser not to evict the chart when the device runs low on space.
void navigator.storage?.persist?.().catch(() => undefined)

const root = document.getElementById('root')
if (!root) throw new Error('#root missing')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
