import { describe, expect, it } from 'vitest'
import { compare, ratioTrend } from './trend.ts'

describe('reading the change between two measurements', () => {
  it('a move of the ratio under 11% is not read as a change (Huette 2020)', () => {
    expect(ratioTrend(1.5, 1.6)).toBe('flat')
    expect(ratioTrend(0.7, 0.64)).toBe('flat')
    expect(ratioTrend(1.0, 1.0)).toBe('flat')
  })

  it('beyond that, the ratio is read against 1 from either side', () => {
    expect(ratioTrend(1.25, 1.75)).toBe('closer')
    expect(ratioTrend(2.1, 1.6)).toBe('farther')
    // Vasoplegia treated: the ratio rises towards 1.
    expect(ratioTrend(0.85, 0.64)).toBe('closer')
    expect(ratioTrend(0.45, 0.64)).toBe('farther')
  })

  it('reports the relative change of the three numbers', () => {
    const t = compare({ ea: 1.98, ees: 1.8, vac: 1.1, hr: 96 }, { ea: 2.2, ees: 1.5, vac: 1.4667, hr: 100 })
    expect(t.change.ea).toBeCloseTo(-0.1, 6)
    expect(t.change.ees).toBeCloseTo(0.2, 6)
    expect(t.verdict).toBe('closer')
    expect(t.hrShift).toBeNull()
  })

  it('flags a heart rate that moved by 15% or more: the Ea is no longer comparable (Guarracino 2026)', () => {
    const base = { ea: 2, ees: 2, vac: 1 }
    expect(compare({ ...base, hr: 100 }, { ...base, hr: 118 }).hrShift).toEqual({ from: 118, to: 100 })
    expect(compare({ ...base, hr: 104 }, { ...base, hr: 118 }).hrShift).toBeNull()
    expect(compare({ ...base, hr: null }, { ...base, hr: 118 }).hrShift).toBeNull()
  })
})
