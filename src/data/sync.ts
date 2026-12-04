import type { Session } from '@supabase/supabase-js'
import { createStore, useStore } from '@/lib/store.ts'
import { accountEmail, isValidPassword, isValidUsername, normalizeUsername, usernameOf } from './account.ts'
import { db, getMeta, setMeta } from './db.ts'
import { onLocalChange, wipeLocal } from './repo.ts'
import {
  fromAssessmentRow,
  fromPatientRow,
  toAssessmentRow,
  toPatientRow,
  type AssessmentRow,
  type PatientRow,
} from './rows.ts'
import { cloudConfigured, getCloud, SIGNUP_FUNCTION, type Cloud } from './supabase.ts'
import type { Assessment, Patient } from './types.ts'

/**
 * Cloud copy of the chart.
 *
 * Local rows carry `dirty: 1` until the server confirms them. One round pulls
 * what changed remotely since the cursor, then pushes what is dirty here.
 * When both sides edited the same row, the later edit (`updatedAt`) wins.
 * Deletions travel as tombstones (`deletedAt`), so no device resurrects a row.
 */

export type SyncPhase = 'local' | 'idle' | 'syncing' | 'offline' | 'error'

export interface SyncState {
  /** 'local': no account on this device, nothing leaves it. */
  phase: SyncPhase
  /** The account's username. */
  account: string | null
  userId: string | null
  lastSyncedAt: string | null
  error: string | null
  /** True until the stored session has been read at start-up. */
  booting: boolean
}

export const syncStore = createStore<SyncState>({
  phase: 'local',
  account: null,
  userId: null,
  lastSyncedAt: null,
  error: null,
  booting: cloudConfigured,
})

export const useSync = (): SyncState => useStore(syncStore)

const patch = (p: Partial<SyncState>): void => syncStore.set((prev) => ({ ...prev, ...p }))

// ───────────────────────────────────────────────────────── pull / push ──

const PAGE = 500
/** Rows are stamped with the server clock at write time; re-read a few seconds to cover commits in flight. */
const OVERLAP_MS = 10_000
const EPOCH = '1970-01-01T00:00:00.000Z'

async function pullTable<Row extends { id: string; updated_at: string; synced_at?: string }, Local extends { id: string; updatedAt: string; dirty: 0 | 1 }>(
  supabase: Cloud,
  table: 'patients' | 'assessments',
  map: (row: Row) => Local,
): Promise<void> {
  const cursorKey = `cursor.${table}`
  const stored = (await getMeta(cursorKey)) ?? EPOCH
  let since = new Date(Math.max(0, new Date(stored).getTime() - OVERLAP_MS)).toISOString()
  let newest = stored
  const local = db[table] as unknown as {
    get: (id: string) => Promise<Local | undefined>
    put: (row: Local) => Promise<unknown>
  }

  for (;;) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .gt('synced_at', since)
      .order('synced_at', { ascending: true })
      .limit(PAGE)
    if (error) throw new Error(error.message)
    const rows = (data ?? []) as unknown as Row[]
    for (const row of rows) {
      const incoming = map(row)
      const mine = await local.get(incoming.id)
      // An unsent local edit that is newer than the server's copy stays; it is pushed next.
      if (!mine || mine.dirty === 0 || incoming.updatedAt > mine.updatedAt) await local.put(incoming)
      const stamp = row.synced_at ? new Date(row.synced_at).toISOString() : null
      if (stamp && stamp > newest) newest = stamp
    }
    if (rows.length < PAGE) break
    const last = rows.at(-1)?.synced_at
    if (!last || last === since) break
    since = last
  }
  if (newest !== stored) await setMeta(cursorKey, newest)
}

async function pushPatients(supabase: Cloud): Promise<void> {
  const dirty = await db.patients.where('dirty').equals(1).toArray()
  for (let i = 0; i < dirty.length; i += 100) {
    const batch = dirty.slice(i, i + 100)
    const { error } = await supabase.from('patients').upsert(batch.map(toPatientRow), { onConflict: 'id' })
    if (error) throw new Error(error.message)
    await db.transaction('rw', db.patients, async () => {
      for (const sent of batch) {
        const now = await db.patients.get(sent.id)
        // Edited again while the request was in flight: leave it dirty for the next round.
        if (now && now.updatedAt === sent.updatedAt) await db.patients.update(sent.id, { dirty: 0 })
      }
    })
  }
}

async function pushAssessments(supabase: Cloud): Promise<void> {
  const dirty = await db.assessments.where('dirty').equals(1).toArray()
  for (let i = 0; i < dirty.length; i += 100) {
    const batch = dirty.slice(i, i + 100)
    const { error } = await supabase.from('assessments').upsert(batch.map(toAssessmentRow), { onConflict: 'id' })
    if (error) throw new Error(error.message)
    await db.transaction('rw', db.assessments, async () => {
      for (const sent of batch) {
        const now = await db.assessments.get(sent.id)
        if (now && now.updatedAt === sent.updatedAt) await db.assessments.update(sent.id, { dirty: 0 })
      }
    })
  }
}

let running: Promise<boolean> | null = null
let queued = false

async function round(): Promise<boolean> {
  if (!cloudConfigured || !syncStore.get().userId) return false
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    patch({ phase: 'offline' })
    return false
  }
  patch({ phase: 'syncing', error: null })
  try {
    const supabase = await getCloud()
    if (!supabase) throw new Error('No se pudo cargar la conexión con la nube')
    await pullTable<PatientRow, Patient>(supabase, 'patients', fromPatientRow)
    await pullTable<AssessmentRow, Assessment>(supabase, 'assessments', fromAssessmentRow)
    // Patients first: an entry points at its patient.
    await pushPatients(supabase)
    await pushAssessments(supabase)
    const at = new Date().toISOString()
    await setMeta('lastSyncedAt', at)
    patch({ phase: 'idle', lastSyncedAt: at, error: null })
    return true
  } catch (e) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    patch({
      phase: offline ? 'offline' : 'error',
      error: offline ? null : e instanceof Error ? e.message : 'No se pudo sincronizar',
    })
    return false
  }
}

/** Runs one sync round; calls made while one is running collapse into a single follow-up. */
export function syncNow(): Promise<boolean> {
  if (running) {
    queued = true
    return running
  }
  running = round().finally(() => {
    running = null
    if (queued) {
      queued = false
      void syncNow()
    }
  })
  return running
}

let debounce: ReturnType<typeof setTimeout> | undefined
function syncSoon(ms = 1200): void {
  if (!syncStore.get().userId) return
  clearTimeout(debounce)
  debounce = setTimeout(() => void syncNow(), ms)
}

// ──────────────────────────────────────────────────────────── session ──

async function adoptSession(session: Session | null): Promise<void> {
  const previousUser = await getMeta('userId')
  if (!session) {
    patch({ phase: 'local', account: null, userId: null, booting: false })
    return
  }
  const userId = session.user.id
  if (previousUser && previousUser !== userId) {
    // Another account used this device: its chart must not leak into this one.
    await wipeLocal()
  }
  await setMeta('userId', userId)
  patch({
    account: usernameOf(session.user.email),
    userId,
    booting: false,
    lastSyncedAt: await getMeta('lastSyncedAt'),
    phase: 'idle',
  })
  void syncNow()
}

let started = false

export function initSync(): void {
  if (started) return
  if (!cloudConfigured) {
    patch({ booting: false })
    return
  }
  started = true

  void (async () => {
    const supabase = await getCloud()
    if (!supabase) {
      patch({ booting: false })
      return
    }
    const { data } = await supabase.auth.getSession()
    await adoptSession(data.session)
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        // Deferred: Supabase holds a lock while this callback runs.
        setTimeout(() => void adoptSession(session), 0)
      }
    })
  })().catch(() => patch({ booting: false }))

  onLocalChange(() => syncSoon())
  window.addEventListener('online', () => void syncNow())
  window.addEventListener('offline', () => {
    if (syncStore.get().userId) patch({ phase: 'offline' })
  })
  let lastFocus = 0
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    if (Date.now() - lastFocus < 30_000) return
    lastFocus = Date.now()
    void syncNow()
  })
}

// ─────────────────────────────────────────────────────────────── auth ──

export type AuthFailure =
  | 'invalid_credentials'
  | 'exists'
  | 'weak_password'
  | 'invalid_username'
  | 'rate_limited'
  | 'offline'
  | 'unavailable'

const AUTH_COPY: Record<AuthFailure, string> = {
  invalid_credentials: 'El usuario o la contraseña no coinciden.',
  exists: 'Ese usuario ya está en uso. Si es tuyo, ingresá con tu contraseña; si no, elegí otro.',
  weak_password: 'El servidor pide otra contraseña: probá con una más larga, que mezcle letras, números y símbolos.',
  invalid_username: 'El usuario lleva de 3 a 32 letras, números, punto o guion, sin espacios ni arroba.',
  rate_limited: 'Demasiados intentos. Probá de nuevo en unos minutos.',
  offline: 'No hay conexión. Podés seguir midiendo; la cuenta se crea cuando vuelva la red.',
  unavailable: 'No pudimos conectar con el servidor. Probá de nuevo.',
}

export const authCopy = (f: AuthFailure): string => AUTH_COPY[f]

export type AuthResult = { ok: true } | { ok: false; failure: AuthFailure }

const offlineNow = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false

export async function signIn(username: string, password: string): Promise<AuthResult> {
  if (offlineNow()) return { ok: false, failure: 'offline' }
  // A name that could not have been registered is not worth a request.
  if (!isValidUsername(username)) return { ok: false, failure: 'invalid_credentials' }
  const supabase = await getCloud()
  if (!supabase) return { ok: false, failure: 'unavailable' }
  const { error } = await supabase.auth.signInWithPassword({ email: accountEmail(username), password })
  if (!error) return { ok: true }
  if (error.status === 429) return { ok: false, failure: 'rate_limited' }
  if (error.status === 400 || error.code === 'invalid_credentials') return { ok: false, failure: 'invalid_credentials' }
  return { ok: false, failure: 'unavailable' }
}

export async function signUp(username: string, password: string): Promise<AuthResult> {
  if (offlineNow()) return { ok: false, failure: 'offline' }
  if (!isValidUsername(username)) return { ok: false, failure: 'invalid_username' }
  if (!isValidPassword(password)) return { ok: false, failure: 'weak_password' }
  const supabase = await getCloud()
  if (!supabase) return { ok: false, failure: 'unavailable' }
  const clean = normalizeUsername(username)
  const { data, error } = await supabase.functions.invoke(SIGNUP_FUNCTION, { body: { username: clean, password } })
  if (error) {
    // The function answers with a JSON body even on 4xx; read the code from it.
    let code: string | undefined
    try {
      const ctx = (error as { context?: Response }).context
      code = ctx ? ((await ctx.clone().json()) as { code?: string }).code : undefined
    } catch {
      code = undefined
    }
    const known: AuthFailure[] = ['exists', 'weak_password', 'invalid_username', 'rate_limited']
    return { ok: false, failure: known.includes(code as AuthFailure) ? (code as AuthFailure) : 'unavailable' }
  }
  if (!(data as { ok?: boolean } | null)?.ok) return { ok: false, failure: 'unavailable' }
  return signIn(clean, password)
}

/**
 * Leaves the account and clears the chart from this device (it stays in the
 * cloud). Returns false, without signing out, if unsent changes could not be
 * pushed and the caller did not accept losing them.
 */
export async function signOut(opts: { discardUnsent?: boolean } = {}): Promise<boolean> {
  const supabase = await getCloud()
  if (!supabase) return true
  await syncNow()
  const unsent =
    (await db.patients.where('dirty').equals(1).count()) + (await db.assessments.where('dirty').equals(1).count())
  if (unsent > 0 && !opts.discardUnsent) return false
  await supabase.auth.signOut({ scope: 'local' })
  await wipeLocal()
  patch({ phase: 'local', account: null, userId: null, lastSyncedAt: null, error: null })
  return true
}
