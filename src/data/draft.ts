import { EMPTY_CORE, type CoreText } from '@/engine/fields.ts'
import { createStore, readJson, useStore, writeJson } from '@/lib/store.ts'
import { EMPTY_CONTEXT, type ClinicalContext } from './types.ts'

/**
 * The measurement being typed. Written to the device on every key, so a call,
 * a locked screen or a reload never costs the clinician what they had entered.
 */
export interface Draft {
  text: CoreText
  context: ClinicalContext
  /** The patient this measurement is for, when it was started from their chart. */
  patientId: string | null
  /** Set once the entry is saved; cleared when a new measurement starts. */
  savedId: string | null
  /** When the six values were completed: the time charted for the entry. */
  completedAt: string | null
  touchedAt: string | null
}

const KEY = 'ventriculos.draft'

export const EMPTY_DRAFT: Draft = {
  text: EMPTY_CORE,
  context: EMPTY_CONTEXT,
  patientId: null,
  savedId: null,
  completedAt: null,
  touchedAt: null,
}

function load(): Draft {
  const d = readJson<Draft>(KEY, EMPTY_DRAFT)
  return { ...d, text: { ...EMPTY_CORE, ...d.text }, context: { ...EMPTY_CONTEXT, ...d.context } }
}

export const draftStore = createStore<Draft>(load(), (d) => writeJson(KEY, d))

export const useDraft = (): Draft => useStore(draftStore)

export function patchDraft(patch: Partial<Draft>): void {
  draftStore.set((prev) => ({ ...prev, ...patch, touchedAt: new Date().toISOString() }))
}

export function patchContext(patch: Partial<ClinicalContext>): void {
  draftStore.set((prev) => ({
    ...prev,
    context: { ...prev.context, ...patch },
    touchedAt: new Date().toISOString(),
  }))
}

/** A clean sheet. Keeps the patient when the next measurement is for the same chart. */
export function resetDraft(keepPatientId: string | null = null): void {
  draftStore.set({ ...EMPTY_DRAFT, patientId: keepPatientId })
}

export const draftIsEmpty = (d: Draft): boolean => Object.values(d.text).every((v) => v === '')
