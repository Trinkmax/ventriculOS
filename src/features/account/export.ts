import { exportAll } from '@/data/repo.ts'
import { actionShort } from '@/data/types.ts'
import { phenotypeName } from '@/engine/phenotype.ts'
import { ENGINE_VERSION } from '@/engine/vac.ts'

function download(name: string, mime: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

const stamp = (): string => new Date().toISOString().slice(0, 10)

/** Everything on this device, as the app stores it. */
export async function exportJson(): Promise<number> {
  const data = await exportAll()
  const strip = <T extends { dirty: 0 | 1 }>({ dirty: _dirty, ...rest }: T): Omit<T, 'dirty'> => rest
  download(
    `ventriculos-${stamp()}.json`,
    'application/json',
    JSON.stringify(
      {
        app: 'ventriculOS',
        engine: ENGINE_VERSION,
        exportedAt: new Date().toISOString(),
        patients: data.patients.map(strip),
        assessments: data.assessments.map(strip),
      },
      null,
      2,
    ),
  )
  return data.assessments.length
}

/**
 * One row per measurement, for a spreadsheet. Semicolons and decimal commas:
 * what Excel expects with the regional settings of Argentina.
 */
export async function exportCsv(): Promise<number> {
  const { patients, assessments } = await exportAll()
  const alias = new Map(patients.map((p) => [p.id, p.alias]))
  const n = (v: number | null, d = 2): string => (v === null ? '' : v.toFixed(d).replace('.', ','))
  const q = (v: string): string => `"${v.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`
  const local = (isoDate: string): string => {
    const d = new Date(isoDate)
    const p = (x: number): string => String(x).padStart(2, '0')
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
  }
  const head = [
    'paciente', 'fecha', 'PAS', 'PAD', 'PAM', 'VS', 'FEVI', 'PET', 'TET', 'FC', 'Ea', 'Ees', 'Ea/Ees', 'fenotipo',
    'presion', 'vasopresor', 'inotropico', 'vasodilatador', 'betabloqueante', 'hipoperfusion', 'acciones', 'nota',
    'anulada', 'motor',
  ]
  const yes = (b: boolean): string => (b ? 'si' : 'no')
  const rows = assessments.map((a) =>
    [
      q(a.patientId ? (alias.get(a.patientId) ?? '') : ''),
      local(a.measuredAt),
      n(a.inputs.sbp, 0),
      n(a.inputs.dbp, 0),
      n(a.inputs.dbp + (a.inputs.sbp - a.inputs.dbp) / 3, 0),
      n(a.inputs.sv, 1),
      n(a.inputs.ef, 0),
      n(a.inputs.pet, 0),
      n(a.inputs.tet, 0),
      n(a.context.hr, 0),
      n(a.ea),
      n(a.ees),
      n(a.vac),
      q(phenotypeName(a.phenotype)),
      a.context.pressureSource ?? '',
      yes(a.context.vasopressor),
      yes(a.context.inotrope),
      yes(a.context.vasodilator),
      yes(a.context.betaBlocker),
      yes(a.context.hypoperfusion),
      q(a.actions.filter((x) => x !== 'none').map(actionShort).join(', ')),
      q(a.note),
      yes(Boolean(a.voidedAt)),
      a.engineVersion,
    ].join(';'),
  )
  // The byte-order mark makes Excel read the accents as UTF-8.
  download(`ventriculos-${stamp()}.csv`, 'text/csv;charset=utf-8', `﻿${[head.join(';'), ...rows].join('\r\n')}\r\n`)
  return assessments.length
}
