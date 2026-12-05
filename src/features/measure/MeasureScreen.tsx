import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Copy, Pencil, Plus, Ruler, Share2, TriangleAlert } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { draftIsEmpty, patchContext, patchDraft, resetDraft, useDraft } from '@/data/draft.ts'
import { previousAssessment, saveAssessment, usePatient } from '@/data/repo.ts'
import { buzz, useSettings } from '@/data/settings.ts'
import { EMPTY_CONTEXT, type Assessment } from '@/data/types.ts'
import { FAILURE_COPY, runChecks } from '@/engine/checks.ts'
import {
  applyKey,
  CORE_FIELDS,
  coreValues,
  CROSS_COPY,
  crossIssues,
  fieldValue,
  FIELDS,
  firstOpenField,
  isSettled,
  type CoreField,
  type CoreText,
  type KeypadKey,
} from '@/engine/fields.ts'
import { fmtInput, fmtTime } from '@/engine/format.ts'
import { read } from '@/engine/phenotype.ts'
import { computeVac, ENGINE_VERSION, ESP_FACTOR } from '@/engine/vac.ts'
import { cn } from '@/lib/cn.ts'
import { useDocumentTitle, useTouch, useWide } from '@/lib/hooks.ts'
import { nowIso } from '@/lib/id.ts'
import { Screen } from '@/shell/AppShell.tsx'
import { TexSays } from '@/tex/Tex.tsx'
import { EXAMPLES, type Example } from './examples.ts'
import { CrossIssues, FieldGrid } from './FieldGrid.tsx'
import { Keypad } from './Keypad.tsx'
import {
  ContextSheet,
  PatientPickerSheet,
  SaveSheet,
  StrokeVolumeSheet,
  type SaveChoice,
} from './MeasureSheets.tsx'
import { Numbers, PvSection, ResultView } from './ResultView.tsx'
import { summaryText } from './summary.ts'

function PatientButton({
  alias,
  onClick,
  shell,
}: {
  alias: string | null
  onClick: () => void
  /** Sits in the green header. */
  shell: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'btn btn-sm max-w-full justify-start gap-1.5 px-2.5',
        shell ? 'btn-shell' : 'btn-line',
      )}
      aria-label={alias ? `Paciente: ${alias}. Cambiar` : 'Sin paciente. Elegir paciente'}
    >
      <span className={cn('label-form', shell ? '!text-on-shell-dim' : '')}>Paciente</span>
      <span className="truncate font-[650]">{alias ?? 'Sin paciente'}</span>
      <ChevronDown className="!size-4 shrink-0 opacity-70" />
    </button>
  )
}

function InputsSummary({ text, onEdit }: { text: CoreText; onEdit: (key: CoreField) => void }) {
  return (
    <div className="sheet flex overflow-hidden">
      <ul className="grid min-w-0 flex-1 grid-cols-6 divide-x divide-rule">
        {CORE_FIELDS.map((key) => (
          <li key={key} className="min-w-0">
            <button
              type="button"
              onClick={() => onEdit(key)}
              className="flex w-full flex-col items-center px-0.5 py-2"
              aria-label={`${FIELDS[key].name}: ${text[key]} ${FIELDS[key].unit}. Editar`}
            >
              <span className="label-form">{FIELDS[key].label}</span>
              <span className="num text-md font-[680]">{text[key]}</span>
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => onEdit('sbp')}
        className="flex w-12 shrink-0 items-center justify-center border-l border-rule text-ink-2"
        aria-label="Editar datos"
      >
        <Pencil className="size-[1.125rem]" />
      </button>
    </div>
  )
}

function Examples({ onPick, className }: { onPick: (example: Example) => void; className?: string }) {
  return (
    <div className={className}>
      <p className="text-sm text-ink-2">
        ¿Querés verlo andar? Cargá uno de los casos publicados en el artículo de referencia.
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {EXAMPLES.map((ex) => (
          <button key={ex.id} type="button" className="chip" onClick={() => onPick(ex)} title={ex.note}>
            {ex.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function useHeight<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T | null>(null)
  const [h, setH] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) {
      setH(0)
      return
    }
    const measure = (): void => setH(Math.round(el.getBoundingClientRect().height))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  })
  return [ref, h]
}

export function MeasureScreen() {
  useDocumentTitle('Medir')
  const wide = useWide()
  const touch = useTouch()
  const settings = useSettings()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const draft = useDraft()
  const patient = usePatient(draft.patientId)

  const values = useMemo(() => coreValues(draft.text), [draft.text])
  const issues = useMemo(() => crossIssues(draft.text), [draft.text])
  const outcome = useMemo(
    () => (values && issues.length === 0 ? computeVac({ ...values, hr: draft.context.hr }) : null),
    [values, issues, draft.context.hr],
  )
  const result = outcome?.ok ? outcome.result : null
  const failure = outcome && !outcome.ok ? FAILURE_COPY[outcome.code] : null
  const reading = useMemo(
    () =>
      result && values
        ? read(result, {
            sbp: values.sbp,
            dbp: values.dbp,
            hr: draft.context.hr,
            vasopressor: draft.context.vasopressor,
            inotrope: draft.context.inotrope,
            vasodilator: draft.context.vasodilator,
            betaBlocker: draft.context.betaBlocker,
            hypoperfusion: draft.context.hypoperfusion,
          })
        : null,
    [result, values, draft.context],
  )
  const checks = useMemo(
    () => (result && values ? runChecks(values, result, draft.context) : []),
    [result, values, draft.context],
  )

  // Ea needs only the systolic pressure and the stroke volume: show it as soon as both are in.
  const sbp = fieldValue(FIELDS.sbp, draft.text.sbp)
  const sv = fieldValue(FIELDS.sv, draft.text.sv)
  const liveEa = result?.ea ?? (sbp !== null && sv !== null ? (ESP_FACTOR * sbp) / sv : null)

  const [mode, setMode] = useState<'entry' | 'result'>(() => (result ? 'result' : 'entry'))
  const [active, setActive] = useState<CoreField | null>(() => (result ? null : (firstOpenField(draft.text) ?? 'sbp')))
  const [refused, setRefused] = useState<{ key: CoreField; n: number } | null>(null)
  const [sheet, setSheet] = useState<null | 'patient' | 'save' | 'context' | 'sv'>(null)
  const [previous, setPrevious] = useState<Assessment | null>(null)
  const [dockRef, dockH] = useHeight<HTMLDivElement>()
  const [columnRef, columnH] = useHeight<HTMLElement>()

  // Opened from a patient's chart: this measurement is theirs. Or with a published case to load.
  useEffect(() => {
    const example = EXAMPLES.find((ex) => ex.id === params.get('ejemplo'))
    if (example) {
      setParams({}, { replace: true })
      patchDraft({
        text: example.text,
        context: { ...EMPTY_CONTEXT, ...example.context },
        savedId: null,
        completedAt: null,
      })
      setActive(null)
      setMode('result')
      return
    }
    const id = params.get('paciente')
    if (!id) return
    if (draft.savedId) resetDraft(id)
    else patchDraft({ patientId: id })
    setParams({}, { replace: true })
    setMode('entry')
    setActive(firstOpenField(draft.savedId ? { sbp: '', dbp: '', sv: '', ef: '', pet: '', tet: '' } : draft.text) ?? 'sbp')
    // Runs once per navigation carrying the parameter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params])

  // The time on the chart is when the six values were completed.
  useEffect(() => {
    if (result && !draft.completedAt) patchDraft({ completedAt: nowIso() })
  }, [result, draft.completedAt])

  useEffect(() => {
    let alive = true
    if (!draft.patientId) {
      setPrevious(null)
      return
    }
    const before = draft.savedId ? (draft.completedAt ?? nowIso()) : nowIso()
    void previousAssessment(draft.patientId, before).then((p) => {
      if (alive) setPrevious(p)
    })
    return () => {
      alive = false
    }
  }, [draft.patientId, draft.savedId, draft.completedAt])

  const setText = useCallback((text: CoreText) => {
    patchDraft({ text, savedId: null, completedAt: null })
  }, [])

  const finish = useCallback(
    (text: CoreText): void => {
      const cross = crossIssues(text)
      if (cross[0]) {
        setActive(CROSS_COPY[cross[0]].fields[1])
        return
      }
      const v = coreValues(text)
      if (!v) {
        setActive(firstOpenField(text))
        return
      }
      const out = computeVac(v)
      if (!out.ok) {
        setActive(FAILURE_COPY[out.code].fields[0] ?? 'dbp')
        return
      }
      setActive(null)
      setMode('result')
      if (!wide) window.scrollTo({ top: 0 })
    },
    [wide],
  )

  const goNext = useCallback(
    (from: CoreField, text: CoreText): void => {
      const i = CORE_FIELDS.indexOf(from)
      const order = [...CORE_FIELDS.slice(i + 1), ...CORE_FIELDS.slice(0, i)]
      const open = order.find((k) => fieldValue(FIELDS[k], text[k]) === null)
      if (open) setActive(open)
      else if (fieldValue(FIELDS[from], text[from]) === null) setActive(from)
      else finish(text)
    },
    [finish],
  )

  const press = useCallback(
    (key: KeypadKey): void => {
      if (!active) return
      const spec = FIELDS[active]
      const next = applyKey(spec, draft.text[active], key)
      if (next === null) {
        setRefused({ key: active, n: Date.now() })
        buzz(24)
        return
      }
      buzz()
      const text = { ...draft.text, [active]: next }
      setText(text)
      if (key !== 'back' && settings.autoAdvance && isSettled(spec, next)) goNext(active, text)
    },
    [active, draft.text, settings.autoAdvance, setText, goNext],
  )

  const goPrev = useCallback((): void => {
    if (!active) return
    const i = CORE_FIELDS.indexOf(active)
    const prev = CORE_FIELDS[i - 1]
    if (prev) setActive(prev)
  }, [active])

  const keypadOn = touch && (wide || mode === 'entry')

  // A hardware keyboard paired with a tablet drives the same keypad.
  useEffect(() => {
    if (!keypadOn || sheet !== null) return
    const onKey = (e: KeyboardEvent): void => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (/^\d$/.test(e.key)) press(e.key as KeypadKey)
      else if (e.key === '.' || e.key === ',') press('.')
      else if (e.key === 'Backspace') press('back')
      else if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) {
        if (active) goNext(active, draft.text)
      } else if (e.key === 'Tab' && e.shiftKey) goPrev()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [keypadOn, sheet, press, goNext, goPrev, active, draft.text])

  const edit = (key: CoreField): void => {
    setMode('entry')
    setActive(key)
  }

  const loadExample = (example: Example): void => {
    patchDraft({ context: { ...EMPTY_CONTEXT, ...example.context } })
    setText(example.text)
    finish(example.text)
  }

  const startNew = (): void => {
    resetDraft(draft.patientId)
    setMode('entry')
    setActive('sbp')
    if (!wide) window.scrollTo({ top: 0 })
  }

  const text = (): string | null =>
    values && result && reading
      ? summaryText({
          inputs: values,
          context: draft.context,
          result,
          reading,
          alias: patient?.alias ?? null,
          at: draft.completedAt ?? nowIso(),
        })
      : null

  const copy = async (): Promise<void> => {
    const t = text()
    if (!t) return
    try {
      await navigator.clipboard.writeText(t)
      toast('Copiado', { description: 'Pegalo en la evolución.' })
    } catch {
      toast('No se pudo copiar', { description: 'El navegador bloqueó el portapapeles.' })
    }
  }

  const share = async (): Promise<void> => {
    const t = text()
    if (!t) return
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text: t })
      } catch {
        // The clinician closed the share sheet.
      }
    } else {
      await copy()
    }
  }

  const save = async (choice: SaveChoice): Promise<void> => {
    if (!values || !result || !reading) return
    const row = await saveAssessment({
      patientId: choice.patientId,
      measuredAt: draft.completedAt ?? nowIso(),
      inputs: values,
      context: draft.context,
      ea: result.ea,
      ees: result.ees,
      vac: result.vac,
      phenotype: reading.phenotype,
      engineVersion: ENGINE_VERSION,
      actions: choice.actions,
      note: choice.note,
    })
    patchDraft({ savedId: row.id, patientId: choice.patientId })
    setSheet(null)
    const target = choice.patientId
    toast('Medición guardada', {
      description: target ? 'Ya está en la evolución del paciente.' : 'Quedó como medición suelta.',
      action: target ? { label: 'Ver evolución', onClick: () => void navigate(`/pacientes/${target}`) } : undefined,
    })
  }

  const saved = Boolean(draft.savedId)
  const complete = Boolean(result && reading && values)
  const activeSpec = active ? FIELDS[active] : null
  const open = CORE_FIELDS.filter((k) => fieldValue(FIELDS[k], draft.text[k]) === null)
  const openCount = open.length
  const missing = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' }).format(open.map((k) => FIELDS[k].label))
  const isFinal = active !== null && openCount === 0 || (openCount === 1 && active !== null && fieldValue(FIELDS[active], draft.text[active]) === null)

  const keypad = (
    <Keypad
      onKey={press}
      onPrev={goPrev}
      onNext={() => active && goNext(active, draft.text)}
      decimal={activeSpec?.decimals === 1}
      hasPrev={active !== null && CORE_FIELDS.indexOf(active) > 0}
      final={isFinal}
    />
  )

  const failureBlock = failure && (
    <div role="alert" className="mt-3 rounded-[var(--radius-md)] border border-bad-mark bg-bad-bg px-3.5 py-3 text-bad">
      <p className="flex items-center gap-2 font-[680]">
        <TriangleAlert className="size-[1.125rem] shrink-0" strokeWidth={2.4} />
        {failure.title}
      </p>
      <p className="mt-1 text-sm">{failure.text}</p>
    </div>
  )

  const tip = activeSpec && (
    <TexSays faceWidth={wide ? 52 : 44}>
      <p>
        <strong>{activeSpec.label}.</strong> {activeSpec.tip}
      </p>
      {active === 'sv' && (
        <button type="button" className="btn btn-line btn-sm mt-2" onClick={() => setSheet('sv')}>
          <Ruler />
          Calcular con TSVI × VTI
        </button>
      )}
    </TexSays>
  )

  const savedNote = saved && (
    <p className="flex items-start gap-2 rounded-[var(--radius-md)] bg-ok-bg px-3.5 py-2.5 text-sm text-ok">
      <Check className="mt-0.5 size-4 shrink-0" strokeWidth={3} />
      <span>
        <strong className="font-[680]">
          Guardada {draft.completedAt ? `a las ${fmtTime(draft.completedAt)}` : ''}
          {patient ? ` en ${patient.alias}` : ''}.
        </strong>{' '}
        Si cambiás un dato se guarda como una medición nueva; la anterior queda en la evolución.
      </span>
    </p>
  )

  const sheets = (
    <>
      <PatientPickerSheet
        open={sheet === 'patient'}
        onOpenChange={(o) => setSheet(o ? 'patient' : null)}
        value={draft.patientId}
        onChange={(id) => patchDraft({ patientId: id })}
      />
      <SaveSheet
        open={sheet === 'save'}
        onOpenChange={(o) => setSheet(o ? 'save' : null)}
        initialPatientId={draft.patientId}
        onSave={save}
      />
      <ContextSheet
        open={sheet === 'context'}
        onOpenChange={(o) => setSheet(o ? 'context' : null)}
        context={draft.context}
        onContext={patchContext}
      />
      <StrokeVolumeSheet
        open={sheet === 'sv'}
        onOpenChange={(o) => setSheet(o ? 'sv' : null)}
        context={draft.context}
        onUse={(svValue, lvotD, vti) => {
          const next = { ...draft.text, sv: fmtInput(svValue, 1) }
          patchDraft({ text: next, savedId: null, completedAt: null, context: { ...draft.context, lvotD, vti } })
          setSheet(null)
          goNext('sv', next)
        }}
      />
    </>
  )

  // ─────────────────────────────────────────────────────────── wide ──
  if (wide) {
    return (
      <Screen title="Medir" bleed>
        <div className="page grid max-w-[82rem] grid-cols-[minmax(21rem,25rem)_minmax(0,1fr)] items-start gap-10 py-8 xl:gap-14">
          {/*
            The entry stays in view while the reading scrolls. Taller than the
            window, it follows the page until its foot shows and rests there, so
            the plot is never cut off. Nothing here moves while a value is being
            typed: Tex's note for the field in hand is the last thing in the
            column, so it can grow or go without pushing anything.
          */}
          <section
            ref={columnRef}
            aria-label="Datos"
            className="sticky flex flex-col gap-4"
            style={{ top: `min(2rem, calc(100dvh - ${columnH}px - 2rem))` }}
          >
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-2xl">Medir</h1>
              <PatientButton alias={patient?.alias ?? null} onClick={() => setSheet('patient')} shell={false} />
            </div>
            <div>
              <FieldGrid
                text={draft.text}
                active={active}
                touch={touch}
                issues={issues}
                refused={refused}
                onActivate={setActive}
                onType={(key, value) => setText({ ...draft.text, [key]: value })}
                onEnter={(key) => goNext(key, draft.text)}
              />
              <CrossIssues issues={issues} />
            </div>
            {touch && keypad}
            <div className="flex flex-wrap gap-2">
              {saved ? (
                <>
                  <button type="button" className="btn btn-action flex-1" onClick={startNew}>
                    <Plus />
                    Nueva medición
                  </button>
                  {draft.patientId && (
                    <Link to={`/pacientes/${draft.patientId}`} className="btn btn-line">
                      Ver evolución
                    </Link>
                  )}
                </>
              ) : (
                <button type="button" className="btn btn-action flex-1" disabled={!complete} onClick={() => setSheet('save')}>
                  <Check strokeWidth={2.6} />
                  Guardar
                </button>
              )}
              <button type="button" className="btn btn-line" disabled={!complete} onClick={() => void copy()}>
                <Copy />
                Copiar
              </button>
            </div>
            {/* With a keypad the column is already full: there the plot stays with the reading. */}
            {!touch && complete && values && result && <PvSection inputs={values} result={result} />}
            {!saved && (
              <button type="button" className="btn btn-quiet btn-sm self-start" disabled={draftIsEmpty(draft)} onClick={startNew}>
                Borrar y empezar de nuevo
              </button>
            )}
            {tip}
          </section>

          <section aria-label="Resultado" aria-live="polite" className="min-w-0 pb-10">
            {complete && values && result && reading ? (
              <div className="flex flex-col gap-5">
                {savedNote}
                <ResultView
                  inputs={values}
                  context={draft.context}
                  result={result}
                  reading={reading}
                  checks={checks}
                  previous={previous}
                  measuredAt={draft.completedAt ?? undefined}
                  onContext={patchContext}
                  onMoreContext={() => setSheet('context')}
                  scenario={patient?.scenario}
                  plot={touch}
                />
              </div>
            ) : (
              <div className="flex flex-col gap-6">
                <header>
                  <h2 className="text-2xl leading-tight">
                    {failure
                      ? failure.title
                      : openCount === 6
                        ? 'Seis datos y te digo qué mover'
                        : openCount === 0
                          ? 'Revisá los datos marcados'
                          : openCount === 1
                            ? 'Falta 1 de 6'
                            : `Faltan ${openCount} de 6`}
                  </h2>
                  <p className="mt-2 max-w-[60ch] text-ink-2">
                    {failure
                      ? failure.text
                      : openCount === 6
                        ? 'Presión del monitor, volumen sistólico y fracción de eyección del eco, y los dos tiempos del Doppler. El fenotipo y las palancas aparecen acá, sin tocar ningún botón.'
                        : openCount === 0
                          ? 'Hay valores que se contradicen o quedaron fuera de rango. Corregilos y el resultado aparece acá.'
                          : `${openCount === 1 ? 'Te falta' : 'Te faltan'} ${missing}. La Ea aparece apenas hay presión sistólica y volumen sistólico; la Ees necesita los seis.`}
                  </p>
                </header>
                <Numbers ea={liveEa} ees={null} ratio={null} />
                <p className="max-w-[60ch] text-sm text-ink-2">
                  {!touch && (
                    <>
                      Pasá de un dato al siguiente con <strong className="font-[650] text-ink">Enter</strong> o{' '}
                      <strong className="font-[650] text-ink">Tab</strong>.{' '}
                    </>
                  )}
                  Todo queda guardado en este dispositivo mientras tipeás.
                </p>
                {draftIsEmpty(draft) && <Examples onPick={loadExample} />}
              </div>
            )}
          </section>
        </div>
        {sheets}
      </Screen>
    )
  }

  // ────────────────────────────────────────────────────────── phone ──
  const dock = (
    <div
      ref={dockRef}
      className="no-print fixed inset-x-0 z-20 border-t border-rule bg-ground px-3 pt-2 pb-2"
      style={{ bottom: 'calc(var(--tabbar-h) + var(--safe-b))' }}
    >
      {mode === 'entry' ? (
        touch ? (
          keypad
        ) : (
          <button type="button" className="btn btn-action btn-block" disabled={!complete} onClick={() => finish(draft.text)}>
            <Check strokeWidth={2.6} />
            Ver resultado
          </button>
        )
      ) : saved ? (
        <div className="flex gap-2">
          <button type="button" className="btn btn-action flex-1" onClick={startNew}>
            <Plus />
            Nueva medición
          </button>
          {draft.patientId && (
            <Link to={`/pacientes/${draft.patientId}`} className="btn btn-line">
              Evolución
            </Link>
          )}
          <button type="button" className="btn btn-line btn-icon" onClick={() => void share()} aria-label="Compartir resumen">
            <Share2 />
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <button type="button" className="btn btn-action flex-1" onClick={() => setSheet('save')}>
            <Check strokeWidth={2.6} />
            Guardar
          </button>
          <button type="button" className="btn btn-line btn-icon" onClick={() => void copy()} aria-label="Copiar resumen">
            <Copy />
          </button>
          <button type="button" className="btn btn-line btn-icon" onClick={() => void share()} aria-label="Compartir resumen">
            <Share2 />
          </button>
          <button type="button" className="btn btn-line btn-icon" onClick={startNew} aria-label="Nueva medición">
            <Plus />
          </button>
        </div>
      )}
    </div>
  )

  return (
    <Screen
      title="Medir"
      bleed
      lead={<PatientButton alias={patient?.alias ?? null} onClick={() => setSheet('patient')} shell />}
      dock={dock}
    >
      <h1 className="sr-only">Medir</h1>
      <div
        className="px-3 pt-3"
        style={{ paddingBottom: `calc(${dockH}px + var(--tabbar-h) + var(--safe-b) + 1rem)` }}
      >
        {mode === 'entry' || !complete || !values || !result || !reading ? (
          <div className="flex flex-col gap-3">
            <div>
              <FieldGrid
                text={draft.text}
                active={active}
                touch={touch}
                issues={issues}
                refused={refused}
                onActivate={setActive}
                onType={(key, value) => setText({ ...draft.text, [key]: value })}
                onEnter={(key) => goNext(key, draft.text)}
              />
              <CrossIssues issues={issues} />
              {failureBlock}
            </div>
            <LiveStrip ea={liveEa} ees={result?.ees ?? null} ratio={result?.vac ?? null} />
            {tip}
            {draftIsEmpty(draft) && <Examples onPick={loadExample} className="px-1 pt-1" />}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <InputsSummary text={draft.text} onEdit={edit} />
            {savedNote}
            <ResultView
              inputs={values}
              context={draft.context}
              result={result}
              reading={reading}
              checks={checks}
              previous={previous}
              measuredAt={draft.completedAt ?? undefined}
              onContext={patchContext}
              onMoreContext={() => setSheet('context')}
              scenario={patient?.scenario}
            />
          </div>
        )}
      </div>
      {sheets}
    </Screen>
  )
}

/** Ea, Ees and their ratio in three fixed cells that fill in as the values arrive. */
function LiveStrip({ ea, ees, ratio }: { ea: number | null; ees: number | null; ratio: number | null }) {
  const cell = (label: string, value: number | null, swatch?: 'art' | 'ven') => (
    <div className="flex min-w-0 items-baseline justify-between gap-2 bg-surface-2 px-3 py-2">
      <span className="label-form flex items-center gap-1.5">
        {swatch && <span className={cn('key', swatch === 'art' ? 'key-art' : 'key-ven')} />}
        {label}
      </span>
      <span className={cn('num text-lg font-[680]', value === null && 'text-rule-strong')}>
        {value === null ? '—' : value.toFixed(2)}
      </span>
    </div>
  )
  return (
    <div
      aria-live="polite"
      aria-label="Resultado en vivo"
      className="grid grid-cols-3 gap-px overflow-hidden rounded-[var(--radius-md)] border border-rule-strong bg-rule-strong"
    >
      {cell('Ea', ea, 'art')}
      {cell('Ees', ees, 'ven')}
      {cell('Ea/Ees', ratio)}
    </div>
  )
}
