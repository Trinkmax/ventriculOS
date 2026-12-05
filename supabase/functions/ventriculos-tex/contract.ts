// What the app sends when a clinician asks Tex something, what comes back, and
// the limits both sides keep. The app imports this same file, so the two
// cannot drift apart. Plain TypeScript: nothing here depends on Deno.

export const TEX_FUNCTION = 'ventriculos-tex'

/** The measurement as the app describes it: numbers and the reading, never an alias. */
export const MAX_CONTEXT = 6000
export const MAX_QUESTION = 600
/** An earlier answer of Tex, sent back so the next question has its context. */
export const MAX_ANSWER = 6000
/** Five earlier exchanges and the question being asked. */
export const MAX_TURNS = 11

export interface Turn {
  role: 'user' | 'assistant'
  text: string
}

export interface Ask {
  context: string
  turns: Turn[]
}

/** Why Tex could not answer. */
export type TexFailure =
  | 'unauthorized'
  | 'invalid_request'
  | 'rate_limited'
  | 'not_configured'
  | 'busy'
  | 'unavailable'

/**
 * The answer arrives as lines of JSON, one event per line:
 * text as it is written, then how it ended.
 *  - end: Tex finished.
 *  - cut: the answer reached the length limit.
 *  - declined: the model would not answer; whatever text arrived is to be discarded.
 */
export type TexEvent =
  | { t: 'delta'; text: string }
  | { t: 'done'; stop: 'end' | 'cut' | 'declined' }
  | { t: 'error'; code: TexFailure }

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The request, if it is one this function answers: a context and turns that alternate and end on a question. */
export function readAsk(payload: unknown): Ask | null {
  if (!isRecord(payload)) return null
  const context = typeof payload.context === 'string' ? payload.context.trim() : ''
  if (context.length === 0 || context.length > MAX_CONTEXT) return null
  if (!Array.isArray(payload.turns) || payload.turns.length === 0 || payload.turns.length > MAX_TURNS) return null
  if (payload.turns.length % 2 === 0) return null
  const turns: Turn[] = []
  for (const [i, raw] of payload.turns.entries()) {
    if (!isRecord(raw)) return null
    const role = i % 2 === 0 ? 'user' : 'assistant'
    if (raw.role !== role || typeof raw.text !== 'string') return null
    const text = raw.text.trim()
    if (text.length === 0 || text.length > (role === 'user' ? MAX_QUESTION : MAX_ANSWER)) return null
    turns.push({ role, text })
  }
  return { context, turns }
}

/** The most recent turns that fit in one request, starting on a question. */
export function clipTurns(turns: readonly Turn[]): Turn[] {
  const from = Math.max(0, turns.length - MAX_TURNS)
  return turns.slice(from % 2 === 0 ? from : from + 1).map((turn) => ({
    role: turn.role,
    text: turn.role === 'assistant' ? turn.text.slice(0, MAX_ANSWER) : turn.text,
  }))
}
