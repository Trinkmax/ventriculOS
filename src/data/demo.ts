import type { CoreField } from '@/engine/fields.ts'
import { read } from '@/engine/phenotype.ts'
import { computeVac, ENGINE_VERSION } from '@/engine/vac.ts'
import { db } from './db.ts'
import { createPatient, saveAssessment } from './repo.ts'
import { EMPTY_CONTEXT, type ActionId, type ClinicalContext, type Patient } from './types.ts'

export const DEMO_ALIAS = 'Ejemplo simulado'

interface Step {
  /** Minutes before now. */
  ago: number
  inputs: Record<CoreField, number>
  context: Partial<ClinicalContext>
  actions: ActionId[]
  note: string
}

/**
 * A made-up septic shock course, only to show what the chart looks like with
 * several measurements. The first entry is case 1 of Balan 2026; the rest are
 * invented inputs. Every result is computed by the engine, never typed in.
 */
const COURSE: Step[] = [
  {
    ago: 380,
    inputs: { sbp: 75, dbp: 30, sv: 41, ef: 60, pet: 42, tet: 327 },
    context: { hr: 118, hypoperfusion: true, pressureSource: 'invasiva' },
    actions: ['vasopressor_up'],
    note: 'Ingreso. Se inicia vasopresor.',
  },
  {
    ago: 245,
    inputs: { sbp: 108, dbp: 56, sv: 50, ef: 58, pet: 52, tet: 310 },
    context: { hr: 104, vasopressor: true, pressureSource: 'invasiva' },
    actions: [],
    note: '',
  },
  {
    ago: 110,
    inputs: { sbp: 110, dbp: 62, sv: 36, ef: 38, pet: 88, tet: 335 },
    context: { hr: 112, vasopressor: true, hypoperfusion: true, pressureSource: 'invasiva' },
    actions: ['inotrope_up', 'vasopressor_down'],
    note: 'Lactato en ascenso con presión conservada.',
  },
  {
    ago: 25,
    inputs: { sbp: 108, dbp: 60, sv: 47, ef: 52, pet: 58, tet: 316 },
    context: { hr: 98, vasopressor: true, inotrope: true, pressureSource: 'invasiva' },
    actions: [],
    note: '',
  },
]

/** Creates the example patient, or returns the one that is already there. */
export async function createDemoPatient(): Promise<Patient> {
  const existing = await db.patients.filter((p) => !p.deletedAt && p.alias === DEMO_ALIAS).first()
  if (existing) return existing

  const patient = await createPatient({
    alias: DEMO_ALIAS,
    scenario: 'sepsis',
    note: 'Paciente de ejemplo con datos simulados, para ver cómo se arma la evolución. Podés borrarlo cuando quieras.',
  })
  const now = Date.now()
  for (const step of COURSE) {
    const context: ClinicalContext = { ...EMPTY_CONTEXT, ...step.context }
    const out = computeVac({ ...step.inputs, hr: context.hr })
    if (!out.ok) continue
    const reading = read(out.result, {
      sbp: step.inputs.sbp,
      dbp: step.inputs.dbp,
      hr: context.hr,
      vasopressor: context.vasopressor,
      inotrope: context.inotrope,
      vasodilator: context.vasodilator,
      betaBlocker: context.betaBlocker,
      hypoperfusion: context.hypoperfusion,
    })
    await saveAssessment({
      patientId: patient.id,
      measuredAt: new Date(now - step.ago * 60_000).toISOString(),
      inputs: step.inputs,
      context,
      ea: out.result.ea,
      ees: out.result.ees,
      vac: out.result.vac,
      phenotype: reading.phenotype,
      engineVersion: ENGINE_VERSION,
      actions: step.actions,
      note: step.note,
    })
  }
  return patient
}
