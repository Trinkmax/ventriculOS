import { describe, expect, it } from 'vitest'
import { runChecks } from './checks.ts'
import { NO_CHANGE, project } from './simulate.ts'
import { computeVac } from './vac.ts'

const base = () => {
  const out = computeVac({ sbp: 100, dbp: 40, sv: 32.5, ef: 29, pet: 63, tet: 350 })
  if (!out.ok) throw new Error(out.code)
  return out.result
}

describe('what-if projection', () => {
  it('no change returns the measured state', () => {
    const b = base()
    const p = project(b, NO_CHANGE)
    expect(p).not.toBeNull()
    expect(p?.sv).toBeCloseTo(32.5, 6)
    expect(p?.esp).toBeCloseTo(90, 6)
    expect(p?.sbp).toBeCloseTo(100, 6)
    expect(p?.vac).toBeCloseTo(b.vac, 9)
    expect(p?.ef).toBeCloseTo(0.29, 6)
  })

  it('more afterload: pressure up, stroke volume down, ratio up', () => {
    const b = base()
    const p = project(b, { eaFactor: 1.25, eesFactor: 1, edvFactor: 1 })
    expect(p?.sbp).toBeGreaterThan(100)
    expect(p?.sv).toBeLessThan(32.5)
    expect(p?.vac).toBeCloseTo(b.vac * 1.25, 9)
  })

  it('more contractility: stroke volume and pressure up, ratio down', () => {
    const b = base()
    const p = project(b, { eaFactor: 1, eesFactor: 1.25, edvFactor: 1 })
    expect(p?.sv).toBeGreaterThan(32.5)
    expect(p?.sbp).toBeGreaterThan(100)
    expect(p?.vac).toBeLessThan(b.vac)
  })

  it('more preload: stroke volume up, ratio unchanged', () => {
    const b = base()
    const p = project(b, { eaFactor: 1, eesFactor: 1, edvFactor: 1.1 })
    expect(p?.sv).toBeGreaterThan(32.5)
    expect(p?.vac).toBeCloseTo(b.vac, 9)
  })

  it('refuses a filling volume at or below V0', () => {
    const b = base()
    expect(project(b, { eaFactor: 1, eesFactor: 1, edvFactor: b.v0 / b.edv })).toBeNull()
  })
})

describe('validity checks', () => {
  const quiet = { hr: null, irregular: false, valve: false, conduction: false, mechanical: false }

  it('a clean measurement raises nothing', () => {
    const inputs = { sbp: 118, dbp: 67, sv: 72, ef: 58, pet: 92, tet: 388 }
    const out = computeVac(inputs)
    if (!out.ok) throw new Error(out.code)
    expect(runChecks(inputs, out.result, quiet)).toEqual([])
  })

  it('the three published cases raise no validity limit', () => {
    for (const inputs of [
      { sbp: 75, dbp: 30, sv: 41, ef: 60, pet: 42, tet: 327 },
      { sbp: 75, dbp: 58, sv: 46, ef: 44, pet: 71, tet: 342 },
      { sbp: 100, dbp: 40, sv: 32.5, ef: 29, pet: 63, tet: 350 },
    ]) {
      const out = computeVac(inputs)
      if (!out.ok) throw new Error(out.code)
      expect(runChecks(inputs, out.result, quiet).filter((c) => c.kind === 'limit')).toEqual([])
    }
  })

  it('flags a PET/TET ratio outside the polynomial range', () => {
    const inputs = { sbp: 118, dbp: 67, sv: 72, ef: 58, pet: 20, tet: 388 }
    const out = computeVac(inputs)
    if (!out.ok) throw new Error(out.code)
    expect(runChecks(inputs, out.result, quiet).some((c) => c.id === 'tnd_range')).toBe(true)
  })

  it('flags stroke volume and ejection fraction that cannot belong together', () => {
    const inputs = { sbp: 118, dbp: 67, sv: 120, ef: 20, pet: 92, tet: 388 }
    const out = computeVac(inputs)
    if (!out.ok) throw new Error(out.code)
    expect(runChecks(inputs, out.result, quiet).some((c) => c.id === 'edv_implausible')).toBe(true)
  })

  it('context flags become stated limits', () => {
    const inputs = { sbp: 118, dbp: 67, sv: 72, ef: 58, pet: 92, tet: 388 }
    const out = computeVac(inputs)
    if (!out.ok) throw new Error(out.code)
    const ids = runChecks(inputs, out.result, { hr: 150, irregular: true, valve: true, conduction: true, mechanical: true }).map((c) => c.id)
    expect(ids).toEqual(expect.arrayContaining(['irregular', 'valve', 'conduction', 'mechanical', 'tet_vs_hr']))
  })
})
