import type { CoreField } from '@/engine/fields.ts'

export type Scenario = 'sepsis' | 'cardiogenico' | 'posoperatorio' | 'otro'

export const SCENARIOS: readonly { id: Scenario; label: string }[] = [
  { id: 'sepsis', label: 'Sepsis' },
  { id: 'cardiogenico', label: 'Cardiogénico' },
  { id: 'posoperatorio', label: 'Posoperatorio' },
  { id: 'otro', label: 'Otro' },
]

export const scenarioLabel = (s: Scenario | null): string =>
  SCENARIOS.find((x) => x.id === s)?.label ?? 'Sin contexto'

/**
 * A patient is an alias, never an identity: a bed number or a nickname the
 * clinician chooses. No name, document, date of birth or record number.
 */
export interface Patient {
  id: string
  alias: string
  scenario: Scenario | null
  note: string
  archivedAt: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
  /** 1 while the row has changes the cloud has not confirmed. */
  dirty: 0 | 1
}

export type PressureSource = 'invasiva' | 'manguito'

/** What surrounds the six numbers: support running now, signs, limits of the method. */
export interface ClinicalContext {
  hr: number | null
  lvotD: number | null
  vti: number | null
  vasopressor: boolean
  inotrope: boolean
  vasodilator: boolean
  betaBlocker: boolean
  /** Lactate up, slow capillary refill, oliguria, mottling: any sign of hypoperfusion. */
  hypoperfusion: boolean
  /** Atrial fibrillation or frequent ectopy. */
  irregular: boolean
  /** Significant aortic or mitral valve disease. */
  valve: boolean
  /** Paced rhythm or bundle branch block. */
  conduction: boolean
  /** Mechanical circulatory support (ECMO, balloon pump, Impella). */
  mechanical: boolean
  pressureSource: PressureSource | null
}

export const EMPTY_CONTEXT: ClinicalContext = {
  hr: null,
  lvotD: null,
  vti: null,
  vasopressor: false,
  inotrope: false,
  vasodilator: false,
  betaBlocker: false,
  hypoperfusion: false,
  irregular: false,
  valve: false,
  conduction: false,
  mechanical: false,
  pressureSource: null,
}

/** What the clinician decided to do after reading the result. Charted as flags. */
export type ActionId =
  | 'vasopressor_up'
  | 'vasopressor_down'
  | 'inotrope_up'
  | 'inotrope_down'
  | 'vasodilator_up'
  | 'vasodilator_down'
  | 'rate_control'
  | 'fluids'
  | 'fluid_removal'
  | 'none'

export const ACTIONS: readonly { id: ActionId; label: string; short: string }[] = [
  { id: 'vasopressor_up', label: 'Iniciar o subir vasopresor', short: 'Vasopresor ↑' },
  { id: 'vasopressor_down', label: 'Bajar vasopresor', short: 'Vasopresor ↓' },
  { id: 'inotrope_up', label: 'Iniciar o subir inotrópico', short: 'Inotrópico ↑' },
  { id: 'inotrope_down', label: 'Bajar inotrópico', short: 'Inotrópico ↓' },
  { id: 'vasodilator_up', label: 'Iniciar o subir vasodilatador', short: 'Vasodilatador ↑' },
  { id: 'vasodilator_down', label: 'Bajar vasodilatador', short: 'Vasodilatador ↓' },
  { id: 'rate_control', label: 'Controlar la frecuencia', short: 'Control de FC' },
  { id: 'fluids', label: 'Dar fluidos', short: 'Fluidos' },
  { id: 'fluid_removal', label: 'Balance negativo', short: 'Balance −' },
  { id: 'none', label: 'Sin cambios', short: 'Sin cambios' },
]

export const actionShort = (id: ActionId): string => ACTIONS.find((a) => a.id === id)?.short ?? id

export interface Assessment {
  id: string
  patientId: string | null
  measuredAt: string
  inputs: Record<CoreField, number>
  context: ClinicalContext
  /** Stored results: what the clinician read at the time, under `engineVersion`. */
  ea: number
  ees: number
  vac: number
  phenotype: string
  engineVersion: string
  actions: ActionId[]
  note: string
  /** A voided entry stays on the chart, struck through. */
  voidedAt: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
  dirty: 0 | 1
}

export interface MetaRow {
  key: string
  value: string
}
