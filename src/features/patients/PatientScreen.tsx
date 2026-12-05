import { useEffect, useState } from 'react'
import { Archive, ArchiveRestore, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { FlowSheet } from '@/charts/FlowSheet.tsx'
import { PhenotypeMap } from '@/charts/PhenotypeMap.tsx'
import { deletePatient, updatePatient, usePatient, usePatientAssessments } from '@/data/repo.ts'
import { actionShort, SCENARIOS, scenarioLabel, type Patient, type Scenario } from '@/data/types.ts'
import { fmtE, fmtWhen } from '@/engine/format.ts'
import { couplingState, COUPLING_LABEL, phenotypeName } from '@/engine/phenotype.ts'
import { compare } from '@/engine/trend.ts'
import { cn } from '@/lib/cn.ts'
import { useDocumentTitle, useNow, useWide } from '@/lib/hooks.ts'
import { Screen } from '@/shell/AppShell.tsx'
import { seriesContext, suggestions } from '@/tex/ask.ts'
import { Tex, TexSays } from '@/tex/Tex.tsx'
import { AskTex } from '@/tex/TexChat.tsx'
import { Chip } from '@/ui/controls.tsx'
import { Sheet } from '@/ui/Sheet.tsx'

function EditPatientSheet({
  patient,
  open,
  onOpenChange,
}: {
  patient: Patient
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const [alias, setAlias] = useState(patient.alias)
  const [scenario, setScenario] = useState<Scenario | null>(patient.scenario)
  const [note, setNote] = useState(patient.note)
  const [confirming, setConfirming] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    if (open) {
      setAlias(patient.alias)
      setScenario(patient.scenario)
      setNote(patient.note)
      setConfirming(false)
    }
  }, [open, patient])

  const ready = alias.trim().length > 0

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Editar paciente"
      tall
      footer={
        <button
          type="button"
          className="btn btn-action btn-block"
          disabled={!ready}
          onClick={async () => {
            await updatePatient(patient.id, { alias, scenario, note })
            onOpenChange(false)
          }}
        >
          Guardar cambios
        </button>
      }
    >
      <div className="flex flex-col gap-5">
        <div>
          <label htmlFor="editar-alias" className="mb-1 block text-sm font-[620]">
            Alias o cama
          </label>
          <input
            id="editar-alias"
            className="field"
            value={alias}
            maxLength={40}
            autoComplete="off"
            onChange={(e) => setAlias(e.currentTarget.value)}
          />
        </div>
        <div>
          <p className="mb-2 text-sm font-[620]">Contexto</p>
          <div className="flex flex-wrap gap-1.5">
            {SCENARIOS.map((s) => (
              <Chip key={s.id} pressed={scenario === s.id} onPressedChange={(v) => setScenario(v ? s.id : null)}>
                {s.label}
              </Chip>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="editar-nota" className="mb-1 block text-sm font-[620]">
            Nota
          </label>
          <textarea
            id="editar-nota"
            className="field"
            rows={3}
            maxLength={500}
            value={note}
            placeholder="Sin datos que identifiquen al paciente."
            onChange={(e) => setNote(e.currentTarget.value)}
          />
        </div>

        <div className="mt-2 flex flex-col gap-2 border-t border-rule pt-5">
          <button
            type="button"
            className="btn btn-line"
            onClick={async () => {
              const archiving = !patient.archivedAt
              await updatePatient(patient.id, { archivedAt: archiving ? new Date().toISOString() : null })
              onOpenChange(false)
              toast(archiving ? 'Paciente archivado' : 'Paciente restaurado', {
                description: archiving ? 'Sigue en la lista, bajo Archivados.' : undefined,
              })
            }}
          >
            {patient.archivedAt ? <ArchiveRestore /> : <Archive />}
            {patient.archivedAt ? 'Sacar de archivados' : 'Archivar (alta o traslado)'}
          </button>
          {confirming ? (
            <div className="rounded-[var(--radius-md)] border border-bad-mark bg-bad-bg p-3.5 text-bad">
              <p className="font-[650]">¿Eliminar a {patient.alias} y todas sus mediciones?</p>
              <p className="mt-1 text-sm">Se borra de este dispositivo y de la nube. No se puede deshacer.</p>
              <div className="mt-3 flex gap-2">
                <button type="button" className="btn btn-line btn-sm flex-1" onClick={() => setConfirming(false)}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm flex-1"
                  onClick={async () => {
                    await deletePatient(patient.id)
                    onOpenChange(false)
                    toast('Paciente eliminado')
                    void navigate('/pacientes', { replace: true })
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
              Eliminar paciente
            </button>
          )}
        </div>
      </div>
    </Sheet>
  )
}

export default function PatientScreen() {
  const { id } = useParams()
  const patient = usePatient(id)
  const entries = usePatientAssessments(id)
  const now = useNow()
  const wide = useWide()
  const [editing, setEditing] = useState(false)
  useDocumentTitle(patient?.alias ?? 'Paciente')

  if (patient === undefined || entries === undefined) {
    return (
      <Screen title="Paciente" back="/pacientes">
        <div className="page max-w-[66rem] pt-4 lg:pt-8">
          <div className="sheet h-64 animate-pulse bg-surface-2" aria-busy="true" aria-label="Cargando" />
        </div>
      </Screen>
    )
  }

  if (patient === null) {
    return (
      <Screen title="Paciente" back="/pacientes">
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
          <Tex pose="ayuda" width={120} />
          <h2 className="text-xl">Este paciente ya no está</h2>
          <p className="text-ink-2">Puede haberse eliminado desde otro dispositivo.</p>
          <Link to="/pacientes" className="btn btn-action">
            Volver a pacientes
          </Link>
        </div>
      </Screen>
    )
  }

  const valid = entries.filter((e) => !e.voidedAt)
  const last = valid.at(-1) ?? null
  const prev = valid.at(-2) ?? null
  const number = new Map(entries.map((e, i) => [e.id, i + 1]))
  const change =
    last && prev
      ? compare(
          { ea: last.ea, ees: last.ees, vac: last.vac, hr: last.context.hr },
          { ea: prev.ea, ees: prev.ees, vac: prev.vac, hr: prev.context.hr },
        )
      : null
  const newLink = `/?paciente=${patient.id}`

  return (
    <Screen
      title={patient.alias}
      back="/pacientes"
      actions={
        <button type="button" className="btn btn-shell btn-icon btn-sm" onClick={() => setEditing(true)} aria-label="Editar paciente">
          <Pencil />
        </button>
      }
      dock={
        wide ? undefined : (
          <div
            className="no-print fixed inset-x-0 z-20 border-t border-rule bg-ground px-3 py-2"
            style={{ bottom: 'calc(var(--tabbar-h) + var(--safe-b))' }}
          >
            <Link to={newLink} className="btn btn-action btn-block">
              <Plus />
              Nueva medición
            </Link>
          </div>
        )
      }
    >
      <div
        className="page max-w-[66rem] pt-4 lg:pt-8 lg:pb-12"
        style={wide ? undefined : { paddingBottom: 'calc(var(--tabbar-h) + var(--safe-b) + 5.5rem)' }}
      >
        <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            {wide && (
              <Link to="/pacientes" className="mb-1 inline-flex items-center gap-1 text-sm font-[620] text-ink-2 hover:text-ink">
                <ChevronRight className="size-4 rotate-180" />
                Pacientes
              </Link>
            )}
            {/* On a phone the header already carries the name: the line goes to diagnosis and count. */}
            {wide && <h1 className="truncate text-2xl">{patient.alias}</h1>}
            <p className={wide ? 'mt-0.5 text-sm text-ink-2' : 'text-md font-[620]'}>
              {scenarioLabel(patient.scenario)} · {valid.length} {valid.length === 1 ? 'medición' : 'mediciones'}
              {patient.archivedAt ? ' · archivado' : ''}
            </p>
          </div>
          {wide && (
            <div className="flex gap-2">
              <button type="button" className="btn btn-line" onClick={() => setEditing(true)}>
                <Pencil />
                Editar
              </button>
              <Link to={newLink} className="btn btn-action">
                <Plus />
                Nueva medición
              </Link>
            </div>
          )}
        </header>

        {patient.note && <p className="mt-3 max-w-[70ch] text-sm text-ink-2">{patient.note}</p>}

        {entries.length === 0 ? (
          <div className="mt-10 flex flex-col items-center gap-4 text-center">
            <Tex pose="analiza" width={132} />
            <div className="max-w-sm">
              <h2 className="text-lg">Todavía sin mediciones</h2>
              <p className="mt-1.5 text-ink-2">
                La primera fija el punto de partida. Con la segunda vas a ver si lo que hiciste movió el acople.
              </p>
            </div>
            <Link to={newLink} className="btn btn-action">
              <Plus />
              Primera medición
            </Link>
          </div>
        ) : (
          <>
            {last && (
              <p className="mt-4 rounded-[var(--radius-md)] bg-surface-3 px-3.5 py-3">
                <span className="font-[680]">
                  {phenotypeName(last.phenotype)} · Ea/Ees <span className="num">{fmtE(last.vac)}</span>
                </span>
                <span className="text-ink-2">
                  {' '}
                  {/* "Acoplado · acoplado" would say the same thing twice. */}
                  {last.phenotype === 'coupled' && couplingState(last.vac) === 'coupled'
                    ? ''
                    : `· ${COUPLING_LABEL[couplingState(last.vac)].toLowerCase()} `}
                  · {fmtWhen(last.measuredAt, now)}
                </span>
                {change && prev && (
                  <span className="block text-sm text-ink-2">
                    Venía de <span className="num">{fmtE(prev.vac)}</span>:{' '}
                    {change.verdict === 'closer'
                      ? 'se acerca a 1.'
                      : change.verdict === 'farther'
                        ? 'se aleja de 1.'
                        : 'sin un cambio que se distinga de repetir la medición.'}
                    {change.hrShift &&
                      ` La FC pasó de ${change.hrShift.from} a ${change.hrShift.to}/min: parte del cambio de la Ea es frecuencia.`}
                  </span>
                )}
              </p>
            )}

            <section className="mt-6" aria-labelledby="evolucion">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <h2 id="evolucion" className="text-lg">
                  Evolución
                </h2>
                {valid.length >= 2 && (
                  <AskTex
                    about="la evolución de este paciente"
                    questions={suggestions({ series: true })}
                    context={() => seriesContext({ assessments: entries, scenario: patient.scenario })}
                  />
                )}
              </div>
              <div className="sheet mt-3 p-3.5">
                <FlowSheet entries={entries} />
              </div>
            </section>

            <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
              <section aria-labelledby="mapa">
                <h2 id="mapa" className="text-lg">
                  Recorrido
                </h2>
                <div className="sheet mt-3 p-3.5">
                  <PhenotypeMap
                    points={valid.map((e) => ({
                      id: e.id,
                      n: number.get(e.id) ?? 0,
                      ea: e.ea,
                      ees: e.ees,
                      label: fmtWhen(e.measuredAt, now),
                    }))}
                  />
                </div>
              </section>

              <section aria-labelledby="mediciones">
                <h2 id="mediciones" className="text-lg">
                  Mediciones
                </h2>
                <ol className="sheet rows mt-3 overflow-hidden" reversed>
                  {[...entries].reverse().map((e) => (
                    <li key={e.id}>
                      <Link
                        to={`/medicion/${e.id}`}
                        className="flex min-h-16 items-center gap-3 px-3.5 py-2.5 transition-colors duration-150 mouse:hover:bg-surface-2"
                      >
                        <span className="num flex size-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-ink text-xs font-[720]">
                          {number.get(e.id)}
                        </span>
                        <span className={cn('min-w-0 flex-1', e.voidedAt && 'text-ink-3 line-through')}>
                          <span className="block truncate font-[620]">
                            {phenotypeName(e.phenotype)}
                            {e.voidedAt && <span className="ml-2 font-[500] no-underline">anulada</span>}
                          </span>
                          <span className="block truncate text-sm text-ink-2">
                            {fmtWhen(e.measuredAt, now)}
                            {e.actions.filter((a) => a !== 'none').length > 0 &&
                              ` · ${e.actions.filter((a) => a !== 'none').map(actionShort).join(', ')}`}
                          </span>
                        </span>
                        <span className={cn('shrink-0 text-right', e.voidedAt && 'text-ink-3 line-through')}>
                          <span className="num block font-[700]">{fmtE(e.vac)}</span>
                          <span className="num block text-2xs text-ink-2">
                            {fmtE(e.ea)} / {fmtE(e.ees)}
                          </span>
                        </span>
                        <ChevronRight className="size-5 shrink-0 text-ink-3" />
                      </Link>
                    </li>
                  ))}
                </ol>
                <p className="narrow mt-2 text-2xs text-ink-3">A la derecha: Ea/Ees, y debajo Ea / Ees en mmHg/mL.</p>
              </section>
            </div>

            {valid.length === 1 && (
              <TexSays className="mt-8 max-w-xl">
                Una medición es una foto. Anotá qué cambiaste y repetila: la segunda te dice si el cociente se acerca a
                1.
              </TexSays>
            )}
          </>
        )}
      </div>
      <EditPatientSheet patient={patient} open={editing} onOpenChange={setEditing} />
    </Screen>
  )
}
