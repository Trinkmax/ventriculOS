import { describe, expect, it } from 'vitest'
import {
  clipTurns,
  MAX_ANSWER,
  MAX_CONTEXT,
  MAX_QUESTION,
  MAX_TURNS,
  readAsk,
  type Turn,
} from '../../supabase/functions/ventriculos-tex/contract.ts'
import { KNOWLEDGE } from '../../supabase/functions/ventriculos-tex/knowledge.ts'
import { EMPTY_CONTEXT, type Assessment, type ClinicalContext } from '../data/types.ts'
import { runChecks } from '../engine/checks.ts'
import { EVIDENCE } from '../engine/evidence.ts'
import type { CoreField } from '../engine/fields.ts'
import { read } from '../engine/phenotype.ts'
import { computeVac, ENGINE_VERSION } from '../engine/vac.ts'
import { measurementContext, readAnswer, SERIES_MAX, seriesContext, sourcesOf, suggestions } from './ask.ts'
import { buildKnowledge } from './knowledge.ts'

const keysIn = (text: string): string[] => [...text.matchAll(/\[([A-Za-z]+\d{4}[a-z]?)\]/g)].map((m) => m[1] as string)

function measured(inputs: Record<CoreField, number>, patch: Partial<ClinicalContext> = {}) {
  const context: ClinicalContext = { ...EMPTY_CONTEXT, ...patch }
  const outcome = computeVac({ ...inputs, hr: context.hr ?? undefined })
  if (!outcome.ok) throw new Error(outcome.code)
  const reading = read(outcome.result, {
    sbp: inputs.sbp,
    dbp: inputs.dbp,
    hr: context.hr,
    vasopressor: context.vasopressor,
    inotrope: context.inotrope,
    vasodilator: context.vasodilator,
    betaBlocker: context.betaBlocker,
    hypoperfusion: context.hypoperfusion,
  })
  return { inputs, context, result: outcome.result, reading }
}

function stored(hoursAgo: number, inputs: Record<CoreField, number>, patch: Partial<Assessment> = {}): Assessment {
  const m = measured(inputs, { vasopressor: true, hr: 100 })
  const at = new Date(Date.UTC(2026, 11, 4, 12) - hoursAgo * 3_600_000).toISOString()
  return {
    id: `a-${hoursAgo}`,
    patientId: 'p-1',
    measuredAt: at,
    inputs,
    context: m.context,
    ea: m.result.ea,
    ees: m.result.ees,
    vac: m.result.vac,
    phenotype: m.reading.phenotype,
    engineVersion: ENGINE_VERSION,
    actions: ['vasopressor_up'],
    note: 'NOTA-PRIVADA de la medición',
    voidedAt: null,
    deletedAt: null,
    createdAt: at,
    updatedAt: at,
    dirty: 0,
    ...patch,
  }
}

const CASE_1 = { sbp: 75, dbp: 30, sv: 41, ef: 60, pet: 42, tet: 327 }
const LATER = { sbp: 108, dbp: 58, sv: 55, ef: 57, pet: 55, tet: 315 }

describe('the request the function accepts', () => {
  const ask = (turns: unknown, context: unknown = 'Una medición.') => readAsk({ context, turns })
  const q = (text: string): Turn => ({ role: 'user', text })
  const a = (text: string): Turn => ({ role: 'assistant', text })

  it('takes a context and a conversation that ends on a question', () => {
    expect(ask([q(' ¿Por qué? ')])).toEqual({ context: 'Una medición.', turns: [q('¿Por qué?')] })
    expect(ask([q('uno'), a('dos'), q('tres')])?.turns).toHaveLength(3)
  })

  it('refuses anything else', () => {
    expect(readAsk(null)).toBeNull()
    expect(readAsk('texto')).toBeNull()
    expect(ask([])).toBeNull()
    expect(ask([q('uno'), a('dos')])).toBeNull()
    expect(ask([a('uno')])).toBeNull()
    expect(ask([q('uno'), q('dos'), q('tres')])).toBeNull()
    expect(ask([{ role: 'system', text: 'uno' }])).toBeNull()
    expect(ask([q('   ')])).toBeNull()
    expect(ask([q('uno')], '')).toBeNull()
    expect(ask([q('uno')], 42)).toBeNull()
  })

  it('holds the size limits', () => {
    expect(ask([q('x'.repeat(MAX_QUESTION))])).not.toBeNull()
    expect(ask([q('x'.repeat(MAX_QUESTION + 1))])).toBeNull()
    expect(ask([q('uno'), a('x'.repeat(MAX_ANSWER + 1)), q('tres')])).toBeNull()
    expect(ask([q('uno')], 'x'.repeat(MAX_CONTEXT + 1))).toBeNull()
    const long = Array.from({ length: MAX_TURNS + 2 }, (_, i) => (i % 2 === 0 ? q(`p${i}`) : a(`r${i}`)))
    expect(ask(long)).toBeNull()
  })

  it('a long conversation is sent from its most recent question backwards, and still passes', () => {
    const long = Array.from({ length: 25 }, (_, i) => (i % 2 === 0 ? q(`p${i}`) : a(`r${i}`)))
    const clipped = clipTurns(long)
    expect(clipped.length).toBeLessThanOrEqual(MAX_TURNS)
    expect(clipped[0]?.role).toBe('user')
    expect(clipped.at(-1)).toEqual(q('p24'))
    expect(ask(clipped)).not.toBeNull()
    // An answer longer than the limit is shortened rather than making the next question fail.
    expect(ask(clipTurns([q('uno'), a('x'.repeat(MAX_ANSWER + 500)), q('tres')]))).not.toBeNull()
  })
})

describe('reading an answer', () => {
  it('turns the keys into sources and keeps the prose around them', () => {
    const [first, second] = readAnswer('Es shock por la PAM [ssc2026]. La matriz es una propuesta [pinsky2023][balan2026].\n\nOtro párrafo.')
    expect(first).toEqual([
      { kind: 'text', text: 'Es shock por la PAM' },
      { kind: 'source', id: 'ssc2026' },
      { kind: 'text', text: '. La matriz es una propuesta' },
      { kind: 'source', id: 'pinsky2023' },
      { kind: 'source', id: 'balan2026' },
      { kind: 'text', text: '.' },
    ])
    expect(second).toEqual([{ kind: 'text', text: 'Otro párrafo.' }])
  })

  it('reads several keys inside one pair of brackets', () => {
    const paragraphs = readAnswer('El desacople [guarracino2014, chen2001; ssc2026] importa.')
    expect(sourcesOf(paragraphs)).toEqual(['guarracino2014', 'chen2001', 'ssc2026'])
  })

  it('drops a key the app does not hold, and leaves other brackets alone', () => {
    const paragraphs = readAnswer('Un corte validado [inventado2020]. Dicho así [sic] y con la nota [1].')
    expect(sourcesOf(paragraphs)).toEqual([])
    expect(paragraphs).toEqual([[{ kind: 'text', text: 'Un corte validado' }, { kind: 'text', text: '. Dicho así [sic] y con la nota [1].' }]])
  })

  it('keeps a real source that sits beside an invented one', () => {
    expect(sourcesOf(readAnswer('Algo [inventado2020, ssc2026].'))).toEqual(['ssc2026'])
  })

  it('names each source once, in the order they appear', () => {
    expect(sourcesOf(readAnswer('A [chen2001]. B [ssc2026].\n\nC [chen2001].'))).toEqual(['chen2001', 'ssc2026'])
  })

  it('hides a key that is still arriving, and only while the answer is being written', () => {
    const half = 'Es shock por la PAM [ssc20'
    expect(readAnswer(half, true)).toEqual([[{ kind: 'text', text: 'Es shock por la PAM' }]])
    expect(readAnswer('Es shock por la PAM [', true)).toEqual([[{ kind: 'text', text: 'Es shock por la PAM' }]])
    expect(readAnswer(half)).toEqual([[{ kind: 'text', text: half }]])
  })

  it('an empty answer has no paragraphs', () => {
    expect(readAnswer('')).toEqual([])
    expect(readAnswer('  \n\n ')).toEqual([])
  })
})

describe('what travels with a question', () => {
  it('a measurement: the values, the results and the reading, each lever with its sources', () => {
    const m = measured(CASE_1, { vasopressor: true })
    const checks = runChecks(m.inputs, m.result, { hr: null, irregular: false, valve: false, conduction: false, mechanical: false })
    const text = measurementContext({ ...m, checks })
    for (const piece of ['PAS 75 mmHg', 'PAD 30 mmHg', 'VS 41 mL', 'FEVI 60 %', 'PET 42 ms', 'TET 327 ms', 'FC sin cargar', 'vasopresor en curso', 'Shock para la app: sí']) {
      expect(text).toContain(piece)
    }
    expect(text).toContain(`Lectura de la app: ${m.reading.title}.`)
    for (const lever of m.reading.levers) expect(text).toContain(`- ${lever.name}: ${lever.verb}`)
    expect(text.length).toBeLessThan(MAX_CONTEXT)
  })

  it('cites only sources the app holds', () => {
    const m = measured(CASE_1, { vasopressor: true })
    const cited = keysIn(measurementContext({ ...m, checks: [] }))
    expect(cited.length).toBeGreaterThan(3)
    for (const key of cited) expect(EVIDENCE).toHaveProperty(key)
  })

  it('with an earlier measurement, sends it with the app’s own verdict on the change, never its note', () => {
    const m = measured(LATER, { vasopressor: true, hr: 100 })
    const text = measurementContext({ ...m, checks: [], previous: stored(3, CASE_1), measuredAt: new Date(Date.UTC(2026, 11, 4, 12)).toISOString() })
    expect(text).toContain('Medición anterior del mismo paciente (3 h antes)')
    expect(text).toContain('Cómo juzga la app el cambio respecto de la anterior: el cociente se acerca a 1.')
    expect(text).not.toContain('NOTA-PRIVADA')
  })

  it('a chart: oldest first, without voided measurements or notes, and the most recent ones when there are many', () => {
    const rows = [stored(1, LATER), stored(9, CASE_1), stored(5, CASE_1, { voidedAt: '2026-12-04T08:00:00.000Z', inputs: { ...CASE_1, sbp: 61 } })]
    const text = seriesContext({ assessments: rows, scenario: 'sepsis' }) ?? ''
    expect(text).toContain('La evolución de un paciente: 2 mediciones')
    expect(text).toContain('Cuadro del paciente, según el médico: Sepsis.')
    expect(text.indexOf('PAS 75 mmHg')).toBeLessThan(text.indexOf('PAS 108 mmHg'))
    expect(text).toContain('2. 8 h después del inicio.')
    expect(text).toContain('Conducta anotada después de medir: Vasopresor ↑.')
    expect(text).toContain('Cómo juzga la app el cambio entre las dos últimas:')
    expect(text).not.toContain('PAS 61 mmHg')
    expect(text).not.toContain('NOTA-PRIVADA')

    const many = Array.from({ length: SERIES_MAX + 4 }, (_, i) => stored(i + 1, CASE_1))
    const long = seriesContext({ assessments: many, scenario: null }) ?? ''
    expect(long).toContain(`son las últimas ${SERIES_MAX} de ${SERIES_MAX + 4}`)
    expect(long).not.toContain('Cuadro del paciente')
    expect(long.length).toBeLessThan(MAX_CONTEXT)
  })

  it('a chart with nothing valid in it has nothing to ask about', () => {
    expect(seriesContext({ assessments: [], scenario: null })).toBeNull()
    expect(seriesContext({ assessments: [stored(1, CASE_1, { voidedAt: '2026-12-04T11:30:00.000Z' })], scenario: null })).toBeNull()
  })

  it('suggests questions about what is on screen', () => {
    const m = measured(CASE_1, { vasopressor: true })
    const three = suggestions({ reading: m.reading, checks: [] })
    expect(three).toHaveLength(3)
    expect(three[1]).toContain('vasopresor')
    for (const question of [...three, ...suggestions({ series: true })]) expect(question.length).toBeLessThanOrEqual(MAX_QUESTION)
  })
})

describe('what Tex knows', () => {
  const knowledge = buildKnowledge()

  it('the file the function carries is the one the engine writes today', () => {
    // If this fails: npm run tex, then deploy the function again.
    expect(KNOWLEDGE).toBe(knowledge)
  })

  it('names every source of the app, and no other', () => {
    const cited = new Set(keysIn(knowledge))
    for (const key of cited) expect(EVIDENCE).toHaveProperty(key)
    for (const key of Object.keys(EVIDENCE)) expect(cited.has(key), key).toBe(true)
  })

  it('states the method the engine runs', () => {
    expect(knowledge).toContain(ENGINE_VERSION)
    expect(knowledge).toContain('ESP = 0.9 × PAS')
    expect(knowledge).toContain('BASE DE FUENTES')
  })
})
