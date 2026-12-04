/**
 * Reasons to doubt a result. The single-beat method rests on assumptions; when
 * the numbers or the clinical context strain one of them, the clinician is told
 * which and why, next to the result.
 */

import type { EvidenceId } from './evidence.ts'
import { CORE_FIELDS, FIELDS, type CoreField } from './fields.ts'
import { fmt0, fmtE } from './format.ts'
import type { VacFailureCode, VacResult } from './vac.ts'

export interface Check {
  id: string
  /** 'limit': the method's assumptions do not hold well here. 'verify': re-read a typed value. */
  kind: 'limit' | 'verify'
  title: string
  text: string
  refs: EvidenceId[]
}

export interface CheckContext {
  hr: number | null
  irregular: boolean
  valve: boolean
  conduction: boolean
  mechanical: boolean
}

/**
 * Range of tNd the app accepts without a warning. The published worked examples
 * sit between 0.13 and 0.28. The group-averaged polynomial turns around below
 * 0.08, and with a wide pulse pressure the estimated Ees collapses towards zero
 * from about 0.5.
 */
export const TND_MIN = 0.1
export const TND_MAX = 0.5

/** Ea/Ees above this is beyond what is described even in severe heart failure. */
export const RATIO_EXTREME = 4

const FIELD_REFS: Record<CoreField, EvidenceId[]> = {
  sbp: ['chen2001'],
  dbp: ['chen2001'],
  sv: ['patel2021'],
  ef: ['lang2015'],
  pet: ['ikonomidis2019'],
  tet: ['ikonomidis2019'],
}

export function runChecks(
  inputs: Record<CoreField, number>,
  result: VacResult,
  ctx: CheckContext,
): Check[] {
  const out: Check[] = []

  for (const key of CORE_FIELDS) {
    const spec = FIELDS[key]
    const v = inputs[key]
    if (v < spec.usualMin || v > spec.usualMax) {
      out.push({
        id: `unusual_${key}`,
        kind: 'verify',
        title: `${spec.label} ${v} ${spec.unit} es un valor inusual`,
        text: `Lo habitual va de ${spec.usualMin} a ${spec.usualMax} ${spec.unit}. Si está bien medido, seguí; si no, corregilo: todo el resultado depende de él.`,
        refs: FIELD_REFS[key],
      })
    }
  }

  if (result.tNd < TND_MIN || result.tNd > TND_MAX) {
    out.push({
      id: 'tnd_range',
      kind: 'limit',
      title: `PET/TET = ${result.tNd.toFixed(2)}, fuera del rango del método`,
      text:
        result.tNd < TND_MIN
          ? 'La Ees se estima con un polinomio del cociente PET/TET. Los casos publicados van de 0.13 a 0.28, y por debajo de 0.08 la curva se invierte: un PET más corto deja de subir la Ees. Revisá que el PET se mida desde la onda R hasta el inicio del flujo.'
          : 'La Ees se estima con un polinomio del cociente PET/TET. Los casos publicados van de 0.13 a 0.28, y con un cociente tan alto la Ees estimada se desploma. Revisá que los dos tiempos se midan desde la onda R y que el TET incluya la pre-eyección.',
      refs: ['chen2001', 'ikonomidis2019'],
    })
  }

  if (result.edv > 350 || result.edv < 40) {
    out.push({
      id: 'edv_implausible',
      kind: 'verify',
      title: `VS y FEVI implican un volumen telediastólico de ${fmt0(result.edv)} mL`,
      text: 'El volumen telediastólico no se mide: sale de dividir un volumen sistólico por Doppler por una FEVI por Simpson. Un valor así sugiere que los dos no corresponden al mismo momento, o que alguno está mal.',
      refs: ['patel2021', 'lang2015'],
    })
  }

  if (result.ees > 6 || result.ea > 6) {
    out.push({
      id: 'extreme_elastance',
      kind: 'verify',
      title: `Elastancia muy alta (${result.ees > 6 ? `Ees ${fmtE(result.ees)}` : `Ea ${fmtE(result.ea)}`} mmHg/mL)`,
      text: 'Está muy por encima de lo descripto en adultos. Suele venir de un volumen sistólico subestimado o de una diastólica mal leída.',
      refs: ['chantler2008'],
    })
  }

  if (result.vac > RATIO_EXTREME) {
    out.push({
      id: 'ratio_extreme',
      kind: 'verify',
      title: `Ea/Ees de ${fmtE(result.vac)}: revisá los tiempos y la diastólica`,
      text: 'Un cociente así supera lo descripto incluso en falla cardíaca grave. Con una presión de pulso amplia, un PET apenas largo hace que la Ees estimada tienda a cero: 5 ms de más en el PET mueven el cociente alrededor de un 10%.',
      refs: ['ikonomidis2019', 'guarracino2013'],
    })
  }

  if (ctx.hr !== null && ctx.hr > 0) {
    const rr = 60_000 / ctx.hr
    if (inputs.tet > rr * 0.75) {
      out.push({
        id: 'tet_vs_hr',
        kind: 'verify',
        title: `TET ${inputs.tet} ms es largo para ${ctx.hr}/min`,
        text: `A esa frecuencia el ciclo dura ${fmt0(rr)} ms. Revisá el tiempo de eyección o la frecuencia cardíaca.`,
        refs: ['balan2026'],
      })
    }
  }

  if (ctx.irregular) {
    out.push({
      id: 'irregular',
      kind: 'limit',
      title: 'Ritmo irregular',
      text: 'El método usa un solo latido y los estudios que lo aplican excluyen la fibrilación auricular. Con ritmo irregular, promediá al menos cinco latidos para el VTI y los tiempos, y leé la tendencia más que el valor aislado.',
      refs: ['baumgartner2017', 'blanco2020'],
    })
  }
  if (ctx.valve) {
    out.push({
      id: 'valve',
      kind: 'limit',
      title: 'Valvulopatía significativa',
      text: 'Con estenosis aórtica u obstrucción del tracto de salida, la presión arterial no es la que enfrenta el ventrículo y el Doppler deja de medir bien el volumen sistólico. Con insuficiencia aórtica o mitral, lo que sale por el tracto de salida no es todo lo que el ventrículo mueve. Ea, Ees y su cociente dejan de ser confiables.',
      refs: ['blanco2020', 'guarracino2019'],
    })
  }
  if (ctx.conduction) {
    out.push({
      id: 'conduction',
      kind: 'limit',
      title: 'Marcapasos o bloqueo de rama',
      text: 'Los estudios que aplican el método excluyen los bloqueos de rama y los marcapasos: acá no está validado. Una activación anormal puede alargar la pre-eyección sin que cambie la contractilidad. Usá el resultado solo para seguir la tendencia en el mismo paciente.',
      refs: ['huette2020', 'zhou2021'],
    })
  }
  if (ctx.mechanical) {
    out.push({
      id: 'mechanical',
      kind: 'limit',
      title: 'Soporte circulatorio mecánico',
      text: 'No hay validación del método con ECMO, balón de contrapulsación ni dispositivos de asistencia: la presión y el flujo ya no los genera solo el ventrículo. La ECMO venoarterial sube la Ea; una bomba axial la baja.',
      refs: ['guinot2022'],
    })
  }

  return out
}

/** Why a result could not be computed, and what to re-check. */
export const FAILURE_COPY: Record<VacFailureCode, { title: string; text: string; fields: CoreField[] }> = {
  incomplete: { title: 'Faltan datos', text: 'Completá los seis valores.', fields: [] },
  non_positive: { title: 'Hay un valor en cero', text: 'Todos los valores tienen que ser mayores que cero.', fields: [] },
  dbp_ge_sbp: {
    title: 'La diastólica no puede ser igual o mayor que la sistólica',
    text: 'Revisá PAS y PAD.',
    fields: ['sbp', 'dbp'],
  },
  pet_ge_tet: {
    title: 'TET tiene que ser mayor que PET',
    text: 'El tiempo de eyección total se mide desde la onda R, así que incluye la pre-eyección.',
    fields: ['pet', 'tet'],
  },
  ef_out_of_range: { title: 'FEVI fuera de rango', text: 'La fracción de eyección va en porcentaje, de 5 a 90.', fields: ['ef'] },
  end_est_non_positive: {
    title: 'Con estos valores el método no da una Ees',
    text: 'La combinación de FEVI, presiones y tiempos cae fuera de lo que la fórmula de latido único puede resolver. Lo más frecuente es una diastólica muy baja o tiempos mal medidos.',
    fields: ['dbp', 'ef', 'pet', 'tet'],
  },
  ees_non_positive: {
    title: 'Con estos valores la Ees da negativa',
    text: 'La combinación cae fuera de lo que la fórmula de latido único puede resolver. Revisá la diastólica y los dos tiempos: PET desde la R hasta el inicio del flujo, TET desde la R hasta el final.',
    fields: ['dbp', 'pet', 'tet'],
  },
}
