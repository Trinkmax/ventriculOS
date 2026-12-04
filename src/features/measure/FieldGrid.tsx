import { useEffect, useRef } from 'react'
import { TriangleAlert } from 'lucide-react'
import {
  CORE_FIELDS,
  CROSS_COPY,
  FIELDS,
  fieldState,
  sanitizeTyped,
  type CoreField,
  type CoreText,
  type CrossIssue,
  type FieldState,
} from '@/engine/fields.ts'
import { cn } from '@/lib/cn.ts'

const SHORT_NAME: Record<CoreField, string> = {
  sbp: 'Sistólica',
  dbp: 'Diastólica',
  sv: 'Volumen sistólico',
  ef: 'Fracción de eyección',
  pet: 'Pre-eyección',
  tet: 'Eyección total',
}

function cellNote(
  key: CoreField,
  state: FieldState,
  active: boolean,
  crossed: boolean,
): { text: string; tone: 'plain' | 'warn' | 'bad' } {
  const spec = FIELDS[key]
  if (crossed) return { text: 'Revisar', tone: 'bad' }
  if (state === 'invalid') return { text: `Máximo ${spec.max}`, tone: 'bad' }
  if (state === 'partial' && !active) return { text: `Mínimo ${spec.min}`, tone: 'bad' }
  if (state === 'unusual') return { text: 'Inusual: confirmá', tone: 'warn' }
  return { text: SHORT_NAME[key], tone: 'plain' }
}

/**
 * The six values, as one printed block of the chart: fixed cells joined by
 * hairlines. On a phone the cells are buttons driven by the docked keypad; with
 * a keyboard they are ordinary inputs.
 */
export function FieldGrid({
  text,
  active,
  touch,
  issues,
  refused,
  onActivate,
  onType,
  onEnter,
  className,
}: {
  text: CoreText
  active: CoreField | null
  touch: boolean
  issues: CrossIssue[]
  /** The cell whose last key was refused: it shakes once. */
  refused: { key: CoreField; n: number } | null
  onActivate: (key: CoreField) => void
  onType: (key: CoreField, value: string) => void
  onEnter: (key: CoreField) => void
  className?: string
}) {
  const crossed = new Set<CoreField>(issues.flatMap((i) => CROSS_COPY[i].fields))
  const inputs = useRef<Partial<Record<CoreField, HTMLInputElement | null>>>({})
  const cells = useRef<Partial<Record<CoreField, HTMLElement | null>>>({})

  // With a keyboard, the active cell is the focused input, and no cell is active
  // once the result is up: a caret left blinking in a cell that is not
  // highlighted would say otherwise. Tab still continues from where it was.
  useEffect(() => {
    if (touch) return
    if (!active) {
      const focused = document.activeElement
      if (focused instanceof HTMLInputElement && Object.values(inputs.current).includes(focused)) focused.blur()
      return
    }
    const el = inputs.current[active]
    if (el && document.activeElement !== el) {
      el.focus({ preventScroll: true })
      el.select()
    }
  }, [active, touch])

  // On a small phone the grid scrolls under the keypad: keep the active cell in view.
  useEffect(() => {
    if (!touch || !active) return
    cells.current[active]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [active, touch])

  useEffect(() => {
    if (!refused) return
    const el = cells.current[refused.key]
    if (!el) return
    el.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-5px)' },
        { transform: 'translateX(4px)' },
        { transform: 'translateX(-2px)' },
        { transform: 'translateX(0)' },
      ],
      { duration: 220, easing: 'ease-out' },
    )
  }, [refused])

  return (
    <div
      role="group"
      aria-label="Datos de la medición"
      className={cn(
        'grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-md)] border border-rule-strong bg-rule-strong',
        className,
      )}
    >
      {CORE_FIELDS.map((key) => {
        const spec = FIELDS[key]
        const value = text[key]
        const state = fieldState(spec, value)
        const isActive = active === key
        const note = cellNote(key, state, isActive, crossed.has(key))
        const bad = note.tone === 'bad'

        const body = (
          <>
            <span className="flex items-baseline justify-between gap-2">
              <span className={cn('label-form', isActive && '!text-ink')}>{spec.label}</span>
              <span className="text-2xs text-ink-3">{spec.unit}</span>
            </span>
            {touch ? (
              <span
                className={cn(
                  'num mt-0.5 flex h-9 items-center text-[1.875rem] leading-none font-[650] tracking-[-0.02em] short:h-8 short:text-[1.625rem]',
                  value === '' ? 'text-rule-strong' : 'text-ink',
                )}
              >
                {value === '' ? (isActive ? '' : '—') : value}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="ml-0.5 inline-block h-[1.625rem] w-[2.5px] rounded-full bg-action-edge"
                    style={{ animation: 'caret-blink 1.1s steps(1) infinite' }}
                  />
                )}
              </span>
            ) : (
              <input
                ref={(el) => {
                  inputs.current[key] = el
                }}
                id={`campo-${key}`}
                type="text"
                inputMode={spec.decimals ? 'decimal' : 'numeric'}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                value={value}
                placeholder="—"
                aria-label={`${spec.name}, en ${spec.unit}`}
                aria-invalid={bad || undefined}
                aria-describedby={`nota-${key}`}
                onFocus={(e) => {
                  onActivate(key)
                  e.currentTarget.select()
                }}
                onChange={(e) => onType(key, sanitizeTyped(spec, e.currentTarget.value))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    onEnter(key)
                  }
                }}
                className="num mt-0.5 h-9 w-full bg-transparent text-[1.875rem] leading-none font-[650] tracking-[-0.02em] text-ink outline-none placeholder:text-rule-strong"
              />
            )}
            <span
              id={`nota-${key}`}
              className={cn(
                'mt-1 flex h-4 items-center gap-1 truncate text-2xs short:hidden',
                note.tone === 'plain' && 'text-ink-3',
                note.tone === 'warn' && 'font-[620] text-warn',
                note.tone === 'bad' && 'font-[620] text-bad',
              )}
            >
              {note.tone !== 'plain' && <TriangleAlert className="size-3 shrink-0" strokeWidth={2.6} />}
              {note.text}
            </span>
          </>
        )

        const cellClass = cn(
          'relative flex min-w-0 flex-col bg-surface px-3.5 pt-2.5 pb-2 text-left transition-[background-color,box-shadow] duration-150 short:pt-2 short:pb-1.5',
          isActive && 'z-10 shadow-[inset_0_0_0_2px_var(--ink),inset_0_-5px_0_0_var(--action)]',
          !isActive && bad && 'shadow-[inset_0_0_0_2px_var(--bad-mark)]',
          !isActive && note.tone === 'warn' && 'bg-warn-bg/40',
        )

        return touch ? (
          <button
            key={key}
            type="button"
            ref={(el) => {
              cells.current[key] = el
            }}
            onClick={() => onActivate(key)}
            aria-pressed={isActive}
            aria-label={`${spec.name}: ${value === '' ? 'sin dato' : `${value} ${spec.unit}`}${note.tone !== 'plain' ? `. ${note.text}` : ''}`}
            className={cellClass}
          >
            {body}
          </button>
        ) : (
          <label
            key={key}
            ref={(el) => {
              cells.current[key] = el
            }}
            htmlFor={`campo-${key}`}
            className={cn(cellClass, 'cursor-text')}
          >
            {body}
          </label>
        )
      })}
    </div>
  )
}

/** The sentence under the grid when two cells contradict each other. */
export function CrossIssues({ issues }: { issues: CrossIssue[] }) {
  if (issues.length === 0) return null
  return (
    <ul role="alert" className="mt-2 flex flex-col gap-1">
      {issues.map((i) => (
        <li key={i} className="flex items-start gap-2 text-sm font-[560] text-bad">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={2.4} />
          {CROSS_COPY[i].text}
        </li>
      ))}
    </ul>
  )
}
