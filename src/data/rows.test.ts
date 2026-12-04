import { describe, expect, it } from 'vitest'
import schema from '../../supabase/migrations/20261204165441_ventriculos_01_esquema.sql?raw'
import { fromAssessmentRow, fromPatientRow, SERVER_COLUMNS, toAssessmentRow, toPatientRow } from './rows.ts'
import { EMPTY_CONTEXT, type Assessment, type Patient } from './types.ts'

/** Column names a table declares in the migration that created it. */
function columnsOf(table: string): string[] {
  const head = `create table ventriculos.${table} (`
  const start = schema.indexOf(head)
  if (start === -1) throw new Error(`table ${table} is not in the migration`)
  const body = schema.slice(start + head.length).replace(/--.*$/gm, '')
  const items: string[] = []
  let depth = 0
  let current = ''
  for (const ch of body) {
    if (ch === ')' && depth === 0) break
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) {
      items.push(current)
      current = ''
    } else current += ch
  }
  items.push(current)
  return items.map((item) => item.trim().split(/\s+/)[0] ?? '').filter((word) => word !== '' && word !== 'constraint')
}

const sorted = (list: readonly string[]): string[] => [...list].sort()

const patient: Patient = {
  id: '6f1c2f0e-3b1a-4a55-9d0e-0a1b2c3d4e5f',
  alias: 'Cama 4',
  scenario: 'sepsis',
  note: 'Ingresó de guardia',
  archivedAt: null,
  deletedAt: null,
  createdAt: '2026-12-04T10:00:00.000Z',
  updatedAt: '2026-12-04T10:05:00.000Z',
  dirty: 1,
}

const assessment: Assessment = {
  id: '0d9f8e7c-6b5a-4c3d-8e2f-1a0b9c8d7e6f',
  patientId: patient.id,
  measuredAt: '2026-12-04T10:04:00.000Z',
  inputs: { sbp: 85, dbp: 45, sv: 52, ef: 38, pet: 95, tet: 310 },
  context: { ...EMPTY_CONTEXT, hr: 112, vasopressor: true, hypoperfusion: true, pressureSource: 'invasiva' },
  ea: 1.47,
  ees: 1.02,
  vac: 1.44,
  phenotype: 'pump',
  engineVersion: 'chen-2001/1',
  actions: ['inotrope_up'],
  note: '',
  voidedAt: null,
  deletedAt: null,
  createdAt: '2026-12-04T10:04:30.000Z',
  updatedAt: '2026-12-04T10:04:30.000Z',
  dirty: 1,
}

describe('rows sent to the cloud match the tables', () => {
  it('finds the columns of both tables in the migration', () => {
    expect(columnsOf('patients')).toContain('alias')
    expect(columnsOf('assessments')).toContain('engine_version')
  })

  it('a patient row carries every column except the ones the server fills in', () => {
    expect(sorted([...Object.keys(toPatientRow(patient)), ...SERVER_COLUMNS])).toEqual(sorted(columnsOf('patients')))
  })

  it('an assessment row carries every column except the ones the server fills in', () => {
    expect(sorted([...Object.keys(toAssessmentRow(assessment)), ...SERVER_COLUMNS])).toEqual(
      sorted(columnsOf('assessments')),
    )
  })

  it('never sends who owns the row: the server takes it from the session', () => {
    expect(Object.keys(toPatientRow(patient))).not.toContain('owner_id')
    expect(Object.keys(toAssessmentRow(assessment))).not.toContain('owner_id')
  })

  it('gives every row of a batch the same keys', () => {
    const loose: Assessment = { ...assessment, patientId: null, voidedAt: '2026-12-04T11:00:00.000Z', actions: [] }
    expect(Object.keys(toAssessmentRow(loose))).toEqual(Object.keys(toAssessmentRow(assessment)))
    const archived: Patient = { ...patient, scenario: null, archivedAt: '2026-12-04T11:00:00.000Z' }
    expect(Object.keys(toPatientRow(archived))).toEqual(Object.keys(toPatientRow(patient)))
  })
})

describe('rows read back from the cloud', () => {
  it('survive the round trip unchanged, marked as confirmed', () => {
    expect(fromPatientRow(toPatientRow(patient))).toEqual({ ...patient, dirty: 0 })
    expect(fromAssessmentRow(toAssessmentRow(assessment))).toEqual({ ...assessment, dirty: 0 })
  })

  it('turn the server timestamp format into the one the app compares', () => {
    const row = {
      ...toPatientRow(patient),
      updated_at: '2026-12-04T10:05:00.123456+00:00',
      deleted_at: '2026-12-04T07:06:00-03:00',
      synced_at: '2026-12-04T10:05:01.5+00:00',
    }
    const back = fromPatientRow(row)
    expect(back.updatedAt).toBe('2026-12-04T10:05:00.123Z')
    expect(back.deletedAt).toBe('2026-12-04T10:06:00.000Z')
  })

  it('fill in context keys an older version did not write', () => {
    const row = { ...toAssessmentRow(assessment), context: { hr: 90, vasopressor: true } }
    const back = fromAssessmentRow(row)
    expect(back.context).toEqual({ ...EMPTY_CONTEXT, hr: 90, vasopressor: true })
  })
})
