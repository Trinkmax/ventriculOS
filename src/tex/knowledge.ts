/**
 * What Tex knows when a clinician asks him something: how the app computes,
 * where its cuts come from, and the evidence base, one line per source.
 *
 * It is built from the engine, never typed by hand, so Tex cannot know a rule
 * the calculator does not apply or cite a source the app does not carry.
 * `npm run tex` writes the result next to the function that answers;
 * a test fails if that file falls behind the engine.
 *
 * Imports are relative and spell the extension so Node can run this file as is.
 */
import { EVIDENCE, EVIDENCE_GROUPS, evidenceByGroup, type EvidenceId } from '../engine/evidence.ts'
import {
  HR_TACHY,
  MAP_TARGET,
  PIVOT_EA,
  PIVOT_EES,
  RATIO_EFFICIENT,
  RATIO_TARGET,
  RATIO_UNCOUPLED,
  REFERENCE,
  SBP_FOR_VASODILATOR,
} from '../engine/phenotype.ts'
import { HR_COMPARABLE, LEAST_CHANGE } from '../engine/trend.ts'
import { ENGINE_VERSION, ESP_FACTOR } from '../engine/vac.ts'

/** A key the base really holds, in the form Tex is asked to cite it. */
const ref = (...ids: EvidenceId[]): string => ids.map((id) => `[${EVIDENCE[id].id}]`).join('')
const pct = (fraction: number): string => `${Math.round(fraction * 100)} %`

export function buildKnowledge(): string {
  const method = [
    `Motor de cálculo: ${ENGINE_VERSION}. Método de latido único, no invasivo ${ref('chen2001', 'balan2026')}.`,
    `Entradas: presión sistólica (PAS) y diastólica (PAD), volumen sistólico (VS), fracción de eyección (FEVI), tiempo de pre-eyección (PET) y tiempo de eyección total (TET). PET y TET se miden desde la onda R del ECG, y el TET incluye al PET.`,
    `Presión de fin de sístole: ESP = ${ESP_FACTOR} × PAS ${ref('kelly1992')}.`,
    `Elastancia arterial: Ea = ESP / VS.`,
    `Elastancia de fin de sístole ${ref('chen2001')}: tNd = PET / TET; ENd(avg) es un polinomio de grado 7 de tNd; ENd(est) = 0.0275 − 0.165 × FEVI + 0.3656 × (PAD / ESP) + 0.515 × ENd(avg); Ees = (PAD − ENd(est) × ESP) / (ENd(est) × VS).`,
    `Acople: Ea/Ees. El volumen sistólico se cancela en el cociente: un error en el VS mueve Ea y Ees pero no el cociente.`,
    `Presión arterial media: PAM = PAD + (PAS − PAD) / 3.`,
    `Eficiencia de trabajo: SW / PVA = 1 / (1 + (Ea/Ees) / 2) ${ref('asanoi1989')}.`,
  ]
  const reading = [
    `Para la app hay shock si la PAM es menor de ${MAP_TARGET} mmHg o si el médico marcó hipoperfusión ${ref('ssc2026')}.`,
    `La matriz de perfiles usa un corte de ${PIVOT_EA} mmHg/mL para la Ea y de ${PIVOT_EES} mmHg/mL para la Ees ${ref('pinsky2023', 'balan2026')}. Es una propuesta de expertos: no hay una derivación publicada de ese corte. La app la aplica completa solo en shock; fuera del shock los adultos sanos quedan por debajo del corte con este método ${ref('lam2007', 'chirinos2009', 'holm2023')}, así que lo único que marca es el desacople.`,
    `Desacople: Ea/Ees mayor de ${RATIO_UNCOUPLED} ${ref('guarracino2014')}. Entre ${RATIO_TARGET} y ${RATIO_UNCOUPLED} la app dice "en el límite". El objetivo en el paciente crítico es un cociente cercano a ${RATIO_TARGET}, donde el trabajo sistólico es máximo; la eficiencia mecánica es máxima cerca de ${RATIO_EFFICIENT} ${ref('burkhoff1986', 'asanoi1989', 'balan2026')}.`,
    `Los nombres de los perfiles (Acoplado, Vasoplejía, Mixto, Falla de bomba, Exceso de poscarga) son de la app: la literatura no tiene nombres estándar. Ambas elastancias bajas con el cociente por encima de 1 es el patrón séptico más frecuente, y la matriz original no le da casilla ${ref('guinot2022')}.`,
    `Valores invasivos de referencia en adultos sanos en reposo ${ref('chantler2008')}: Ea ${REFERENCE.ea.mean} ± ${REFERENCE.ea.sd}, Ees ${REFERENCE.ees.mean} ± ${REFERENCE.ees.sd} mmHg/mL, Ea/Ees ${REFERENCE.ratio.mean} ± ${REFERENCE.ratio.sd}. Son invasivos: no son el rango normal de este método.`,
    `Vasodilatador: la app solo lo plantea con PAS mayor de ${SBP_FOR_VASODILATOR} mmHg y sin hipoperfusión ${ref('esc2021')}.`,
    `Inotrópico: reservado para la hipoperfusión que persiste con volumen y presión adecuados, sumado al vasopresor ${ref('ssc2026', 'esc2021')}.`,
    `Frecuencia cardíaca: la app habla de taquicardia desde ${HR_TACHY}/min ${ref('morelli2013', 'stressL2023', 'landiSep2024')}. La guía de sepsis 2026 sugiere no usar β-bloqueantes como tratamiento del shock séptico ${ref('ssc2026')}; el control de frecuencia queda como propuesta de expertos, sin shock y con Ees conservada.`,
    `Fluidos: el acople no dice si el paciente responde a volumen; la app nunca indica fluidos por un umbral del cociente.`,
    `Entre dos mediciones, la app llama cambio a una diferencia del cociente de al menos ${pct(LEAST_CHANGE)}, y avisa que la Ea de dos mediciones deja de ser comparable si la frecuencia cardíaca cambió ${pct(HR_COMPARABLE)} o más. En 7 pacientes, las mediciones repetidas a lo largo de dos meses variaron un 20 % ${ref('chen2001')}.`,
    `La app da direcciones (subir, bajar, considerar, sostener), nunca dosis ni órdenes.`,
  ]
  const groups = evidenceByGroup().map((group) =>
    [
      `${group.label}:`,
      ...group.items.map((e) => `[${e.id}] ${e.short}. ${e.backs}`),
    ].join('\n'),
  )
  if (groups.length !== EVIDENCE_GROUPS.length) throw new Error('evidence groups changed')
  return [
    'CÓMO CALCULA LA APP',
    ...method,
    '',
    'CÓMO LEE EL RESULTADO',
    ...reading,
    '',
    'BASE DE FUENTES (clave, nombre corto y qué respalda dentro de la app)',
    groups.join('\n\n'),
  ].join('\n')
}

/** The file the function imports, exactly as it is written to disk. */
export const knowledgeModule = (): string =>
  `// Written by scripts/make-tex-knowledge.ts from src/tex/knowledge.ts. Do not edit: run \`npm run tex\`.\nexport const KNOWLEDGE = ${JSON.stringify(buildKnowledge())}\n`
