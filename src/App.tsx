import { lazy, useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router'
import { Toaster } from 'sonner'
import { MeasureScreen } from './features/measure/MeasureScreen.tsx'
import { NotFoundScreen } from './features/NotFoundScreen.tsx'
import { Onboarding } from './features/Onboarding.tsx'
import { useWide } from './lib/hooks.ts'
import { PwaPrompts } from './pwa/PwaPrompts.tsx'
import { AppShell } from './shell/AppShell.tsx'

// Medir is the app; everything else loads when it is first opened.
const PatientsScreen = lazy(() => import('./features/patients/PatientsScreen.tsx'))
const PatientScreen = lazy(() => import('./features/patients/PatientScreen.tsx'))
const EntryScreen = lazy(() => import('./features/patients/EntryScreen.tsx'))
const LearnScreen = lazy(() => import('./features/learn/LearnScreen.tsx'))
const AccountScreen = lazy(() => import('./features/account/AccountScreen.tsx'))

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    // A link to a section of a page scrolls itself.
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

function Toasts() {
  const wide = useWide()
  return (
    <Toaster
      position={wide ? 'bottom-right' : 'top-center'}
      offset={wide ? 20 : 'calc(var(--topbar-h) + var(--safe-t) + 8px)'}
      mobileOffset={{ top: 'calc(var(--topbar-h) + var(--safe-t) + 8px)' }}
      duration={4500}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-full items-center gap-3 rounded-[var(--radius-md)] border border-ink bg-ink px-4 py-3 text-sm text-surface shadow-[var(--shadow-pop)]',
          title: 'font-[600]',
          description: 'text-surface/80',
          actionButton:
            'ml-auto shrink-0 rounded-[var(--radius-sm)] bg-action px-3 py-2 text-sm font-[650] text-on-action',
          cancelButton: 'shrink-0 rounded-[var(--radius-sm)] px-2 py-2 text-sm font-[600] text-surface/80',
        },
      }}
    />
  )
}

export function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<MeasureScreen />} />
          <Route path="medicion/:id" element={<EntryScreen />} />
          <Route path="pacientes" element={<PatientsScreen />} />
          <Route path="pacientes/:id" element={<PatientScreen />} />
          <Route path="aprender" element={<LearnScreen />} />
          <Route path="cuenta" element={<AccountScreen />} />
          <Route path="*" element={<NotFoundScreen />} />
        </Route>
      </Routes>
      <Onboarding />
      <PwaPrompts />
      <Toasts />
    </BrowserRouter>
  )
}
