import { ArrowDown, ArrowUp, Ban, Equal, Eye, Minus, SlidersHorizontal } from 'lucide-react'
import type { ClinicalContext } from '@/data/types.ts'
import { cite } from '@/engine/evidence.ts'
import { FIELDS, sanitizeTyped } from '@/engine/fields.ts'
import type { Lever, Move, Reading } from '@/engine/phenotype.ts'
import { cn } from '@/lib/cn.ts'
import { Chip } from '@/ui/controls.tsx'

const GLYPH: Record<Move, typeof ArrowUp> = {
  up: ArrowUp,
  down: ArrowDown,
  consider: ArrowUp,
  hold: Equal,
  assess: Eye,
  avoid: Ban,
  none: Minus,
}

/**
 * Three weights, so the eye lands on what to do: filled for a move to make,
 * outlined in ink for one to weigh up or check first, quiet for the rest.
 */
function MoveGlyph({ move, primary, small = false }: { move: Move; primary: boolean; small?: boolean }) {
  const Icon = GLYPH[move]
  const filled = move === 'up' || move === 'down'
  const outlined = !filled && primary
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center border-[1.5px]',
        small ? 'size-6 rounded-[4px]' : 'size-9 rounded-[var(--radius-sm)]',
        filled && 'border-ink bg-ink text-surface',
        outlined && 'border-ink bg-surface text-ink',
        !filled && !outlined && move !== 'none' && 'border-rule-strong bg-surface-2 text-ink-2',
        move === 'none' && 'border-rule bg-transparent text-rule-strong',
      )}
    >
      <Icon className={small ? 'size-3.5' : 'size-[1.125rem]'} strokeWidth={move === 'none' ? 2 : 2.6} />
    </span>
  )
}

/**
 * The answer in one glance, under the headline: only the pieces this reading
 * asks to move. The five rows with their reasons come further down.
 */
export function PrimaryMoves({ reading, className }: { reading: Reading; className?: string }) {
  const moving = reading.levers.filter((l) => l.primary)
  if (moving.length === 0) return null
  return (
    <ul aria-label="Piezas a mover" className={cn('flex flex-wrap gap-x-5 gap-y-2', className)}>
      {moving.map((l) => (
        <li key={l.id} className="flex items-center gap-2">
          <MoveGlyph move={l.move} primary small />
          <span>
            <span className="text-ink-2">{l.name}: </span>
            <span className="font-[700]">{l.verb.toLowerCase()}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

function LeverRow({ lever }: { lever: Lever }) {
  const quiet = lever.move === 'none'
  return (
    <li className="flex gap-3 px-3.5 py-3">
      <MoveGlyph move={lever.move} primary={lever.primary} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className={cn('font-[620]', quiet && 'text-ink-2')}>{lever.name}</span>
          <span className={cn('shrink-0 text-right', lever.primary ? 'font-[720] text-ink' : 'font-[560] text-ink-2')}>
            {lever.verb}
          </span>
        </div>
        <p className={cn('mt-0.5 text-sm', quiet ? 'text-ink-3' : 'text-ink-2')}>{lever.why}</p>
        <p className="narrow mt-1 text-2xs text-ink-3">{cite(lever.refs)}</p>
      </div>
    </li>
  )
}

const SUPPORT: { key: 'vasopressor' | 'inotrope' | 'vasodilator' | 'betaBlocker'; label: string }[] = [
  { key: 'vasopressor', label: 'Vasopresor' },
  { key: 'inotrope', label: 'Inotrópico' },
  { key: 'vasodilator', label: 'Vasodilatador' },
  { key: 'betaBlocker', label: 'β-bloqueante' },
]

/**
 * The board, reduced to its five pieces. Always the same five, always in the
 * same place; only the move changes. The chips above say what is running and
 * what the bedside shows, and the moves follow them at once.
 */
export function Levers({
  reading,
  context,
  onContext,
  onMoreContext,
  className,
}: {
  reading: Reading
  context: ClinicalContext
  /** Omitted on a saved entry: the context is then read-only. */
  onContext?: (patch: Partial<ClinicalContext>) => void
  onMoreContext?: () => void
  className?: string
}) {
  const moving = reading.levers.filter((l) => l.primary)
  const running = SUPPORT.filter((s) => context[s.key])

  return (
    <section className={className} aria-labelledby="que-mover">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="que-mover" className="text-lg">
          Qué mover
        </h3>
        <p className="text-sm text-ink-2">
          {moving.length === 0
            ? 'Nada por ahora'
            : moving.length === 1
              ? '1 pieza'
              : `${moving.length} piezas`}
        </p>
      </div>

      {onContext ? (
        <div className="mt-2.5">
          <p className="label-form mb-1.5">Qué tiene en curso y qué ves</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {SUPPORT.map((s) => (
              <Chip key={s.key} pressed={context[s.key]} onPressedChange={(v) => onContext({ [s.key]: v })}>
                {s.label}
              </Chip>
            ))}
            <Chip pressed={context.hypoperfusion} onPressedChange={(v) => onContext({ hypoperfusion: v })}>
              Hipoperfusión
            </Chip>
            <label className="chip cursor-text gap-1.5 pr-2.5 focus-within:border-ink">
              FC
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={context.hr === null ? '' : String(context.hr)}
                placeholder="—"
                aria-label="Frecuencia cardíaca, latidos por minuto"
                onChange={(e) => {
                  const t = sanitizeTyped(FIELDS.hr, e.currentTarget.value)
                  const n = t === '' ? null : Number(t)
                  onContext({ hr: n !== null && n <= FIELDS.hr.max ? n : context.hr })
                }}
                className="num w-9 bg-transparent text-center font-[650] text-ink outline-none placeholder:text-ink-3"
              />
              <span className="text-ink-3">/min</span>
            </label>
            {onMoreContext && (
              <button type="button" className="chip border-dashed" onClick={onMoreContext}>
                <SlidersHorizontal />
                Más contexto
              </button>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-1.5 text-sm text-ink-2">
          {running.length > 0 ? `En curso: ${running.map((r) => r.label.toLowerCase()).join(', ')}.` : 'Sin soporte vasoactivo informado.'}
          {context.hypoperfusion ? ' Con signos de hipoperfusión.' : ''}
          {context.hr !== null ? ` FC ${context.hr}/min.` : ''}
        </p>
      )}

      <ul className="sheet rows mt-3 overflow-hidden">
        {reading.levers.map((l) => (
          <LeverRow key={l.id} lever={l} />
        ))}
      </ul>
      <p className="mt-2 text-xs text-ink-3">
        Son direcciones, no dosis ni indicaciones. Salen de una matriz propuesta por expertos y de las guías vigentes;
        el único ensayo de terapia guiada por acople es un piloto sin diferencia significativa en la mortalidad.
        Decide el médico, con el paciente delante.
      </p>
    </section>
  )
}
