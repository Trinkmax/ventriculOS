import { useState } from 'react'
import { ArrowDownRight, ArrowRight, ArrowUpRight, ChevronRight, Plus, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { createDemoPatient } from '@/data/demo.ts'
import { createPatient, useLooseAssessments, usePatientSummaries, type PatientSummary } from '@/data/repo.ts'
import { SCENARIOS, scenarioLabel, type Scenario } from '@/data/types.ts'
import { fmtE, fmtWhen } from '@/engine/format.ts'
import { couplingState, COUPLING_LABEL, phenotypeName } from '@/engine/phenotype.ts'
import { ratioTrend } from '@/engine/trend.ts'
import { cn } from '@/lib/cn.ts'
import { useDocumentTitle, useNow } from '@/lib/hooks.ts'
import { Screen } from '@/shell/AppShell.tsx'
import { Tex, TexSays } from '@/tex/Tex.tsx'
import { Chip } from '@/ui/controls.tsx'
import { Sheet } from '@/ui/Sheet.tsx'

const TREND = {
  closer: { icon: ArrowDownRight, text: 'más cerca de 1' },
  farther: { icon: ArrowUpRight, text: 'más lejos de 1' },
  flat: { icon: ArrowRight, text: 'sin cambio' },
} as const

function PatientRow({ s, now }: { s: PatientSummary; now: Date }) {
  const { patient, last, previous, valid } = s
  const t = last && previous ? ratioTrend(last.vac, previous.vac) : null
  const TrendIcon = t ? TREND[t].icon : null
  return (
    <li>
      <Link
        to={`/pacientes/${patient.id}`}
        className="flex min-h-[4.5rem] items-center gap-3 px-3.5 py-3 transition-colors duration-150 mouse:hover:bg-surface-2"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-md font-[650]">{patient.alias}</p>
          <p className="truncate text-sm text-ink-2">
            {scenarioLabel(patient.scenario)}
            {last ? ` · ${phenotypeName(last.phenotype)} · ${fmtWhen(last.measuredAt, now)}` : ' · sin mediciones'}
          </p>
        </div>
        {last ? (
          <div className="shrink-0 text-right">
            <p className="num text-lg leading-6 font-[700]">{fmtE(last.vac)}</p>
            <p className="narrow flex items-center justify-end gap-1 text-2xs text-ink-2">
              {t && TrendIcon ? (
                <>
                  <TrendIcon className="size-3.5" strokeWidth={2.4} />
                  {TREND[t].text}
                </>
              ) : (
                `${COUPLING_LABEL[couplingState(last.vac)].toLowerCase()} · ${valid.length} ${valid.length === 1 ? 'medición' : 'mediciones'}`
              )}
            </p>
          </div>
        ) : null}
        <ChevronRight className="size-5 shrink-0 text-ink-3" />
      </Link>
    </li>
  )
}

function NewPatientSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [alias, setAlias] = useState('')
  const [scenario, setScenario] = useState<Scenario | null>(null)
  const navigate = useNavigate()
  const ready = alias.trim().length > 0

  const submit = async (): Promise<void> => {
    if (!ready) return
    const p = await createPatient({ alias, scenario })
    setAlias('')
    setScenario(null)
    onOpenChange(false)
    void navigate(`/pacientes/${p.id}`)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Nuevo paciente"
      description="Un alias alcanza. Las mediciones que guardes en él arman su evolución."
      footer={
        <button type="button" className="btn btn-action btn-block" disabled={!ready} onClick={() => void submit()}>
          Crear paciente
        </button>
      }
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <div>
          <label htmlFor="nuevo-alias" className="mb-1 block text-sm font-[620]">
            Alias o cama
          </label>
          <input
            id="nuevo-alias"
            className="field"
            value={alias}
            maxLength={40}
            autoFocus
            autoComplete="off"
            placeholder="Cama 4"
            onChange={(e) => setAlias(e.currentTarget.value)}
          />
          <p className="mt-1 text-xs text-ink-3">
            Sin nombre, documento ni historia clínica: algo que solo vos reconozcas.
          </p>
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
      </form>
    </Sheet>
  )
}

export default function PatientsScreen() {
  useDocumentTitle('Pacientes')
  const summaries = usePatientSummaries()
  const loose = useLooseAssessments()
  const now = useNow()
  const [creating, setCreating] = useState(false)
  const [query, setQuery] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const navigate = useNavigate()

  const all = summaries ?? []
  const q = query.trim().toLowerCase()
  const match = (s: PatientSummary): boolean => q === '' || s.patient.alias.toLowerCase().includes(q)
  const activeList = all.filter((s) => !s.patient.archivedAt && match(s))
  const archived = all.filter((s) => s.patient.archivedAt && match(s))
  const loading = summaries === undefined || loose === undefined
  const empty = !loading && all.length === 0 && (loose?.length ?? 0) === 0

  return (
    <Screen title="Pacientes">
      <div className="page max-w-[50rem] pt-4 lg:pt-8 lg:pb-12">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl lg:text-2xl">Pacientes</h1>
          {!empty && (
            <button type="button" className="btn btn-line btn-sm" onClick={() => setCreating(true)}>
              <Plus />
              Nuevo
            </button>
          )}
        </div>

        {loading ? (
          <div className="sheet mt-4 h-40 animate-pulse bg-surface-2" aria-busy="true" aria-label="Cargando pacientes" />
        ) : empty ? (
          <div className="mt-8 flex flex-col items-center gap-5 text-center lg:mt-14">
            <Tex pose="hola" width={140} idle />
            <div className="max-w-sm">
              <h2 className="text-lg">Acá va a estar la evolución</h2>
              <p className="mt-1.5 text-ink-2">
                Cuando guardes una medición en un paciente, la vas a ver graficada junto a las siguientes: presión,
                Ea, Ees y su cociente, con una marca en cada cambio que hagas.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/" className="btn btn-action">
                Hacer una medición
              </Link>
              <button type="button" className="btn btn-line" onClick={() => setCreating(true)}>
                <Plus />
                Nuevo paciente
              </button>
            </div>
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              onClick={async () => {
                const p = await createDemoPatient()
                void navigate(`/pacientes/${p.id}`)
              }}
            >
              Ver un paciente de ejemplo
            </button>
          </div>
        ) : (
          <>
            {all.length > 7 && (
              <div className="relative mt-4">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
                <input
                  type="search"
                  className="field pl-9"
                  placeholder="Buscar por alias"
                  aria-label="Buscar paciente por alias"
                  value={query}
                  onChange={(e) => setQuery(e.currentTarget.value)}
                />
              </div>
            )}

            {activeList.length > 0 ? (
              <ul className="sheet rows mt-4 overflow-hidden">
                {activeList.map((s) => (
                  <PatientRow key={s.patient.id} s={s} now={now} />
                ))}
              </ul>
            ) : (
              all.length > 0 && (
                <p className="mt-6 text-ink-2">
                  {q ? `Ningún paciente coincide con “${query.trim()}”.` : 'No hay pacientes activos.'}
                </p>
              )
            )}

            {(loose?.length ?? 0) > 0 && q === '' && (
              <section className="mt-8" aria-labelledby="sueltas">
                <h2 id="sueltas" className="text-lg">
                  Mediciones sin paciente
                </h2>
                <p className="mt-0.5 text-sm text-ink-2">Abrí una para asignarla a un paciente.</p>
                <ul className="sheet rows mt-3 overflow-hidden">
                  {(loose ?? []).slice(0, 20).map((a) => (
                    <li key={a.id}>
                      <Link
                        to={`/medicion/${a.id}`}
                        className={cn(
                          'flex min-h-14 items-center gap-3 px-3.5 py-2.5 transition-colors duration-150 mouse:hover:bg-surface-2',
                          a.voidedAt && 'text-ink-3 line-through',
                        )}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-[620]">{phenotypeName(a.phenotype)}</span>
                          <span className="block text-sm text-ink-2">{fmtWhen(a.measuredAt, now)}</span>
                        </span>
                        <span className="num font-[700]">{fmtE(a.vac)}</span>
                        <ChevronRight className="size-5 shrink-0 text-ink-3" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {archived.length > 0 && (
              <section className="mt-8">
                <button
                  type="button"
                  className="btn btn-quiet btn-sm -ml-3"
                  aria-expanded={showArchived}
                  onClick={() => setShowArchived((v) => !v)}
                >
                  <ChevronRight className={cn('transition-transform duration-150', showArchived && 'rotate-90')} />
                  Archivados ({archived.length})
                </button>
                {showArchived && (
                  <ul className="sheet rows mt-2 overflow-hidden">
                    {archived.map((s) => (
                      <PatientRow key={s.patient.id} s={s} now={now} />
                    ))}
                  </ul>
                )}
              </section>
            )}

            {all.length > 0 && all.every((s) => s.valid.length < 2) && (
              <TexSays className="mt-8">
                Con la segunda medición de un paciente aparece la tendencia: si el cociente se acerca a 1, vas por buen
                camino.
              </TexSays>
            )}
          </>
        )}
      </div>
      <NewPatientSheet open={creating} onOpenChange={setCreating} />
    </Screen>
  )
}
