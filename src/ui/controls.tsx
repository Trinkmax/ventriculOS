import type { ComponentProps, ReactNode } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/cn.ts'

/** The form's option box: a squared cell whose box takes a printed tick when it is on. */
export function Chip({
  pressed,
  onPressedChange,
  children,
  className,
  ...rest
}: {
  pressed: boolean
  onPressedChange: (next: boolean) => void
  children: ReactNode
} & Omit<ComponentProps<'button'>, 'onClick' | 'aria-pressed'>) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onPressedChange(!pressed)}
      className={cn('chip', className)}
      {...rest}
    >
      <span className="chip-box" aria-hidden="true">
        {pressed && <Check strokeWidth={3.5} />}
      </span>
      {children}
    </button>
  )
}

/** One choice out of a few, all visible. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T | null
  onChange: (next: T) => void
  options: readonly { id: T; label: string }[]
  label: string
  className?: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('inline-flex rounded-[var(--radius-sm)] border-[1.5px] border-field bg-surface p-0.5', className)}
    >
      {options.map((o) => {
        const on = o.id === value
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={cn(
              'min-h-10 flex-1 rounded-[4px] px-3 text-sm font-[580] transition-colors duration-150',
              on ? 'bg-ink text-surface' : 'text-ink-2 mouse:hover:bg-surface-3 mouse:hover:text-ink',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** A labelled switch row for settings. */
export function SwitchRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center gap-4 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block font-[560]">{label}</span>
        {hint && <span className="mt-0.5 block text-sm text-ink-2">{hint}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          'relative h-7 w-12 shrink-0 rounded-full border-[1.5px] transition-colors duration-150',
          'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink',
          checked ? 'border-action-edge bg-action' : 'border-field bg-surface-3',
        )}
      >
        <span
          className={cn(
            'absolute top-[2px] left-[2px] size-5 rounded-full transition-transform duration-150',
            checked ? 'translate-x-5 bg-on-action' : 'bg-field',
          )}
        />
      </span>
    </label>
  )
}

/** A short definition list row: label on the left, value on the right. */
export function Row({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-4 py-2.5', className)}>
      <dt className="text-sm text-ink-2">{label}</dt>
      <dd className="num text-right font-[560]">{children}</dd>
    </div>
  )
}
