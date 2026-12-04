import { EMPTY_CONTEXT, type Assessment, type Patient } from './types.ts'

/**
 * The chart as the cloud tables hold it (schema `ventriculos`).
 *
 * Two columns never travel up: `owner_id`, which the server takes from the
 * session, and `synced_at`, the server's own stamp of each write. Every row of
 * a batch carries the same keys, as the Data API requires for an upsert.
 */

export interface PatientRow {
  id: string
  alias: string
  scenario: string | null
  note: string
  archived_at: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
  synced_at?: string
}

export interface AssessmentRow {
  id: string
  patient_id: string | null
  measured_at: string
  sbp: number
  dbp: number
  sv: number
  ef: number
  pet: number
  tet: number
  context: Record<string, unknown>
  ea: number
  ees: number
  vac: number
  phenotype: string
  engine_version: string
  actions: string[]
  note: string
  voided_at: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
  synced_at?: string
}

/** Columns the server fills in; the app never sends them. */
export const SERVER_COLUMNS = ['owner_id', 'synced_at'] as const

/** The server answers with its own timestamp format; the app compares ISO strings. */
const iso = (v: string): string => new Date(v).toISOString()
const isoOrNull = (v: string | null): string | null => (v === null ? null : iso(v))

export const toPatientRow = (p: Patient): PatientRow => ({
  id: p.id,
  alias: p.alias,
  scenario: p.scenario,
  note: p.note,
  archived_at: p.archivedAt,
  deleted_at: p.deletedAt,
  created_at: p.createdAt,
  updated_at: p.updatedAt,
})

export const fromPatientRow = (r: PatientRow): Patient => ({
  id: r.id,
  alias: r.alias,
  scenario: (r.scenario as Patient['scenario']) ?? null,
  note: r.note ?? '',
  archivedAt: isoOrNull(r.archived_at),
  deletedAt: isoOrNull(r.deleted_at),
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at),
  dirty: 0,
})

export const toAssessmentRow = (a: Assessment): AssessmentRow => ({
  id: a.id,
  patient_id: a.patientId,
  measured_at: a.measuredAt,
  sbp: a.inputs.sbp,
  dbp: a.inputs.dbp,
  sv: a.inputs.sv,
  ef: a.inputs.ef,
  pet: a.inputs.pet,
  tet: a.inputs.tet,
  context: { ...a.context },
  ea: a.ea,
  ees: a.ees,
  vac: a.vac,
  phenotype: a.phenotype,
  engine_version: a.engineVersion,
  actions: a.actions,
  note: a.note,
  voided_at: a.voidedAt,
  deleted_at: a.deletedAt,
  created_at: a.createdAt,
  updated_at: a.updatedAt,
})

export const fromAssessmentRow = (r: AssessmentRow): Assessment => ({
  id: r.id,
  patientId: r.patient_id,
  measuredAt: iso(r.measured_at),
  inputs: {
    sbp: Number(r.sbp),
    dbp: Number(r.dbp),
    sv: Number(r.sv),
    ef: Number(r.ef),
    pet: Number(r.pet),
    tet: Number(r.tet),
  },
  // A row written by an older version may lack a newer context key.
  context: { ...EMPTY_CONTEXT, ...(r.context as Partial<Assessment['context']>) },
  ea: Number(r.ea),
  ees: Number(r.ees),
  vac: Number(r.vac),
  phenotype: r.phenotype,
  engineVersion: r.engine_version,
  actions: (r.actions ?? []) as Assessment['actions'],
  note: r.note ?? '',
  voidedAt: isoOrNull(r.voided_at),
  deletedAt: isoOrNull(r.deleted_at),
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at),
  dirty: 0,
})
