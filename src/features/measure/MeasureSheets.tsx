import { useEffect, useId, useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { createPatient, usePatientSummaries } from '@/data/repo.ts'
import {
  ACTIONS,
  SCENARIOS,
  scenarioLabel,
  type ActionId,
  type ClinicalContext,
  type PressureSource,
  type Scenario,
} from '@/data/types.ts'
import { FIELDS, parseField, sanitizeTyped } from '@/engine/fields.ts'
import { fmt1, fmtWhen } from '@/engine/format.ts'
import { strokeVolumeFromLvot } from '@/engine/vac.ts'
import { cn } from '@/lib/cn.ts'
import { TexSays } from '@/tex/Tex.tsx'
import { Chip, Segmented } from '@/ui/controls.tsx'
import { Sheet } from '@/ui/Sheet.tsx'

// ──────────────────────────────────────────────────── patient chooser ──

function NewPatientForm({ onCreated, autoFocus }: { onCreated: (id: string) => void; autoFocus?: boolean }) {
  const [alias, setAlias] = useState('')
  const [scenario, setScenario] = useState<Scenario | null>(null)
  const [busy, setBusy] = useState(false)
  const id = useId()
  const ready = alias.trim().length > 0

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!ready || busy) return
        setBusy(true)
        const p = await createPatient({ alias, scenario })
        setBusy(false)
        setAlias('')
        setScenario(null)
        onCreated(p.id)
      }}
    >
      <div>
        <label htmlFor={id} className="mb-1 block text-sm font-[620]">
          Alias o cama
        </label>
        <input
          id={id}
          className="field"
          value={alias}
          maxLength={40}
          autoFocus={autoFocus}
          autoComplete="off"
          enterKeyHint="done"
          placeholder="Cama 4"
          onChange={(e) => setAlias(e.currentTarget.value)}
          aria-describedby={`${id}-nota`}
        />
        <p id={`${id}-nota`} className="mt-1 text-xs text-ink-3">
          Sin nombre, documento ni historia clínica: algo que solo vos reconozcas.
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Contexto del paciente">
        {SCENARIOS.map((s) => (
          <Chip key={s.id} pressed={scenario === s.id} onPressedChange={(v) => setScenario(v ? s.id : null)}>
            {s.label}
          </Chip>
        ))}
      </div>
      <button type="submit" className="btn btn-ink" disabled={!ready || busy}>
        <Plus />
        Crear paciente
      </button>
    </form>
  )
}

/** A radio list of the clinician's patients, with "none" and "new" in the same list. */
export function PatientChooser({
  value,
  onChange,
  allowNone = true,
}: {
  value: string | null
  onChange: (id: string | null) => void
  allowNone?: boolean
}) {
  const summaries = usePatientSummaries()
  const [creating, setCreating] = useState(false)
  const list = (summaries ?? []).filter((s) => !s.patient.archivedAt || s.patient.id === value)

  if (summaries === undefined) return <div className="h-24" aria-busy="true" />

  const option = (key: string, selected: boolean, onSelect: () => void, title: string, detail: string) => (
    <li key={key}>
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        onClick={onSelect}
        className={cn(
          'flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left transition-colors duration-150',
          selected ? 'bg-surface-3' : 'mouse:hover:bg-surface-2',
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px]',
            selected ? 'border-ink bg-ink text-surface' : 'border-field',
          )}
        >
          {selected && <Check className="size-3.5" strokeWidth={3.2} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-[620]">{title}</span>
          <span className="block text-sm leading-snug text-ink-2">{detail}</span>
        </span>
      </button>
    </li>
  )

  return (
    <div className="flex flex-col gap-3">
      {(list.length > 0 || allowNone) && (
        <ul role="radiogroup" aria-label="Paciente" className="sheet rows overflow-hidden">
          {list.map((s) =>
            option(
              s.patient.id,
              value === s.patient.id,
              () => onChange(s.patient.id),
              s.patient.alias,
              `${scenarioLabel(s.patient.scenario)} · ${
                s.last ? `última ${fmtWhen(s.last.measuredAt)}` : 'sin mediciones'
              }`,
            ),
          )}
          {allowNone &&
            option('none', value === null, () => onChange(null), 'Sin paciente', 'Queda como medición suelta; la podés asignar después.')}
        </ul>
      )}

      {creating || list.length === 0 ? (
        <div className="sheet p-3.5">
          <NewPatientForm
            autoFocus={creating}
            onCreated={(id) => {
              setCreating(false)
              onChange(id)
            }}
          />
        </div>
      ) : (
        <button type="button" className="btn btn-line" onClick={() => setCreating(true)}>
          <Plus />
          Nuevo paciente
        </button>
      )}
    </div>
  )
}

export function PatientPickerSheet({
  open,
  onOpenChange,
  value,
  onChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  value: string | null
  onChange: (id: string | null) => void
}) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="¿De quién es la medición?"
      description="Elegí un paciente para ver su evolución, o seguí sin paciente."
    >
      <PatientChooser
        value={value}
        onChange={(id) => {
          onChange(id)
          onOpenChange(false)
        }}
      />
    </Sheet>
  )
}

// ──────────────────────────────────────────────────────────── saving ──

export interface SaveChoice {
  patientId: string | null
  actions: ActionId[]
  note: string
}

export function SaveSheet({
  open,
  onOpenChange,
  initialPatientId,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialPatientId: string | null
  onSave: (choice: SaveChoice) => Promise<void>
}) {
  const [patientId, setPatientId] = useState<string | null>(initialPatientId)
  const [actions, setActions] = useState<ActionId[]>([])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const noteId = useId()

  useEffect(() => {
    if (open) {
      setPatientId(initialPatientId)
      setActions([])
      setNote('')
      setBusy(false)
    }
  }, [open, initialPatientId])

  const toggle = (id: ActionId, on: boolean): void =>
    setActions((prev) => {
      if (id === 'none') return on ? ['none'] : []
      const rest = prev.filter((a) => a !== id && a !== 'none')
      return on ? [...rest, id] : rest
    })

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Guardar medición"
      description="Queda en la evolución del paciente con la hora de ahora."
      tall
      footer={
        <button
          type="button"
          className="btn btn-action btn-block"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            await onSave({ patientId, actions, note })
            setBusy(false)
          }}
        >
          <Check strokeWidth={2.6} />
          {patientId ? 'Guardar en el paciente' : 'Guardar sin paciente'}
        </button>
      }
    >
      <div className="flex flex-col gap-6">
        <section>
          <h3 className="mb-2 text-base">Paciente</h3>
          <PatientChooser value={patientId} onChange={setPatientId} />
        </section>

        <section>
          <h3 className="text-base">¿Qué vas a hacer?</h3>
          <p className="mb-2 text-sm text-ink-2">
            Opcional. Queda marcado en la evolución para ver, en la próxima medición, si funcionó.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {ACTIONS.map((a) => (
              <Chip key={a.id} pressed={actions.includes(a.id)} onPressedChange={(v) => toggle(a.id, v)}>
                {a.label}
              </Chip>
            ))}
          </div>
        </section>

        <section>
          <label htmlFor={noteId} className="mb-1 block text-base font-[650]">
            Nota
          </label>
          <textarea
            id={noteId}
            className="field"
            rows={3}
            maxLength={1000}
            value={note}
            placeholder="Opcional. Sin datos que identifiquen al paciente."
            onChange={(e) => setNote(e.currentTarget.value)}
          />
        </section>
      </div>
    </Sheet>
  )
}

// ──────────────────────────────────────────────────────────── context ──

const LIMITS: { key: 'irregular' | 'valve' | 'conduction' | 'mechanical'; label: string; hint: string }[] = [
  { key: 'irregular', label: 'Ritmo irregular', hint: 'Fibrilación auricular o extrasístoles frecuentes.' },
  {
    key: 'valve',
    label: 'Valvulopatía u obstrucción',
    hint: 'Estenosis aórtica, obstrucción del tracto de salida, insuficiencia aórtica o mitral.',
  },
  { key: 'conduction', label: 'Marcapasos o bloqueo de rama', hint: 'Activación ventricular anormal.' },
  { key: 'mechanical', label: 'Soporte mecánico', hint: 'ECMO, balón de contrapulsación, asistencia ventricular.' },
]

const SOURCES: readonly { id: PressureSource; label: string }[] = [
  { id: 'invasiva', label: 'Línea arterial' },
  { id: 'manguito', label: 'Manguito' },
]

/** The clinical context, as one form: support running, signs, limits of the method. */
export function ContextForm({
  context,
  onContext,
}: {
  context: ClinicalContext
  onContext: (patch: Partial<ClinicalContext>) => void
}) {
  const hrId = useId()
  return (
    <div className="flex flex-col gap-6">
      <section>
        <label htmlFor={hrId} className="block text-base font-[650]">
          Frecuencia cardíaca
        </label>
        <p className="mb-2 text-sm text-ink-2">Suma el gasto cardíaco y permite evaluar el control de frecuencia.</p>
        <div className="flex items-center gap-2">
          <input
            id={hrId}
            className="field num max-w-28"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="—"
            value={context.hr === null ? '' : String(context.hr)}
            onChange={(e) => {
              const t = sanitizeTyped(FIELDS.hr, e.currentTarget.value)
              const n = t === '' ? null : Number(t)
              onContext({ hr: n !== null && n <= FIELDS.hr.max ? n : n === null ? null : context.hr })
            }}
          />
          <span className="text-ink-2">latidos/min</span>
        </div>
      </section>

      <section>
        <h3 className="text-base">Soporte en curso</h3>
        <p className="mb-2 text-sm text-ink-2">Lo que está pasando ahora cambia qué conviene mover.</p>
        <div className="flex flex-wrap gap-1.5">
          <Chip pressed={context.vasopressor} onPressedChange={(v) => onContext({ vasopressor: v })}>
            Vasopresor
          </Chip>
          <Chip pressed={context.inotrope} onPressedChange={(v) => onContext({ inotrope: v })}>
            Inotrópico
          </Chip>
          <Chip pressed={context.vasodilator} onPressedChange={(v) => onContext({ vasodilator: v })}>
            Vasodilatador
          </Chip>
          <Chip pressed={context.betaBlocker} onPressedChange={(v) => onContext({ betaBlocker: v })}>
            β-bloqueante
          </Chip>
        </div>
      </section>

      <section>
        <h3 className="text-base">Perfusión</h3>
        <p className="mb-2 text-sm text-ink-2">
          Lactato elevado, relleno capilar lento, oliguria o livideces. Con cualquiera de ellos se aplica la matriz de
          shock aunque la presión esté sostenida.
        </p>
        <Chip pressed={context.hypoperfusion} onPressedChange={(v) => onContext({ hypoperfusion: v })}>
          Signos de hipoperfusión
        </Chip>
      </section>

      <section>
        <h3 className="text-base">Límites del método</h3>
        <p className="mb-2 text-sm text-ink-2">Marcá lo que corresponda: el resultado sale con la advertencia al lado.</p>
        <ul className="sheet rows overflow-hidden">
          {LIMITS.map((l) => (
            <li key={l.key}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 px-3.5 py-2">
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={context[l.key]}
                  onChange={(e) => onContext({ [l.key]: e.currentTarget.checked })}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded-[4px] border-[1.5px] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink',
                    context[l.key] ? 'border-ink bg-ink text-surface' : 'border-field',
                  )}
                >
                  {context[l.key] && <Check className="size-3.5" strokeWidth={3.2} />}
                </span>
                <span className="min-w-0">
                  <span className="block font-[600]">{l.label}</span>
                  <span className="block text-sm text-ink-2">{l.hint}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="mb-2 text-base">La presión se midió con</h3>
        <Segmented
          label="Fuente de la presión arterial"
          value={context.pressureSource}
          onChange={(v) => onContext({ pressureSource: v })}
          options={SOURCES}
          className="w-full"
        />
      </section>
    </div>
  )
}

export function ContextSheet({
  open,
  onOpenChange,
  context,
  onContext,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  context: ClinicalContext
  onContext: (patch: Partial<ClinicalContext>) => void
}) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Contexto clínico"
      description="Todo es opcional. Afina las palancas y deja escritas las limitaciones."
      tall
      footer={
        <button type="button" className="btn btn-action btn-block" onClick={() => onOpenChange(false)}>
          Listo
        </button>
      }
    >
      <ContextForm context={context} onContext={onContext} />
    </Sheet>
  )
}

// ───────────────────────────────────────────── stroke volume from LVOT ──

export function StrokeVolumeSheet({
  open,
  onOpenChange,
  context,
  onUse,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  context: ClinicalContext
  onUse: (sv: number, lvotD: number, vti: number) => void
}) {
  const [d, setD] = useState('')
  const [v, setV] = useState('')
  const dId = useId()
  const vId = useId()

  useEffect(() => {
    if (open) {
      setD(context.lvotD === null ? '' : String(context.lvotD))
      setV(context.vti === null ? '' : String(context.vti))
    }
  }, [open, context.lvotD, context.vti])

  const dn = parseField(d)
  const vn = parseField(v)
  const dOk = dn !== null && dn >= FIELDS.lvotD.min && dn <= FIELDS.lvotD.max
  const vOk = vn !== null && vn >= FIELDS.vti.min && vn <= FIELDS.vti.max
  const sv = dOk && vOk ? strokeVolumeFromLvot(dn, vn) : null
  const svOk = sv !== null && sv >= FIELDS.sv.min && sv <= FIELDS.sv.max
  const dOdd = dOk && (dn < FIELDS.lvotD.usualMin || dn > FIELDS.lvotD.usualMax)
  const vOdd = vOk && (vn < FIELDS.vti.usualMin || vn > FIELDS.vti.usualMax)

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Calcular el volumen sistólico"
      description="Área del tracto de salida por la integral velocidad-tiempo."
      footer={
        <button
          type="button"
          className="btn btn-action btn-block"
          disabled={!svOk}
          onClick={() => {
            if (sv !== null && dn !== null && vn !== null) onUse(Number(sv.toFixed(1)), dn, vn)
          }}
        >
          {svOk && sv !== null ? `Usar ${fmt1(sv)} mL` : 'Completá los dos valores'}
        </button>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={dId} className="mb-1 block text-sm font-[620]">
              Diámetro del TSVI
            </label>
            <div className="relative">
              <input
                id={dId}
                className="field num pr-10"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="2.0"
                value={d}
                aria-invalid={(d !== '' && !dOk) || undefined}
                onChange={(e) => setD(sanitizeTyped(FIELDS.lvotD, e.currentTarget.value))}
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-ink-3">cm</span>
            </div>
            <p className={cn('mt-1 text-xs', d !== '' && !dOk ? 'font-[620] text-bad' : dOdd ? 'font-[620] text-warn' : 'text-ink-3')}>
              {d !== '' && !dOk ? `Entre ${FIELDS.lvotD.min} y ${FIELDS.lvotD.max} cm` : dOdd ? 'Inusual: confirmá la medida' : 'En centímetros'}
            </p>
          </div>
          <div>
            <label htmlFor={vId} className="mb-1 block text-sm font-[620]">
              VTI del TSVI
            </label>
            <div className="relative">
              <input
                id={vId}
                className="field num pr-10"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="20"
                value={v}
                aria-invalid={(v !== '' && !vOk) || undefined}
                onChange={(e) => setV(sanitizeTyped(FIELDS.vti, e.currentTarget.value))}
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-ink-3">cm</span>
            </div>
            <p className={cn('mt-1 text-xs', v !== '' && !vOk ? 'font-[620] text-bad' : vOdd ? 'font-[620] text-warn' : 'text-ink-3')}>
              {v !== '' && !vOk ? `Entre ${FIELDS.vti.min} y ${FIELDS.vti.max} cm` : vOdd ? 'Inusual: confirmá la medida' : 'En centímetros'}
            </p>
          </div>
        </div>

        <div className="sheet px-3.5 py-3">
          <p className="label-form">Volumen sistólico</p>
          <p className="num mt-0.5 text-2xl font-[680]">
            {sv === null ? '—' : fmt1(sv)} <span className="text-base font-[500] text-ink-3">mL</span>
          </p>
          <p className="num mt-1 text-xs text-ink-3">VS = π × (diámetro / 2)² × VTI</p>
          {sv !== null && !svOk && (
            <p className="mt-1 text-sm font-[620] text-bad">
              Fuera de lo que el método acepta ({FIELDS.sv.min} a {FIELDS.sv.max} mL). Revisá las dos medidas.
            </p>
          )}
        </div>

        <TexSays>
          El diámetro entra al cuadrado: un milímetro de error mueve el volumen sistólico cerca de un 10%. Medilo en
          paraesternal eje largo, en mesosístole, de borde interno a borde interno, y usá siempre el mismo en el
          seguimiento.
        </TexSays>
      </div>
    </Sheet>
  )
}
