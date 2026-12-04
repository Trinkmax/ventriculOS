// ventriculos-signup — alta de cuentas de ventriculOS.
//
// Una cuenta es un usuario y una contraseña: no pide email. En Auth queda como
// una dirección sintética (<usuario>@u.ventriculos.local), el mismo patrón que
// usa laceleste-signup con el DNI. Así no se toca la configuración global de
// Auth del proyecto y no se crean identidades con un email real sin verificar,
// que valdrían también en las otras apps que comparten este proyecto.
//
// verify_jwt = false: el alta ocurre sin sesión y las claves publishable no son
// JWT. La función valida por su cuenta: exige la clave pública del proyecto,
// revisa el formato y limita la cantidad de altas por dirección y por hora.
import { createClient } from 'npm:@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const DOMAIN = 'u.ventriculos.local'
/**
 * 3 a 32 caracteres: letras y números, unidos si se quiere por un punto, un
 * guion o un guion bajo. El separador nunca va al principio, al final ni
 * repetido: "a..b" no es una dirección válida. Misma regla que src/data/account.ts.
 */
const USERNAME = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })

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

async function sha256(text: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function callerAddress(req: Request): string {
  return (
    req.headers.get('cf-connecting-ip') ??
    req.headers.get('x-real-ip') ??
    (req.headers.get('x-forwarded-for') ?? '').split(',')[0]?.trim() ??
    ''
  )
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ code: 'method_not_allowed' }, 405)

  const known = publicKeys()
  if (known.size > 0 && !known.has(req.headers.get('apikey') ?? '')) return json({ code: 'unauthorized' }, 401)

  let payload: Record<string, unknown>
  try {
    const raw = await req.text()
    if (raw.length > 2048) return json({ code: 'invalid_request' }, 413)
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return json({ code: 'invalid_request' }, 400)
    payload = parsed as Record<string, unknown>
  } catch {
    return json({ code: 'invalid_request' }, 400)
  }

  const username = typeof payload.username === 'string' ? payload.username.trim().toLowerCase() : ''
  const password = typeof payload.password === 'string' ? payload.password : ''
  if (username.length < 3 || username.length > 32 || !USERNAME.test(username)) return json({ code: 'invalid_username' }, 400)
  // El hash de contraseñas de Auth lee 72 bytes como máximo (una letra con tilde ocupa dos).
  if (password.length < 8 || new TextEncoder().encode(password).length > 72) return json({ code: 'weak_password' }, 400)

  const key = serverKey()
  if (!SUPABASE_URL || !key) return json({ code: 'unavailable' }, 503)

  const admin = createClient(SUPABASE_URL, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    db: { schema: 'ventriculos' },
  })

  // Se guarda un resumen de la dirección, nunca la dirección.
  const address = callerAddress(req) || 'desconocida'
  const ipHash = await sha256(`ventriculos-signup|${address}|${key.slice(-16)}`)
  const { data: allowed, error: limiterError } = await admin.rpc('signup_allowed', { p_ip_hash: ipHash })
  // Si el limitador no responde, no se crean cuentas a ciegas.
  if (limiterError) {
    console.error('ventriculos-signup: limiter failed', limiterError.code ?? limiterError.message)
    return json({ code: 'unavailable' }, 503)
  }
  if (allowed !== true) return json({ code: 'rate_limited' }, 429)

  const { data, error } = await admin.auth.admin.createUser({
    email: `${username}@${DOMAIN}`,
    password,
    email_confirm: true,
    user_metadata: { username },
    app_metadata: { app: 'ventriculos' },
  })

  if (error || !data?.user) {
    const code = (error as { code?: string } | null)?.code ?? ''
    const message = (error?.message ?? '').toLowerCase()
    if (code === 'email_exists' || code === 'user_already_exists' || message.includes('already')) {
      return json({ code: 'exists' }, 409)
    }
    if (code === 'weak_password' || message.includes('password')) return json({ code: 'weak_password' }, 400)
    console.error('ventriculos-signup: createUser failed', code || error?.status || 'unknown')
    return json({ code: 'unavailable' }, 502)
  }

  return json({ ok: true })
})
