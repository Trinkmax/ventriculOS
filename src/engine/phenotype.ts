/**
 * From three numbers to a reading: which pattern this is and which pieces of
 * the treatment are worth moving.
 *
 * Where each rule comes from:
 *  - The four boxes (Ea and Ees against 2 mmHg/mL, their ratio against 1): the
 *    BEAT matrix as printed in Pinsky & Guarracino, Intensive Care Med Exp 2023,
 *    Fig. 4, and in Balan 2026, Fig. 1G. It is an expert proposal: no derivation
 *    of the 2 mmHg/mL cut has been published.
 *  - Both elastances low with the ratio above 1, the commonest septic pattern,
 *    which that matrix leaves without a box: Guinot 2022, Table 3.
 *  - 1.36 as the limit of uncoupling: Guarracino 2014 (the mean plus one SD of
 *    invasive values in healthy adults).
 *  - What each drug class is for, and when: Surviving Sepsis Campaign 2026 and
 *    ESC 2021. Where the matrix and a guideline disagree (beta-blockers in
 *    septic shock), the guideline wins and the text says so.
 *
 * The phenotype names are this app's own: the literature has no standard ones.
 * This is a physiological reading, not a protocol. It gives directions, never
 * doses, and it never overrides what the clinician sees at the bedside.
 */

import type { EvidenceId } from './evidence.ts'
import { meanArterialPressure, type VacResult } from './vac.ts'

/** Cut printed in the treatment matrix for both elastances, mmHg/mL. */
export const PIVOT_EA = 2
export const PIVOT_EES = 2
/** Ea/Ees where stroke work is maximal: the target in the critically ill. */
export const RATIO_TARGET = 1
/** Ea/Ees where mechanical efficiency is maximal in the analytical model. */
export const RATIO_EFFICIENT = 0.5
/** Above this the ventricle and the arterial tree are called uncoupled. */
export const RATIO_UNCOUPLED = 1.36
/** Initial mean arterial pressure target in septic shock (SSC 2026; 60 to 65 from age 65). */
export const MAP_TARGET = 65
/** Systolic pressure above which an intravenous vasodilator may be considered (ESC 2021). */
export const SBP_FOR_VASODILATOR = 110
/** Heart rate from which rate control was studied in septic shock (Morelli 2013, STRESS-L, Landi-SEP). */
export const HR_TACHY = 95

/** Invasive values in healthy adults at rest (Chen 1998, as quoted by Chantler 2008). */
export const REFERENCE = {
  ea: { mean: 2.2, sd: 0.8 },
  ees: { mean: 2.3, sd: 1.0 },
  ratio: { mean: 1.0, sd: 0.36 },
} as const

export type PhenotypeId = 'coupled' | 'vasoplegia' | 'mixed' | 'pump' | 'afterload'

export type CouplingState = 'coupled' | 'borderline' | 'uncoupled'

export type LeverId = 'vasopressor' | 'inotrope' | 'vasodilator' | 'rate' | 'fluids'

export type Move = 'up' | 'down' | 'hold' | 'consider' | 'avoid' | 'assess' | 'none'

export interface Lever {
  id: LeverId
  name: string
  move: Move
  /** The move in words: "Subir", "Bajar con cuidado", "Sin cambio". */
  verb: string
  why: string
  /** One of the pieces this reading asks to act on. */
  primary: boolean
  refs: EvidenceId[]
}

export interface ReadingContext {
  sbp: number
  dbp: number
  hr: number | null
  vasopressor: boolean
  inotrope: boolean
  vasodilator: boolean
  betaBlocker: boolean
  hypoperfusion: boolean
}

export interface Reading {
  phenotype: PhenotypeId
  coupling: CouplingState
  /** Hypotension (MAP < 65) or reported hypoperfusion: the matrix applies in full. */
  shock: boolean
  hypotensive: boolean
  map: number
  title: string
  /** One or two sentences: what the numbers describe. */
  summary: string
  /** The same, as Tex would say it to a colleague in a hurry. */
  plain: string
  levers: Lever[]
  refs: EvidenceId[]
}

export const LEVER_NAMES: Record<LeverId, string> = {
  vasopressor: 'Vasopresor',
  inotrope: 'Inotrópico',
  vasodilator: 'Vasodilatador',
  rate: 'Frecuencia cardíaca',
  fluids: 'Fluidos',
}

export const PHENOTYPE_NAMES: Record<PhenotypeId, string> = {
  coupled: 'Acoplado',
  vasoplegia: 'Vasoplejía',
  mixed: 'Mixto',
  pump: 'Falla de bomba',
  afterload: 'Exceso de poscarga',
}

export function couplingState(ratio: number): CouplingState {
  if (ratio > RATIO_UNCOUPLED) return 'uncoupled'
  if (ratio > RATIO_TARGET) return 'borderline'
  return 'coupled'
}

export const COUPLING_LABEL: Record<CouplingState, string> = {
  coupled: 'Acoplado',
  borderline: 'En el límite',
  uncoupled: 'Desacoplado',
}

/**
 * The pattern drawn by the two elastances against the cut of 2 mmHg/mL.
 *
 * The matrix was drawn for patients with cardiovascular insufficiency, so shock
 * is an input. In shock every box applies. Outside shock the absolute cut is not
 * read on its own: with this method healthy adults sit under it (Lam 2007,
 * Chirinos 2009, Holm 2023), so the only finding left is uncoupling, a ratio
 * above 1.36.
 */
export function classify(ea: number, ees: number, shock: boolean): PhenotypeId {
  const eaLow = ea < PIVOT_EA
  const eesLow = ees < PIVOT_EES
  const uncoupled = ea / ees > RATIO_UNCOUPLED
  if (!shock && !uncoupled) return 'coupled'
  if (eaLow && eesLow) return 'mixed'
  // Ea at or over the cut with Ees under it: the ratio is above 1 by construction.
  if (eesLow) return 'pump'
  // Ea under the cut with Ees at or over it: only reached in shock, the ratio is below 1.
  if (eaLow) return 'vasoplegia'
  return uncoupled ? 'afterload' : 'coupled'
}

const lever = (
  id: LeverId,
  move: Move,
  verb: string,
  why: string,
  refs: EvidenceId[],
  primary: boolean = move === 'up' || move === 'down' || move === 'consider',
): Lever => ({ id, name: LEVER_NAMES[id], move, verb, why, primary, refs })

const NO_CHANGE = 'Sin cambio'

/**
 * Heart rate. The coupling framework proposes rate control when tachycardia
 * persists with a preserved Ees (Pinsky 2023; Balan 2026). The 2026 sepsis
 * guideline suggests against beta-blockers as a treatment for septic shock, so
 * the lever is never raised in shock or while a vasopressor is running.
 */
function rateLever(p: PhenotypeId, c: ReadingContext, eesLow: boolean, shock: boolean): Lever {
  const tachy = c.hr !== null && c.hr >= HR_TACHY
  if (c.betaBlocker && shock) {
    return lever(
      'rate',
      'assess',
      'Revisar',
      'Hay un β-bloqueante en curso y el paciente está en shock. La guía de sepsis 2026 sugiere no usarlos como tratamiento del shock séptico; no se pronuncia sobre el β-bloqueante crónico. Revisá si conviene sostenerlo.',
      ['ssc2026', 'stressL2023'],
    )
  }
  if (c.hr === null) {
    return lever(
      'rate',
      'none',
      'Sin dato',
      'Sumá la frecuencia cardíaca: la Ea sube con la frecuencia, y hace falta para comparar esta medición con la siguiente.',
      ['guarracino2026'],
    )
  }
  if (!tachy) {
    return lever('rate', 'none', NO_CHANGE, `FC ${c.hr}/min: sin taquicardia sostenida.`, ['guarracino2026'])
  }
  if (shock) {
    return eesLow
      ? lever(
          'rate',
          'avoid',
          'No frenar',
          `FC ${c.hr}/min con Ees bajo el corte: la taquicardia puede estar sosteniendo el gasto. La guía de sepsis 2026 sugiere no usar β-bloqueantes como tratamiento del shock séptico.`,
          ['ssc2026', 'stressL2023'],
        )
      : lever(
          'rate',
          'avoid',
          'No de rutina',
          `FC ${c.hr}/min en shock: buscá primero la causa (hipovolemia, dolor, fiebre). El marco de acoplamiento propone control de frecuencia cuando la taquicardia persiste con Ees conservada; la guía de sepsis 2026 sugiere no usar β-bloqueantes como tratamiento del shock séptico: un ensayo se detuvo por posible daño y otro no mostró beneficio.`,
          ['ssc2026', 'stressL2023', 'landiSep2024', 'balan2026'],
        )
  }
  if (p === 'coupled') {
    return lever('rate', 'none', NO_CHANGE, `FC ${c.hr}/min sin desacople: buscá la causa de la taquicardia.`, [
      'guarracino2026',
    ])
  }
  if (eesLow) {
    return lever(
      'rate',
      'avoid',
      'No frenar',
      `FC ${c.hr}/min con Ees bajo el corte y desacople: la taquicardia puede estar compensando un volumen sistólico bajo. El control de frecuencia se propuso solo con Ees conservada.`,
      ['pinsky2023'],
    )
  }
  if (c.vasopressor) {
    return lever(
      'rate',
      'avoid',
      'Todavía no',
      `FC ${c.hr}/min con vasopresor en curso: primero bajá el vasopresor, que es lo que sube la Ea.`,
      ['guarracino2019', 'pinsky2023'],
    )
  }
  return lever(
    'rate',
    'consider',
    'Considerar control',
    `FC ${c.hr}/min con Ees conservada y Ea alta, sin shock: bajar la frecuencia reduce la Ea. Es una propuesta de expertos, sin ensayo que elija pacientes por acople; buscá primero la causa de la taquicardia.`,
    ['pinsky2023', 'guinot2022', 'morelli2016'],
  )
}

/**
 * Inotrope when the Ees is under the cut. The matrix puts it in both low-Ees
 * boxes; the guidelines reserve it for hypoperfusion that persists with adequate
 * volume and pressure, added to the vasopressor and not instead of it.
 */
function inotropeForLowEes(c: ReadingContext, shock: boolean, box: 'mixed' | 'pump'): Lever {
  if (!shock) {
    return c.inotrope
      ? lever(
          'inotrope',
          'hold',
          'Mantener',
          'Ees bajo el corte con inotrópico en curso y sin hipoperfusión: sostené y volvé a medir antes de descender.',
          ['guarracino2026'],
        )
      : lever(
          'inotrope',
          'avoid',
          'No de rutina',
          'Ees bajo el corte, pero sin hipotensión ni hipoperfusión: las guías no recomiendan inotrópicos de rutina. Seguí la perfusión y la tendencia.',
          ['esc2021', 'ssc2026'],
        )
  }
  if (!c.hypoperfusion) {
    return c.inotrope
      ? lever(
          'inotrope',
          'hold',
          'Mantener',
          'Ees bajo el corte con inotrópico en curso. Revisá la perfusión antes de cambiarlo.',
          ['ssc2026'],
        )
      : lever(
          'inotrope',
          'assess',
          'Según perfusión',
          'Ees bajo el corte. Las guías reservan el inotrópico para la hipoperfusión que persiste con volumen y presión adecuados: revisá lactato, relleno capilar y diuresis, y marcá Hipoperfusión si la hay.',
          ['ssc2026', 'esc2021'],
          true,
        )
  }
  const why =
    box === 'pump'
      ? 'Ees bajo el corte con Ea alta e hipoperfusión: es el casillero del inodilatador, que sube la Ees y baja la Ea. Puede bajar la presión: vigilala. En shock séptico la guía sugiere dobutamina sumada a noradrenalina y sugiere no usar levosimendán.'
      : 'Ees bajo el corte con hipoperfusión: si persiste con volumen y presión adecuados, sumá un inotrópico al vasopresor, no en su lugar. En shock séptico la guía sugiere dobutamina sumada a noradrenalina, o adrenalina sola.'
  return c.inotrope
    ? lever('inotrope', 'up', 'Optimizar', why, ['pinsky2023', 'ssc2026'])
    : lever('inotrope', 'consider', box === 'pump' ? 'Considerar' : 'Considerar sumar', why, ['pinsky2023', 'ssc2026'])
}

function leversFor(
  p: PhenotypeId,
  c: ReadingContext,
  r: { ea: number; ees: number; ratio: number },
  hypotensive: boolean,
  shock: boolean,
): Lever[] {
  const eesLow = r.ees < PIVOT_EES
  const roomForVasodilator = c.sbp > SBP_FOR_VASODILATOR && !hypotensive && !c.hypoperfusion
  const rate = rateLever(p, c, eesLow, shock)
  const sbp = Math.round(c.sbp)

  switch (p) {
    case 'vasoplegia':
      return [
        hypotensive
          ? lever(
              'vasopressor',
              'up',
              c.vasopressor ? 'Subir' : 'Iniciar',
              c.vasopressor
                ? 'Ea bajo el corte con Ees conservada: falta tono arterial, no bomba. Objetivo inicial de PAM: 65 mmHg (60 a 65 en mayores de 65 años). Si la noradrenalina sigue escalando, sumar vasopresina antes que seguir subiéndola.'
                : 'Ea bajo el corte con Ees conservada: falta tono arterial, no bomba. Noradrenalina de primera línea, con un objetivo inicial de PAM de 65 mmHg (60 a 65 en mayores de 65 años).',
              ['pinsky2023', 'ssc2026'],
            )
          : lever(
              'vasopressor',
              c.vasopressor ? 'hold' : 'none',
              c.vasopressor ? 'Sostener PAM' : NO_CHANGE,
              'La PAM ya está en el objetivo inicial de 65 mmHg: la guía no respalda buscar objetivos más altos. La hipoperfusión pide otra explicación.',
              ['ssc2026'],
            ),
        c.inotrope
          ? lever('inotrope', 'assess', 'Revisar', 'La Ees está sobre el corte: revisá si el inotrópico sigue haciendo falta.', [
              'pinsky2023',
            ])
          : lever('inotrope', 'none', NO_CHANGE, 'La Ees está sobre el corte: no hay déficit contráctil que tratar.', [
              'pinsky2023',
            ]),
        c.vasodilator
          ? lever('vasodilator', 'down', 'Bajar', 'Hay un vasodilatador en curso y la Ea ya está bajo el corte: suma vasoplejía.', [
              'pinsky2023',
            ])
          : lever('vasodilator', 'avoid', 'Evitar', 'La Ea ya está bajo el corte.', ['pinsky2023']),
        rate,
        lever(
          'fluids',
          'assess',
          'Prueba dinámica',
          'El acople no dice si responde a volumen. Antes de seguir escalando el vasopresor, probalo con elevación pasiva de piernas o un minibolo, mirando el VTI.',
          ['ssc2026', 'zhou2026'],
        ),
      ]

    case 'mixed':
      if (!shock) {
        return [
          lever(
            'vasopressor',
            c.vasopressor ? 'hold' : 'none',
            c.vasopressor ? 'Mínima necesaria' : NO_CHANGE,
            c.vasopressor
              ? 'La presión se sostiene con el soporte actual. Cada aumento suma poscarga a una Ees bajo el corte: mantené la dosis mínima que sostenga la PAM objetivo.'
              : 'Sin hipotensión no hay presión que restaurar.',
            ['guarracino2019', 'ssc2026'],
          ),
          inotropeForLowEes(c, shock, 'mixed'),
          lever(
            'vasodilator',
            c.vasodilator ? 'assess' : 'none',
            c.vasodilator ? 'Revisar' : NO_CHANGE,
            'La Ea está bajo el corte: la matriz no propone descargar. El desacople viene de la Ees.',
            ['pinsky2023'],
          ),
          rate,
          lever('fluids', 'none', NO_CHANGE, 'Sin shock, el acople no pide volumen.', ['ssc2026']),
        ]
      }
      return [
        hypotensive
          ? lever(
              'vasopressor',
              'up',
              c.vasopressor ? 'Subir, y no solo' : 'Iniciar, y no solo',
              'Falta presión y la Ea está bajo el corte: noradrenalina de primera línea hasta una PAM de 65 mmHg. Con la Ees también baja, escalarla sola suma poscarga a una bomba débil: volvé a medir el flujo después de cada cambio.',
              ['ssc2026', 'guinot2022', 'balan2026'],
            )
          : lever(
              'vasopressor',
              c.vasopressor ? 'hold' : 'none',
              c.vasopressor ? 'Mínima necesaria' : NO_CHANGE,
              'La PAM ya está en objetivo. Con Ees bajo el corte, cada aumento del vasopresor suma poscarga a una bomba débil.',
              ['ssc2026', 'guarracino2019'],
            ),
        inotropeForLowEes(c, shock, 'mixed'),
        c.vasodilator
          ? lever('vasodilator', 'down', 'Bajar', 'Hay un vasodilatador en curso y la Ea ya está bajo el corte.', ['pinsky2023'])
          : lever('vasodilator', 'avoid', 'Evitar', 'La Ea ya está bajo el corte.', ['pinsky2023']),
        rate,
        lever(
          'fluids',
          'assess',
          'Prueba dinámica',
          'El acople no dice si responde a volumen. Probalo antes de dar líquido: en quien no responde, el volumen sube la Ea y el cociente.',
          ['ssc2026', 'zhou2026', 'huette2020'],
        ),
      ]

    case 'pump':
      return [
        hypotensive
          ? c.vasopressor
            ? lever(
                'vasopressor',
                'hold',
                'No escalar solo',
                'Cada aumento suma poscarga a una Ees bajo el corte. Mantené la dosis mínima que sostenga la presión y apoyá la contractilidad.',
                ['esc2021', 'guarracino2019'],
              )
            : lever(
                'vasopressor',
                'consider',
                'Solo lo necesario',
                'Para sostener la presión de perfusión mientras se trata la causa: noradrenalina de elección en el shock cardiogénico. Sola sube la Ea y empeora el desacople.',
                ['esc2021', 'pinsky2023'],
                false,
              )
          : c.vasopressor
            ? lever(
                'vasopressor',
                'down',
                'Bajar con cuidado',
                'La Ea supera a la Ees. Si la presión lo tolera, descender el vasopresor baja la Ea y facilita la eyección: volvé a medir después.',
                ['guarracino2019', 'balan2026'],
              )
            : lever('vasopressor', 'avoid', 'Evitar', 'Sumar poscarga a una Ees bajo el corte empeora el desacople.', [
                'pinsky2023',
              ]),
        inotropeForLowEes(c, shock, 'pump'),
        roomForVasodilator
          ? lever(
              'vasodilator',
              'consider',
              'Considerar',
              `PAS ${sbp} mmHg y sin hipoperfusión: bajar la Ea facilita la eyección de un ventrículo con Ees baja.`,
              ['esc2021', 'mongeGarcia2020'],
            )
          : lever(
              'vasodilator',
              'avoid',
              hypotensive ? 'Evitar' : 'Todavía no',
              'Bajaría la Ea, pero las guías lo reservan para una PAS mayor de 110 mmHg sin hipoperfusión.',
              ['esc2021'],
            ),
        rate,
        lever(
          'fluids',
          'assess',
          'Sin cargas empíricas',
          'Con Ees bajo el corte, probá la respuesta antes de dar volumen y buscá congestión: en quien no responde, el volumen sube la Ea y el cociente.',
          ['ssc2026', 'zhou2026', 'huette2020'],
        ),
      ]

    case 'afterload':
      return [
        c.vasopressor
          ? hypotensive
            ? lever(
                'vasopressor',
                'hold',
                'No escalar',
                'La Ea ya es alta: subir el vasopresor sube la presión a costa del flujo. Buscá precarga antes de escalar.',
                ['guinot2022', 'guarracino2019'],
              )
            : lever(
                'vasopressor',
                'down',
                'Bajar',
                'La Ea supera a una Ees conservada y la presión está en objetivo: lo que sobra es vasopresor. Descendelo y volvé a medir.',
                ['guarracino2019', 'balan2026'],
              )
          : hypotensive
            ? lever(
                'vasopressor',
                'consider',
                'Solo como puente',
                'La Ea ya es alta: un vasopresor sostiene la presión mientras corregís la causa, pero no la corrige.',
                ['guinot2022'],
                false,
              )
            : lever('vasopressor', 'avoid', 'Evitar', 'La Ea ya es alta.', ['pinsky2023']),
        c.inotrope
          ? lever('inotrope', 'assess', 'Revisar', 'La Ees está sobre el corte: el inotrópico no es lo que falta.', ['pinsky2023'])
          : lever('inotrope', 'none', NO_CHANGE, 'La Ees está sobre el corte: bajar la poscarga rinde más que sumar un inodilatador.', [
              'balan2026',
            ]),
        roomForVasodilator
          ? lever(
              'vasodilator',
              'consider',
              'Considerar',
              `PAS ${sbp} mmHg y sin hipoperfusión: bajar la Ea de forma directa reacopla.`,
              ['pinsky2023', 'esc2021'],
            )
          : lever(
              'vasodilator',
              'avoid',
              hypotensive ? 'Evitar' : 'Todavía no',
              'Bajaría la Ea, pero las guías lo reservan para una PAS mayor de 110 mmHg sin hipoperfusión.',
              ['esc2021'],
            ),
        rate,
        shock
          ? lever(
              'fluids',
              'assess',
              'Probar respuesta',
              'Ea alta con Ees conservada y shock es el patrón de la precarga insuficiente (hipovolemia, hemorragia). Probá la respuesta a volumen: en quien responde, sube el volumen sistólico y bajan la Ea y el cociente.',
              ['guinot2022', 'huette2020', 'ssc2026'],
              true,
            )
          : lever(
              'fluids',
              'assess',
              'Evaluar respuesta',
              'Si responde a precarga, el volumen sube el volumen sistólico y baja la Ea. Confirmalo con una prueba dinámica.',
              ['guinot2022', 'huette2020'],
            ),
      ]

    case 'coupled':
      if (shock) {
        return [
          hypotensive
            ? lever(
                'vasopressor',
                c.vasopressor ? 'hold' : 'consider',
                c.vasopressor ? 'Sostener presión' : 'Solo como puente',
                'La Ea no está bajo el corte: un vasopresor sostiene la presión, pero no corrige la causa. Buscala.',
                ['pinsky2023', 'ssc2026'],
                false,
              )
            : lever(
                'vasopressor',
                c.vasopressor ? 'hold' : 'none',
                c.vasopressor ? 'Mantener' : NO_CHANGE,
                'La Ea no está bajo el corte y la PAM está en objetivo: el vasopresor no es lo que falta.',
                ['pinsky2023', 'ssc2026'],
              ),
          lever(
            'inotrope',
            c.inotrope ? 'hold' : 'none',
            c.inotrope ? 'Mantener' : NO_CHANGE,
            'La Ees está sobre el corte.',
            ['pinsky2023'],
          ),
          lever('vasodilator', 'avoid', 'Evitar', 'Con hipotensión o hipoperfusión no hay margen.', ['esc2021']),
          rate,
          lever(
            'fluids',
            'assess',
            'Evaluar precarga',
            'El ventrículo y las arterias están acoplados y aun así hay shock: descartá precarga insuficiente con una prueba dinámica.',
            ['ssc2026', 'guinot2022'],
            true,
          ),
        ]
      }
      return [
        lever(
          'vasopressor',
          c.vasopressor ? 'hold' : 'none',
          c.vasopressor ? 'Mantener' : NO_CHANGE,
          c.vasopressor
            ? 'Acoplado con el soporte actual. Si la presión lo permite, probá descender y volvé a medir.'
            : 'El acople no pide vasopresor.',
          ['guarracino2019'],
        ),
        lever(
          'inotrope',
          c.inotrope ? 'hold' : 'none',
          c.inotrope ? 'Mantener' : NO_CHANGE,
          c.inotrope ? 'Acoplado con el soporte actual. Volvé a medir antes de descender.' : 'El acople no pide inotrópico.',
          ['pinsky2023'],
        ),
        lever(
          'vasodilator',
          c.vasodilator ? 'hold' : 'none',
          c.vasodilator ? 'Mantener' : NO_CHANGE,
          c.vasodilator ? 'Acoplado con el soporte actual.' : 'El acople no pide vasodilatador.',
          ['pinsky2023'],
        ),
        rate,
        lever('fluids', 'none', NO_CHANGE, 'El acople no pide volumen.', ['ssc2026']),
      ]
  }
}

function describe(
  p: PhenotypeId,
  c: ReadingContext,
  r: { ea: number; ees: number; ratio: number },
  hypotensive: boolean,
  shock: boolean,
): Pick<Reading, 'title' | 'summary' | 'plain'> {
  const uncoupled = r.ratio > RATIO_UNCOUPLED
  const eesLow = r.ees < PIVOT_EES
  switch (p) {
    case 'vasoplegia':
      return {
        title: 'Vasoplejía con contractilidad conservada',
        summary:
          'Ea bajo el corte de 2 con Ees conservada, en un paciente en shock: el ventrículo eyecta contra muy poca carga. La FEVI puede verse normal o alta.',
        plain: hypotensive
          ? 'El motor anda bien; lo que falta es carga: las arterias están demasiado abiertas. La pieza es el vasopresor, no el inotrópico.'
          : 'El motor anda bien y la carga es baja, pero la presión ya está en objetivo: no la subas más y buscá por qué sigue mal perfundido.',
      }
    case 'mixed':
      if (!shock) {
        return {
          title: 'Contractilidad baja y desacople, sin shock',
          summary:
            'Ea y Ees bajo el corte de 2, con la Ees más caída: la carga supera al ventrículo. Sin hipotensión ni hipoperfusión informada, el sistema está compensado.',
          plain:
            'Motor flojo para la carga que tiene, pero la presión y la perfusión aguantan. No le sumes carga; seguí la tendencia más que el número.',
        }
      }
      return uncoupled
        ? {
            title: 'Disfunción contráctil con tono arterial bajo',
            summary:
              'Ea y Ees bajo el corte de 2, con la Ees más caída: desacoplado. Es el perfil más descripto en el shock séptico, y la matriz original no le da casillero.',
            plain:
              'Motor flojo y carga floja, y aun así la carga le gana. Presión con vasopresor y, si la perfusión no mejora, inotrópico sumado: nunca uno en lugar del otro.',
          }
        : {
            title: 'Vasoplejía con disfunción contráctil',
            summary:
              'Ea y Ees bajo el corte de 2 a la vez. El cociente parece casi normal porque cayeron las dos: acá mandan los valores absolutos.',
            plain:
              'Ojo con el cociente: se ve bien porque cayeron los dos. Motor flojo y carga floja: vasopresor para la presión y, si la perfusión no mejora, inotrópico sumado. Solo vasopresor no alcanza.',
          }
    case 'pump':
      if (uncoupled) {
        return {
          title: 'Falla de bomba con poscarga predominante',
          summary:
            'Ees bajo el corte frente a una Ea sobre el corte: la carga arterial supera lo que el ventrículo puede vencer.',
          plain: !shock
            ? 'La carga le gana al motor, aunque la presión y la perfusión aguantan. No le sumes carga; si la presión lo permite, bajarla es lo que más ayuda.'
            : c.vasopressor
              ? 'La carga le gana al motor. Subir el vasopresor lo empeora: la pieza es la contractilidad, y bajar el vasopresor en cuanto la presión lo permita.'
              : 'La carga le gana al motor. La pieza es la contractilidad; un vasopresor sin apoyo a la bomba lo empeora.',
        }
      }
      return {
        title: 'Contractilidad reducida, en el límite del acople',
        summary:
          'Ees bajo el corte de 2 con Ea sobre el corte, en un paciente en shock. El cociente pasó de 1 sin llegar a 1.36: la poscarga empieza a predominar.',
        plain:
          'El motor está justo para la carga que tiene, y hay shock. Sostené la presión con lo mínimo, no le sumes carga de más y mirá la perfusión antes de pensar en un inotrópico.',
      }
    case 'afterload':
      return {
        title: 'Exceso de poscarga con contractilidad conservada',
        summary: 'Ea alta frente a una Ees conservada: la bomba funciona, pero trabaja contra una carga arterial excesiva.',
        plain: shock
          ? c.vasopressor
            ? 'El motor está bien y la carga es muy alta, pero sigue en shock: no subas el vasopresor, probá si responde a volumen.'
            : 'El motor está bien y la carga es muy alta, y aun así hay shock: pensá en precarga insuficiente y probá si responde a volumen.'
          : c.vasopressor
            ? 'El motor está bien; la carga es excesiva. Con vasopresor en curso, lo que sobra es vasopresor: bajalo y volvé a medir.'
            : 'El motor está bien; la carga es excesiva. La pieza es bajar la poscarga, no sumar inotrópico.',
      }
    case 'coupled':
      if (shock) {
        return {
          title: hypotensive ? 'Acoplado, pero con hipotensión' : 'Acoplado, pero con hipoperfusión',
          summary:
            'Ni una Ea bajo el corte ni una Ees bajo el corte explican el cuadro. Con ventrículo y arterias en equilibrio, pensá en precarga insuficiente, obstrucción o falla del ventrículo derecho.',
          plain:
            'Motor y carga están parejos, así que el problema no es de acople. Buscá por otro lado: precarga, obstrucción, ventrículo derecho.',
        }
      }
      // Outside shock: the ratio is at or under 1.36 whatever the two elastances are.
      {
        const lowNote = eesLow
          ? ' La Ees está bajo el corte de 2 mmHg/mL: con este método es lo habitual, en adultos sanos ronda 1.5 a 2.'
          : ''
        const lowPlain = eesLow ? ' La Ees está bajo el corte, pero sin shock eso es lo esperable con este método.' : ''
        return r.ratio > RATIO_TARGET
          ? {
              title: 'Acoplado, en el límite alto',
              summary: `La Ea supera apenas a la Ees, sin pasar de 1.36: dentro de lo que se ve en adultos sanos. Sin hipotensión ni hipoperfusión informada.${lowNote}`,
              plain: `Motor y carga están parejos, con la carga apenas arriba.${lowPlain} No hay nada que mover; seguí la tendencia.`,
            }
          : {
              title: 'Acoplado',
              summary: `La Ea no supera a la Ees. Sin hipotensión ni hipoperfusión informada.${lowNote}`,
              plain: `Motor y carga trabajan parejos.${lowPlain} Por acople no hay nada que mover.`,
            }
      }
  }
}

const REFS: Record<PhenotypeId, EvidenceId[]> = {
  vasoplegia: ['pinsky2023', 'balan2026', 'ssc2026'],
  mixed: ['pinsky2023', 'guinot2022', 'guarracino2014', 'ssc2026'],
  pump: ['pinsky2023', 'balan2026', 'esc2021'],
  afterload: ['pinsky2023', 'guinot2022', 'balan2026'],
  coupled: ['guarracino2014', 'chantler2008', 'lam2007', 'holm2023'],
}

export function read(result: Pick<VacResult, 'ea' | 'ees' | 'vac'>, context: ReadingContext): Reading {
  const map = meanArterialPressure(context.sbp, context.dbp)
  const hypotensive = map < MAP_TARGET
  const shock = hypotensive || context.hypoperfusion
  const r = { ea: result.ea, ees: result.ees, ratio: result.vac }
  const phenotype = classify(r.ea, r.ees, shock)
  return {
    phenotype,
    coupling: couplingState(r.ratio),
    shock,
    hypotensive,
    map,
    ...describe(phenotype, context, r, hypotensive, shock),
    levers: leversFor(phenotype, context, r, hypotensive, shock),
    refs: REFS[phenotype],
  }
}

/** How a stored phenotype id is printed in lists and on the chart. */
export const phenotypeName = (id: string): string => PHENOTYPE_NAMES[id as PhenotypeId] ?? id
