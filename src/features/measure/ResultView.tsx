import { useState } from 'react'
import { CircleCheck, FlaskConical, OctagonAlert, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { CouplingScale } from '@/charts/CouplingScale.tsx'
import { PvPlot } from '@/charts/PvPlot.tsx'
import { actionShort, type Assessment, type ClinicalContext, type Scenario } from '@/data/types.ts'
import type { Check } from '@/engine/checks.ts'
import { cite } from '@/engine/evidence.ts'
import type { CoreField } from '@/engine/fields.ts'
import { fmt0, fmtE, fmtGap, fmtSigned } from '@/engine/format.ts'
import {
  COUPLING_LABEL,
  couplingState,
  PIVOT_EA,
  PIVOT_EES,
  type CouplingState,
  type Reading,
} from '@/engine/phenotype.ts'
import { compare, HR_COMPARABLE, LEAST_CHANGE } from '@/engine/trend.ts'
import type { VacResult } from '@/engine/vac.ts'
import { cn } from '@/lib/cn.ts'
import { measurementContext, suggestions } from '@/tex/ask.ts'
import { TexTalking } from '@/tex/Tex.tsx'
import { AskTex } from '@/tex/TexChat.tsx'
import { Audit } from './Audit.tsx'
import { Levers, PrimaryMoves } from './Levers.tsx'
import { SimulatorSheet } from './Simulator.tsx'

const STATE_TAG: Record<CouplingState, { cls: string; icon: typeof CircleCheck }> = {
  coupled: { cls: 'tag-ok', icon: CircleCheck },
  borderline: { cls: 'tag-warn', icon: TriangleAlert },
  uncoupled: { cls: 'tag-bad', icon: OctagonAlert },
}

export function Headline({ reading, className }: { reading: Reading; className?: string }) {
  const tag = STATE_TAG[reading.coupling]
  const Icon = tag.icon
  // In vasoplegia, and when both elastances fell together, a ratio of 1 or less
  // is no reassurance: a green "Acoplado" beside the reading would say otherwise.
  const showCoupling = reading.coupling !== 'coupled' || reading.phenotype === 'coupled'
  return (
    <header className={className}>
      <h2 className="text-xl leading-tight lg:text-2xl">{reading.title}</h2>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {showCoupling && (
          <span className={cn('tag', tag.cls)}>
            <Icon strokeWidth={2.4} />
            {COUPLING_LABEL[reading.coupling]}
          </span>
        )}
        {reading.hypotensive ? (
          <span className="tag tag-bad">
            <OctagonAlert strokeWidth={2.4} />
            PAM {fmt0(reading.map)} mmHg
          </span>
        ) : (
          <span className="tag tag-plain">PAM {fmt0(reading.map)} mmHg</span>
        )}
        {reading.shock && !reading.hypotensive && (
          <span className="tag tag-bad">
            <OctagonAlert strokeWidth={2.4} />
            Hipoperfusión
          </span>
        )}
      </div>
      <PrimaryMoves reading={reading} className="mt-3" />
      <p className="mt-2.5 max-w-[62ch] text-ink-2">{reading.summary}</p>
    </header>
  )
}

/** Each elastance against the cut the treatment matrix uses, said as a position and not as a diagnosis. */
const cutWord = (value: number, cut: number): string => (value < cut ? 'Bajo el corte' : 'Sobre el corte')

function NumberCell({
  label,
  swatch,
  value,
  word,
  foot,
}: {
  label: string
  swatch?: 'art' | 'ven'
  value: string
  word: string | null
  foot: string
}) {
  return (
    <div className="flex min-w-0 flex-col bg-surface px-3 pt-2.5 pb-2">
      <span className="label-form flex items-center gap-1.5">
        {swatch && <span className={cn('key', swatch === 'art' ? 'key-art' : 'key-ven')} />}
        {label}
      </span>
      <span className="num mt-0.5 text-[1.75rem] leading-9 font-[680] tracking-[-0.02em] lg:text-[2rem]">{value}</span>
      <span className="h-[1.125rem] truncate text-xs font-[620] text-ink-2">{word ?? ''}</span>
      <span className="narrow truncate text-2xs text-ink-3">{foot}</span>
    </div>
  )
}

/** The three numbers in their fixed cells, and the ratio on its scale. */
export function Numbers({
  ea,
  ees,
  ratio,
  className,
}: {
  ea: number | null
  ees: number | null
  ratio: number | null
  className?: string
}) {
  return (
    <div className={className}>
      <div className="grid grid-cols-3 gap-px overflow-hidden rounded-[var(--radius-md)] border border-rule-strong bg-rule-strong">
        <NumberCell
          label="Ea"
          swatch="art"
          value={fmtE(ea)}
          word={ea === null ? null : cutWord(ea, PIVOT_EA)}
          foot={`corte ${PIVOT_EA} mmHg/mL`}
        />
        <NumberCell
          label="Ees"
          swatch="ven"
          value={fmtE(ees)}
          word={ees === null ? null : cutWord(ees, PIVOT_EES)}
          foot={`corte ${PIVOT_EES} mmHg/mL`}
        />
        <NumberCell
          label="Ea/Ees"
          value={fmtE(ratio)}
          word={ratio === null ? null : COUPLING_LABEL[couplingState(ratio)]}
          foot="objetivo ≈ 1"
        />
      </div>
      <CouplingScale ratio={ratio} className="mt-2 px-1" />
    </div>
  )
}

/** Reasons to doubt the result, printed before anything is acted on. */
export function ChecksBlock({ checks, className }: { checks: Check[]; className?: string }) {
  if (checks.length === 0) return null
  return (
    <section
      aria-label="Antes de confiar en el resultado"
      className={cn('rounded-[var(--radius-md)] border border-warn-mark bg-warn-bg px-3.5 py-3 text-warn', className)}
    >
      <h3 className="flex items-center gap-2 text-base font-[680]">
        <TriangleAlert className="size-[1.125rem] shrink-0" strokeWidth={2.4} />
        {checks.length === 1 ? 'Un punto a revisar antes de confiar en el resultado' : `${checks.length} puntos a revisar antes de confiar en el resultado`}
      </h3>
      <ul className="mt-2 flex flex-col gap-2.5">
        {checks.map((c) => (
          <li key={c.id}>
            <p className="font-[650]">{c.title}</p>
            <p className="text-sm opacity-90">{c.text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

const pct = (fraction: number): string => `${Math.round(fraction * 100)}%`

/** What changed since the patient's previous entry, and how far that change can be trusted. */
export function Compare({
  current,
  previous,
  currentAt,
  className,
}: {
  current: { ea: number; ees: number; vac: number; hr: number | null }
  previous: Assessment
  currentAt: string
  className?: string
}) {
  const t = compare(current, { ea: previous.ea, ees: previous.ees, vac: previous.vac, hr: previous.context.hr })
  const verdict =
    t.verdict === 'closer'
      ? 'Ea/Ees más cerca de 1.'
      : t.verdict === 'farther'
        ? 'Ea/Ees más lejos de 1.'
        : `Ea/Ees sin un cambio que se distinga de repetir la medición (menos del ${pct(LEAST_CHANGE)}).`
  const rows: { label: string; from: number; to: number; swatch?: 'art' | 'ven' }[] = [
    { label: 'Ea', from: previous.ea, to: current.ea, swatch: 'art' },
    { label: 'Ees', from: previous.ees, to: current.ees, swatch: 'ven' },
    { label: 'Ea/Ees', from: previous.vac, to: current.vac },
  ]
  return (
    <section className={className} aria-labelledby="comparacion">
      <h3 id="comparacion" className="text-lg">
        Desde la medición anterior
      </h3>
      <p className="mt-0.5 text-sm text-ink-2">
        {fmtGap(previous.measuredAt, currentAt)} antes
        {previous.actions.length > 0 ? `, tras: ${previous.actions.map(actionShort).join(', ')}.` : '.'}
      </p>
      <dl className="sheet rows mt-2.5 overflow-hidden">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[4.5rem_1fr_auto] items-baseline gap-2 px-3.5 py-2.5">
            <dt className="label-form flex items-center gap-1.5">
              {r.swatch && <span className={cn('key', r.swatch === 'art' ? 'key-art' : 'key-ven')} />}
              {r.label}
            </dt>
            <dd className="num font-[560]">
              <span className="text-ink-2">{fmtE(r.from)}</span>
              <span className="mx-1.5 text-ink-3" aria-label="pasa a">
                →
              </span>
              <span className="font-[700]">{fmtE(r.to)}</span>
            </dd>
            <dd className="num text-sm text-ink-2">{fmtSigned(r.to - r.from)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-sm font-[620]">{verdict}</p>
      {t.hrShift && (
        <p className="mt-1 text-sm text-ink-2">
          La FC pasó de {t.hrShift.from} a {t.hrShift.to}/min, {pct(HR_COMPARABLE)} o más: parte del cambio de la Ea
          es frecuencia, no tono arterial.
        </p>
      )}
      <p className="narrow mt-1 text-2xs text-ink-3">
        Umbral de cambio y de frecuencia: {cite(['huette2020', 'guarracino2026'])}
      </p>
    </section>
  )
}

/**
 * Everything the chart answers once the six values are in. Used live on Medir
 * and, read-only, for an entry opened from a patient's chart.
 */
export function ResultView({
  inputs,
  context,
  result,
  reading,
  checks,
  previous,
  measuredAt,
  onContext,
  onMoreContext,
  scenario,
  plot = true,
}: {
  inputs: Record<CoreField, number>
  context: ClinicalContext
  result: VacResult
  reading: Reading
  checks: Check[]
  previous?: Assessment | null
  measuredAt?: string
  onContext?: (patch: Partial<ClinicalContext>) => void
  onMoreContext?: () => void
  /** The patient's working diagnosis, when the measurement belongs to one: it travels with a question to Tex. */
  scenario?: Scenario | null
  /** Off where the plot is shown elsewhere on the screen (beside the entry, on desktop). */
  plot?: boolean
}) {
  return (
    <div className="flex flex-col gap-6">
      <Headline reading={reading} />
      <ChecksBlock checks={checks} />
      <Numbers ea={result.ea} ees={result.ees} ratio={result.vac} />
      <Levers reading={reading} context={context} onContext={onContext} onMoreContext={onMoreContext} />

      <div className="flex flex-col items-start gap-2">
        <TexTalking text={reading.plain} className="self-stretch" />
        <AskTex
          className="ml-[4.25rem]"
          about="esta medición"
          questions={suggestions({ reading, checks })}
          context={() => measurementContext({ inputs, context, result, reading, checks, previous, measuredAt, scenario })}
        />
      </div>

      {previous && (
        <Compare
          current={{ ea: result.ea, ees: result.ees, vac: result.vac, hr: context.hr }}
          previous={previous}
          currentAt={measuredAt ?? new Date().toISOString()}
        />
      )}

      {plot && <PvSection inputs={inputs} result={result} />}

      <Audit inputs={inputs} result={result} />

      <p className="text-xs text-ink-3">
        Fuentes de esta lectura: {cite(reading.refs)}.{' '}
        <Link to="/aprender#referencias" className="font-[620] text-ink-2 underline">
          Ver referencias
        </Link>
      </p>
    </div>
  )
}

/** The beat drawn on the pressure-volume plane, with the door to the simulator. */
export function PvSection({
  inputs,
  result,
  className,
}: {
  inputs: Record<CoreField, number>
  result: VacResult
  className?: string
}) {
  const [simulating, setSimulating] = useState(false)
  const pv = {
    edv: result.edv,
    esv: result.esv,
    v0: result.v0,
    esp: result.esp,
    sbp: inputs.sbp,
    dbp: inputs.dbp,
    ea: result.ea,
    ees: result.ees,
  }

  return (
    <section aria-labelledby="plano-pv" className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="plano-pv" className="text-lg">
          Presión-volumen
        </h3>
        <button type="button" className="btn btn-line btn-sm" onClick={() => setSimulating(true)}>
          <FlaskConical />
          Probar un cambio
        </button>
      </div>
      <div className="sheet @container mt-2.5 p-3.5">
        <PvPlot state={pv} />
        <dl className="mt-3 grid grid-cols-3 gap-x-3 gap-y-2 border-t border-rule pt-3 @lg:grid-cols-6">
          {[
            ['VTD', `${fmt0(result.edv)} mL`],
            ['VTS', `${fmt0(result.esv)} mL`],
            ['V0', `${fmt0(result.v0)} mL`],
            ['P. telesist.', `${fmt0(result.esp)} mmHg`],
            ['Trabajo útil', `${Math.round(result.efficiency * 100)}%`],
            ['Gasto', result.co === null ? '—' : `${result.co.toFixed(1)} L/min`],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="label-form truncate">{k}</dt>
              <dd className="num text-sm font-[650]">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <SimulatorSheet open={simulating} onOpenChange={setSimulating} base={pv} />
    </section>
  )
}
