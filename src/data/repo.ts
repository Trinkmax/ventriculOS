import { useLiveQuery } from 'dexie-react-hooks'
import type { CoreField } from '@/engine/fields.ts'
import { nowIso, uuid } from '@/lib/id.ts'
import { db } from './db.ts'
import type { ActionId, Assessment, ClinicalContext, Patient, Scenario } from './types.ts'

/** Fired after every local write; the sync engine listens and pushes when it can. */
const listeners = new Set<() => void>()
export const onLocalChange = (fn: () => void): (() => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const changed = (): void => listeners.forEach((fn) => fn())

// ─────────────────────────────────────────────────────────── patients ──

export const cleanAlias = (alias: string): string => alias.replace(/\s+/g, ' ').trim().slice(0, 40)

export async function createPatient(input: {
  alias: string
  scenario: Scenario | null
  note?: string
}): Promise<Patient> {
  const at = nowIso()
  const patient: Patient = {
    id: uuid(),
    alias: cleanAlias(input.alias),
    scenario: input.scenario,
    note: (input.note ?? '').trim().slice(0, 500),
    archivedAt: null,
    deletedAt: null,
    createdAt: at,
    updatedAt: at,
    dirty: 1,
  }
  await db.patients.add(patient)
  changed()
  return patient
}

export async function updatePatient(
  id: string,
  patch: Partial<Pick<Patient, 'alias' | 'scenario' | 'note' | 'archivedAt'>>,
): Promise<void> {
  const next: Partial<Patient> = { ...patch, updatedAt: nowIso(), dirty: 1 }
  if (patch.alias !== undefined) next.alias = cleanAlias(patch.alias)
  if (patch.note !== undefined) next.note = patch.note.trim().slice(0, 500)
  await db.patients.update(id, next)
  changed()
}

/** Removes the patient and their entries from the app. Tombstones travel to the cloud. */
export async function deletePatient(id: string): Promise<void> {
  const at = nowIso()
  await db.transaction('rw', db.patients, db.assessments, async () => {
    await db.patients.update(id, { deletedAt: at, updatedAt: at, dirty: 1 })
    await db.assessments.where('patientId').equals(id).modify({ deletedAt: at, updatedAt: at, dirty: 1 })
  })
  changed()
}

// ──────────────────────────────────────────────────────── assessments ──

export interface NewAssessment {
  patientId: string | null
  measuredAt?: string
  inputs: Record<CoreField, number>
  context: ClinicalContext
  ea: number
  ees: number
  vac: number
  phenotype: string
  engineVersion: string
  actions?: ActionId[]
  note?: string
}

export async function saveAssessment(input: NewAssessment): Promise<Assessment> {
  const at = nowIso()
  const row: Assessment = {
    id: uuid(),
    patientId: input.patientId,
    measuredAt: input.measuredAt ?? at,
    inputs: input.inputs,
    context: input.context,
    ea: input.ea,
    ees: input.ees,
    vac: input.vac,
    phenotype: input.phenotype,
    engineVersion: input.engineVersion,
    actions: input.actions ?? [],
    note: (input.note ?? '').trim().slice(0, 1000),
    voidedAt: null,
    deletedAt: null,
    createdAt: at,
    updatedAt: at,
    dirty: 1,
  }
  await db.assessments.add(row)
  changed()
  return row
}

export async function updateAssessment(
  id: string,
  patch: Partial<Pick<Assessment, 'patientId' | 'actions' | 'note' | 'voidedAt' | 'measuredAt'>>,
): Promise<void> {
  const next: Partial<Assessment> = { ...patch, updatedAt: nowIso(), dirty: 1 }
  if (patch.note !== undefined) next.note = patch.note.trim().slice(0, 1000)
  await db.assessments.update(id, next)
  changed()
}

export async function deleteAssessment(id: string): Promise<void> {
  const at = nowIso()
  await db.assessments.update(id, { deletedAt: at, updatedAt: at, dirty: 1 })
  changed()
}

export async function restoreAssessment(id: string): Promise<void> {
  await db.assessments.update(id, { deletedAt: null, updatedAt: nowIso(), dirty: 1 })
  changed()
}

// ──────────────────────────────────────────────────────────── queries ──

const byMeasured = (a: Assessment, b: Assessment): number => a.measuredAt.localeCompare(b.measuredAt)

export interface PatientSummary {
  patient: Patient
  /** Entries that count: not deleted, not voided, oldest first. */
  valid: Assessment[]
  last: Assessment | null
  previous: Assessment | null
  /** Most recent activity, for ordering the list. */
  touchedAt: string
}

async function loadSummaries(): Promise<PatientSummary[]> {
  const [patients, assessments] = await Promise.all([db.patients.toArray(), db.assessments.toArray()])
  const grouped = new Map<string, Assessment[]>()
  for (const a of assessments) {
    if (a.deletedAt || a.voidedAt || !a.patientId) continue
    const list = grouped.get(a.patientId)
    if (list) list.push(a)
    else grouped.set(a.patientId, [a])
  }
  return patients
    .filter((p) => !p.deletedAt)
    .map((patient) => {
      const valid = (grouped.get(patient.id) ?? []).sort(byMeasured)
      const last = valid.at(-1) ?? null
      const previous = valid.at(-2) ?? null
      return { patient, valid, last, previous, touchedAt: last?.measuredAt ?? patient.createdAt }
    })
    .sort((a, b) => b.touchedAt.localeCompare(a.touchedAt))
}

/** undefined while loading, then the list. */
export const usePatientSummaries = (): PatientSummary[] | undefined => useLiveQuery(loadSummaries, [])

export const usePatient = (id: string | null | undefined): Patient | null | undefined =>
  useLiveQuery(async () => {
    if (!id) return null
    const p = await db.patients.get(id)
    return p && !p.deletedAt ? p : null
  }, [id])

/** Every entry of a patient that is still on the chart (voided ones included), oldest first. */
export const usePatientAssessments = (patientId: string | null | undefined): Assessment[] | undefined =>
  useLiveQuery(async () => {
    if (!patientId) return []
    const rows = await db.assessments.where('patientId').equals(patientId).toArray()
    return rows.filter((a) => !a.deletedAt).sort(byMeasured)
  }, [patientId])

export const useAssessment = (id: string | null | undefined): Assessment | null | undefined =>
  useLiveQuery(async () => {
    if (!id) return null
    const a = await db.assessments.get(id)
    return a && !a.deletedAt ? a : null
  }, [id])

/** Entries saved without a patient, newest first. */
export const useLooseAssessments = (): Assessment[] | undefined =>
  useLiveQuery(async () => {
    const rows = await db.assessments.toArray()
    return rows.filter((a) => !a.deletedAt && !a.patientId).sort((a, b) => byMeasured(b, a))
  }, [])

/** The valid entry of this patient taken just before `beforeIso`: what a new result is compared with. */
export async function previousAssessment(patientId: string, beforeIso: string): Promise<Assessment | null> {
  const rows = await db.assessments.where('patientId').equals(patientId).toArray()
  const earlier = rows
    .filter((a) => !a.deletedAt && !a.voidedAt && a.measuredAt < beforeIso)
    .sort(byMeasured)
  return earlier.at(-1) ?? null
}

export const usePendingCount = (): number =>
  useLiveQuery(async () => {
    const [p, a] = await Promise.all([
      db.patients.where('dirty').equals(1).count(),
      db.assessments.where('dirty').equals(1).count(),
    ])
    return p + a
  }, []) ?? 0

export async function countAll(): Promise<{ patients: number; assessments: number }> {
  const [patients, assessments] = await Promise.all([
    db.patients.filter((p) => !p.deletedAt).count(),
    db.assessments.filter((a) => !a.deletedAt).count(),
  ])
  return { patients, assessments }
}

/** Everything on this device, for the clinician's own backup. */
export async function exportAll(): Promise<{ patients: Patient[]; assessments: Assessment[] }> {
  const [patients, assessments] = await Promise.all([db.patients.toArray(), db.assessments.toArray()])
  return {
    patients: patients.filter((p) => !p.deletedAt),
    assessments: assessments.filter((a) => !a.deletedAt).sort(byMeasured),
  }
}

/**
 * Removes every patient and entry. Rows are tombstoned, not dropped, so the
 * deletion reaches the cloud and the clinician's other devices.
 */
export async function deleteEverything(): Promise<void> {
  const at = nowIso()
  await db.transaction('rw', db.patients, db.assessments, async () => {
    await db.patients.filter((p) => !p.deletedAt).modify({ deletedAt: at, updatedAt: at, dirty: 1 })
    await db.assessments.filter((a) => !a.deletedAt).modify({ deletedAt: at, updatedAt: at, dirty: 1 })
  })
  changed()
}

export async function wipeLocal(): Promise<void> {
  await db.transaction('rw', db.patients, db.assessments, db.meta, async () => {
    await Promise.all([db.patients.clear(), db.assessments.clear(), db.meta.clear()])
  })
}
