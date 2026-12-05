// ventriculos-tex — las respuestas de Tex en medicOS.
//
// El médico pregunta sobre una medición que ya está en pantalla. La app manda
// los valores y la lectura que calculó (sin alias ni cama) y la pregunta; esta
// función se los pasa a Claude junto con la base de fuentes de la app y
// devuelve la respuesta mientras se escribe.
//
// La clave de Anthropic vive acá, como secreto de la función (ANTHROPIC_API_KEY),
// y nunca llega al navegador. Por eso solo responde a una cuenta de medicOS con
// sesión iniciada, y con un tope de preguntas por cuenta y por día.
//
// verify_jwt = false, igual que ventriculos-signup: las claves publishable no
// son JWT. La función valida por su cuenta la clave pública y la sesión.
//
// No se registra el contenido de ninguna pregunta ni de ninguna respuesta.
import Anthropic from 'npm:@anthropic-ai/sdk@1.17.0'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { readAsk, type TexEvent, type TexFailure } from './contract.ts'
import { fingerprint, SYSTEM } from './prompt.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const API_KEY = Deno.env.get('ANTHROPIC_API_KEY') ?? ''
const MODEL = Deno.env.get('TEX_MODEL') || 'claude-opus-5-5'
const EFFORTS = ['low', 'medium', 'high'] as const
type Effort = (typeof EFFORTS)[number]
/** Cuánto razona antes de contestar. Media: una respuesta clínica corta que tiene que estar bien. */
const EFFORT: Effort = EFFORTS.find((e) => e === Deno.env.get('TEX_EFFORT')) ?? 'medium'
/** Incluye el razonamiento previo del modelo, que no se muestra. La respuesta en sí es de pocas oraciones. */
const MAX_TOKENS = 8000
/** Qué versión de las instrucciones y de la base de fuentes lleva esta función publicada. */
const KNOWLEDGE_VERSION = await fingerprint()

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })

const fail = (code: TexFailure, status: number): Response => json({ code }, status)

function readKeys(name: string): string[] {
  try {
    const parsed = JSON.parse(Deno.env.get(name) ?? '{}') as Record<string, unknown>
    return Object.values(parsed).filter((v): v is string => typeof v === 'string' && v.length > 0)
  } catch {
    return []
  }
}

/** Clave de servidor: la nueva (sb_secret_…) si el proyecto ya la tiene; si no, la heredada. */
function serverKey(): string {
  try {
    const parsed = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, unknown>
    if (typeof parsed.default === 'string' && parsed.default) return parsed.default
  } catch {
    // sigue con las demás
  }
  return readKeys('SUPABASE_SECRET_KEYS')[0] ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
}

/** Claves públicas del proyecto. Quien llama tiene que traer una en el encabezado apikey. */
function publicKeys(): Set<string> {
  const keys = new Set(readKeys('SUPABASE_PUBLISHABLE_KEYS'))
  const legacy = Deno.env.get('SUPABASE_ANON_KEY')
  if (legacy) keys.add(legacy)
  return keys
}

/** Por qué falló la llamada a Claude, en los términos que entiende la app. */
function failureOf(error: unknown): TexFailure {
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return 'not_configured' // la clave cargada no sirve
  }
  if (error instanceof Anthropic.RateLimitError) return 'busy'
  if (error instanceof Anthropic.APIConnectionError) return 'unavailable'
  if (error instanceof Anthropic.APIError) return error.status === 529 ? 'busy' : 'unavailable'
  return 'unavailable'
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'GET' && req.method !== 'POST') return fail('invalid_request', 405)

  const known = publicKeys()
  if (known.size > 0 && !known.has(req.headers.get('apikey') ?? '')) return fail('unauthorized', 401)

  // La app pregunta si Tex está activado antes de ofrecerlo.
  if (req.method === 'GET') return json({ ready: API_KEY.length > 0, knowledge: KNOWLEDGE_VERSION })

  const key = serverKey()
  if (!SUPABASE_URL || !key) return fail('unavailable', 503)
  const admin = createClient(SUPABASE_URL, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    db: { schema: 'ventriculos' },
  })

  // Solo cuentas de medicOS: el proyecto comparte Auth con otras apps.
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token || known.has(token)) return fail('unauthorized', 401)
  const { data: who, error: whoError } = await admin.auth.getUser(token)
  const user = whoError ? null : who.user
  if (!user || user.app_metadata?.app !== 'ventriculos') return fail('unauthorized', 401)

  let payload: unknown
  try {
    const raw = await req.text()
    if (raw.length > 64_000) return fail('invalid_request', 413)
    payload = JSON.parse(raw)
  } catch {
    return fail('invalid_request', 400)
  }
  const ask = readAsk(payload)
  if (!ask) return fail('invalid_request', 400)

  if (!API_KEY) return fail('not_configured', 503)

  const { data: allowed, error: limiterError } = await admin.rpc('tex_allowed', { p_user: user.id })
  // Si el limitador no responde, no se gasta la clave a ciegas.
  if (limiterError) {
    console.error('ventriculos-tex: limiter failed', limiterError.code ?? limiterError.message)
    return fail('unavailable', 503)
  }
  if (allowed !== true) return fail('rate_limited', 429)

  const context = ask.context.replaceAll('datos_de_la_app>', '')
  const messages: Anthropic.Beta.BetaMessageParam[] = ask.turns.map((turn, i) => ({
    role: turn.role,
    content: i === 0 ? `<datos_de_la_app>\n${context}\n</datos_de_la_app>\n\n${turn.text}` : turn.text,
  }))

  const anthropic = new Anthropic({ apiKey: API_KEY, maxRetries: 1 })
  const abort = new AbortController()
  const encoder = new TextEncoder()

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: TexEvent): void => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
      try {
        const stream = anthropic.beta.messages.stream(
          {
            model: MODEL,
            max_tokens: MAX_TOKENS,
            output_config: { effort: EFFORT },
            // Si los filtros de seguridad del modelo frenan una pregunta clínica legítima,
            // la API la reintenta en el modelo que Anthropic recomienda para ese caso.
            betas: ['server-side-fallback-2026-07-01'],
            fallbacks: 'default',
            // Las instrucciones y la base de fuentes no cambian entre preguntas: se guardan en caché.
            system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
            messages,
          },
          { signal: abort.signal },
        )
        stream.on('text', (text) => send({ t: 'delta', text }))
        const message = await stream.finalMessage()
        const stop = message.stop_reason
        send({ t: 'done', stop: stop === 'refusal' ? 'declined' : stop === 'max_tokens' ? 'cut' : 'end' })
        console.log(
          'ventriculos-tex: answered',
          JSON.stringify({
            model: message.model,
            stop,
            input: message.usage.input_tokens,
            cached: message.usage.cache_read_input_tokens ?? 0,
            output: message.usage.output_tokens,
          }),
        )
      } catch (error) {
        if (abort.signal.aborted) return
        const code = failureOf(error)
        console.error('ventriculos-tex: failed', code, error instanceof Anthropic.APIError ? error.status : 'no status')
        try {
          send({ t: 'error', code })
        } catch {
          // quien preguntaba ya cerró
        }
      } finally {
        try {
          controller.close()
        } catch {
          // ya estaba cerrado
        }
      }
    },
    cancel() {
      // El médico cerró la hoja: se corta también la llamada al modelo.
      abort.abort()
    },
  })

  return new Response(body, {
    headers: {
      ...cors,
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  })
})
