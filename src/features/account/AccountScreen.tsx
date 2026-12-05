import { useEffect, useId, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Download, Eye, EyeOff, LogOut, RefreshCw, Share, SquarePlus, Trash2, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { resetDraft } from '@/data/draft.ts'
import { countAll, deleteEverything, usePendingCount, wipeLocal } from '@/data/repo.ts'
import { setSetting, useSettings, type ThemeChoice } from '@/data/settings.ts'
import { isValidPassword, isValidUsername, USERNAME_MAX } from '@/data/account.ts'
import { cloudConfigured } from '@/data/supabase.ts'
import { authCopy, signIn, signOut, signUp, syncNow, useSync } from '@/data/sync.ts'
import { ENGINE_VERSION } from '@/engine/vac.ts'
import { cn } from '@/lib/cn.ts'
import { useDocumentTitle, useOnline } from '@/lib/hooks.ts'
import { promptInstall, useInstall } from '@/pwa/install.ts'
import { Screen } from '@/shell/AppShell.tsx'
import { useSyncView } from '@/shell/SyncBadge.tsx'
import { Tex, TexSays } from '@/tex/Tex.tsx'
import { Segmented, SwitchRow } from '@/ui/controls.tsx'
import { exportCsv, exportJson } from './export.ts'

function Block({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  const auto = useId()
  const hid = id ?? auto
  return (
    <section aria-labelledby={hid} className="mt-8 first:mt-0">
      <h2 id={hid} className="text-lg">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

type Mode = 'signup' | 'signin'

function AuthForm() {
  const [mode, setMode] = useState<Mode>('signup')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const online = useOnline()

  const usernameOk = isValidUsername(username)
  const passwordOk = isValidPassword(password)
  const ready = usernameOk && (mode === 'signin' ? password.length > 0 : passwordOk)

  const submit = async (): Promise<void> => {
    if (!ready || busy) return
    setBusy(true)
    setError(null)
    const res = mode === 'signup' ? await signUp(username, password) : await signIn(username, password)
    setBusy(false)
    if (res.ok) {
      toast(mode === 'signup' ? 'Cuenta creada' : 'Sesión iniciada', {
        description: 'Tus mediciones de este dispositivo ya se están subiendo.',
      })
      return
    }
    setError(authCopy(res.failure))
    if (res.failure === 'exists') setMode('signin')
  }

  return (
    <form
      className="sheet flex flex-col gap-4 p-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <Segmented<Mode>
        label="Crear cuenta o ingresar"
        value={mode}
        onChange={(m) => {
          setMode(m)
          setError(null)
        }}
        options={[
          { id: 'signup', label: 'Crear cuenta' },
          { id: 'signin', label: 'Ya tengo cuenta' },
        ]}
        className="w-full"
      />
      <div>
        <label htmlFor="cuenta-usuario" className="mb-1 block text-sm font-[620]">
          Usuario
        </label>
        <input
          id="cuenta-usuario"
          className="field lowercase placeholder:normal-case"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={USERNAME_MAX + 8}
          placeholder={mode === 'signup' ? 'dra.gomez' : undefined}
          value={username}
          aria-describedby="cuenta-usuario-ayuda"
          aria-invalid={username.trim().length > 0 && !usernameOk ? true : undefined}
          onChange={(e) => setUsername(e.currentTarget.value)}
        />
        <p id="cuenta-usuario-ayuda" className={cn('mt-1 text-xs', username.trim().length > 0 && !usernameOk ? 'text-warn' : 'text-ink-3')}>
          {mode === 'signup'
            ? 'De 3 a 32 letras, números, punto o guion. No es un email: elegí un nombre que recuerdes.'
            : 'El nombre que elegiste al crear la cuenta, sin arroba.'}
        </p>
      </div>
      <div>
        <label htmlFor="cuenta-clave" className="mb-1 block text-sm font-[620]">
          Contraseña
        </label>
        <div className="relative">
          <input
            id="cuenta-clave"
            className="field pr-12"
            type={show ? 'text' : 'password'}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            value={password}
            aria-describedby={mode === 'signup' ? 'cuenta-clave-ayuda' : undefined}
            onChange={(e) => setPassword(e.currentTarget.value)}
          />
          <button
            type="button"
            className="btn btn-quiet btn-icon btn-sm absolute top-1/2 right-1 -translate-y-1/2"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            aria-pressed={show}
          >
            {show ? <EyeOff /> : <Eye />}
          </button>
        </div>
        {mode === 'signup' && (
          <p id="cuenta-clave-ayuda" className={cn('mt-1 text-xs', password.length > 0 && !passwordOk ? 'text-warn' : 'text-ink-3')}>
            {password.length > 8 && !passwordOk ? 'Demasiado larga: hasta 72 caracteres. ' : 'Al menos 8 caracteres. '}
            Como la cuenta no tiene email, no hay forma de recuperarla: guardala en tu gestor de contraseñas.
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-[var(--radius-sm)] bg-bad-bg px-3 py-2.5 text-sm text-bad">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={2.4} />
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-action btn-block" disabled={!ready || busy || !online}>
        {busy && <RefreshCw className="animate-spin" />}
        {mode === 'signup' ? 'Crear cuenta y sincronizar' : 'Ingresar'}
      </button>
      {!online && <p className="text-sm text-ink-2">Sin conexión. Podés seguir midiendo; la cuenta se crea cuando vuelva la red.</p>}
    </form>
  )
}

function SignedIn() {
  const sync = useSync()
  const view = useSyncView()
  const pending = usePendingCount()
  const [leaving, setLeaving] = useState<null | 'confirm' | 'unsent' | 'busy'>(null)
  const Icon = view.icon

  const leave = async (discardUnsent: boolean): Promise<void> => {
    setLeaving('busy')
    const done = await signOut({ discardUnsent })
    if (!done) {
      setLeaving('unsent')
      return
    }
    resetDraft(null)
    setLeaving(null)
    toast('Sesión cerrada', { description: 'Los datos siguen en tu cuenta.' })
  }

  return (
    <div className="sheet rows overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3.5">
        <Icon className={cn('size-5 shrink-0', view.spinning && 'animate-spin', view.attention && 'text-warn')} />
        <div className="min-w-0 flex-1">
          <p className="font-[650]">{view.label}</p>
          <p className="text-sm text-ink-2">{view.detail}</p>
        </div>
        <button type="button" className="btn btn-line btn-sm" onClick={() => void syncNow()} disabled={view.spinning}>
          Sincronizar
        </button>
      </div>
      <div className="px-4 py-3.5">
        <p className="label-form">Cuenta</p>
        <p className="mt-0.5 truncate font-[560]">{sync.account}</p>
        {pending > 0 && (
          <p className="mt-1 text-sm text-ink-2">
            {pending} {pending === 1 ? 'cambio' : 'cambios'} sin subir todavía.
          </p>
        )}
      </div>
      <div className="px-4 py-3.5">
        {leaving === null && (
          <button type="button" className="btn btn-line" onClick={() => setLeaving('confirm')}>
            <LogOut />
            Cerrar sesión
          </button>
        )}
        {(leaving === 'confirm' || leaving === 'busy') && (
          <div>
            <p className="font-[650]">¿Cerrar sesión en este dispositivo?</p>
            <p className="mt-1 text-sm text-ink-2">
              Los pacientes y mediciones se quitan de acá y quedan en tu cuenta. Vuelven cuando ingreses.
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" className="btn btn-line btn-sm" onClick={() => setLeaving(null)} disabled={leaving === 'busy'}>
                Cancelar
              </button>
              <button type="button" className="btn btn-ink btn-sm" onClick={() => void leave(false)} disabled={leaving === 'busy'}>
                {leaving === 'busy' && <RefreshCw className="animate-spin" />}
                Cerrar sesión
              </button>
            </div>
          </div>
        )}
        {leaving === 'unsent' && (
          <div className="rounded-[var(--radius-md)] border border-warn-mark bg-warn-bg p-3.5 text-warn">
            <p className="font-[650]">Hay cambios que no llegaron a la nube</p>
            <p className="mt-1 text-sm">Si cerrás sesión ahora se pierden. Con conexión, reintentá primero.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-line btn-sm" onClick={() => setLeaving(null)}>
                Cancelar
              </button>
              <button type="button" className="btn btn-line btn-sm" onClick={() => void leave(false)}>
                Reintentar
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => void leave(true)}>
                Cerrar igual
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function InstallBlock() {
  const { canPrompt, standalone, ios } = useInstall()
  if (standalone) {
    return (
      <p className="flex items-center gap-2 rounded-[var(--radius-md)] bg-ok-bg px-3.5 py-3 text-ok">
        <Check className="size-4 shrink-0" strokeWidth={3} />
        <span className="font-[620]">Instalada en este dispositivo.</span>
      </p>
    )
  }
  return (
    <div className="sheet flex flex-col gap-3 p-4">
      <p className="text-ink-2">
        Instalada abre a pantalla completa desde el inicio del teléfono y calcula sin red, como cualquier app.
      </p>
      {canPrompt ? (
        <button
          type="button"
          className="btn btn-action self-start"
          onClick={async () => {
            if (await promptInstall()) toast('medicOS instalada')
          }}
        >
          <Download />
          Instalar medicOS
        </button>
      ) : ios ? (
        <ol className="flex flex-col gap-2 text-sm">
          <li className="flex items-center gap-2">
            <Share className="size-4 shrink-0" />
            En Safari, tocá <strong className="font-[650]">Compartir</strong>.
          </li>
          <li className="flex items-center gap-2">
            <SquarePlus className="size-4 shrink-0" />
            Elegí <strong className="font-[650]">Agregar a inicio</strong>.
          </li>
        </ol>
      ) : (
        <p className="text-sm text-ink-2">
          En Chrome o Edge, abrí el menú del navegador y elegí <strong className="font-[650] text-ink">Instalar</strong>.
        </p>
      )}
    </div>
  )
}

function DataBlock() {
  const sync = useSync()
  const counts = useLiveQuery(countAll, [])
  const [confirming, setConfirming] = useState(false)
  const total = (counts?.patients ?? 0) + (counts?.assessments ?? 0)

  return (
    <div className="sheet rows overflow-hidden">
      <div className="px-4 py-3.5">
        <p className="font-[560]">
          <span className="num">{counts?.patients ?? '—'}</span> {counts?.patients === 1 ? 'paciente' : 'pacientes'} ·{' '}
          <span className="num">{counts?.assessments ?? '—'}</span>{' '}
          {counts?.assessments === 1 ? 'medición' : 'mediciones'}
        </p>
        <p className="mt-0.5 text-sm text-ink-2">
          Solo alias y números: la app no guarda nombre, documento ni historia clínica.
        </p>
        {cloudConfigured && (
          <p className="mt-1.5 max-w-[70ch] text-sm text-ink-2">
            Cuando le preguntás algo a Tex, los valores y la lectura de esa medición viajan a una inteligencia artificial
            (Claude, de Anthropic) para armar la respuesta. El alias, la cama y tus notas no viajan nunca, y medicOS no
            guarda las preguntas ni las respuestas.
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2 px-4 py-3.5">
        <button
          type="button"
          className="btn btn-line"
          disabled={!counts || counts.assessments === 0}
          onClick={async () => {
            const n = await exportCsv()
            toast('Planilla descargada', { description: `${n} ${n === 1 ? 'medición' : 'mediciones'}, lista para Excel.` })
          }}
        >
          <Download />
          Planilla (CSV)
        </button>
        <button
          type="button"
          className="btn btn-line"
          disabled={total === 0}
          onClick={async () => {
            await exportJson()
            toast('Copia descargada')
          }}
        >
          <Download />
          Copia completa (JSON)
        </button>
      </div>
      <div className="px-4 py-3.5">
        {confirming ? (
          <div className="rounded-[var(--radius-md)] border border-bad-mark bg-bad-bg p-3.5 text-bad">
            <p className="font-[650]">¿Borrar todos los pacientes y mediciones?</p>
            <p className="mt-1 text-sm">
              {sync.userId
                ? 'Se borran de este dispositivo, de tu cuenta y de tus otros dispositivos. No se puede deshacer.'
                : 'Se borran de este dispositivo. No hay copia en otro lado: no se puede deshacer.'}
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" className="btn btn-line btn-sm" onClick={() => setConfirming(false)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={async () => {
                  if (sync.userId) await deleteEverything()
                  else await wipeLocal()
                  resetDraft(null)
                  setConfirming(false)
                  toast('Datos borrados')
                }}
              >
                <Trash2 />
                Borrar todo
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn btn-quiet -ml-3 text-bad" disabled={total === 0} onClick={() => setConfirming(true)}>
            <Trash2 />
            Borrar todo
          </button>
        )}
      </div>
    </div>
  )
}

const THEMES: readonly { id: ThemeChoice; label: string }[] = [
  { id: 'light', label: 'Día' },
  { id: 'dark', label: 'Noche' },
  { id: 'auto', label: 'Automático' },
]

export default function AccountScreen() {
  useDocumentTitle('Cuenta y ajustes')
  const sync = useSync()
  const settings = useSettings()
  const [canVibrate, setCanVibrate] = useState(false)

  useEffect(() => {
    setCanVibrate(typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches)
  }, [])

  return (
    <Screen title="Cuenta y ajustes" back="/">
      <div className="page max-w-[44rem] pt-4 lg:pt-8 lg:pb-16">
        <h1 className="hidden text-2xl lg:block">Cuenta y ajustes</h1>

        <div className="lg:mt-6">
          <Block title={sync.userId ? 'Tu cuenta' : 'Llevá tus pacientes a otro dispositivo'}>
            {!cloudConfigured ? (
              <p className="sheet p-4 text-ink-2">
                Esta instalación no tiene la nube configurada. Todo funciona y queda guardado en este dispositivo.
              </p>
            ) : sync.booting ? (
              <div className="sheet h-32 animate-pulse bg-surface-2" aria-busy="true" aria-label="Cargando la cuenta" />
            ) : sync.userId ? (
              <SignedIn />
            ) : (
              <div className="flex flex-col gap-4">
                <TexSays>
                  Sin cuenta, todo queda en este dispositivo y nada sale de acá. Con una cuenta, lo que midas en el
                  teléfono aparece en la computadora, y no se pierde si cambiás de equipo. Es un usuario y una
                  contraseña: no te pido email.
                </TexSays>
                <AuthForm />
              </div>
            )}
          </Block>

          <Block title="Preferencias">
            <div className="sheet rows overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                <div>
                  <p className="font-[560]">Tema</p>
                  <p className="text-sm text-ink-2">Noche baja el brillo para la sala a oscuras.</p>
                </div>
                <Segmented<ThemeChoice> label="Tema" value={settings.theme} onChange={(t) => setSetting('theme', t)} options={THEMES} />
              </div>
              <div className="px-4">
                <SwitchRow
                  label="Avance automático"
                  hint="En el teclado de la app, pasa al dato siguiente cuando el valor está completo."
                  checked={settings.autoAdvance}
                  onChange={(v) => setSetting('autoAdvance', v)}
                />
              </div>
              {canVibrate && (
                <div className="px-4">
                  <SwitchRow
                    label="Vibración al tipear"
                    hint="Un toque corto en cada tecla. Con guantes ayuda a saber que entró."
                    checked={settings.haptics}
                    onChange={(v) => setSetting('haptics', v)}
                  />
                </div>
              )}
            </div>
          </Block>

          <Block title="Instalar la app">
            <InstallBlock />
          </Block>

          <Block title="Tus datos">
            <DataBlock />
          </Block>

          <Block title="Acerca de">
            <div className="flex items-start gap-4">
              <Tex pose="ayuda" width={84} className="mt-1" />
              <div className="min-w-0 text-sm text-ink-2">
                <p>
                  <strong className="font-[680] text-ink">medicOS apoya la decisión, no la toma.</strong> Calcula el
                  acoplamiento ventrículo-arterial izquierdo con el método de latido único y lo lee con la matriz de
                  tratamiento publicada. No indica dosis ni reemplaza el juicio clínico, y no hay ensayos que prueben
                  mejores resultados al guiar la terapia con él.
                </p>
                <p className="mt-2">
                  <Link to="/aprender#referencias" className="font-[620] text-ink underline">
                    Ver las fuentes
                  </Link>
                </p>
                <p className="num mt-2 text-xs text-ink-3">
                  Versión {__APP_VERSION__} · motor {ENGINE_VERSION}
                </p>
              </div>
            </div>
          </Block>
        </div>
      </div>
    </Screen>
  )
}
