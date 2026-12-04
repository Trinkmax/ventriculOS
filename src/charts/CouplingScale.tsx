import { RATIO_EFFICIENT, RATIO_TARGET, RATIO_UNCOUPLED, COUPLING_LABEL, couplingState } from '@/engine/phenotype.ts'
import { fmtE } from '@/engine/format.ts'
import { cn } from '@/lib/cn.ts'
import { clamp } from './scale.ts'

const MAX = 2
const pct = (v: number): string => `${(clamp(v, 0, MAX) / MAX) * 100}%`

const MARKS = [
  { at: RATIO_EFFICIENT, value: '0.5', word: 'máx. eficiencia', align: 'center' },
  { at: RATIO_TARGET, value: '1', word: 'objetivo', align: 'center' },
  { at: RATIO_UNCOUPLED, value: '1.36', word: 'desacople', align: 'left' },
] as const

/**
 * Where the ratio sits on the one scale that matters: 0.5 (a healthy heart's
 * most efficient point), 1 (maximal stroke work, the target in the critically
 * ill) and 1.36 (uncoupled beyond it).
 */
export function CouplingScale({ ratio, className }: { ratio: number | null; className?: string }) {
  const state = ratio === null ? null : couplingState(ratio)
  const over = ratio !== null && ratio > MAX
  return (
    <div
      role="img"
      aria-label={
        ratio === null
          ? 'Escala de acople, sin valor todavía. Referencias: 0.5 máxima eficiencia, 1 objetivo, más de 1.36 desacople.'
          : `Ea/Ees ${fmtE(ratio)}: ${COUPLING_LABEL[state ?? 'coupled'].toLowerCase()}. Referencias: 0.5 máxima eficiencia, 1 objetivo, más de 1.36 desacople.`
      }
      className={cn('select-none', className)}
    >
      <div className="relative h-4">
        {ratio !== null && (
          <div
            className="absolute top-0 -ml-[7px] transition-[left] duration-300 ease-[var(--ease-out)]"
            style={{ left: pct(ratio) }}
          >
            <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true">
              <path d="M1.5 1h11L7 10.5z" fill="var(--ink)" stroke="var(--surface)" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
          </div>
        )}
      </div>
      {/* Zones separated by a 2px gap of surface, not by borders. */}
      <div className="flex h-2.5 gap-[2px]">
        <div className="rounded-l-full bg-surface-3" style={{ width: pct(RATIO_EFFICIENT) }} />
        <div className="bg-ok-mark" style={{ width: pct(RATIO_TARGET - RATIO_EFFICIENT) }} />
        <div className="bg-warn-mark" style={{ width: pct(RATIO_UNCOUPLED - RATIO_TARGET) }} />
        <div className="flex-1 rounded-r-full bg-bad-mark" />
      </div>
      <div className="relative mt-1 h-8">
        {MARKS.map((m) => (
          <div
            key={m.value}
            className={cn('absolute top-0 flex flex-col', m.align === 'center' ? '-translate-x-1/2 items-center' : 'items-start')}
            style={{ left: pct(m.at) }}
          >
            <span className={cn('h-1.5 w-px bg-field', m.align === 'left' && 'ml-0')} />
            <span className="num text-2xs leading-4 font-[650] text-ink-2">{m.value}</span>
            <span className="narrow text-2xs leading-3 whitespace-nowrap text-ink-3">{m.word}</span>
          </div>
        ))}
        {over && (
          <span className="narrow absolute top-1.5 right-0 text-2xs font-[650] text-bad">fuera de escala</span>
        )}
      </div>
    </div>
  )
}
