/**
 * What changed between two measurements of the same patient, and how much of
 * it can be read as a change.
 *
 *  - Least change: with the single-beat method, the least significant change of
 *    the Ees between two measurements was 10.9% (Huette 2020, ten patients, one
 *    experienced team). A smaller move of the ratio is not told apart from
 *    measuring the same heart twice.
 *  - Heart rate: the Ea is rate-dependent, and two measurements stay comparable
 *    while the heart rate varies by less than 15% (Guarracino 2026).
 */

import { RATIO_TARGET } from './phenotype.ts'

/** Relative change of the ratio below which two measurements are read as the same. */
export const LEAST_CHANGE = 0.11
/** Relative change of the heart rate from which the Ea of two measurements stops being comparable. */
export const HR_COMPARABLE = 0.15

export type TrendVerdict = 'closer' | 'farther' | 'flat'

export interface Snapshot {
  ea: number
  ees: number
  vac: number
  hr: number | null
}

export interface Trend {
  verdict: TrendVerdict
  /** Change of each number as a fraction of the earlier value. */
  change: { ea: number; ees: number; vac: number }
  /** Set when the heart rate moved by 15% or more between the two. */
  hrShift: { from: number; to: number } | null
}

const relative = (to: number, from: number): number => (to - from) / from

/** Is the ratio moving towards 1 or away from it, by more than the method can tell apart? */
export function ratioTrend(current: number, previous: number): TrendVerdict {
  if (Math.abs(relative(current, previous)) < LEAST_CHANGE) return 'flat'
  const before = Math.abs(previous - RATIO_TARGET)
  const after = Math.abs(current - RATIO_TARGET)
  if (after < before) return 'closer'
  if (after > before) return 'farther'
  return 'flat'
}

export function compare(current: Snapshot, previous: Snapshot): Trend {
  const hrMoved =
    current.hr !== null && previous.hr !== null && Math.abs(relative(current.hr, previous.hr)) >= HR_COMPARABLE
  return {
    verdict: ratioTrend(current.vac, previous.vac),
    change: {
      ea: relative(current.ea, previous.ea),
      ees: relative(current.ees, previous.ees),
      vac: relative(current.vac, previous.vac),
    },
    hrShift: hrMoved ? { from: previous.hr as number, to: current.hr as number } : null,
  }
}
