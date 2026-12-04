import { useId, useState } from 'react'
import { fmt0, fmtE } from '@/engine/format.ts'
import { cn } from '@/lib/cn.ts'
import { clamp, linear, niceTicks, useWidth } from './scale.ts'

/** What the plot needs: three measured pressures and the volumes derived from them. */
export interface PvState {
  edv: number
  esv: number
  v0: number
  esp: number
  sbp: number
  dbp: number
  ea: number
  ees: number
}

interface Tip {
  x: number
  y: number
  title: string
  value: string
}

/** Nominal diastolic pressures used only to close the loop on paper. */
const P_END_DIASTOLE = 10
const P_START_FILLING = 4

/**
 * Ejection is drawn as a quadratic curve through valve opening (EDV, DBP) and
 * end-systole (ESV, ESP) whose highest point is exactly the systolic pressure.
 * This is its control point.
 */
function domeControl(s: PvState): { cx: number; cy: number } {
  return {
    cx: s.esv + (s.edv - s.esv) * 0.45,
    cy: s.sbp + Math.sqrt(Math.max(0, (s.sbp - s.dbp) * (s.sbp - s.esp))),
  }
}

/** Volume at the loop's right edge for a pressure: the end-diastolic volume up to valve opening, the ejection curve above it. */
function loopRightEdge(s: PvState, p: number): number {
  if (p <= s.dbp) return s.edv
  const { cx, cy } = domeControl(s)
  const a = s.dbp - 2 * cy + s.esp
  const b = 2 * (cy - s.dbp)
  const c = s.dbp - p
  const t = Math.abs(a) < 1e-9 ? -c / b : (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a)
  const u = clamp(t, 0, 1)
  return (1 - u) ** 2 * s.edv + 2 * (1 - u) * u * cx + u ** 2 * s.esv
}

/** Width in pixels of "Trabajo sistólico" as it is set on the plot. */
const SW_LABEL_WIDTH = 80

function loopPath(s: PvState, X: (v: number) => number, Y: (p: number) => number): { systole: string; filling: string; area: string } {
  const sv = s.edv - s.esv
  const pEd = Math.min(P_END_DIASTOLE, s.dbp * 0.5)
  const pEs = Math.min(P_START_FILLING, s.dbp * 0.25)
  const { cx, cy } = domeControl(s)
  const systole = [
    `M${X(s.edv)},${Y(pEd)}`,
    `L${X(s.edv)},${Y(s.dbp)}`,
    `Q${X(cx)},${Y(cy)} ${X(s.esv)},${Y(s.esp)}`,
    `L${X(s.esv)},${Y(pEs)}`,
  ].join(' ')
  const filling = `M${X(s.esv)},${Y(pEs)} Q${X(s.edv - sv * 0.25)},${Y(pEs)} ${X(s.edv)},${Y(pEd)}`
  const area = `${systole} Q${X(s.edv - sv * 0.25)},${Y(pEs)} ${X(s.edv)},${Y(pEd)} Z`
  return { systole, filling, area }
}

/**
 * The pressure-volume plane: the picture the whole method stands on.
 *
 * Measured: diastolic pressure (where the valve opens), systolic pressure (the
 * top) and end-systolic pressure (0.9 × systolic), with the volumes from stroke
 * volume and ejection fraction. The blue line is the ventricle (slope Ees, from
 * V0); the red line is the arterial load (slope Ea, from the end-diastolic
 * volume). They cross at the end of systole. The filling limb is not measured
 * and is drawn dashed.
 */
export function PvPlot({
  state,
  ghost,
  className,
  compact = false,
}: {
  state: PvState
  /** The measured state, drawn faint behind a projection in the simulator. */
  ghost?: PvState
  className?: string
  compact?: boolean
}) {
  const [ref, width] = useWidth<HTMLDivElement>(340)
  const [tip, setTip] = useState<Tip | null>(null)
  const clipId = useId()

  const height = Math.round(clamp(width * (compact ? 0.58 : 0.68), 200, compact ? 280 : 400))
  const m = { l: 38, r: 12, t: 12, b: 30 }
  const all = ghost ? [state, ghost] : [state]

  const vMinRaw = Math.min(0, ...all.map((s) => s.v0))
  const vMaxRaw = Math.max(...all.map((s) => s.edv))
  const pMaxRaw = Math.max(...all.map((s) => Math.max(s.sbp, s.esp)))
  const vPad = (vMaxRaw - vMinRaw) * 0.08
  const vMin = vMinRaw < 0 ? vMinRaw - vPad : 0
  const vMax = vMaxRaw + vPad
  const pMax = pMaxRaw * 1.16

  const X = linear(vMin, vMax, m.l, width - m.r)
  const Y = linear(0, pMax, height - m.b, m.t)
  const xTicks = niceTicks(vMin, vMax, width < 420 ? 4 : 6).filter((t) => X(t) > m.l + 4 || t === 0)
  const yTicks = niceTicks(0, pMax, 4)

  // The ESPVR runs from V0 on the axis through end-systole and on to the edge of the plot.
  const espvrEnd = (s: PvState): { v: number; p: number } => {
    const vAtTop = s.v0 + pMax / s.ees
    return vAtTop <= vMax ? { v: vAtTop, p: pMax } : { v: vMax, p: s.ees * (vMax - s.v0) }
  }

  const main = loopPath(state, X, Y)
  const end = espvrEnd(state)
  const sv = state.edv - state.esv

  const show = (title: string, value: string, v: number, p: number) => () =>
    setTip({ x: X(v), y: Y(p), title, value })
  const hide = (): void => setTip(null)

  const points: { key: string; v: number; p: number; title: string; value: string; fill: string; r: number }[] = [
    {
      key: 'es',
      v: state.esv,
      p: state.esp,
      title: 'Fin de sístole',
      value: `${fmt0(state.esv)} mL · ${fmt0(state.esp)} mmHg`,
      fill: 'var(--ink)',
      r: 4.5,
    },
    {
      key: 'open',
      v: state.edv,
      p: state.dbp,
      title: 'Apertura aórtica (diastólica)',
      value: `${fmt0(state.edv)} mL · ${fmt0(state.dbp)} mmHg`,
      fill: 'var(--ink)',
      r: 3.5,
    },
    {
      key: 'v0',
      v: state.v0,
      p: 0,
      title: 'V0 (intersección de la Ees)',
      value: `${fmt0(state.v0)} mL`,
      fill: 'var(--ven)',
      r: 3.5,
    },
    {
      key: 'edv',
      v: state.edv,
      p: 0,
      title: 'Volumen telediastólico',
      value: `${fmt0(state.edv)} mL`,
      fill: 'var(--art)',
      r: 3.5,
    },
  ]

  // Direct labels sit on their lines, nudged off the stroke.
  const eesLabel = { v: state.v0 + (end.v - state.v0) * 0.82, p: end.p * 0.82 }
  const eaLabel = { v: state.esv + sv * 0.62, p: state.esp * 0.38 }
  const peWidth = X(state.esv) - X(state.v0)
  const swWidth = X(state.edv) - X(state.esv)
  // The Ea label goes to the right of its line when there is room before the
  // end-diastolic edge, and under the line otherwise.
  const eaRight = swWidth * 0.38 >= 74
  // Stroke work is named inside the loop, to the right of the arterial line, at
  // the height where that space is widest; nowhere if the text does not fit.
  // Potential energy is named inside its triangle, against the end-systolic edge.
  const swSpot = ((): { x: number; y: number } | null => {
    // Half a line of text, in pressure units: the label has to fit at its top and at its bottom.
    const half = (8 / (height - m.t - m.b)) * pMax
    let best: { x: number; y: number; room: number } | null = null
    // With the Ea label on the right of its line, stay above it.
    for (let f = eaRight ? 0.58 : 0.25; f <= 0.9; f += 0.04) {
      const p = state.esp * f
      const left = X(state.esv + (state.esp - (p - half)) / state.ea)
      const right = X(Math.min(loopRightEdge(state, p - half), loopRightEdge(state, p + half)))
      const room = right - left
      if (!best || room > best.room) best = { x: (left + right) / 2, y: Y(p), room }
    }
    return best && best.room >= SW_LABEL_WIDTH + 14 ? best : null
  })()
  const peOneLine = peWidth > 132

  return (
    <figure className={cn('m-0', className)}>
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2" aria-hidden="true">
        <li className="flex items-center gap-1.5">
          <span className="key key-ven" />
          Ventrículo (pendiente Ees)
        </li>
        <li className="flex items-center gap-1.5">
          <span className="key key-art" />
          Carga arterial (pendiente Ea)
        </li>
        <li className="flex items-center gap-1.5">
          <span className="key" />
          Bucle presión-volumen
        </li>
      </ul>
      <div ref={ref} className="relative">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Plano presión-volumen. Volumen telediastólico ${fmt0(state.edv)} mL, telesistólico ${fmt0(state.esv)} mL, presión telesistólica ${fmt0(state.esp)} mmHg. Ees ${fmtE(state.ees)} y Ea ${fmtE(state.ea)} mmHg/mL se cruzan en el fin de sístole.`}
          className="block h-auto max-w-full overflow-visible"
          onPointerLeave={hide}
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={m.l} y={m.t} width={width - m.l - m.r} height={height - m.t - m.b} />
            </clipPath>
          </defs>

          {/* Printed grid: hairlines one step off the paper. */}
          {yTicks.map((t) => (
            <g key={`y${t}`}>
              <line x1={m.l} x2={width - m.r} y1={Y(t)} y2={Y(t)} stroke="var(--rule)" strokeWidth="1" />
              <text x={m.l - 6} y={Y(t)} dy="0.32em" textAnchor="end" className="num fill-ink-3 text-[11px]">
                {t}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <g key={`x${t}`}>
              <line x1={X(t)} x2={X(t)} y1={m.t} y2={height - m.b} stroke="var(--rule)" strokeWidth="1" />
              <text x={X(t)} y={height - m.b + 14} textAnchor="middle" className="num fill-ink-3 text-[11px]">
                {t}
              </text>
            </g>
          ))}
          <line x1={m.l} x2={width - m.r} y1={Y(0)} y2={Y(0)} stroke="var(--field)" strokeWidth="1" />
          <text x={m.l} y={m.t - 2} className="narrow fill-ink-3 text-[11px]" dy="-0.2em">
            mmHg
          </text>
          <text x={width - m.r} y={height - 3} textAnchor="end" className="narrow fill-ink-3 text-[11px]">
            Volumen, mL
          </text>

          <g clipPath={`url(#${clipId})`}>
            {ghost && (
              <g opacity="0.45">
                <path d={loopPath(ghost, X, Y).systole} fill="none" stroke="var(--ink-3)" strokeWidth="1.5" strokeDasharray="2 3" />
                <line
                  x1={X(ghost.v0)}
                  y1={Y(0)}
                  x2={X(espvrEnd(ghost).v)}
                  y2={Y(espvrEnd(ghost).p)}
                  stroke="var(--ven)"
                  strokeWidth="1.5"
                  strokeDasharray="2 3"
                />
                <line x1={X(ghost.edv)} y1={Y(0)} x2={X(ghost.esv)} y2={Y(ghost.esp)} stroke="var(--art)" strokeWidth="1.5" strokeDasharray="2 3" />
              </g>
            )}

            {/* Potential energy: the triangle under the ventricle's line. */}
            <path
              d={`M${X(state.v0)},${Y(0)} L${X(state.esv)},${Y(0)} L${X(state.esv)},${Y(state.esp)} Z`}
              fill="var(--ven-wash)"
            />
            {/* Stroke work: the area inside the loop. */}
            <path d={main.area} fill="var(--ink)" opacity="0.07" />

            <line
              x1={X(state.v0)}
              y1={Y(0)}
              x2={X(end.v)}
              y2={Y(end.p)}
              stroke="var(--ven)"
              strokeWidth="2"
              strokeLinecap="round"
              style={{ transition: 'all 260ms var(--ease-out)' }}
            />
            <line
              x1={X(state.edv)}
              y1={Y(0)}
              x2={X(state.esv)}
              y2={Y(state.esp)}
              stroke="var(--art)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path d={main.filling} fill="none" stroke="var(--ink-3)" strokeWidth="1.5" strokeDasharray="4 4" strokeLinecap="round" />
            <path d={main.systole} fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          </g>

          {/* Area names, only where they fit. */}
          {swSpot && (
            <text
              x={swSpot.x}
              y={swSpot.y}
              dy="0.32em"
              textAnchor="middle"
              className="narrow fill-ink-2 text-[11px] font-[650]"
            >
              Trabajo sistólico
            </text>
          )}
          {peWidth > 78 && (
            <text
              x={X(state.esv) - 7}
              y={Y(state.esp * (peOneLine ? 0.1 : 0.2))}
              textAnchor="end"
              className="narrow fill-ink-2 text-[11px] font-[650]"
            >
              {peOneLine ? (
                'Energía potencial'
              ) : (
                <>
                  <tspan x={X(state.esv) - 7}>Energía</tspan>
                  <tspan x={X(state.esv) - 7} dy="12">
                    potencial
                  </tspan>
                </>
              )}
            </text>
          )}

          {/* Line names: ink text beside a stroke of the series colour. */}
          <g transform={`translate(${clamp(X(eesLabel.v) - 62, m.l + 2, width - m.r - 64)},${clamp(Y(eesLabel.p), m.t + 10, height - m.b - 6)})`}>
            <rect x="-3" y="-10" width="60" height="15" rx="3" fill="var(--surface)" opacity="0.86" />
            <line x1="0" x2="10" y1="-3" y2="-3" stroke="var(--ven)" strokeWidth="3" strokeLinecap="round" />
            <text x="14" className="num fill-ink text-[11px] font-[650]">
              Ees {fmtE(state.ees)}
            </text>
          </g>
          <g
            transform={`translate(${clamp(eaRight ? X(eaLabel.v) + 8 : X(eaLabel.v) - 62, m.l + 2, width - m.r - 58)},${clamp(Y(eaLabel.p) + (eaRight ? 0 : 6), m.t + 10, height - m.b - 6)})`}
          >
            <rect x="-3" y="-10" width="56" height="15" rx="3" fill="var(--surface)" opacity="0.86" />
            <line x1="0" x2="10" y1="-3" y2="-3" stroke="var(--art)" strokeWidth="3" strokeLinecap="round" />
            <text x="14" className="num fill-ink text-[11px] font-[650]">
              Ea {fmtE(state.ea)}
            </text>
          </g>

          {/* Markers with a ring of surface, and a hit area a finger can find. */}
          {points.map((pt) => (
            <g key={pt.key}>
              <circle cx={X(pt.v)} cy={Y(pt.p)} r={pt.r} fill={pt.fill} stroke="var(--surface)" strokeWidth="2" />
              <circle
                cx={X(pt.v)}
                cy={Y(pt.p)}
                r="15"
                fill="transparent"
                tabIndex={0}
                role="button"
                aria-label={`${pt.title}: ${pt.value}`}
                className="cursor-pointer outline-none focus-visible:stroke-ink focus-visible:[stroke-width:2]"
                onPointerEnter={show(pt.title, pt.value, pt.v, pt.p)}
                onPointerDown={show(pt.title, pt.value, pt.v, pt.p)}
                onFocus={show(pt.title, pt.value, pt.v, pt.p)}
                onBlur={hide}
              />
            </g>
          ))}
        </svg>

        {tip && (
          <div
            role="status"
            className="pointer-events-none absolute z-10 rounded-[var(--radius-sm)] bg-ink px-2.5 py-1.5 text-surface shadow-[var(--shadow-pop)]"
            style={{
              left: clamp(tip.x, 70, width - 70),
              top: tip.y,
              transform: `translate(-50%, ${tip.y < 64 ? '14px' : 'calc(-100% - 12px)'})`,
            }}
          >
            <div className="num text-sm leading-tight font-[680] whitespace-nowrap">{tip.value}</div>
            <div className="text-2xs leading-tight whitespace-nowrap opacity-80">{tip.title}</div>
          </div>
        )}
      </div>
      <figcaption className="mt-2 text-xs text-ink-3">
        Dibujado con PAD, PAS y presión telesistólica (0.9 × PAS). El área del bucle es el trabajo sistólico; el
        triángulo bajo la recta del ventrículo, la energía potencial. El llenado, en línea cortada, es esquemático: el
        método no mide presiones diastólicas del ventrículo.
      </figcaption>
    </figure>
  )
}
