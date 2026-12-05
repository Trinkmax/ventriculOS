/**
 * Asking Tex. The clinician's question travels with the measurement as the app
 * computed it; the answer comes back from the project's function, which holds
 * the key to the model and the evidence base.
 *
 * What leaves the device is written here, in one place: the six values, the
 * context boxes, the results and the reading. Never the alias, the bed or the
 * free-text note of a measurement.
 */
import {
  clipTurns,
  MAX_CONTEXT,
  TEX_FUNCTION,
  type TexEvent,
  type TexFailure,
  type Turn,
} from '../../supabase/functions/ventriculos-tex/contract.ts'
import { functionEndpoint, getCloud, publishableKey } from '@/data/supabase.ts'
import { actionShort, scenarioLabel, type Assessment, type ClinicalContext, type Scenario } from '@/data/types.ts'
import type { Check } from '@/engine/checks.ts'
import { EVIDENCE, type EvidenceId } from '@/engine/evidence.ts'
import type { CoreField } from '@/engine/fields.ts'
import { fmt0, fmt1, fmtE, fmtGap, fmtInput, fmtPct } from '@/engine/format.ts'
import { COUPLING_LABEL, phenotypeName, read, type Reading } from '@/engine/phenotype.ts'
import { compare, LEAST_CHANGE, type Snapshot } from '@/engine/trend.ts'
import type { VacResult } from '@/engine/vac.ts'

export { MAX_QUESTION, type TexFailure, type Turn } from '../../supabase/functions/ventriculos-tex/contract.ts'

const keys = (ids: readonly EvidenceId[]): string => ids.map((id) => `[${id}]`).join('')

function supportLine(c: ClinicalContext): string {
  const marked = [
    c.vasopressor && 'vasopresor en curso',
    c.inotrope && 'inotrópico en curso',
    c.vasodilator && 'vasodilatador en curso',
    c.betaBlocker && 'β-bloqueante en curso',
    c.hypoperfusion && 'signos de hipoperfusión',
    c.irregular && 'ritmo irregular (fibrilación auricular o extrasístoles frecuentes)',
    c.valve && 'valvulopatía aórtica o mitral significativa',
    c.conduction && 'marcapasos o bloqueo de rama',
    c.mechanical && 'soporte circulatorio mecánico',
  ].filter(Boolean)
  return marked.length > 0 ? marked.join('; ') : 'nada marcado'
}

const inputsLine = (i: Record<CoreField, number>, c: ClinicalContext): string =>
  `PAS ${i.sbp} mmHg, PAD ${i.dbp} mmHg, VS ${fmtInput(i.sv, 1)} mL, FEVI ${i.ef} %, PET ${i.pet} ms, TET ${i.tet} ms` +
  (c.hr !== null ? `, FC ${c.hr}/min` : ', FC sin cargar')

/** The app's own verdict on a change, so Tex explains it instead of judging it again. */
function trendLine(between: string, current: Snapshot, previous: Snapshot): string {
  const trend = compare(current, previous)
  const verdict =
    trend.verdict === 'closer'
      ? 'el cociente se acerca a 1'
      : trend.verdict === 'farther'
        ? 'el cociente se aleja de 1'
        : `el cociente no cambió más de lo que varía el método al repetirlo (menos del ${Math.round(LEAST_CHANGE * 100)} %)`
  const rate = trend.hrShift
    ? ` La FC pasó de ${trend.hrShift.from} a ${trend.hrShift.to}/min: parte del cambio de la Ea es frecuencia.`
    : ''
  return `Cómo juzga la app el cambio ${between}: ${verdict}.${rate}`
}

const snapshot = (a: Assessment): Snapshot => ({ ea: a.ea, ees: a.ees, vac: a.vac, hr: a.context.hr })

/** One measurement, as Tex reads it. */
export function measurementContext(o: {
  inputs: Record<CoreField, number>
  context: ClinicalContext
  result: VacResult
  reading: Reading
  checks: readonly Check[]
  previous?: Assessment | null
  measuredAt?: string
  scenario?: Scenario | null
}): string {
  const { inputs, context: c, result: r, reading } = o
  const lines = [
    'Una medición, calculada por la app.',
    `Entradas: ${inputsLine(inputs, c)}.`,
    c.pressureSource ? `Presión arterial: ${c.pressureSource}.` : null,
    o.scenario ? `Cuadro del paciente, según el médico: ${scenarioLabel(o.scenario)}.` : null,
    `Resultado: Ea ${fmtE(r.ea)} mmHg/mL, Ees ${fmtE(r.ees)} mmHg/mL, Ea/Ees ${fmtE(r.vac)}.`,
    `Cálculos intermedios: ESP ${fmt0(r.esp)} mmHg, PAM ${fmt0(r.map)} mmHg, tNd ${fmtE(r.tNd)}, volumen de fin de diástole ${fmt0(r.edv)} mL, de fin de sístole ${fmt0(r.esv)} mL, eficiencia de trabajo ${fmtPct(r.efficiency)}${r.co !== null ? `, gasto cardíaco ${fmt1(r.co)} L/min` : ''}.`,
    `Marcado por el médico: ${supportLine(c)}.`,
    `Shock para la app: ${reading.shock ? 'sí' : 'no'}${reading.hypotensive ? ' (PAM por debajo del objetivo)' : ''}.`,
    `Lectura de la app: ${reading.title}. Estado del acople: ${COUPLING_LABEL[reading.coupling].toLowerCase()}.`,
    `Cómo lo explica la app: ${reading.summary}`,
    'Qué mover, según la app:',
    ...reading.levers.map(
      (l) => `- ${l.name}: ${l.verb}${l.primary ? ' (es una de las piezas a mover)' : ''}. ${l.why} ${keys(l.refs)}`,
    ),
    `Fuentes de la lectura: ${keys(reading.refs)}.`,
  ]
  if (o.checks.length > 0) {
    lines.push('Avisos de la app sobre esta medición:')
    for (const check of o.checks) {
      lines.push(
        `- ${check.kind === 'limit' ? 'Límite del método' : 'Dato a verificar'}: ${check.title}. ${check.text} ${keys(check.refs)}`,
      )
    }
  }
  const p = o.previous
  if (p) {
    lines.push(
      `Medición anterior del mismo paciente (${fmtGap(p.measuredAt, o.measuredAt ?? new Date().toISOString())} antes): Ea ${fmtE(p.ea)}, Ees ${fmtE(p.ees)}, Ea/Ees ${fmtE(p.vac)}${p.context.hr !== null ? `, FC ${p.context.hr}/min` : ''}; lectura: ${phenotypeName(p.phenotype)}.`,
      trendLine('respecto de la anterior', { ea: r.ea, ees: r.ees, vac: r.vac, hr: c.hr }, snapshot(p)),
    )
  }
  return lines.filter((l): l is string => l !== null).join('\n')
}

/** How many measurements of a chart travel with a question: the most recent ones. */
export const SERIES_MAX = 8

/** A patient's chart, oldest first. Voided measurements stay out. */
export function seriesContext(o: { assessments: readonly Assessment[]; scenario: Scenario | null }): string | null {
  const valid = o.assessments
    .filter((a) => a.voidedAt === null && a.deletedAt === null)
    .sort((a, b) => a.measuredAt.localeCompare(b.measuredAt))
  const shown = valid.slice(-SERIES_MAX)
  const last = shown.at(-1)
  const first = shown[0]
  if (!last || !first) return null
  const lines = [
    `La evolución de un paciente: ${shown.length} ${shown.length === 1 ? 'medición' : 'mediciones'}, de la más antigua a la más reciente${valid.length > shown.length ? ` (son las últimas ${shown.length} de ${valid.length})` : ''}.`,
    o.scenario ? `Cuadro del paciente, según el médico: ${scenarioLabel(o.scenario)}.` : null,
    ...shown.map((a, i) => {
      const when = i === 0 ? 'inicio' : `${fmtGap(first.measuredAt, a.measuredAt)} después del inicio`
      const done = a.actions.filter((id) => id !== 'none').map(actionShort)
      return (
        `${i + 1}. ${when}. ${inputsLine(a.inputs, a.context)}. Ea ${fmtE(a.ea)}, Ees ${fmtE(a.ees)}, Ea/Ees ${fmtE(a.vac)}. ` +
        `Lectura: ${phenotypeName(a.phenotype)}. Marcado: ${supportLine(a.context)}.` +
        (done.length > 0 ? ` Conducta anotada después de medir: ${done.join(', ')}.` : '')
      )
    }),
  ]
  const reading = read(
    { ea: last.ea, ees: last.ees, vac: last.vac },
    {
      sbp: last.inputs.sbp,
      dbp: last.inputs.dbp,
      hr: last.context.hr,
      vasopressor: last.context.vasopressor,
      inotrope: last.context.inotrope,
      vasodilator: last.context.vasodilator,
      betaBlocker: last.context.betaBlocker,
      hypoperfusion: last.context.hypoperfusion,
    },
  )
  const before = shown.at(-2)
  if (before) lines.push(trendLine('entre las dos últimas', snapshot(last), snapshot(before)))
  if (shown.length > 2) lines.push(trendLine('entre la primera y la última', snapshot(last), snapshot(first)))
  const moves = reading.levers.filter((l) => l.primary)
  lines.push(
    `Lectura de la app para la más reciente: ${reading.title}. ${reading.summary}`,
    moves.length > 0 ? 'Qué mover en la más reciente, según la app:' : 'En la más reciente la app no marca ninguna pieza para mover.',
    ...moves.map((l) => `- ${l.name}: ${l.verb}. ${l.why} ${keys(l.refs)}`),
    `Fuentes de la lectura: ${keys(reading.refs)}.`,
  )
  return lines.filter((l): l is string => l !== null).join('\n')
}

// ── The call ────────────────────────────────────────────────────────────────

export type AskOutcome = { ok: true; stop: 'end' | 'cut' | 'declined' } | { ok: false; failure: TexFailure | 'offline' }

const FAILURES: readonly TexFailure[] = ['unauthorized', 'invalid_request', 'rate_limited', 'not_configured', 'busy', 'unavailable']
const asFailure = (code: unknown): TexFailure => (FAILURES.includes(code as TexFailure) ? (code as TexFailure) : 'unavailable')

const offlineNow = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false

/** Whether this server has Tex switched on. Null when it could not be asked. */
export async function texReady(signal?: AbortSignal): Promise<boolean | null> {
  const endpoint = functionEndpoint(TEX_FUNCTION)
  if (!endpoint || offlineNow()) return null
  try {
    const res = await fetch(endpoint, { headers: { apikey: publishableKey }, signal })
    if (!res.ok) return null
    return ((await res.json()) as { ready?: unknown }).ready === true
  } catch {
    return null
  }
}

/**
 * Sends the conversation so far (it ends on the question being asked) and
 * hands the answer over piece by piece as Tex writes it.
 */
export async function askTex(o: {
  context: string
  turns: readonly Turn[]
  onText: (piece: string) => void
  signal?: AbortSignal
}): Promise<AskOutcome> {
  if (offlineNow()) return { ok: false, failure: 'offline' }
  const endpoint = functionEndpoint(TEX_FUNCTION)
  const supabase = await getCloud()
  if (!endpoint || !supabase) return { ok: false, failure: 'unavailable' }
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return { ok: false, failure: 'unauthorized' }

  let res: Response
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { apikey: publishableKey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: o.context.slice(0, MAX_CONTEXT), turns: clipTurns(o.turns) }),
      signal: o.signal,
    })
  } catch {
    return { ok: false, failure: offlineNow() ? 'offline' : 'unavailable' }
  }
  if (!res.ok || !res.body) {
    let code: unknown
    try {
      code = ((await res.json()) as { code?: unknown }).code
    } catch {
      code = undefined
    }
    return { ok: false, failure: asFailure(code) }
  }

  // One event per line; a line can arrive split across two reads.
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let pending = ''
  let outcome: AskOutcome | null = null
  const take = (line: string): void => {
    if (!line.trim()) return
    let event: TexEvent
    try {
      event = JSON.parse(line) as TexEvent
    } catch {
      return
    }
    if (event.t === 'delta' && typeof event.text === 'string') o.onText(event.text)
    else if (event.t === 'done') outcome = { ok: true, stop: event.stop }
    else if (event.t === 'error') outcome = { ok: false, failure: asFailure(event.code) }
  }
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      pending += value
      const lines = pending.split('\n')
      pending = lines.pop() ?? ''
      lines.forEach(take)
    }
    take(pending)
  } catch {
    return { ok: false, failure: offlineNow() ? 'offline' : 'unavailable' }
  }
  // The connection closed without saying how the answer ended.
  return outcome ?? { ok: false, failure: 'unavailable' }
}

// ── Reading the answer ──────────────────────────────────────────────────────

export type AnswerPiece = { kind: 'text'; text: string } | { kind: 'source'; id: EvidenceId }

const CITE = /\[([A-Za-z][A-Za-z0-9]*(?:\s*[,;]\s*[A-Za-z][A-Za-z0-9]*)*)\]/g
const isSource = (id: string): id is EvidenceId => Object.hasOwn(EVIDENCE, id)
/** Written like one of the app's keys ("autor2020"), whether or not the app holds it. */
const KEY_SHAPED = /^[A-Za-z]+\d{4}[a-z]?$/

/**
 * Splits an answer into prose and the sources it cites. A key the evidence
 * base does not hold is dropped: the app shows no source it cannot stand behind.
 * While the answer is still arriving, a key cut in half at the end stays hidden.
 */
export function readAnswer(raw: string, streaming = false): AnswerPiece[][] {
  const text = streaming ? raw.replace(/\[[^\]\n]{0,80}$/, '') : raw
  return text
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0)
    .map((paragraph) => {
      const pieces: AnswerPiece[] = []
      let from = 0
      for (const match of paragraph.matchAll(CITE)) {
        const ids = (match[1] ?? '').split(/\s*[,;]\s*/)
        // Square brackets around something that is not a list of keys ("[sic]") are just text.
        // A key the app does not hold is not: it goes, so nothing unbacked reads as a source.
        if (!ids.some(isSource) && !ids.every((id) => KEY_SHAPED.test(id))) continue
        // The space before a citation belongs to it: "…presión [ssc2026]." reads "…presión." once it is a mark.
        const before = paragraph.slice(from, match.index).replace(/\s+$/, '')
        if (before) pieces.push({ kind: 'text', text: before })
        for (const id of ids) if (isSource(id)) pieces.push({ kind: 'source', id })
        from = match.index + match[0].length
      }
      const rest = paragraph.slice(from)
      if (rest) pieces.push({ kind: 'text', text: rest })
      return pieces
    })
}

/** The sources an answer cites, once each, in the order they appear. */
export const sourcesOf = (paragraphs: AnswerPiece[][]): EvidenceId[] => [
  ...new Set(paragraphs.flatMap((pieces) => pieces.flatMap((piece) => (piece.kind === 'source' ? [piece.id] : [])))),
]

/** Questions worth a tap, chosen from what this reading shows. */
export function suggestions(o: { reading?: Reading; checks?: readonly Check[]; series?: boolean }): string[] {
  if (o.series) {
    return [
      '¿Cómo viene evolucionando el acople?',
      '¿Qué cambió entre la primera y la última medición?',
      '¿Qué debería mirar en la próxima medición?',
    ]
  }
  const move = o.reading?.levers.find((l) => l.primary)
  return [
    '¿Por qué la app lo lee así?',
    move ? `¿Qué respaldo tiene «${move.name.toLowerCase()}: ${move.verb.toLowerCase()}»?` : '¿Qué respaldo tiene esta lectura?',
    (o.checks?.length ?? 0) > 0 ? '¿Cuánto puedo confiar en esta medición?' : '¿Qué debería mirar en la próxima medición?',
  ]
}

const COPY: Record<TexFailure | 'offline', string> = {
  offline: 'Sin conexión no puedo contestar. El cálculo y todo lo demás siguen funcionando.',
  unauthorized: 'La sesión venció. Entrá de nuevo a tu cuenta y volvé a preguntarme.',
  invalid_request: 'No pude leer esa pregunta. Probá con una más corta.',
  rate_limited: 'Llegaste al tope de preguntas por ahora. Probá de nuevo en un rato.',
  not_configured: 'Todavía no estoy activado en este servidor. Quien administra medicOS tiene que cargar la clave.',
  busy: 'Hay mucha demanda en este momento. Probá de nuevo en unos segundos.',
  unavailable: 'No pude contestar. Probá de nuevo.',
}

/** What Tex says when he cannot answer. */
export const failureCopy = (failure: TexFailure | 'offline'): string => COPY[failure]
