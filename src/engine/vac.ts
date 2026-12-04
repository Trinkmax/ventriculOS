/**
 * Left ventriculo-arterial coupling, non-invasive single-beat method.
 *
 * Every equation here is printed in Balan C, et al. "Why and How to Measure Left
 * Ventriculo-Arterial Coupling in Rapidly Altered Hemodynamic States", Hearts
 * 2026;7:10 (doi:10.3390/hearts7010010), Figure 1A and 1F, which restates:
 *   - Ees single-beat: Chen CH, et al. J Am Coll Cardiol 2001;38:2028-34.
 *   - Ea = Pes/SV with Pes ~ 0.9 x systolic pressure: Kelly RP, et al.
 *     Circulation 1992;86:513-21.
 *   - Pressure-volume framework: Sunagawa K, et al. Ann Biomed Eng 1984;12:163-89.
 *
 * How far this was checked against the literature:
 *   - The Ees equation and the 0.9 factor are in the abstract of Chen 2001.
 *   - The ENd(est) regression and the eight polynomial coefficients agree in
 *     three independent reproductions: Guarracino 2014 (Crit Care 18:R80), the
 *     ESC consensus of 2019 with its 2022 corrigendum (Eur J Heart Fail 21:402),
 *     and the developer site of the iElastance calculator. The full text of
 *     Chen 2001 could not be read, so the coefficients were not compared with
 *     the original print.
 *   - Both times are counted from the ECG R wave, and the total ejection time
 *     includes the pre-ejection time (TET = PET + LVET).
 *   - Only Pes = 0.9 x systolic pressure belongs to this method. Other estimates
 *     of end-systolic pressure were not validated with Chen's equation.
 *
 * The three worked cases of Balan 2026 (Figure 2) and the worked example of the
 * iElastance site are the regression tests in vac.test.ts. This module is pure:
 * no I/O, no rounding, no UI wording.
 */

export const ENGINE_VERSION = 'single-beat-chen2001/1'

/** End-systolic pressure as a fraction of systolic pressure (Kelly 1992). */
export const ESP_FACTOR = 0.9

/**
 * Group-averaged normalised elastance at ejection onset, as a 7th-order
 * polynomial of tNd (Chen 2001). Index = power of tNd.
 */
export const END_AVG_COEFFS = [
  0.35695, -7.2266, 74.249, -307.39, 684.54, -856.92, 571.95, -159.1,
] as const

export interface VacInputs {
  /** Systolic arterial pressure, mmHg. */
  sbp: number
  /** Diastolic arterial pressure, mmHg. */
  dbp: number
  /** Stroke volume, mL. */
  sv: number
  /** Left ventricular ejection fraction, percent (0-100). */
  ef: number
  /** Pre-ejection time: R wave to onset of aortic flow, ms. */
  pet: number
  /** Total ejection time: R wave to end of aortic flow, ms. Includes pet. */
  tet: number
  /** Heart rate, beats per minute. Optional: only adds cardiac output. */
  hr?: number | null
}

export interface VacResult {
  /** End-systolic pressure, mmHg (0.9 x SBP). */
  esp: number
  /** Mean arterial pressure estimated from cuff-style values, mmHg. */
  map: number
  /** Pulse pressure, mmHg. */
  pp: number
  /** tNd = pet / tet. */
  tNd: number
  /** ENd(avg), polynomial of tNd. */
  endAvg: number
  /** ENd(est). */
  endEst: number
  /** Arterial elastance, mmHg/mL. */
  ea: number
  /** End-systolic elastance, mmHg/mL. */
  ees: number
  /** Coupling ratio Ea/Ees, dimensionless. */
  vac: number
  /** End-diastolic volume, mL (SV / EF). */
  edv: number
  /** End-systolic volume, mL (EDV - SV). */
  esv: number
  /** Volume-axis intercept of the ESPVR, mL (ESV - ESP/Ees). May be negative. */
  v0: number
  /** Stroke work, mmHg.mL, rectangle approximation ESP x SV. */
  sw: number
  /** Potential energy, mmHg.mL: ESP x (ESV - V0) / 2. */
  pe: number
  /** Pressure-volume area, SW + PE. */
  pva: number
  /**
   * Work efficiency SW / PVA = 1 / (1 + VAC/2) (Asanoi 1989): the share of the
   * beat's mechanical energy that leaves as stroke work. It falls steadily as
   * the ratio rises; it is not the oxygen-cost efficiency that peaks near 0.5.
   */
  efficiency: number
  /** Cardiac output, L/min. Null without heart rate. */
  co: number | null
}

export type VacFailureCode =
  | 'incomplete'
  | 'non_positive'
  | 'dbp_ge_sbp'
  | 'pet_ge_tet'
  | 'ef_out_of_range'
  | 'end_est_non_positive'
  | 'ees_non_positive'

export type VacOutcome = { ok: true; result: VacResult } | { ok: false; code: VacFailureCode }

/** ENd(avg) from tNd, evaluated with Horner's scheme. */
export function endAvg(tNd: number): number {
  let acc = 0
  for (let i = END_AVG_COEFFS.length - 1; i >= 0; i--) {
    acc = acc * tNd + (END_AVG_COEFFS[i] as number)
  }
  return acc
}

/** ENd(est) from ejection fraction (as a fraction), the DBP/ESP ratio and ENd(avg). */
export function endEst(efFraction: number, dbp: number, esp: number, endAvgValue: number): number {
  return 0.0275 - 0.165 * efFraction + 0.3656 * (dbp / esp) + 0.515 * endAvgValue
}

/** Stroke volume from the LVOT: cross-section area x velocity-time integral. */
export function strokeVolumeFromLvot(diameterCm: number, vtiCm: number): number {
  const radius = diameterCm / 2
  return Math.PI * radius * radius * vtiCm
}

/** Mean arterial pressure from systolic and diastolic values. */
export function meanArterialPressure(sbp: number, dbp: number): number {
  return dbp + (sbp - dbp) / 3
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function computeVac(input: Partial<VacInputs>): VacOutcome {
  const { sbp, dbp, sv, ef, pet, tet, hr } = input
  if (!isNum(sbp) || !isNum(dbp) || !isNum(sv) || !isNum(ef) || !isNum(pet) || !isNum(tet)) {
    return { ok: false, code: 'incomplete' }
  }
  if (sbp <= 0 || dbp <= 0 || sv <= 0 || pet <= 0 || tet <= 0) return { ok: false, code: 'non_positive' }
  if (ef <= 0 || ef >= 100) return { ok: false, code: 'ef_out_of_range' }
  if (dbp >= sbp) return { ok: false, code: 'dbp_ge_sbp' }
  if (pet >= tet) return { ok: false, code: 'pet_ge_tet' }

  const efFraction = ef / 100
  const esp = ESP_FACTOR * sbp
  const tNd = pet / tet
  const endAvgValue = endAvg(tNd)
  const endEstValue = endEst(efFraction, dbp, esp, endAvgValue)
  if (!(endEstValue > 0)) return { ok: false, code: 'end_est_non_positive' }

  const ea = esp / sv
  const ees = (dbp - endEstValue * esp) / (endEstValue * sv)
  if (!(ees > 0) || !Number.isFinite(ees)) return { ok: false, code: 'ees_non_positive' }

  const vac = ea / ees
  const edv = sv / efFraction
  const esv = edv - sv
  const v0 = esv - esp / ees
  const sw = esp * sv
  const pe = (esp * (esv - v0)) / 2
  const pva = sw + pe

  return {
    ok: true,
    result: {
      esp,
      map: meanArterialPressure(sbp, dbp),
      pp: sbp - dbp,
      tNd,
      endAvg: endAvgValue,
      endEst: endEstValue,
      ea,
      ees,
      vac,
      edv,
      esv,
      v0,
      sw,
      pe,
      pva,
      efficiency: sw / pva,
      co: isNum(hr) && hr > 0 ? (sv * hr) / 1000 : null,
    },
  }
}

/**
 * The coupling ratio does not depend on stroke volume: SV cancels in Ea/Ees.
 * Exposed so the entry screen can show the ratio as soon as pressures, EF and
 * the two times are in, before the stroke volume is typed.
 */
export function couplingRatioWithoutSv(input: Omit<VacInputs, 'sv' | 'hr'>): number | null {
  const out = computeVac({ ...input, sv: 1 })
  return out.ok ? out.result.vac : null
}
