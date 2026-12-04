import { useId, useState } from 'react'
import { fmtE } from '@/engine/format.ts'
import { PIVOT_EA, PIVOT_EES, RATIO_UNCOUPLED } from '@/engine/phenotype.ts'
import { cn } from '@/lib/cn.ts'
import { clamp, linear, niceTicks, useWidth } from './scale.ts'

export interface MapPoint {
  id: string
  /** Number of the entry on the chart. */
  n: number
  ea: number
  ees: number
  label: string
}

/**
 * The terrain of the method: Ees across, Ea up. The zones are fixed and always
 * the same colours; the patient's course rides over them in ink, numbered in
 * the order of the measurements, and never repaints the ground.
 *
 * The lines are the ones the treatment matrix uses: both pivots at 2 mmHg/mL,
 * Ea = Ees (ratio 1) and Ea = 1.36 × Ees (uncoupled above it).
 */
export function PhenotypeMap({ points, className }: { points: MapPoint[]; className?: string }) {
  const [ref, width] = useWidth<HTMLDivElement>(340)
  const [hover, setHover] = useState<string | null>(null)
  const clip = useId()

  const size = Math.round(clamp(width, 260, 460))
  const m = { l: 36, r: 10, t: 26, b: 32 }
  // The plot stays square, so the line Ea = Ees runs at 45°.
  const height = size - m.l - m.r + m.t + m.b
  const max = Math.max(4, Math.ceil(Math.max(0, ...points.flatMap((p) => [p.ea, p.ees])) + 0.5))
  const X = linear(0, max, m.l, size - m.r)
  const Y = linear(0, max, height - m.b, m.t)
  const ticks = niceTicks(0, max, 4)
  const k = RATIO_UNCOUPLED
  // Where the uncoupling line leaves the plot.
  const topX = max / k

  const poly = (pts: [number, number][]): string => pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')

  const zones: { id: string; fill: string; pts: [number, number][] }[] = [
    // Both under the cut: the box the original matrix leaves open above the uncoupling line.
    { id: 'mixed', fill: 'var(--zone-mixed)', pts: [[0, 0], [PIVOT_EES, 0], [PIVOT_EES, PIVOT_EA], [0, PIVOT_EA]] },
    // Low Ea, preserved Ees.
    { id: 'vasoplegia', fill: 'var(--zone-vasoplegia)', pts: [[PIVOT_EES, 0], [max, 0], [max, PIVOT_EA], [PIVOT_EES, PIVOT_EA]] },
    // Both preserved, under the uncoupling line.
    { id: 'coupled', fill: 'var(--zone-coupled)', pts: [[PIVOT_EES, PIVOT_EA], [max, PIVOT_EA], [max, max], [topX, max], [PIVOT_EES, PIVOT_EES * k]] },
    // Ees under the cut against an Ea at or over it.
    { id: 'pump', fill: 'var(--zone-pump)', pts: [[0, PIVOT_EA], [PIVOT_EES, PIVOT_EA], [PIVOT_EES, max], [0, max]] },
    // Preserved Ees above the uncoupling line.
    { id: 'afterload', fill: 'var(--zone-afterload)', pts: [[PIVOT_EES, PIVOT_EES * k], [topX, max], [PIVOT_EES, max]] },
  ]

  const names: { text: string[]; x: number; y: number; anchor?: 'start' | 'middle' | 'end' }[] = [
    { text: ['Falla de', 'bomba'], x: PIVOT_EES * 0.42, y: (max + PIVOT_EA) / 2 + 0.2, anchor: 'middle' },
    { text: ['Acoplado'], x: (PIVOT_EES + max) / 2 + 0.25, y: PIVOT_EA + (max - PIVOT_EA) * 0.3, anchor: 'middle' },
    { text: ['Ea bajo 2,', 'Ees conservada'], x: (PIVOT_EES + max) / 2, y: PIVOT_EA * 0.5, anchor: 'middle' },
    { text: ['Ambas', 'bajo 2'], x: PIVOT_EES * 0.66, y: PIVOT_EA * 0.36, anchor: 'middle' },
  ]

  const last = points.at(-1)
  const tip = points.find((p) => p.id === hover) ?? null

  return (
    <figure className={cn('m-0', className)}>
      <div ref={ref} className="relative mx-auto" style={{ maxWidth: 460 }}>
        <svg
          width={size}
          height={height}
          viewBox={`0 0 ${size} ${height}`}
          role="img"
          aria-label={`Mapa de fenotipos: Ees en horizontal, Ea en vertical. ${points.length} mediciones${last ? `; la última en Ees ${fmtE(last.ees)}, Ea ${fmtE(last.ea)}` : ''}.`}
          className="block h-auto max-w-full"
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <clipPath id={clip}>
              <rect x={m.l} y={m.t} width={size - m.l - m.r} height={height - m.t - m.b} />
            </clipPath>
          </defs>

          <g clipPath={`url(#${clip})`}>
            <rect x={m.l} y={m.t} width={size - m.l - m.r} height={height - m.t - m.b} fill="var(--surface)" />
            {zones.map((z) => (
              <polygon key={z.id} points={poly(z.pts)} fill={z.fill} />
            ))}
            {/* The matrix's own lines. */}
            <line x1={X(PIVOT_EES)} x2={X(PIVOT_EES)} y1={Y(0)} y2={Y(max)} stroke="var(--surface)" strokeWidth="2" />
            <line x1={X(0)} x2={X(max)} y1={Y(PIVOT_EA)} y2={Y(PIVOT_EA)} stroke="var(--surface)" strokeWidth="2" />
            <line x1={X(0)} y1={Y(0)} x2={X(topX)} y2={Y(max)} stroke="var(--ink-2)" strokeWidth="1.25" />
            <line x1={X(0)} y1={Y(0)} x2={X(max)} y2={Y(max)} stroke="var(--ink-3)" strokeWidth="1" />
          </g>

          {/* Zone names, in ink, on the ground they name. */}
          {names.map((nm) => (
            <text
              key={nm.text.join(' ')}
              x={X(nm.x)}
              y={Y(nm.y)}
              textAnchor={nm.anchor ?? 'middle'}
              className="narrow fill-ink-2 text-[11px] font-[650]"
            >
              {nm.text.map((t, i) => (
                <tspan key={t} x={X(nm.x)} dy={i === 0 ? 0 : 12}>
                  {t}
                </tspan>
              ))}
            </text>
          ))}
          <text
            x={X(max) - 4}
            y={Y(max) + 12}
            textAnchor="end"
            transform={`rotate(-45 ${X(max) - 4} ${Y(max) + 12})`}
            className="narrow fill-ink-3 text-[10px]"
          >
            Ea = Ees
          </text>
          <text x={X(topX) + 3} y={m.t + 10} className="narrow fill-ink-2 text-[10px] font-[620]">
            1.36
          </text>
          {/* The wedge between the cut and the uncoupling line, named over its top edge. */}
          <path
            d={`M${X(PIVOT_EES) + 1},${m.t - 2} v-4 H${X(topX) - 1} v4`}
            fill="none"
            stroke="var(--ink-2)"
            strokeWidth="1"
          />
          <text x={X(PIVOT_EES) + 1} y={m.t - 11} className="narrow fill-ink-2 text-[11px] font-[650]">
            Exceso de poscarga
          </text>

          {/* Axes. */}
          {ticks.map((t) => (
            <g key={t}>
              <text x={X(t)} y={height - m.b + 14} textAnchor="middle" className="num fill-ink-3 text-[11px]">
                {t}
              </text>
              <text x={m.l - 6} y={Y(t)} dy="0.32em" textAnchor="end" className="num fill-ink-3 text-[11px]">
                {t}
              </text>
            </g>
          ))}
          <rect x={m.l} y={m.t} width={size - m.l - m.r} height={height - m.t - m.b} fill="none" stroke="var(--rule-strong)" strokeWidth="1" />
          <text x={size - m.r} y={height - 3} textAnchor="end" className="narrow fill-ink-2 text-[11px] font-[620]">
            Ees, mmHg/mL
          </text>
          <text x={2} y={m.t + 2} dy="0.7em" className="narrow fill-ink-2 text-[11px] font-[620]">
            Ea
          </text>

          {/* The course: one reserved ink, in measurement order. */}
          {points.length > 1 && (
            <polyline
              points={points.map((p) => `${X(Math.min(p.ees, max))},${Y(Math.min(p.ea, max))}`).join(' ')}
              fill="none"
              stroke="var(--ink)"
              strokeWidth="1.75"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {points.map((p) => {
            const isLast = p.id === last?.id
            const x = X(Math.min(p.ees, max))
            const y = Y(Math.min(p.ea, max))
            return (
              <g key={p.id}>
                <circle cx={x} cy={y} r={isLast ? 10 : 8} fill={isLast ? 'var(--ink)' : 'var(--surface)'} stroke={isLast ? 'var(--surface)' : 'var(--ink)'} strokeWidth={isLast ? 2 : 1.75} />
                <text x={x} y={y} dy="0.35em" textAnchor="middle" className={cn('num text-[10.5px] font-[720]', isLast ? 'fill-surface' : 'fill-ink')}>
                  {p.n}
                </text>
                <circle
                  cx={x}
                  cy={y}
                  r="16"
                  fill="transparent"
                  tabIndex={0}
                  role="button"
                  aria-label={`Medición ${p.n}, ${p.label}: Ees ${fmtE(p.ees)}, Ea ${fmtE(p.ea)}, Ea/Ees ${fmtE(p.ea / p.ees)}`}
                  className="cursor-pointer outline-none focus-visible:stroke-ink focus-visible:[stroke-width:2]"
                  onPointerEnter={() => setHover(p.id)}
                  onPointerDown={() => setHover(p.id)}
                  onFocus={() => setHover(p.id)}
                  onBlur={() => setHover(null)}
                />
              </g>
            )
          })}
        </svg>

        {tip && (
          <div
            role="status"
            className="pointer-events-none absolute z-10 rounded-[var(--radius-sm)] bg-ink px-2.5 py-1.5 text-surface shadow-[var(--shadow-pop)]"
            style={{
              left: clamp(X(Math.min(tip.ees, max)), 76, size - 76),
              top: Y(Math.min(tip.ea, max)),
              transform: `translate(-50%, ${Y(Math.min(tip.ea, max)) < 70 ? '16px' : 'calc(-100% - 14px)'})`,
            }}
          >
            <div className="num text-sm leading-tight font-[680] whitespace-nowrap">
              Ea {fmtE(tip.ea)} · Ees {fmtE(tip.ees)} · {fmtE(tip.ea / tip.ees)}
            </div>
            <div className="text-2xs leading-tight whitespace-nowrap opacity-80">
              {tip.n} · {tip.label}
            </div>
          </div>
        )}
      </div>
      <figcaption className="mt-2 text-xs text-ink-3">
        Los límites son los de la matriz de tratamiento: 2 mmHg/mL para Ea y Ees, y desacople por encima de Ea/Ees
        1.36. La matriz vale para el paciente en shock: sin hipotensión ni hipoperfusión, la app solo marca el
        desacople.
      </figcaption>
    </figure>
  )
}
