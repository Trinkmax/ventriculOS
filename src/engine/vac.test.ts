import { describe, expect, it } from 'vitest'
import { computeVac, couplingRatioWithoutSv, endAvg, strokeVolumeFromLvot, type VacResult } from './vac.ts'

/**
 * Regression cases: Balan C, et al. Hearts 2026;7:10, Figure 2 (three bedside
 * scenarios with inputs and the published Ea, Ees, VAC, EDV, ESV, V0, ESP).
 *
 * Note on case 2: the figure's input wheel prints "SV 66", but every published
 * output of that same case requires SV = 46 mL (Ea 1.5 = 67.5/46; ESV 59 matches
 * the Simpson ESV of 59.7 mL shown on the echo frame; with 66 mL Ea would be 1.0).
 * The coupling ratio is independent of SV, so VAC 0.95 holds either way.
 */
const must = (input: Parameters<typeof computeVac>[0]): VacResult => {
  const out = computeVac(input)
  if (!out.ok) throw new Error(`expected a result, got ${out.code}`)
  return out.result
}

describe('single-beat method reproduces the published cases', () => {
  it('case 1: vasoplegic septic shock, preserved contractility', () => {
    const r = must({ sbp: 75, dbp: 30, sv: 41, ef: 60, pet: 42, tet: 327 })
    expect(r.ea).toBeCloseTo(1.6, 1)
    expect(r.ees).toBeCloseTo(2.6, 1)
    expect(r.vac).toBeCloseTo(0.64, 2)
    expect(Math.round(r.edv)).toBe(68)
    expect(Math.round(r.esv)).toBe(27)
    expect(Math.round(r.esp)).toBe(68)
    expect(r.v0).toBeGreaterThan(0)
    expect(r.v0).toBeLessThan(2)
  })

  it('case 2: septic cardiomyopathy with vasoplegia (SV 46 mL, see note)', () => {
    const r = must({ sbp: 75, dbp: 58, sv: 46, ef: 44, pet: 71, tet: 342 })
    expect(r.ea).toBeCloseTo(1.5, 1)
    expect(r.ees).toBeCloseTo(1.5, 1)
    expect(r.vac).toBeCloseTo(0.95, 2)
    expect(Math.round(r.esv)).toBe(59)
    expect(Math.round(r.esp)).toBe(68)
    expect(Math.round(r.v0)).toBeGreaterThanOrEqual(14)
    expect(Math.round(r.v0)).toBeLessThanOrEqual(15)
  })

  it('case 3: cardiogenic shock with afterload predominance', () => {
    const r = must({ sbp: 100, dbp: 40, sv: 32.5, ef: 29, pet: 63, tet: 350 })
    expect(r.ea).toBeCloseTo(2.8, 1)
    expect(r.ees).toBeCloseTo(1.8, 1)
    expect(r.vac).toBeCloseTo(1.5, 1)
    expect(Math.round(r.edv / 10) * 10).toBe(110)
    expect(Math.round(r.esv)).toBe(80)
    expect(Math.round(r.v0)).toBe(30)
    expect(Math.round(r.esp)).toBe(90)
  })
})

/**
 * A fourth worked example, from a source independent of the paper above: the
 * developer site of iElastance, the calculator that paper uses, prints these
 * inputs with "Ees 1.3 mmHg/ml, Ea 1.5 - VAC 1.2". It is also the case that
 * shows the volume intercept can be negative with this method.
 */
describe('an independent published example', () => {
  it('120/80 mmHg, EF 60%, SV 70 mL, PET 74 ms, TET 265 ms', () => {
    const r = must({ sbp: 120, dbp: 80, sv: 70, ef: 60, pet: 74, tet: 265 })
    expect(r.ees).toBeCloseTo(1.3, 1)
    expect(r.ea).toBeCloseTo(1.5, 1)
    expect(r.vac).toBeCloseTo(1.2, 1)
    expect(r.tNd).toBeCloseTo(0.279, 3)
    expect(r.v0).toBeLessThan(-30)
  })
})

/**
 * How much the ratio moves when an input is off, on the four published
 * examples. The Learn screen and the measuring tips quote these ranges as the
 * app's own calculation; this is where they come from.
 */
describe('sensitivity of the ratio on the published examples', () => {
  const published = [
    { sbp: 120, dbp: 80, sv: 70, ef: 60, pet: 74, tet: 265 },
    { sbp: 75, dbp: 30, sv: 41, ef: 60, pet: 42, tet: 327 },
    { sbp: 75, dbp: 58, sv: 46, ef: 44, pet: 71, tet: 342 },
    { sbp: 100, dbp: 40, sv: 32.5, ef: 29, pet: 63, tet: 350 },
  ]
  const change = (alter: (i: (typeof published)[number]) => (typeof published)[number]): number[] =>
    published.map((i) => must(alter(i)).vac / must(i).vac - 1)
  const between = (values: number[], low: number, high: number): void => {
    for (const v of values) {
      expect(v).toBeGreaterThanOrEqual(low)
      expect(v).toBeLessThanOrEqual(high)
    }
  }

  it('5 ms more of pre-ejection time raises the ratio by 5 to 13%', () => {
    between(change((i) => ({ ...i, pet: i.pet + 5 })), 0.05, 0.13)
  })

  it('both times read 30 ms long (QRS onset instead of the R wave) raise it by 23 to 76%', () => {
    between(change((i) => ({ ...i, pet: i.pet + 30, tet: i.tet + 30 })), 0.23, 0.76)
  })

  it('the ejection time alone entered as the total time raises it by 14 to 40%', () => {
    between(change((i) => ({ ...i, tet: i.tet - i.pet })), 0.14, 0.4)
  })

  it('5 points more of ejection fraction lower it by 3 to 8%', () => {
    between(change((i) => ({ ...i, ef: i.ef + 5 })), -0.08, -0.03)
  })

  it('stroke volume does not move it at all', () => {
    between(change((i) => ({ ...i, sv: i.sv * 1.5 })), -1e-9, 1e-9)
  })
})

describe('internal consistency of the pressure-volume framework', () => {
  const r = must({ sbp: 118, dbp: 67, sv: 72, ef: 58, pet: 92, tet: 388, hr: 74 })

  it('stroke volume equals (EDV - V0) / (1 + VAC)', () => {
    expect((r.edv - r.v0) / (1 + r.vac)).toBeCloseTo(72, 6)
  })

  it('end-systolic pressure equals (EDV - V0) / (1/Ea + 1/Ees)', () => {
    expect((r.edv - r.v0) / (1 / r.ea + 1 / r.ees)).toBeCloseTo(r.esp, 6)
  })

  it('mechanical efficiency equals 1 / (1 + VAC/2)', () => {
    expect(r.efficiency).toBeCloseTo(1 / (1 + r.vac / 2), 9)
  })

  it('Ees is the ESPVR slope through (V0, 0) and (ESV, ESP)', () => {
    expect(r.esp / (r.esv - r.v0)).toBeCloseTo(r.ees, 9)
  })

  it('cardiac output is SV x HR', () => {
    expect(r.co).toBeCloseTo(5.328, 3)
  })

  it('the coupling ratio does not depend on stroke volume', () => {
    const base = { sbp: 100, dbp: 40, ef: 29, pet: 63, tet: 350 }
    const ratio = couplingRatioWithoutSv(base)
    expect(ratio).not.toBeNull()
    expect(must({ ...base, sv: 32.5 }).vac).toBeCloseTo(ratio as number, 9)
    expect(must({ ...base, sv: 90 }).vac).toBeCloseTo(ratio as number, 9)
  })
})

describe('polynomial and helpers', () => {
  it('ENd(avg) matches a hand evaluation at tNd = 0.18', () => {
    expect(endAvg(0.18)).toBeCloseTo(0.24429, 4)
  })

  it('ENd(avg) rises monotonically across the range the app accepts without a warning', () => {
    let prev = endAvg(0.1)
    for (let t = 0.12; t <= 0.5; t += 0.02) {
      const cur = endAvg(t)
      expect(cur).toBeGreaterThan(prev)
      prev = cur
    }
  })

  it('ENd(avg) turns around below tNd = 0.08: a shorter pre-ejection time stops raising the Ees', () => {
    expect(endAvg(0.08)).toBeLessThan(endAvg(0.04))
    expect(endAvg(0.08)).toBeLessThan(endAvg(0.12))
    expect(endAvg(0.08)).toBeCloseTo(0.122, 2)
  })

  it('stroke volume from LVOT: 2.0 cm and VTI 20.4 cm', () => {
    expect(strokeVolumeFromLvot(2.0, 20.4)).toBeCloseTo(64.09, 2)
  })
})

describe('refuses inputs the method cannot use', () => {
  it('incomplete', () => {
    expect(computeVac({ sbp: 100, dbp: 60 })).toEqual({ ok: false, code: 'incomplete' })
  })
  it('diastolic not below systolic', () => {
    expect(computeVac({ sbp: 80, dbp: 80, sv: 50, ef: 50, pet: 80, tet: 350 })).toEqual({
      ok: false,
      code: 'dbp_ge_sbp',
    })
  })
  it('pre-ejection not shorter than total ejection', () => {
    expect(computeVac({ sbp: 100, dbp: 60, sv: 50, ef: 50, pet: 350, tet: 350 })).toEqual({
      ok: false,
      code: 'pet_ge_tet',
    })
  })
  it('a combination that yields a non-positive Ees', () => {
    const out = computeVac({ sbp: 200, dbp: 30, sv: 60, ef: 15, pet: 190, tet: 400 })
    expect(out.ok).toBe(false)
  })
  it('never returns NaN or Infinity', () => {
    for (const ef of [5, 20, 45, 70, 89]) {
      for (const dbp of [20, 45, 70, 110]) {
        for (const pet of [20, 60, 120, 200]) {
          const out = computeVac({ sbp: 130, dbp, sv: 60, ef, pet, tet: 380 })
          if (out.ok) {
            for (const v of Object.values(out.result)) {
              if (v !== null) expect(Number.isFinite(v)).toBe(true)
            }
            expect(out.result.ees).toBeGreaterThan(0)
          }
        }
      }
    }
  })
})
