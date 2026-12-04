import { describe, expect, it } from 'vitest'
import { classify, couplingState, read, type Lever, type LeverId, type ReadingContext } from './phenotype.ts'
import { computeVac } from './vac.ts'

const ctx = (sbp: number, dbp: number, extra: Partial<ReadingContext> = {}): ReadingContext => ({
  sbp,
  dbp,
  hr: null,
  vasopressor: false,
  inotrope: false,
  vasodilator: false,
  betaBlocker: false,
  hypoperfusion: false,
  ...extra,
})

const reading = (
  input: { sbp: number; dbp: number; sv: number; ef: number; pet: number; tet: number },
  extra: Partial<ReadingContext> = {},
) => {
  const out = computeVac(input)
  if (!out.ok) throw new Error(out.code)
  return read(out.result, ctx(input.sbp, input.dbp, extra))
}

const pick = (levers: Lever[], id: LeverId): Lever => {
  const l = levers.find((x) => x.id === id)
  if (!l) throw new Error(`no lever ${id}`)
  return l
}

/** Balan 2026, Figure 2: the phenotype and the therapy the paper itself draws from each case. */
describe('the three published cases get the paper\'s own reading', () => {
  it('case 1: vasoplegia with preserved contractility → vasopressor, no inotrope', () => {
    const r = reading({ sbp: 75, dbp: 30, sv: 41, ef: 60, pet: 42, tet: 327 }, { vasopressor: true })
    expect(r.phenotype).toBe('vasoplegia')
    expect(r.shock).toBe(true)
    expect(pick(r.levers, 'vasopressor').move).toBe('up')
    expect(pick(r.levers, 'inotrope').move).toBe('none')
    expect(pick(r.levers, 'vasodilator').move).toBe('avoid')
  })

  it('case 2: septic cardiomyopathy with vasoplegia → vasopressor plus inotrope', () => {
    const r = reading({ sbp: 75, dbp: 58, sv: 46, ef: 44, pet: 71, tet: 342 }, { hypoperfusion: true })
    expect(r.phenotype).toBe('mixed')
    expect(r.coupling).toBe('coupled')
    expect(pick(r.levers, 'vasopressor').move).toBe('up')
    expect(pick(r.levers, 'inotrope').move).toBe('consider')
  })

  it('case 3: cardiogenic shock with afterload predominance → inodilator, no vasopressor escalation', () => {
    const r = reading(
      { sbp: 100, dbp: 40, sv: 32.5, ef: 29, pet: 63, tet: 350 },
      { vasopressor: true, hypoperfusion: true },
    )
    expect(r.phenotype).toBe('pump')
    expect(r.coupling).toBe('uncoupled')
    expect(pick(r.levers, 'inotrope').move).toBe('consider')
    expect(pick(r.levers, 'vasopressor').move).toBe('hold')
    // MAP 60: no room for a pure vasodilator.
    expect(pick(r.levers, 'vasodilator').move).toBe('avoid')
  })
})

describe('classification', () => {
  it('a relaxed healthy circulation is not called vasoplegia', () => {
    expect(classify(1.5, 2.4, false)).toBe('coupled')
    expect(classify(1.5, 2.4, true)).toBe('vasoplegia')
  })
  it('both elastances under the cut is mixed in shock, even when the ratio looks normal', () => {
    expect(classify(1.5, 1.5, true)).toBe('mixed')
  })
  it('both under the cut, in balance and without shock, is what healthy adults show: coupled', () => {
    // Olmsted County controls: Ea 1.30, Ees 1.99. STANISLAS: Ea 1.52, Ees 1.48.
    expect(classify(1.3, 1.99, false)).toBe('coupled')
    expect(classify(1.52, 1.48, false)).toBe('coupled')
  })
  it('both under the cut with the ratio above 1.36: the septic profile the matrix leaves without a box', () => {
    // Guarracino 2014, septic shock medians: Ea 1.4, Ees 0.7.
    expect(classify(1.4, 0.7, true)).toBe('mixed')
    expect(classify(1.8, 0.9, false)).toBe('mixed')
  })
  it('low Ees against an Ea at or over the cut is pump failure; uncoupled with preserved Ees is afterload excess', () => {
    expect(classify(2.8, 1.8, true)).toBe('pump')
    expect(classify(2.8, 1.2, false)).toBe('pump')
    expect(classify(3.6, 2.4, false)).toBe('afterload')
  })
  it('outside shock the cut of 2 is not read on its own: only a ratio above 1.36 is a finding', () => {
    // Ea 2.1, Ees 1.9, ratio 1.1: an ordinary adult, not pump failure.
    expect(classify(2.1, 1.9, false)).toBe('coupled')
    expect(classify(2.1, 1.9, true)).toBe('pump')
    expect(classify(2.6, 1.95, false)).toBe('coupled')
  })
  it('both elastances at or over the cut and balanced is coupled', () => {
    expect(classify(2.2, 2.3, false)).toBe('coupled')
    expect(classify(2.2, 2.3, true)).toBe('coupled')
  })
  it('coupling bands: target 1, uncoupled above 1.36', () => {
    expect(couplingState(0.64)).toBe('coupled')
    expect(couplingState(1.0)).toBe('coupled')
    expect(couplingState(1.2)).toBe('borderline')
    expect(couplingState(1.36)).toBe('borderline')
    expect(couplingState(1.37)).toBe('uncoupled')
  })
})

describe('levers follow the context', () => {
  const afterload = { ea: 3.6, ees: 2.4, vac: 1.5 }

  it('"me pasé con la noradrenalina": afterload excess on a vasopressor with pressure to spare → lower it', () => {
    const r = read(afterload, ctx(150, 85, { vasopressor: true }))
    expect(r.phenotype).toBe('afterload')
    expect(pick(r.levers, 'vasopressor').move).toBe('down')
    expect(pick(r.levers, 'vasodilator').move).toBe('consider')
    expect(pick(r.levers, 'inotrope').move).toBe('none')
  })

  it('afterload excess with hypotension: never a vasodilator; testing preload is the piece to act on', () => {
    const r = read(afterload, ctx(80, 50, { vasopressor: true }))
    expect(pick(r.levers, 'vasodilator').move).toBe('avoid')
    expect(pick(r.levers, 'vasopressor').move).toBe('hold')
    expect(pick(r.levers, 'fluids').move).toBe('assess')
    expect(pick(r.levers, 'fluids').primary).toBe(true)
  })

  it('a vasodilator needs a systolic pressure above 110 mmHg and no hypoperfusion (ESC 2021)', () => {
    expect(pick(read(afterload, ctx(110, 70)).levers, 'vasodilator').move).toBe('avoid')
    expect(pick(read(afterload, ctx(130, 80, { hypoperfusion: true })).levers, 'vasodilator').move).toBe('avoid')
    expect(pick(read(afterload, ctx(130, 80)).levers, 'vasodilator').move).toBe('consider')
  })

  it('an inotrope is only proposed with hypoperfusion; hypotension alone asks to look for it', () => {
    const pump = { ea: 2.8, ees: 1.2, vac: 2.33 }
    const hypotensive = pick(read(pump, ctx(80, 45)).levers, 'inotrope')
    expect(hypotensive.move).toBe('assess')
    expect(hypotensive.primary).toBe(true)
    expect(pick(read(pump, ctx(80, 45, { hypoperfusion: true })).levers, 'inotrope').move).toBe('consider')
    expect(pick(read(pump, ctx(80, 45, { hypoperfusion: true, inotrope: true })).levers, 'inotrope').move).toBe('up')
    // Stable, low Ees: not routinely (ESC 2021, class III).
    expect(pick(read(pump, ctx(125, 75)).levers, 'inotrope').move).toBe('avoid')
  })

  it('vasoplegia with the pressure already on target: the vasopressor is not escalated (SSC 2026)', () => {
    const r = read({ ea: 1.4, ees: 2.6, vac: 0.54 }, ctx(100, 55, { vasopressor: true, hypoperfusion: true }))
    expect(r.phenotype).toBe('vasoplegia')
    expect(r.hypotensive).toBe(false)
    expect(pick(r.levers, 'vasopressor').move).toBe('hold')
  })

  it('both low and uncoupled in shock: vasopressor first, inotrope added, never a vasodilator', () => {
    const r = read({ ea: 1.4, ees: 0.7, vac: 2 }, ctx(78, 42, { hypoperfusion: true }))
    expect(r.phenotype).toBe('mixed')
    expect(pick(r.levers, 'vasopressor').move).toBe('up')
    expect(pick(r.levers, 'inotrope').move).toBe('consider')
    expect(pick(r.levers, 'vasodilator').move).toBe('avoid')
  })

  it('rate control: only without shock, without a vasopressor, with tachycardia, preserved Ees and a high Ea', () => {
    expect(pick(read(afterload, ctx(130, 80, { hr: 118 })).levers, 'rate').move).toBe('consider')
    expect(pick(read(afterload, ctx(130, 80, { hr: 80 })).levers, 'rate').move).toBe('none')
    expect(pick(read(afterload, ctx(130, 80, { hr: 118, vasopressor: true })).levers, 'rate').move).toBe('avoid')
    // Low Ees: the tachycardia may be compensating.
    expect(pick(read({ ea: 2.8, ees: 1.8, vac: 1.56 }, ctx(100, 40, { hr: 118 })).levers, 'rate').move).toBe('avoid')
    // Septic vasoplegia with tachycardia: SSC 2026 suggests against beta-blockers as a treatment.
    const vasoplegic = read({ ea: 1.4, ees: 2.6, vac: 0.54 }, ctx(75, 35, { hr: 124, vasopressor: true }))
    expect(pick(vasoplegic.levers, 'rate').move).toBe('avoid')
    expect(pick(vasoplegic.levers, 'rate').refs).toContain('ssc2026')
  })

  it('coupled and stable: nothing to move', () => {
    const r = read({ ea: 1.5, ees: 2.3, vac: 0.65 }, ctx(118, 67))
    expect(r.phenotype).toBe('coupled')
    expect(r.shock).toBe(false)
    expect(r.levers.every((l) => l.move === 'none')).toBe(true)
    expect(r.levers.some((l) => l.primary)).toBe(false)
  })

  it('an ordinary healthy adult, both elastances under the cut: coupled, nothing to move', () => {
    const r = reading({ sbp: 118, dbp: 72, sv: 72, ef: 62, pet: 70, tet: 360 })
    expect(r.phenotype).toBe('coupled')
    expect(r.levers.some((l) => l.primary)).toBe(false)
    expect(r.levers.every((l) => l.move === 'none')).toBe(true)
  })

  it('a vasopressor that is only a bridge is never one of the pieces to move', () => {
    // Pump failure, hypotensive, nothing running: the piece is the inotrope, per perfusion.
    const pump = read({ ea: 2.8, ees: 1.2, vac: 2.33 }, ctx(80, 45))
    expect(pick(pump.levers, 'vasopressor').primary).toBe(false)
    expect(pump.levers.filter((l) => l.primary).map((l) => l.id)).toEqual(['inotrope'])
    // Afterload excess, hypotensive, nothing running: the piece is testing preload.
    const afterload = read({ ea: 3.6, ees: 2.4, vac: 1.5 }, ctx(80, 50))
    expect(pick(afterload.levers, 'vasopressor').primary).toBe(false)
    expect(afterload.levers.filter((l) => l.primary).map((l) => l.id)).toEqual(['fluids'])
  })

  it('coupled but in shock points at preload', () => {
    const r = read({ ea: 2.4, ees: 2.6, vac: 0.92 }, ctx(78, 48))
    expect(r.phenotype).toBe('coupled')
    expect(r.shock).toBe(true)
    expect(pick(r.levers, 'fluids').move).toBe('assess')
    expect(pick(r.levers, 'fluids').primary).toBe(true)
  })

  it('every reading returns the five levers in a fixed order, each with a reason and a source, inside the guideline fences', () => {
    const order: LeverId[] = ['vasopressor', 'inotrope', 'vasodilator', 'rate', 'fluids']
    const flagSets: Partial<ReadingContext>[] = [
      {},
      { vasopressor: true, inotrope: true, vasodilator: true, betaBlocker: true, hr: 120 },
      { hypoperfusion: true, hr: 70 },
      { hypoperfusion: true, hr: 130, vasopressor: true },
      { hr: 125 },
    ]
    for (const ea of [0.8, 1.5, 2.1, 3.2, 4.5]) {
      for (const ees of [0.8, 1.5, 2.1, 3.2]) {
        for (const [sbp, dbp] of [[75, 40], [105, 60], [118, 68], [160, 95]] as const) {
          for (const flags of flagSets) {
            const c = ctx(sbp, dbp, flags)
            const r = read({ ea, ees, vac: ea / ees }, c)
            expect(r.levers.map((l) => l.id)).toEqual(order)
            for (const l of r.levers) {
              expect(l.why.length).toBeGreaterThan(10)
              expect(l.verb.length).toBeGreaterThan(2)
              expect(l.refs.length).toBeGreaterThan(0)
            }
            expect(r.title.length).toBeGreaterThan(3)
            const vasodilator = pick(r.levers, 'vasodilator').move
            const inotrope = pick(r.levers, 'inotrope').move
            const rate = pick(r.levers, 'rate').move
            // A vasodilator is never proposed at or under 110 mmHg, in hypotension or with hypoperfusion.
            if (sbp <= 110 || r.hypotensive || c.hypoperfusion) {
              expect(vasodilator).not.toBe('consider')
              expect(vasodilator).not.toBe('up')
            }
            // An inotrope is never started or raised without hypoperfusion, nor with a preserved Ees.
            if (!c.hypoperfusion || ees >= 2) {
              expect(inotrope).not.toBe('consider')
              expect(inotrope).not.toBe('up')
            }
            // Rate control is never proposed in shock, on a vasopressor, or with a low Ees.
            if (r.shock || c.vasopressor || ees < 2) expect(rate).not.toBe('consider')
            // A vasopressor is never raised with the pressure on target.
            if (!r.hypotensive) expect(pick(r.levers, 'vasopressor').move).not.toBe('up')
            // Without shock nothing is started or raised.
            if (!r.shock) {
              for (const l of r.levers) expect(l.move).not.toBe('up')
            }
          }
        }
      }
    }
  })
})
