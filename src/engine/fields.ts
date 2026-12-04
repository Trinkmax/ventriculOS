/**
 * The values a clinician types, with the limits that keep a typo from becoming
 * a result.
 *
 * Two fences per field:
 *  - hard (min/max): outside it the value is refused. These are engineering
 *    limits, far wider than physiology, so no real patient is locked out.
 *  - usual (usualMin/usualMax): outside it the value is accepted and flagged
 *    "inusual" so the clinician re-reads the screen before trusting the result.
 *    They are deliberately generous and are not diagnostic thresholds.
 */

export type CoreField = 'sbp' | 'dbp' | 'sv' | 'ef' | 'pet' | 'tet'
export type ExtraField = 'hr' | 'lvotD' | 'vti'
export type FieldKey = CoreField | ExtraField

export const CORE_FIELDS: readonly CoreField[] = ['sbp', 'dbp', 'sv', 'ef', 'pet', 'tet']

export interface FieldSpec {
  key: FieldKey
  /** Abbreviation printed on the cell, as clinicians write it. */
  label: string
  name: string
  unit: string
  decimals: 0 | 1
  min: number
  max: number
  usualMin: number
  usualMax: number
  /** Where the number is read from. */
  source: 'monitor' | 'eco'
  /** One-line measuring tip, said by Tex while the field is active. */
  tip: string
}

export const FIELDS: Record<FieldKey, FieldSpec> = {
  sbp: {
    key: 'sbp',
    label: 'PAS',
    name: 'Presión arterial sistólica',
    unit: 'mmHg',
    decimals: 0,
    min: 30,
    max: 300,
    usualMin: 60,
    usualMax: 200,
    source: 'monitor',
    tip: 'Sistólica del momento del eco. Línea arterial o manguito, pero siempre la misma fuente en el mismo paciente: entre radial y central puede haber unos 10 mmHg.',
  },
  dbp: {
    key: 'dbp',
    label: 'PAD',
    name: 'Presión arterial diastólica',
    unit: 'mmHg',
    decimals: 0,
    min: 10,
    max: 200,
    usualMin: 25,
    usualMax: 120,
    source: 'monitor',
    tip: 'Diastólica de la misma toma que la sistólica. Pesa mucho en la Ees: leela con cuidado.',
  },
  sv: {
    key: 'sv',
    label: 'VS',
    name: 'Volumen sistólico',
    unit: 'mL',
    decimals: 1,
    min: 5,
    max: 250,
    usualMin: 20,
    usualMax: 130,
    source: 'eco',
    tip: 'Volumen sistólico por Doppler. Si tenés el diámetro del TSVI y el VTI, lo calculo yo.',
  },
  ef: {
    key: 'ef',
    label: 'FEVI',
    name: 'Fracción de eyección del VI',
    unit: '%',
    decimals: 0,
    min: 5,
    max: 90,
    usualMin: 10,
    usualMax: 80,
    source: 'eco',
    tip: 'Fracción de eyección por Simpson biplano. Si la ventana no da, estimación visual: 5 puntos de error mueven el cociente entre un 4 y un 8%.',
  },
  pet: {
    key: 'pet',
    label: 'PET',
    name: 'Tiempo de pre-eyección',
    unit: 'ms',
    decimals: 0,
    min: 10,
    max: 300,
    usualMin: 30,
    usualMax: 180,
    source: 'eco',
    tip: 'Pre-eyección: desde la onda R hasta que arranca el flujo en el Doppler del TSVI. Barrido a 100 mm/s o más: 5 ms de error mueven el cociente cerca de un 10%.',
  },
  tet: {
    key: 'tet',
    label: 'TET',
    name: 'Tiempo de eyección total',
    unit: 'ms',
    decimals: 0,
    min: 100,
    max: 700,
    usualMin: 220,
    usualMax: 520,
    source: 'eco',
    tip: 'Eyección total: desde la misma onda R hasta el final del flujo. Incluye la pre-eyección: no es el tiempo eyectivo solo.',
  },
  hr: {
    key: 'hr',
    label: 'FC',
    name: 'Frecuencia cardíaca',
    unit: '/min',
    decimals: 0,
    min: 20,
    max: 250,
    usualMin: 40,
    usualMax: 160,
    source: 'monitor',
    tip: 'Frecuencia del monitor. Con ella calculo el gasto cardíaco y aviso si cambió tanto que las mediciones dejan de ser comparables.',
  },
  lvotD: {
    key: 'lvotD',
    label: 'TSVI',
    name: 'Diámetro del tracto de salida',
    unit: 'cm',
    decimals: 1,
    min: 1,
    max: 3.5,
    usualMin: 1.6,
    usualMax: 2.6,
    source: 'eco',
    tip: 'Diámetro del TSVI en paraesternal eje largo con zoom, en mesosístole, de borde interno a borde interno. Va al cuadrado: es el dato que más error mete.',
  },
  vti: {
    key: 'vti',
    label: 'VTI',
    name: 'Integral velocidad-tiempo del TSVI',
    unit: 'cm',
    decimals: 1,
    min: 2,
    max: 50,
    usualMin: 8,
    usualMax: 30,
    source: 'eco',
    tip: 'VTI con Doppler pulsado en el TSVI, unos 5 mm por debajo de la válvula, desde apical de 5 cámaras. Promediá 3 latidos (5 o más si el ritmo es irregular).',
  },
}

export type FieldState =
  /** Nothing typed. */
  | 'empty'
  /** Typed, but still below the hard minimum: more digits may be coming. */
  | 'partial'
  /** Inside the usual range. */
  | 'ok'
  /** Accepted, outside the usual range. */
  | 'unusual'
  /** Outside the hard limits. */
  | 'invalid'

/** Reads what was typed. Accepts comma or point as the decimal mark. */
export function parseField(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (t === '' || t === '.') return null
  if (!/^\d*\.?\d*$/.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

export function fieldState(spec: FieldSpec, text: string): FieldState {
  const n = parseField(text)
  if (n === null) return 'empty'
  if (n > spec.max) return 'invalid'
  if (n < spec.min) return 'partial'
  if (n < spec.usualMin || n > spec.usualMax) return 'unusual'
  return 'ok'
}

/** A value the engine may use. */
export function fieldValue(spec: FieldSpec, text: string): number | null {
  const n = parseField(text)
  if (n === null || n < spec.min || n > spec.max) return null
  return n
}

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'back'

/**
 * Applies one key of the on-screen keypad. Returns the new text, or null when
 * the key is refused (it would exceed the hard maximum or the allowed decimals),
 * so the cell can shake instead of silently holding a number that cannot be.
 */
export function applyKey(spec: FieldSpec, text: string, key: KeypadKey): string | null {
  if (key === 'back') return text.slice(0, -1)
  if (key === '.') {
    if (spec.decimals === 0 || text.includes('.')) return null
    return text === '' ? '0.' : `${text}.`
  }
  let next = text === '0' ? key : text + key
  const dot = next.indexOf('.')
  if (dot !== -1 && next.length - dot - 1 > spec.decimals) return null
  if (next.length > 1 && next.startsWith('0') && dot !== 1) next = next.replace(/^0+(?=\d)/, '')
  const n = Number(next)
  if (!Number.isFinite(n) || n > spec.max) return null
  return next
}

/**
 * True when no further key could extend the value: the cell is finished and the
 * keypad may move on by itself. Whole-number fields finish when one more digit
 * would pass the maximum; decimal fields only when their decimals are typed,
 * because "41" may still become "41.5".
 */
export function isSettled(spec: FieldSpec, text: string): boolean {
  const n = parseField(text)
  if (n === null || n < spec.min || n > spec.max) return false
  if (spec.decimals === 0) return n * 10 > spec.max
  const dot = text.indexOf('.')
  return dot !== -1 && text.length - dot - 1 >= spec.decimals
}

/** Tidies free typing from a hardware keyboard into the same shape the keypad produces. */
export function sanitizeTyped(spec: FieldSpec, raw: string): string {
  let t = raw.replace(',', '.').replace(/[^\d.]/g, '')
  const dot = t.indexOf('.')
  if (spec.decimals === 0) {
    t = dot === -1 ? t : t.slice(0, dot)
  } else if (dot !== -1) {
    t = t.slice(0, dot + 1) + t.slice(dot + 1).replace(/\./g, '').slice(0, spec.decimals)
  }
  if (t.length > 1) t = t.replace(/^0+(?=\d)/, '')
  return t.slice(0, 6)
}

export type CoreText = Record<CoreField, string>

export const EMPTY_CORE: CoreText = { sbp: '', dbp: '', sv: '', ef: '', pet: '', tet: '' }

export type CrossIssue = 'dbp_ge_sbp' | 'pet_ge_tet'

/** Relations between fields that no single cell can check. */
export function crossIssues(text: CoreText): CrossIssue[] {
  const out: CrossIssue[] = []
  const sbp = fieldValue(FIELDS.sbp, text.sbp)
  const dbp = fieldValue(FIELDS.dbp, text.dbp)
  const pet = fieldValue(FIELDS.pet, text.pet)
  const tet = fieldValue(FIELDS.tet, text.tet)
  if (sbp !== null && dbp !== null && dbp >= sbp) out.push('dbp_ge_sbp')
  if (pet !== null && tet !== null && pet >= tet) out.push('pet_ge_tet')
  return out
}

export const CROSS_COPY: Record<CrossIssue, { fields: [CoreField, CoreField]; text: string }> = {
  dbp_ge_sbp: {
    fields: ['sbp', 'dbp'],
    text: 'La diastólica tiene que ser menor que la sistólica. Revisá PAS y PAD.',
  },
  pet_ge_tet: {
    fields: ['pet', 'tet'],
    text: 'El tiempo de eyección total incluye la pre-eyección: TET tiene que ser mayor que PET.',
  },
}

/** The six numbers, or null while any is missing or refused. */
export function coreValues(text: CoreText): Record<CoreField, number> | null {
  const out = {} as Record<CoreField, number>
  for (const key of CORE_FIELDS) {
    const v = fieldValue(FIELDS[key], text[key])
    if (v === null) return null
    out[key] = v
  }
  return out
}

/** First cell still needing a value, in reading order. */
export function firstOpenField(text: CoreText): CoreField | null {
  for (const key of CORE_FIELDS) {
    if (fieldValue(FIELDS[key], text[key]) === null) return key
  }
  return null
}
