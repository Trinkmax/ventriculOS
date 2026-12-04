/**
 * "What if": the pressure-volume framework run forwards.
 *
 * In the Sunagawa model the ventricle is a line of slope Ees from V0 and the
 * arterial tree a line of slope Ea from the end-diastolic volume; where they
 * cross is the end of systole. Change a slope or the filling and the crossing
 * moves, and with it stroke volume and pressure:
 *
 *   SV  = (EDV − V0) / (1 + Ea/Ees)
 *   ESP = Ea × SV
 *
 * (Sunagawa 1983; restated in Balan 2026, section 2.) It is a teaching model:
 * it holds V0 fixed, moves one parameter at a time and knows nothing about
 * reflexes, heart rate or the diastolic curve. It shows the direction of a
 * change, not what this patient will do.
 */

import { ESP_FACTOR, type VacResult } from './vac.ts'

export interface Scenario {
  /** Multiplier applied to arterial elastance (1 = unchanged). */
  eaFactor: number
  /** Multiplier applied to end-systolic elastance. */
  eesFactor: number
  /** Multiplier applied to end-diastolic volume. */
  edvFactor: number
}

export const NO_CHANGE: Scenario = { eaFactor: 1, eesFactor: 1, edvFactor: 1 }

export interface Projection {
  ea: number
  ees: number
  vac: number
  edv: number
  esv: number
  v0: number
  sv: number
  esp: number
  /** Systolic pressure implied by ESP = 0.9 × SBP. */
  sbp: number
  ef: number
  sw: number
  efficiency: number
}

export type Baseline = Pick<VacResult, 'ea' | 'ees' | 'edv' | 'v0'>

export function project(base: Baseline, s: Scenario): Projection | null {
  const ea = base.ea * s.eaFactor
  const ees = base.ees * s.eesFactor
  const edv = base.edv * s.edvFactor
  if (!(ea > 0) || !(ees > 0) || !(edv > base.v0)) return null
  const vac = ea / ees
  const sv = (edv - base.v0) / (1 + vac)
  const esp = ea * sv
  return {
    ea,
    ees,
    vac,
    edv,
    esv: edv - sv,
    v0: base.v0,
    sv,
    esp,
    sbp: esp / ESP_FACTOR,
    ef: sv / edv,
    sw: esp * sv,
    efficiency: 1 / (1 + vac / 2),
  }
}

export interface Preset {
  id: string
  label: string
  /** What the preset stands for, in physiology rather than in drug names. */
  note: string
  scenario: Scenario
}

/** Starting points for the sliders. The sizes are round illustrations, not expected drug effects. */
export const PRESETS: readonly Preset[] = [
  { id: 'ea_up', label: 'Más poscarga', note: 'Ea +25%, como al subir un vasopresor.', scenario: { eaFactor: 1.25, eesFactor: 1, edvFactor: 1 } },
  { id: 'ea_down', label: 'Menos poscarga', note: 'Ea −25%, como con un vasodilatador o al bajar el vasopresor.', scenario: { eaFactor: 0.75, eesFactor: 1, edvFactor: 1 } },
  { id: 'ees_up', label: 'Más contractilidad', note: 'Ees +25%, como con un inotrópico.', scenario: { eaFactor: 1, eesFactor: 1.25, edvFactor: 1 } },
  { id: 'inodilator', label: 'Inodilatador', note: 'Ees +25% y Ea −15% a la vez.', scenario: { eaFactor: 0.85, eesFactor: 1.25, edvFactor: 1 } },
  { id: 'preload', label: 'Más precarga', note: 'Volumen telediastólico +10%, como al responder a fluidos.', scenario: { eaFactor: 1, eesFactor: 1, edvFactor: 1.1 } },
]
