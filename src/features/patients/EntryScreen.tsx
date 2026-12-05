import { useEffect, useMemo, useState } from 'react'
import { Ban, ChevronRight, Copy, Share2, Trash2, Undo2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import {
  deleteAssessment,
  previousAssessment,
  restoreAssessment,
  updateAssessment,
  useAssessment,
  usePatient,
} from '@/data/repo.ts'
import { ACTIONS, type ActionId, type Assessment } from '@/data/types.ts'
import { runChecks } from '@/engine/checks.ts'
import { fmtFull, fmtInput, fmtWhen } from '@/engine/format.ts'
import { CORE_FIELDS, FIELDS } from '@/engine/fields.ts'
import { read } from '@/engine/phenotype.ts'
import { computeVac, ENGINE_VERSION } from '@/engine/vac.ts'
import { useDocumentTitle, useWide } from '@/lib/hooks.ts'
import { Screen } from '@/shell/AppShell.tsx'
import { Tex } from '@/tex/Tex.tsx'
import { Chip } from '@/ui/controls.tsx'
import { PatientPickerSheet } from '../measure/MeasureSheets.tsx'
import { ResultView } from '../measure/ResultView.tsx'
import { summaryText } from '../measure/summary.ts'

export default function EntryScreen() {
  const { id } = useParams()
  const entry = useAssessment(id)
  const patient = usePatient(entry?.patientId)
  const navigate = useNavigate()
  const wide = useWide()
  const [previous, setPrevious] = useState<Assessment | null>(null)
  const [note, setNote] = useState('')
  const [picking, setPicking] = useState(false)
  const [confirming, setConfirming] = useState(false)
  useDocumentTitle(entry ? `Medición ${fmtWhen(entry.measuredAt)}` : 'Medición')

  useEffect(() => {
    setNote(entry?.note ?? '')
  }, [entry?.id, entry?.note])

  useEffect(() => {
    let alive = true
    if (!entry?.patientId) {
      setPrevious(null)
      return
    }
    void previousAssessment(entry.patientId, entry.measuredAt).then((p) => {
      if (alive) setPrevious(p)
    })
    return () => {
      alive = false
    }
  }, [entry?.patientId, entry?.measuredAt])

  const computed = useMemo(() => {
    if (!entry) return null
    const out = computeVac({ ...entry.inputs, hr: entry.context.hr })
    if (!out.ok) return null
    const reading = read(out.result, {
      sbp: entry.inputs.sbp,
      dbp: entry.inputs.dbp,
      hr: entry.context.hr,
      vasopressor: entry.context.vasopressor,
      inotrope: entry.context.inotrope,
      vasodilator: entry.context.vasodilator,
      betaBlocker: entry.context.betaBlocker,
      hypoperfusion: entry.context.hypoperfusion,
    })
    return { result: out.result, reading, checks: runChecks(entry.inputs, out.result, entry.context) }
  }, [entry])

  const back = entry?.patientId ? `/pacientes/${entry.patientId}` : '/pacientes'

  if (entry === undefined) {
    return (
      <Screen title="Medición" back="/pacientes">
        <div className="page max-w-[50rem] pt-4 lg:pt-8">
          <div className="sheet h-64 animate-pulse bg-surface-2" aria-busy="true" aria-label="Cargando" />
        </div>
      </Screen>
    )
  }

  if (entry === null || !computed) {
    return (
      <Screen title="Medición" back="/pacientes">
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
          <Tex pose="ayuda" width={120} />
          <h2 className="text-xl">Esta medición ya no está</h2>
          <p className="text-ink-2">Puede haberse eliminado desde otro dispositivo.</p>
          <Link to="/pacientes" className="btn btn-action">
            Volver a pacientes
          </Link>
        </div>
      </Screen>
    )
  }

  const text = summaryText({
    inputs: entry.inputs,
    context: entry.context,
    result: computed.result,
    reading: computed.reading,
    alias: patient?.alias ?? null,
    at: entry.measuredAt,
  })

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text)
      toast('Copiado', { description: 'Pegalo en la evolución.' })
    } catch {
      toast('No se pudo copiar')
    }
  }
  const share = async (): Promise<void> => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text })
      } catch {
        // closed
      }
    } else await copy()
  }

  const toggle = (action: ActionId, on: boolean): void => {
    const prev = entry.actions
    const next: ActionId[] =
      action === 'none'
        ? on
          ? ['none']
          : []
        : on
          ? [...prev.filter((a) => a !== action && a !== 'none'), action]
          : prev.filter((a) => a !== action)
    void updateAssessment(entry.id, { actions: next })
  }

  return (
    <Screen title={`Medición · ${fmtWhen(entry.measuredAt)}`} back={back}>
      <div className="page max-w-[50rem] pt-4 lg:pt-8 lg:pb-12">
        <header>
          {wide && (
            <Link to={back} className="mb-1 inline-flex items-center gap-1 text-sm font-[620] text-ink-2 hover:text-ink">
              <ChevronRight className="size-4 rotate-180" />
              {patient ? patient.alias : 'Pacientes'}
            </Link>
          )}
          {/* On a phone the header is the heading; here goes the full date it has no room for. */}
          {wide ? (
            <h1 className="text-2xl">Medición del {fmtFull(entry.measuredAt)}</h1>
          ) : (
            <p className="text-md font-[620] first-letter:uppercase">{fmtFull(entry.measuredAt)}</p>
          )}
          <p className="mt-0.5 text-sm text-ink-2">
            {patient ? (
              <>
                De{' '}
                <Link to={`/pacientes/${patient.id}`} className="font-[620] text-ink underline">
                  {patient.alias}
                </Link>
              </>
            ) : (
              'Sin paciente asignado'
            )}
            {entry.engineVersion !== ENGINE_VERSION && ` · guardada con el motor ${entry.engineVersion}`}
          </p>
        </header>

        {entry.voidedAt && (
          <p className="mt-4 flex items-start gap-2 rounded-[var(--radius-md)] border border-rule-strong bg-surface-3 px-3.5 py-3 text-sm">
            <Ban className="mt-0.5 size-4 shrink-0" />
            <span>
              <strong className="font-[680]">Anulada el {fmtFull(entry.voidedAt)}.</strong> Sigue en la evolución,
              tachada, y no cuenta para la tendencia.
            </span>
          </p>
        )}

        <dl className="sheet mt-4 grid grid-cols-6 divide-x divide-rule overflow-hidden">
          {CORE_FIELDS.map((key) => (
            <div key={key} className="flex min-w-0 flex-col items-center px-1 py-2">
              <dt className="label-form">{FIELDS[key].label}</dt>
              <dd className="num text-md font-[680]">{fmtInput(entry.inputs[key], FIELDS[key].decimals)}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-5">
          <ResultView
            inputs={entry.inputs}
            context={entry.context}
            result={computed.result}
            reading={computed.reading}
            checks={computed.checks}
            previous={previous}
            measuredAt={entry.measuredAt}
            scenario={patient?.scenario}
          />
        </div>

        <section className="mt-8" aria-labelledby="que-se-hizo">
          <h2 id="que-se-hizo" className="text-lg">
            Qué se hizo después
          </h2>
          <p className="mt-0.5 text-sm text-ink-2">Aparece como una marca en la evolución del paciente.</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {ACTIONS.map((a) => (
              <Chip key={a.id} pressed={entry.actions.includes(a.id)} onPressedChange={(v) => toggle(a.id, v)}>
                {a.label}
              </Chip>
            ))}
          </div>
        </section>

        <section className="mt-6">
          <label htmlFor="nota-medicion" className="mb-1 block text-lg font-[650]">
            Nota
          </label>
          <textarea
            id="nota-medicion"
            className="field"
            rows={3}
            maxLength={1000}
            value={note}
            placeholder="Sin datos que identifiquen al paciente."
            onChange={(e) => setNote(e.currentTarget.value)}
            onBlur={() => {
              if (note.trim() !== entry.note) void updateAssessment(entry.id, { note })
            }}
          />
        </section>

        <section className="mt-8 flex flex-wrap gap-2 border-t border-rule pt-5">
          <button type="button" className="btn btn-line" onClick={() => void copy()}>
            <Copy />
            Copiar
          </button>
          <button type="button" className="btn btn-line" onClick={() => void share()}>
            <Share2 />
            Compartir
          </button>
          <button type="button" className="btn btn-line" onClick={() => setPicking(true)}>
            {patient ? 'Mover a otro paciente' : 'Asignar a un paciente'}
          </button>
          <button
            type="button"
            className="btn btn-line"
            onClick={async () => {
              const voiding = !entry.voidedAt
              await updateAssessment(entry.id, { voidedAt: voiding ? new Date().toISOString() : null })
              toast(voiding ? 'Medición anulada' : 'Medición restaurada', {
                description: voiding ? 'Queda tachada en la evolución.' : undefined,
              })
            }}
          >
            {entry.voidedAt ? <Undo2 /> : <Ban />}
            {entry.voidedAt ? 'Quitar la anulación' : 'Anular'}
          </button>
          {confirming ? (
            <div className="w-full rounded-[var(--radius-md)] border border-bad-mark bg-bad-bg p-3.5 text-bad">
              <p className="font-[650]">¿Eliminar esta medición?</p>
              <p className="mt-1 text-sm">
                Desaparece de la evolución. Si fue un error de carga, anularla la deja a la vista, tachada.
              </p>
              <div className="mt-3 flex gap-2">
                <button type="button" className="btn btn-line btn-sm" onClick={() => setConfirming(false)}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={async () => {
                    const removedId = entry.id
                    await deleteAssessment(removedId)
                    toast('Medición eliminada', {
                      action: { label: 'Deshacer', onClick: () => void restoreAssessment(removedId) },
                    })
                    void navigate(back, { replace: true })
                  }}
                >
                  <Trash2 />
                  Eliminar
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn btn-quiet text-bad" onClick={() => setConfirming(true)}>
              <Trash2 />
              Eliminar
            </button>
          )}
        </section>
      </div>

      <PatientPickerSheet
        open={picking}
        onOpenChange={setPicking}
        value={entry.patientId}
        onChange={(patientId) => {
          void updateAssessment(entry.id, { patientId })
          toast(patientId ? 'Medición asignada' : 'Medición sin paciente')
        }}
      />
    </Screen>
  )
}
