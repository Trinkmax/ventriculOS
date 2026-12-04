/**
 * How numbers are written. A decimal point, as on the echo machine and in the
 * papers the method comes from; fixed decimals so cells never change width.
 */

export function fmt(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const s = value.toFixed(decimals)
  // Avoid "-0.00".
  return Number(s) === 0 ? (0).toFixed(decimals) : s
}

/** Elastances and their ratio: two decimals, as published tables report them. */
export const fmtE = (v: number | null | undefined): string => fmt(v, 2)

/** Volumes, pressures and times as whole numbers. */
export const fmt0 = (v: number | null | undefined): string => fmt(v, 0)

export const fmt1 = (v: number | null | undefined): string => fmt(v, 1)

/** Trims a trailing ".0" for values typed with an optional decimal (stroke volume). */
export function fmtInput(value: number | null | undefined, decimals: 0 | 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return decimals === 0 ? value.toFixed(0) : String(Number(value.toFixed(1)))
}

export function fmtSigned(value: number, decimals = 2): string {
  const s = fmt(Math.abs(value), decimals)
  if (Number(s) === 0) return `±${s}`
  return `${value > 0 ? '+' : '−'}${s}`
}

export const fmtPct = (fraction: number): string => `${Math.round(fraction * 100)}%`

const TIME = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
const DAY = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short' })
const DAY_YEAR = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', year: 'numeric' })
const FULL = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export const fmtTime = (iso: string): string => TIME.format(new Date(iso))
export const fmtFull = (iso: string): string => FULL.format(new Date(iso))

const startOfDay = (d: Date): number => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** "hoy 10:42", "ayer 23:10", "2 dic 08:15". */
export function fmtWhen(iso: string, now: Date = new Date()): string {
  const d = new Date(iso)
  const days = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000)
  const time = TIME.format(d)
  if (days === 0) return `hoy ${time}`
  if (days === 1) return `ayer ${time}`
  const day = d.getFullYear() === now.getFullYear() ? DAY.format(d) : DAY_YEAR.format(d)
  return `${day.replace('.', '')} ${time}`
}

/** "hace 5 min", "hace 2 h", "hace 3 d". */
export function fmtAgo(iso: string, now: Date = new Date()): string {
  const mins = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60_000))
  if (mins < 1) return 'recién'
  if (mins < 60) return `hace ${mins} min`
  const hours = Math.round(mins / 60)
  if (hours < 48) return `hace ${hours} h`
  return `hace ${Math.round(hours / 24)} d`
}

/** "2 h 10 min" between two instants: the interval printed between chart columns. */
export function fmtGap(fromIso: string, toIso: string): string {
  const mins = Math.max(0, Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60_000))
  if (mins < 60) return `${mins} min`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h < 24) return m === 0 ? `${h} h` : `${h} h ${m} min`
  const d = Math.floor(h / 24)
  const rh = h % 24
  return rh === 0 ? `${d} d` : `${d} d ${rh} h`
}
