import Dexie, { type EntityTable } from 'dexie'
import type { Assessment, MetaRow, Patient } from './types.ts'

/**
 * The chart lives on the device first. Everything the app shows is read from
 * here, so it opens and works with no network; the cloud is a second copy.
 */
export class VentriculosDb extends Dexie {
  patients!: EntityTable<Patient, 'id'>
  assessments!: EntityTable<Assessment, 'id'>
  meta!: EntityTable<MetaRow, 'key'>

  constructor() {
    super('ventriculos')
    this.version(1).stores({
      patients: 'id, updatedAt, dirty',
      assessments: 'id, patientId, measuredAt, updatedAt, dirty',
      meta: 'key',
    })
  }
}

export const db = new VentriculosDb()

export async function getMeta(key: string): Promise<string | null> {
  return (await db.meta.get(key))?.value ?? null
}

export async function setMeta(key: string, value: string | null): Promise<void> {
  if (value === null) await db.meta.delete(key)
  else await db.meta.put({ key, value })
}
