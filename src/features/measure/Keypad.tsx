import { ArrowDown, ArrowUp, Check, Delete } from 'lucide-react'
import type { KeypadKey } from '@/engine/fields.ts'
import { cn } from '@/lib/cn.ts'

const DIGITS: KeypadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

const keyClass =
  'num flex h-[3.375rem] items-center justify-center rounded-[var(--radius-sm)] border border-rule-strong bg-surface text-[1.5rem] font-[560] text-ink shadow-[var(--shadow-key)] transition-[background-color,transform] duration-75 select-none active:translate-y-px active:bg-surface-3 active:shadow-none disabled:text-rule-strong disabled:shadow-none short:h-[2.875rem] short:text-[1.375rem]'

/**
 * The numeric keypad, docked where the thumb already is. It replaces the system
 * keyboard so the screen never jumps, the keys are big enough for a gloved hand
 * and "next" is always in the same place.
 */
export function Keypad({
  onKey,
  onPrev,
  onNext,
  decimal,
  hasPrev,
  final,
  className,
}: {
  onKey: (key: KeypadKey) => void
  onPrev: () => void
  onNext: () => void
  /** The active field takes a decimal. */
  decimal: boolean
  hasPrev: boolean
  /** The next press completes the measurement. */
  final: boolean
  className?: string
}) {
  return (
    <div
      role="group"
      aria-label="Teclado numérico"
      // An empty touch handler makes :active respond instantly on iOS.
      onTouchStart={() => undefined}
      className={cn('grid grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.15fr)] gap-1.5', className)}
    >
      <div className="col-span-3 grid grid-cols-3 gap-1.5">
        {DIGITS.map((d) => (
          <button key={d} type="button" className={keyClass} onClick={() => onKey(d)}>
            {d}
          </button>
        ))}
        <button
          type="button"
          className={keyClass}
          onClick={() => onKey('.')}
          disabled={!decimal}
          aria-label="Punto decimal"
        >
          .
        </button>
        <button type="button" className={keyClass} onClick={() => onKey('0')}>
          0
        </button>
        <button type="button" className={keyClass} onClick={() => onKey('back')} aria-label="Borrar">
          <Delete className="size-6" strokeWidth={1.9} />
        </button>
      </div>
      <div className="grid grid-rows-2 gap-1.5">
        <button
          type="button"
          onClick={onPrev}
          disabled={!hasPrev}
          className="flex flex-col items-center justify-center gap-1 rounded-[var(--radius-sm)] border-[1.5px] border-field bg-surface text-sm font-[620] text-ink-2 transition-[background-color,transform] duration-75 select-none active:translate-y-px active:bg-surface-3 disabled:border-rule disabled:text-rule-strong"
        >
          <ArrowUp className="size-5" strokeWidth={2.2} />
          Anterior
        </button>
        <button
          type="button"
          onClick={onNext}
          className="flex flex-col items-center justify-center gap-1 rounded-[var(--radius-sm)] border-[1.5px] border-action-edge bg-action text-sm font-[700] text-on-action shadow-[var(--shadow-key)] transition-[background-color,transform] duration-75 select-none active:translate-y-px active:bg-action-lo active:shadow-none"
        >
          {final ? <Check className="size-5" strokeWidth={2.6} /> : <ArrowDown className="size-5" strokeWidth={2.4} />}
          {final ? 'Ver resultado' : 'Siguiente'}
        </button>
      </div>
    </div>
  )
}
