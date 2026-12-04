import type { SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/** False when the build has no cloud configured: the app then works on-device only. */
export const cloudConfigured = Boolean(url && key)

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the schema is not generated; rows are mapped by hand in sync.ts
export type Cloud = SupabaseClient<any, 'ventriculos'>

let client: Promise<Cloud> | null = null

/**
 * The cloud client, loaded on demand so the calculator never waits for it:
 * the library arrives in its own chunk after the first paint.
 *
 * Everything of this app lives in its own Postgres schema, `ventriculos`.
 * The key is the publishable one; row-level security is what protects the data.
 */
export function getCloud(): Promise<Cloud | null> {
  if (!url || !key) return Promise.resolve(null)
  client ??= import('@supabase/supabase-js').then(
    ({ createClient }) =>
      createClient(url, key, {
        db: { schema: 'ventriculos' },
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          storageKey: 'ventriculos.auth',
        },
      }) as Cloud,
  )
  return client.catch(() => {
    // The chunk did not arrive (flaky network on a first visit): try again next time.
    client = null
    return null
  })
}

export const SIGNUP_FUNCTION = 'ventriculos-signup'
