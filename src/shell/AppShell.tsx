import { Suspense, type ReactNode } from 'react'
import { Activity, BedDouble, BookOpen, Moon, Sun, UserRound } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { toggleTheme, useSettings, resolveTheme } from '@/data/settings.ts'
import { cn } from '@/lib/cn.ts'
import { useWide } from '@/lib/hooks.ts'
import { TexFace } from '@/tex/Tex.tsx'
import { useSyncView } from './SyncBadge.tsx'

const TABS = [
  { to: '/', label: 'Medir', icon: Activity, end: true },
  { to: '/pacientes', label: 'Pacientes', icon: BedDouble, end: false },
  { to: '/aprender', label: 'Aprender', icon: BookOpen, end: false },
] as const

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('text-[1.0625rem] leading-none tracking-[-0.01em] text-on-shell', className)}>
      <span className="font-[480]">ventricul</span>
      <span className="font-[800]">OS</span>
    </span>
  )
}

export function ThemeButton({ className }: { className?: string }) {
  const { theme } = useSettings()
  const dark = resolveTheme(theme) === 'dark'
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={cn('btn btn-shell btn-icon btn-sm', className)}
      aria-label={dark ? 'Cambiar a modo día' : 'Cambiar a modo noche'}
      title={dark ? 'Modo día' : 'Modo noche'}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  )
}

function Rail() {
  const sync = useSyncView()
  const SyncIcon = sync.icon
  return (
    <aside
      className="on-shell fixed inset-y-0 left-0 z-30 flex w-[var(--rail-w)] flex-col bg-shell text-on-shell"
      aria-label="Navegación"
    >
      <NavLink to="/" className="flex h-[4.5rem] items-center gap-3 px-5" aria-label="ventriculOS, ir a Medir">
        <TexFace width={40} />
        <Wordmark className="text-[1.1875rem]" />
      </NavLink>

      <nav className="mt-2 flex flex-col gap-1 px-3">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'relative flex h-11 items-center gap-3 rounded-[var(--radius-sm)] px-3 font-[560] transition-colors duration-150',
                isActive ? 'bg-shell-lo text-on-shell' : 'text-on-shell-dim hover:bg-shell-hi hover:text-on-shell',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-full bg-action transition-opacity duration-150',
                    isActive ? 'opacity-100' : 'opacity-0',
                  )}
                />
                <Icon className="size-[1.125rem] shrink-0" strokeWidth={isActive ? 2.4 : 2} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-1 border-t border-shell-rule px-3 py-3">
        <NavLink
          to="/cuenta"
          className={({ isActive }) =>
            cn(
              'flex min-h-14 items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-left transition-colors duration-150',
              isActive ? 'bg-shell-lo' : 'hover:bg-shell-hi',
            )
          }
        >
          <SyncIcon
            className={cn('size-[1.125rem] shrink-0', sync.spinning && 'animate-spin', sync.attention && 'text-action')}
          />
          <span className="min-w-0">
            <span className="block text-sm font-[600] text-on-shell">{sync.label}</span>
            <span className="block truncate text-xs text-on-shell-dim">Cuenta y ajustes</span>
          </span>
        </NavLink>
        <div className="flex items-center justify-between px-3 pt-1">
          <span className="label-form !text-on-shell-dim">Tema</span>
          <ThemeButton />
        </div>
      </div>
    </aside>
  )
}

function TabBar() {
  return (
    <nav
      aria-label="Secciones"
      className="on-shell no-print fixed inset-x-0 bottom-0 z-30 bg-shell"
      style={{ paddingBottom: 'var(--safe-b)' }}
    >
      <ul className="mx-auto flex h-[var(--tabbar-h)] max-w-xl items-stretch">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'relative flex h-full flex-col items-center justify-center gap-1 text-xs font-[620] transition-colors duration-150',
                  isActive ? 'text-on-shell' : 'text-on-shell-dim',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute top-0 h-[3px] w-10 rounded-b-full bg-action transition-opacity duration-150',
                      isActive ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                  <Icon className="size-[1.375rem]" strokeWidth={isActive ? 2.4 : 2} />
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function AppShell() {
  const wide = useWide()
  return (
    <div className="min-h-dvh bg-ground">
      <a
        href="#contenido"
        className="btn btn-action sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-3 focus-visible:left-3 focus-visible:z-50"
      >
        Saltar al contenido
      </a>
      {wide ? <Rail /> : <TabBar />}
      <div className={cn(wide && 'pl-[var(--rail-w)]')}>
        {/* The shell stays put while a screen's code arrives. */}
        <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
          <Outlet />
        </Suspense>
      </div>
    </div>
  )
}

/**
 * One screen of the app. On a phone the title sits in the green header; on a
 * wide screen the rail already carries the brand, so the title is printed on
 * the paper like a form's heading.
 */
export function Screen({
  title,
  back,
  lead,
  actions,
  children,
  bleed = false,
  dock,
}: {
  title: string
  /** Path the back button returns to. Omit on the three top-level tabs. */
  back?: string
  /** Replaces the wordmark in the phone header (the patient selector on Medir). */
  lead?: ReactNode
  actions?: ReactNode
  children: ReactNode
  /** The screen manages its own padding and columns. */
  bleed?: boolean
  /** Fixed above the tab bar on a phone: keypad or primary actions. */
  dock?: ReactNode
}) {
  const wide = useWide()
  const sync = useSyncView()
  const SyncIcon = sync.icon
  const { pathname } = useLocation()

  if (wide) {
    return (
      <main id="contenido" className="min-h-dvh">
        {children}
      </main>
    )
  }

  return (
    <>
      <header
        className="on-shell no-print fixed inset-x-0 top-0 z-30 bg-shell text-on-shell"
        style={{ paddingTop: 'var(--safe-t)' }}
      >
        <div className="flex h-[var(--topbar-h)] items-center gap-2 px-3">
          {back ? (
            <NavLink to={back} className="btn btn-shell btn-icon btn-sm" aria-label="Volver">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </NavLink>
          ) : (
            <NavLink to="/" aria-label="ventriculOS, ir a Medir" className="flex shrink-0 items-center px-1">
              <TexFace width={36} />
            </NavLink>
          )}
          <div className="min-w-0 flex-1">
            {lead ?? (back ? <h1 className="truncate text-md font-[650]">{title}</h1> : <Wordmark />)}
          </div>
          {actions}
          {pathname !== '/cuenta' && (
            <NavLink to="/cuenta" className="btn btn-shell btn-icon btn-sm" aria-label={`Cuenta. ${sync.label}`}>
              {sync.label === 'En este dispositivo' ? (
                <UserRound />
              ) : (
                <SyncIcon className={cn(sync.spinning && 'animate-spin', sync.attention && 'text-action')} />
              )}
            </NavLink>
          )}
          <ThemeButton />
        </div>
      </header>
      <main
        id="contenido"
        className={cn(!bleed && 'px-safe')}
        style={{
          paddingTop: 'calc(var(--topbar-h) + var(--safe-t))',
          paddingBottom: dock ? undefined : 'calc(var(--tabbar-h) + var(--safe-b) + 1.5rem)',
        }}
      >
        {children}
      </main>
      {dock}
    </>
  )
}
