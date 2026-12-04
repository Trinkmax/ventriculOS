import { ChevronDown } from 'lucide-react'
import type { CoreField } from '@/engine/fields.ts'
import { fmt, fmt0, fmt1, fmtE, fmtInput, fmtPct } from '@/engine/format.ts'
import { END_AVG_COEFFS, ENGINE_VERSION, type VacResult } from '@/engine/vac.ts'

interface Step {
  name: string
  formula: string
  value: string
  source?: string
}

function steps(i: Record<CoreField, number>, r: VacResult): Step[] {
  const ef = i.ef / 100
  const sv = fmtInput(i.sv, 1)
  const out: Step[] = [
    {
      name: 'Presión telesistólica',
      formula: `0.9 × PAS = 0.9 × ${i.sbp}`,
      value: `${fmt1(r.esp)} mmHg`,
      source: 'Kelly 1992',
    },
    { name: 'Ea', formula: `P. telesistólica / VS = ${fmt1(r.esp)} / ${sv}`, value: `${fmtE(r.ea)} mmHg/mL`, source: 'Kelly 1992' },
    { name: 'tNd', formula: `PET / TET = ${i.pet} / ${i.tet}`, value: fmt(r.tNd, 3), source: 'Chen 2001' },
    {
      name: 'ENd(avg)',
      formula: `polinomio de grado 7 en tNd`,
      value: fmt(r.endAvg, 4),
      source: 'Chen 2001',
    },
    {
      name: 'ENd(est)',
      formula: `0.0275 − 0.165 × ${fmt(ef, 2)} + 0.3656 × (${i.dbp} / ${fmt1(r.esp)}) + 0.515 × ${fmt(r.endAvg, 4)}`,
      value: fmt(r.endEst, 4),
      source: 'Chen 2001',
    },
    {
      name: 'Ees',
      formula: `(PAD − ENd(est) × P. telesistólica) / (ENd(est) × VS) = (${i.dbp} − ${fmt(r.endEst, 4)} × ${fmt1(r.esp)}) / (${fmt(r.endEst, 4)} × ${sv})`,
      value: `${fmtE(r.ees)} mmHg/mL`,
      source: 'Chen 2001',
    },
    {
      name: 'Ea/Ees',
      formula: `${fmtE(r.ea)} / ${fmtE(r.ees)}. El volumen sistólico se cancela: el cociente no depende de él`,
      value: fmtE(r.vac),
    },
    {
      name: 'Volumen telediastólico',
      formula: `VS / FEVI = ${sv} / ${fmt(ef, 2)}. Derivado, no medido`,
      value: `${fmt0(r.edv)} mL`,
    },
    { name: 'Volumen telesistólico', formula: `VTD − VS = ${fmt0(r.edv)} − ${sv}`, value: `${fmt0(r.esv)} mL` },
    {
      name: 'V0',
      formula: `VTS − P. telesistólica / Ees = ${fmt0(r.esv)} − ${fmt1(r.esp)} / ${fmtE(r.ees)}`,
      value: `${fmt0(r.v0)} mL`,
    },
    { name: 'Trabajo sistólico', formula: `P. telesistólica × VS`, value: `${fmt0(r.sw)} mmHg·mL` },
    { name: 'Energía potencial', formula: `P. telesistólica × (VTS − V0) / 2`, value: `${fmt0(r.pe)} mmHg·mL` },
    {
      name: 'Trabajo útil',
      formula: `trabajo / (trabajo + energía potencial) = 1 / (1 + ½ × Ea/Ees)`,
      value: fmtPct(r.efficiency),
      source: 'Asanoi 1989',
    },
    { name: 'PAM estimada', formula: `PAD + (PAS − PAD) / 3`, value: `${fmt0(r.map)} mmHg` },
  ]
  if (r.co !== null) out.push({ name: 'Gasto cardíaco', formula: `VS × FC`, value: `${fmt1(r.co)} L/min` })
  return out
}

/** Every step from the six typed values to the result, with the numbers in place. */
export function Audit({ inputs, result }: { inputs: Record<CoreField, number>; result: VacResult }) {
  const list = steps(inputs, result)
  return (
    <details className="group sheet overflow-hidden">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-2.5 font-[620] select-none [&::-webkit-details-marker]:hidden">
        Cómo se calculó
        <ChevronDown className="size-5 text-ink-2 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="border-t border-rule">
        <ol className="rows">
          {list.map((s, n) => (
            <li key={s.name} className="grid grid-cols-[1.5rem_1fr_auto] items-baseline gap-x-2 px-3.5 py-2.5">
              <span className="num text-xs text-ink-3">{n + 1}</span>
              <span className="min-w-0">
                <span className="block text-sm font-[620]">{s.name}</span>
                <span className="num block text-xs break-words text-ink-2">{s.formula}</span>
                {s.source && <span className="narrow block text-2xs text-ink-3">{s.source}</span>}
              </span>
              <span className="num text-sm font-[680] whitespace-nowrap">{s.value}</span>
            </li>
          ))}
        </ol>
        <p className="border-t border-rule px-3.5 py-2.5 text-xs text-ink-3">
          PET y TET se miden desde la onda R, y TET incluye a PET. V0 puede dar negativo: es una extrapolación de la
          recta, no un volumen real. Polinomio ENd(avg): {END_AVG_COEFFS.map((c, k) => `${c < 0 ? '−' : k === 0 ? '' : '+'} ${Math.abs(c)}${k === 0 ? '' : k === 1 ? '·t' : `·t^${k}`}`).join(' ').trim()}, con t = tNd. Motor {ENGINE_VERSION}.
        </p>
      </div>
    </details>
  )
}
