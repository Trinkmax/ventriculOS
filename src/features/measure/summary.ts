import type { ClinicalContext } from '@/data/types.ts'
import type { CoreField } from '@/engine/fields.ts'
import { fmt0, fmtE, fmtFull, fmtInput } from '@/engine/format.ts'
import type { Reading } from '@/engine/phenotype.ts'
import type { VacResult } from '@/engine/vac.ts'

/** The result as plain text, ready to paste into the clinical note. */
export function summaryText(o: {
  inputs: Record<CoreField, number>
  context: ClinicalContext
  result: VacResult
  reading: Reading
  alias: string | null
  at: string
}): string {
  const { inputs: i, context: c, result: r, reading } = o
  const support = [
    c.vasopressor && 'vasopresor',
    c.inotrope && 'inotrópico',
    c.vasodilator && 'vasodilatador',
    c.betaBlocker && 'β-bloqueante',
  ].filter(Boolean)
  const moves = reading.levers.filter((l) => l.primary).map((l) => `${l.name}: ${l.verb.toLowerCase()}`)

  const lines = [
    `Acoplamiento ventrículo-arterial${o.alias ? ` · ${o.alias}` : ''} · ${fmtFull(o.at)}`,
    `PAS/PAD ${i.sbp}/${i.dbp} mmHg (PAM ${fmt0(r.map)}) · VS ${fmtInput(i.sv, 1)} mL · FEVI ${i.ef}% · PET ${i.pet} ms · TET ${i.tet} ms${c.hr !== null ? ` · FC ${c.hr}/min` : ''}`,
    `Ea ${fmtE(r.ea)} · Ees ${fmtE(r.ees)} mmHg/mL · Ea/Ees ${fmtE(r.vac)}`,
    `Lectura: ${reading.title}.`,
  ]
  if (support.length > 0) lines.push(`En curso: ${support.join(', ')}.`)
  if (c.hypoperfusion) lines.push('Con signos de hipoperfusión.')
  if (moves.length > 0) lines.push(`A considerar: ${moves.join('; ')}.`)
  lines.push(
    'Método de latido único (Chen 2001), cortes de la matriz de Pinsky y Guarracino 2023. Calculado con ventriculOS: orientación fisiológica, no indicación.',
  )
  return lines.join('\n')
}
