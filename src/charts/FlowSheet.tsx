import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { actionShort, type Assessment } from '@/data/types.ts'
import { fmt0, fmtE, fmtTime, fmtWhen } from '@/engine/format.ts'
import { MAP_TARGET, phenotypeName, PIVOT_EA, RATIO_EFFICIENT, RATIO_TARGET, RATIO_UNCOUPLED } from '@/engine/phenotype.ts'
import { meanArterialPressure } from '@/engine/vac.ts'
import { cn } from '@/lib/cn.ts'
import { linear, niceTicks, useWidth } from './scale.ts'

const AXIS_W = 52
const HEAD_H = 40
const FLAG_H = 22
const GAP = 14
const P_H = 132
const E_H = 112
const R_H = 100
const FOOT = 8
/** How far above its value the name of a reference line is written. */
const REF_WORD_DY = 11
/** Room the newest values need to the right of their points. */
const LABEL_ROOM = 34

const DAY = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short' })
const sameDay = (a: string, b: string): boolean => new Date(a).toDateString() === new Date(b).toDateString()

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

interface Panel {
  top: number
  height: number
  y: (v: number) => number
  ticks: number[]
  max: number
}

function panel(top: number, height: number, max: number, tickCount: number): Panel {
  return {
    top,
    height,
    max,
    y: linear(0, max, top + height, top),
    ticks: niceTicks(0, max, tickCount).filter((t) => t <= max),
  }
}

/**
 * The patient's course, charted the way an anaesthesia record charts a case:
 * one column per measurement, systolic and diastolic as carets joined by the
 * pulse-pressure stem, the two elastances below, their ratio over the target
 * band, and a flag wherever something was changed. The sheet is ruled in
 * columns to its full width: the ones still empty are waiting for the next
 * measurements.
 *
 * Three panels share the time axis and each has its own scale, so no line is
 * read against the wrong one.
 */
export function FlowSheet({ entries, className }: { entries: Assessment[]; className?: string }) {
  const [wrapRef, wrapW] = useWidth<HTMLDivElement>(340)
  const scroller = useRef<HTMLDivElement | null>(null)
  const valid = useMemo(() => entries.filter((e) => !e.voidedAt), [entries])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = entries.find((e) => e.id === selectedId) ?? valid.at(-1) ?? entries.at(-1) ?? null

  const n = entries.length
  const avail = Math.max(120, wrapW - AXIS_W)
  const colW = Math.max(60, Math.min(104, Math.floor(avail / Math.max(n, 1))))
  // The newest values are written to the right of their points, clear of the
  // traces: a narrow last column borrows the room it lacks.
  const plotW = Math.max(avail, n * colW + Math.max(0, LABEL_ROOM - colW / 2))
  const cx = (i: number): number => i * colW + colW / 2
  const columns = Math.max(n, Math.floor(plotW / colW))

  const pMax = Math.max(160, Math.ceil(Math.max(0, ...entries.map((e) => e.inputs.sbp)) / 40) * 40)
  const eMax = Math.max(4, Math.ceil(Math.max(0, ...valid.flatMap((e) => [e.ea, e.ees])) + 0.4))
  const rMax = Math.max(2, Math.ceil((Math.max(0, ...valid.map((e) => e.vac)) + 0.2) * 2) / 2)

  const pTop = HEAD_H + FLAG_H
  const P = panel(pTop, P_H, pMax, 4)
  const E = panel(P.top + P_H + GAP + 12, E_H, eMax, 4)
  const R = panel(E.top + E_H + GAP + 12, R_H, rMax, 4)
  const height = R.top + R_H + FOOT

  const index = new Map(entries.map((e, i) => [e.id, i]))
  const flags = entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => !e.voidedAt && e.actions.some((a) => a !== 'none'))
    .map((f, k) => ({ ...f, letter: LETTERS[k % LETTERS.length] ?? '?' }))

  const flagged = new Set(flags.map((f) => f.i + 1))

  const line = (get: (e: Assessment) => number, y: (v: number) => number): string =>
    valid.map((e, k) => `${k === 0 ? 'M' : 'L'}${cx(index.get(e.id) ?? 0)},${y(get(e))}`).join(' ')

  // Open on the most recent measurements.
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [n, plotW])

  // The entry that was just saved draws its stem once.
  const freshId = useMemo(() => {
    const last = valid.at(-1)
    return last && Date.now() - new Date(last.createdAt).getTime() < 12_000 ? last.id : null
  }, [valid])

  if (n === 0) return null

  const last = valid.at(-1)
  const lastI = last ? (index.get(last.id) ?? 0) : 0

  return (
    <figure className={cn('m-0', className)}>
      <ul className="mb-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2" aria-hidden="true">
        <li className="flex items-center gap-1.5">
          <svg width="14" height="16" viewBox="0 0 14 16">
            <path d="M3 2l4 4 4-4M7 6v5M3 15l4-4 4 4" fill="none" stroke="var(--art)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Sistólica y diastólica
        </li>
        <li className="flex items-center gap-1.5">
          <span className="key key-art" />
          Ea
        </li>
        <li className="flex items-center gap-1.5">
          <span className="key key-ven" />
          Ees
        </li>
        <li className="flex items-center gap-1.5">
          <span className="key" />
          Ea/Ees
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px]" style={{ background: 'var(--zone-coupled)' }} />
          Rango de acople (0.5 a 1)
        </li>
      </ul>

      <div ref={wrapRef} className="flex">
        {/*
          Fixed scale column. It also names each panel's reference line, so the
          name never sits on the data and stays put when the plot scrolls.
        */}
        <svg width={AXIS_W} height={height} className="shrink-0" aria-hidden="true">
          {[
            { p: P, label: 'mmHg', ref: MAP_TARGET, word: 'PAM' },
            { p: E, label: 'mmHg/mL', ref: PIVOT_EA, word: 'corte' },
            { p: R, label: 'Ea/Ees', ref: RATIO_UNCOUPLED, word: 'desacople' },
          ].map(({ p, label, ref, word }) => {
            const yRef = p.y(ref)
            // A tick that would touch the reference value or its word gives way.
            const clear = (t: number): boolean => Math.abs(p.y(t) - yRef) >= 14 && Math.abs(p.y(t) - (yRef - REF_WORD_DY)) >= 12
            return (
              <g key={label}>
                {/* Units keep their own capitals: mmHg/mL, never MMHG/ML. */}
                <text x={0} y={p.top - 9} className="narrow fill-ink-3 text-[10px] font-[620]">
                  {label}
                </text>
                {p.ticks.filter(clear).map((t) => (
                  <text key={t} x={AXIS_W - 6} y={p.y(t)} dy="0.32em" textAnchor="end" className="num fill-ink-3 text-[10.5px]">
                    {t}
                  </text>
                ))}
                <text x={AXIS_W - 6} y={yRef - REF_WORD_DY} dy="0.32em" textAnchor="end" className="narrow fill-ink-2 text-[10px] font-[620]">
                  {word}
                </text>
                <text x={AXIS_W - 6} y={yRef} dy="0.32em" textAnchor="end" className="num fill-ink text-[10.5px] font-[720]">
                  {ref}
                </text>
              </g>
            )
          })}
        </svg>

        <div ref={scroller} className="no-scrollbar min-w-0 flex-1 overflow-x-auto overscroll-x-contain">
          <svg
            width={plotW}
            height={height}
            role="img"
            aria-label={`Evolución en ${n} mediciones. ${last ? `Última: Ea ${fmtE(last.ea)}, Ees ${fmtE(last.ees)}, Ea/Ees ${fmtE(last.vac)}.` : ''} El detalle está en la lista de mediciones.`}
            className="block"
          >
            {/* Selected column. */}
            {selected && (
              <rect
                x={(index.get(selected.id) ?? 0) * colW + 2}
                y={2}
                width={colW - 4}
                height={height - 4}
                rx="6"
                fill="var(--surface-3)"
              />
            )}

            {/* Column rules across the whole sheet; a flag draws its own line below the heads. */}
            {Array.from({ length: columns }, (_, k) => k + 1)
              .filter((i) => i * colW < plotW - 1)
              .map((i) => (
                <line
                  key={i}
                  x1={i * colW}
                  x2={i * colW}
                  y1={2}
                  y2={flagged.has(i) ? HEAD_H : height - 2}
                  stroke="var(--rule)"
                  strokeWidth="1"
                />
              ))}

            {/* Columns still to be filled carry their number, like a printed sheet. */}
            {Array.from({ length: columns - n }, (_, k) => n + k).map((i) => (
              <text key={i} x={cx(i)} y={27} textAnchor="middle" className="num fill-ink-3 text-[12px] font-[600]" opacity="0.7">
                {i + 1}
              </text>
            ))}

            {/* Panels: printed hairline grid, one step off the paper. */}
            {[P, E, R].map((p, k) => (
              <g key={k}>
                {p.ticks.map((t) => (
                  <line key={t} x1={0} x2={plotW} y1={p.y(t)} y2={p.y(t)} stroke={t === 0 ? 'var(--field)' : 'var(--rule)'} strokeWidth="1" />
                ))}
              </g>
            ))}

            {/* Reference lines; their names are in the scale column. */}
            <line x1={0} x2={plotW} y1={P.y(MAP_TARGET)} y2={P.y(MAP_TARGET)} stroke="var(--ink-3)" strokeWidth="1" />
            <line x1={0} x2={plotW} y1={E.y(PIVOT_EA)} y2={E.y(PIVOT_EA)} stroke="var(--ink-3)" strokeWidth="1" />
            <rect
              x={0}
              width={plotW}
              y={R.y(RATIO_TARGET)}
              height={R.y(RATIO_EFFICIENT) - R.y(RATIO_TARGET)}
              fill="var(--zone-coupled)"
            />
            <line x1={0} x2={plotW} y1={R.y(RATIO_UNCOUPLED)} y2={R.y(RATIO_UNCOUPLED)} stroke="var(--ink-3)" strokeWidth="1" />

            {/* Column heads: entry number and time; the date when the day changes. */}
            {entries.map((e, i) => {
              const prev = entries[i - 1]
              const newDay = !prev || !sameDay(prev.measuredAt, e.measuredAt)
              const isSel = selected?.id === e.id
              return (
                <g key={e.id} opacity={e.voidedAt ? 0.55 : 1}>
                  {newDay && (
                    <text x={i * colW + 6} y={11} className="narrow fill-ink-3 text-[10px] font-[620] uppercase">
                      {DAY.format(new Date(e.measuredAt)).replace('.', '')}
                    </text>
                  )}
                  {i > 0 && newDay && <line x1={i * colW} x2={i * colW} y1={2} y2={height - 2} stroke="var(--rule-strong)" strokeWidth="1" />}
                  <text
                    x={cx(i)}
                    y={27}
                    textAnchor="middle"
                    className={cn('num text-[12px]', isSel ? 'fill-ink font-[720]' : 'fill-ink-2 font-[600]')}
                    textDecoration={e.voidedAt ? 'line-through' : undefined}
                  >
                    {i + 1} · {fmtTime(e.measuredAt)}
                  </text>
                </g>
              )
            })}

            {/* Flags: what was changed after a measurement, at the boundary to the next. */}
            {flags.map(({ e, i, letter }) => (
              <g key={e.id} transform={`translate(${Math.min((i + 1) * colW, plotW - 9)},${HEAD_H + 1})`}>
                <line x1="0" x2="0" y1="0" y2={height - HEAD_H - 4} stroke="var(--ink)" strokeWidth="1" strokeDasharray="1 3" />
                <rect x="-8" y="0" width="16" height="16" rx="3" fill="var(--ink)" />
                <text x="0" y="12" textAnchor="middle" className="fill-surface text-[10.5px] font-[720]">
                  {letter}
                </text>
              </g>
            ))}

            {/* Elastances and ratio: 2px lines through the valid entries. */}
            {valid.length > 1 && (
              <>
                <path d={line((e) => e.ea, E.y)} fill="none" stroke="var(--art)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                <path d={line((e) => e.ees, E.y)} fill="none" stroke="var(--ven)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                <path d={line((e) => e.vac, R.y)} fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              </>
            )}

            {entries.map((e, i) => {
              const x = cx(i)
              const dim = Boolean(e.voidedAt)
              const sys = P.y(Math.min(e.inputs.sbp, pMax))
              const dia = P.y(e.inputs.dbp)
              const map = P.y(meanArterialPressure(e.inputs.sbp, e.inputs.dbp))
              const stroke = dim ? 'var(--ink-3)' : 'var(--art)'
              const fresh = e.id === freshId
              const stemLen = Math.abs(dia - sys)
              return (
                <g key={e.id} opacity={dim ? 0.5 : 1}>
                  {/* ∨ systolic, ∧ diastolic, joined by the pulse-pressure stem. */}
                  <line
                    x1={x}
                    x2={x}
                    y1={dia}
                    y2={sys}
                    stroke={stroke}
                    strokeWidth="2"
                    strokeLinecap="round"
                    style={
                      fresh
                        ? ({
                            strokeDasharray: stemLen,
                            ['--len' as string]: stemLen,
                            animation: 'stem-draw 520ms var(--ease-out) both',
                          } as React.CSSProperties)
                        : undefined
                    }
                  />
                  <path d={`M${x - 6},${sys - 6} L${x},${sys} L${x + 6},${sys - 6}`} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <path d={`M${x - 6},${dia + 6} L${x},${dia} L${x + 6},${dia + 6}`} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx={x} cy={map} r="3" fill="var(--ink)" stroke="var(--surface)" strokeWidth="1.5" />

                  <circle cx={x} cy={E.y(Math.min(e.ea, eMax))} r="4" fill={dim ? 'var(--ink-3)' : 'var(--art)'} stroke="var(--surface)" strokeWidth="2" />
                  <circle cx={x} cy={E.y(Math.min(e.ees, eMax))} r="4" fill={dim ? 'var(--ink-3)' : 'var(--ven)'} stroke="var(--surface)" strokeWidth="2" />
                  <circle cx={x} cy={R.y(Math.min(e.vac, rMax))} r="4" fill={dim ? 'var(--ink-3)' : 'var(--ink)'} stroke="var(--surface)" strokeWidth="2" />
                  {dim && (
                    <line x1={x - colW / 2 + 8} x2={x + colW / 2 - 8} y1={height - 12} y2={HEAD_H + 6} stroke="var(--ink-3)" strokeWidth="1" />
                  )}
                </g>
              )
            })}

            {/* The newest values, written at the end of their lines. */}
            {last && (
              <g className="num text-[11px] font-[700]">
                {[
                  { v: last.ea, y: E.y(Math.min(last.ea, eMax)), other: E.y(Math.min(last.ees, eMax)) },
                  { v: last.ees, y: E.y(Math.min(last.ees, eMax)), other: E.y(Math.min(last.ea, eMax)) },
                  { v: last.vac, y: R.y(Math.min(last.vac, rMax)), other: null as number | null },
                ].map((d, k) => {
                  // Two labels closer than a line of text are pushed apart, away from each other.
                  const push = d.other !== null && Math.abs(d.y - d.other) < 13 ? (d.y <= d.other ? -8 : 8) : 0
                  return (
                    <text
                      key={k}
                      x={cx(lastI) + 8}
                      y={d.y + push}
                      dy="0.34em"
                      className="fill-ink"
                      stroke="var(--surface)"
                      strokeWidth="3"
                      paintOrder="stroke"
                    >
                      {fmtE(d.v)}
                    </text>
                  )
                })}
              </g>
            )}

            {/* One hit area per column: the whole column, not the dots. */}
            {entries.map((e, i) => (
              <rect
                key={e.id}
                x={i * colW}
                y={0}
                width={colW}
                height={height}
                fill="transparent"
                tabIndex={0}
                role="button"
                aria-label={`Medición ${i + 1}, ${fmtWhen(e.measuredAt)}${e.voidedAt ? ', anulada' : ''}: presión ${e.inputs.sbp}/${e.inputs.dbp}, Ea ${fmtE(e.ea)}, Ees ${fmtE(e.ees)}, Ea/Ees ${fmtE(e.vac)}`}
                className="cursor-pointer outline-none focus-visible:stroke-ink focus-visible:[stroke-width:2]"
                onPointerEnter={(ev) => {
                  if (ev.pointerType === 'mouse') setSelectedId(e.id)
                }}
                onClick={() => setSelectedId(e.id)}
                onFocus={() => setSelectedId(e.id)}
              />
            ))}
          </svg>
        </div>
      </div>

      {/* Readout: every series of the selected column, values first. */}
      {selected && (
        <div className="mt-3 rounded-[var(--radius-md)] border border-rule bg-surface-2 px-3.5 py-3" aria-live="polite">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-[650]">
              <span className="num">{(index.get(selected.id) ?? 0) + 1}</span> · {fmtWhen(selected.measuredAt)}
              {selected.voidedAt && <span className="ml-2 font-[500] text-ink-2 line-through">anulada</span>}
            </p>
            <Link to={`/medicion/${selected.id}`} className="flex shrink-0 items-center gap-1 text-sm font-[650] underline">
              Abrir
              <ArrowRight className="size-4" />
            </Link>
          </div>
          <dl className="mt-2 grid grid-cols-4 gap-x-3 gap-y-1">
            {[
              ['PA', `${selected.inputs.sbp}/${selected.inputs.dbp}`, null],
              ['Ea', fmtE(selected.ea), 'art'],
              ['Ees', fmtE(selected.ees), 'ven'],
              ['Ea/Ees', fmtE(selected.vac), null],
            ].map(([k, v, sw]) => (
              <div key={k} className="min-w-0">
                <dt className="label-form flex items-center gap-1">
                  {sw && <span className={cn('key !w-2.5', sw === 'art' ? 'key-art' : 'key-ven')} />}
                  {k}
                </dt>
                <dd className="num font-[700]">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-1.5 text-sm text-ink-2">
            {phenotypeName(selected.phenotype)} · PAM {fmt0(meanArterialPressure(selected.inputs.sbp, selected.inputs.dbp))} mmHg
            {selected.context.hr !== null ? ` · FC ${selected.context.hr}/min` : ''}
          </p>
        </div>
      )}

      {flags.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1.5 text-sm">
          {flags.map(({ e, i, letter }) => (
            <li key={e.id} className="flex items-start gap-2">
              <span className="num mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[3px] bg-ink text-[10.5px] leading-none font-[720] text-surface">
                {letter}
              </span>
              <span>
                <span className="text-ink-2">Tras la medición {i + 1}:</span>{' '}
                <span className="font-[620]">
                  {e.actions
                    .filter((a) => a !== 'none')
                    .map(actionShort)
                    .join(', ')}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  )
}
