import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowUp, ExternalLink, MessageCircleQuestion, RotateCw, Square } from 'lucide-react'
import { Link } from 'react-router'
import { cloudConfigured } from '@/data/supabase.ts'
import { useSync } from '@/data/sync.ts'
import { doiUrl, EVIDENCE, type EvidenceId } from '@/engine/evidence.ts'
import { cn } from '@/lib/cn.ts'
import { useOnline } from '@/lib/hooks.ts'
import { Sheet } from '@/ui/Sheet.tsx'
import {
  askTex,
  failureCopy,
  MAX_QUESTION,
  readAnswer,
  sourcesOf,
  texReady,
  type AnswerPiece,
  type TexFailure,
  type Turn,
} from './ask.ts'
import { TexSays } from './Tex.tsx'

/**
 * One question and what came back. 'thinking' until the first words arrive;
 * 'stopped' when the clinician cut the answer short.
 */
interface Exchange {
  id: number
  question: string
  answer: string
  state: 'thinking' | 'writing' | 'done' | 'cut' | 'stopped' | 'declined' | 'failed'
  failure?: TexFailure | 'offline'
}

/** An exchange Tex can build on: it has an answer that was not refused. */
const usable = (e: Exchange): boolean =>
  e.answer.trim().length > 0 && (e.state === 'done' || e.state === 'cut' || e.state === 'stopped')

const live = (e: Exchange | undefined): boolean => e?.state === 'thinking' || e?.state === 'writing'

// Once the server said Tex is switched on, it stays on for the session.
let knownReady = false

function Paragraph({ pieces }: { pieces: AnswerPiece[] }) {
  const out: ReactNode[] = []
  let i = 0
  while (i < pieces.length) {
    const piece = pieces[i]
    if (!piece) break
    if (piece.kind === 'text') {
      out.push(piece.text)
      i += 1
      continue
    }
    // Sources cited together read as one parenthesis: "(Pinsky 2023; Balan 2026)".
    const ids: EvidenceId[] = []
    for (let next = pieces[i]; next?.kind === 'source'; next = pieces[i]) {
      ids.push(next.id)
      i += 1
    }
    out.push(
      <span key={i}>
        {' ('}
        {ids.map((id, n) => (
          <span key={id}>
            {n > 0 && '; '}
            <span className="whitespace-nowrap">{EVIDENCE[id].short}</span>
          </span>
        ))}
        {')'}
      </span>,
    )
  }
  return <p>{out}</p>
}

/** The full reference of each source an answer leaned on, one tap away. */
function Sources({ ids }: { ids: EvidenceId[] }) {
  if (ids.length === 0) return null
  return (
    <details className="group ml-[4.25rem] text-xs text-ink-2">
      <summary className="-mx-1.5 flex min-h-9 cursor-pointer list-none items-center rounded-[var(--radius-xs)] px-1.5 font-[620] text-ink-2 underline decoration-rule-strong underline-offset-2 [&::-webkit-details-marker]:hidden">
        <span className="group-open:hidden">
          {ids.length === 1 ? 'Ver la fuente de esta respuesta' : `Ver las ${ids.length} fuentes de esta respuesta`}
        </span>
        <span className="hidden group-open:inline">Ocultar las fuentes</span>
      </summary>
      <ul className="mt-1 flex flex-col gap-2.5 border-t border-rule pt-2.5">
        {ids.map((id) => {
          const source = EVIDENCE[id]
          return (
            <li key={id} className="max-w-[70ch]">
              <span className="font-[650] text-ink">{source.short}.</span> {source.citation}{' '}
              {source.doi && (
                <a
                  href={doiUrl(source.doi)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-[620] whitespace-nowrap text-ink underline"
                >
                  Abrir
                  <ExternalLink className="size-3" aria-hidden="true" />
                  <span className="sr-only">(se abre en otra pestaña)</span>
                </a>
              )}
            </li>
          )
        })}
      </ul>
    </details>
  )
}

function Answer({ exchange, onRetry }: { exchange: Exchange; onRetry: () => void }) {
  const { state } = exchange
  if (state === 'thinking') {
    return (
      <TexSays tone="info">
        <p>
          Reviso la medición y las fuentes
          <span className="tex-wait" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </p>
      </TexSays>
    )
  }
  if (state === 'failed' || (state === 'declined' && !exchange.answer.trim())) {
    const failure = exchange.failure ?? 'unavailable'
    const text = state === 'declined' ? 'Esa pregunta no la puedo contestar. Probá formularla de otra manera.' : failureCopy(failure)
    const retry = state === 'failed' && (failure === 'unavailable' || failure === 'busy' || failure === 'offline')
    return (
      <TexSays tone="warn">
        <p>{text}</p>
        {retry && (
          <button type="button" className="btn btn-line btn-sm mt-2.5" onClick={onRetry}>
            <RotateCw />
            Preguntar de nuevo
          </button>
        )}
        {state === 'failed' && failure === 'unauthorized' && (
          <Link to="/cuenta" className="btn btn-line btn-sm mt-2.5">
            Ir a Cuenta
          </Link>
        )}
      </TexSays>
    )
  }
  const paragraphs = readAnswer(exchange.answer, state === 'writing')
  return (
    <div className="flex flex-col gap-1">
      <TexSays talking={state === 'writing'}>
        <div className="flex flex-col gap-2">
          {paragraphs.map((pieces, i) => (
            <Paragraph key={i} pieces={pieces} />
          ))}
        </div>
      </TexSays>
      {state === 'cut' && <p className="ml-[4.25rem] text-xs text-ink-2">La respuesta quedó cortada. Pedile que siga.</p>}
      {state === 'stopped' && <p className="ml-[4.25rem] text-xs text-ink-2">Detuviste la respuesta.</p>}
      {state === 'declined' && (
        <p className="ml-[4.25rem] text-xs text-ink-2">Tex no terminó esta respuesta. Probá formular la pregunta de otra manera.</p>
      )}
      {state !== 'writing' && <Sources ids={sourcesOf(paragraphs)} />}
    </div>
  )
}

/**
 * The door to a conversation with Tex about what is on screen, and the sheet
 * where it happens. `context` writes what travels with the questions; it is read
 * when the sheet opens, and a conversation ends when what it was about changes.
 */
export function AskTex({
  context,
  questions,
  about,
  className,
}: {
  context: () => string | null
  /** Questions worth a tap, shown before the first one is asked. */
  questions: readonly string[]
  /** What the questions are about, as Tex says it: "esta medición". */
  about: string
  className?: string
}) {
  const sync = useSync()
  const online = useOnline()
  const fieldId = useId()
  const [open, setOpen] = useState(false)
  const [exchanges, setExchanges] = useState<Exchange[]>([])
  const [draft, setDraft] = useState('')
  const [ready, setReady] = useState<boolean | null>(knownReady ? true : null)

  const subject = useRef<string | null>(null)
  const history = useRef<Exchange[]>([])
  history.current = exchanges
  const nextId = useRef(1)
  const request = useRef<AbortController | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)

  const busy = live(exchanges.at(-1))
  const signedIn = sync.userId !== null

  const stop = useCallback((): void => {
    request.current?.abort()
    request.current = null
    // Stopped before the first word: the question goes back to the field, ready to be reworded.
    const unanswered = history.current.find((e) => live(e) && !e.answer.trim())
    if (unanswered) setDraft((typed) => typed || unanswered.question)
    setExchanges((prev) =>
      prev.flatMap((e) => (live(e) ? (e.answer.trim() ? [{ ...e, state: 'stopped' as const }] : []) : [e])),
    )
  }, [])

  // Leaving the screen ends the question in flight.
  useEffect(() => () => request.current?.abort(), [])

  const show = (next: boolean): void => {
    if (next) {
      const now = context()
      if (now !== subject.current) {
        // The numbers changed: what was said about the old ones no longer applies.
        subject.current = now
        setExchanges([])
      }
      pinned.current = true
    } else {
      stop()
    }
    setOpen(next)
  }

  // Ask the server whether Tex is switched on, each time the sheet opens until it says yes.
  useEffect(() => {
    if (!open || knownReady || !online) return
    const controller = new AbortController()
    void texReady(controller.signal).then((answer) => {
      if (controller.signal.aborted) return
      if (answer === true) knownReady = true
      setReady(answer)
    })
    return () => controller.abort()
  }, [open, online])

  // Follow the answer as it grows, unless the clinician scrolled up to read.
  useEffect(() => {
    if (!open) return
    const scroller = end.current?.closest('.scroll-y')
    if (!scroller) return
    const onScroll = (): void => {
      pinned.current = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 56
    }
    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => scroller.removeEventListener('scroll', onScroll)
  }, [open])
  useEffect(() => {
    if (open && pinned.current) end.current?.scrollIntoView({ block: 'end' })
  }, [open, exchanges])

  const ask = async (raw: string): Promise<void> => {
    const question = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_QUESTION)
    const about = subject.current
    if (!question || !about || live(history.current.at(-1))) return
    const kept = history.current.filter(usable)
    const turns: Turn[] = [
      ...kept.flatMap((e): Turn[] => [
        { role: 'user', text: e.question },
        { role: 'assistant', text: e.answer },
      ]),
      { role: 'user', text: question },
    ]
    const id = nextId.current++
    const patch = (change: (e: Exchange) => Exchange): void =>
      setExchanges((prev) => prev.map((e) => (e.id === id ? change(e) : e)))

    pinned.current = true
    setExchanges([...kept, { id, question, answer: '', state: 'thinking' }])
    const controller = new AbortController()
    request.current = controller
    const outcome = await askTex({
      context: about,
      turns,
      signal: controller.signal,
      onText: (piece) => patch((e) => ({ ...e, answer: e.answer + piece, state: 'writing' })),
    })
    // Stopped or closed meanwhile: `stop` already settled this exchange.
    if (controller.signal.aborted) return
    request.current = null
    if (outcome.ok) {
      patch((e) => ({ ...e, state: outcome.stop === 'end' ? 'done' : outcome.stop === 'cut' ? 'cut' : 'declined' }))
    } else if (outcome.failure === 'not_configured') {
      knownReady = false
      setReady(false)
      setExchanges(kept)
    } else {
      patch((e) => (e.answer.trim() ? { ...e, state: 'cut' } : { ...e, state: 'failed', failure: outcome.failure }))
    }
  }

  const fit = (el: HTMLTextAreaElement): void => {
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight + 3, 132)}px`
  }

  const send = (): void => {
    if (!draft.trim() || busy) return
    void ask(draft)
    setDraft('')
    if (field.current) field.current.style.height = 'auto'
  }

  const onSubmit = (event: FormEvent): void => {
    event.preventDefault()
    send()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      send()
    }
  }

  if (!cloudConfigured) return null

  // What stands between the clinician and a question, most basic first.
  const gate: ReactNode = !signedIn ? (
    <TexSays pose="hola" faceWidth={56}>
      <p>
        Para preguntarme sobre {about} necesitás entrar con tu cuenta de medicOS. El cálculo y la lectura funcionan igual
        sin cuenta.
      </p>
      <Link to="/cuenta" className="btn btn-line btn-sm mt-2.5">
        Ir a Cuenta
      </Link>
    </TexSays>
  ) : ready === false ? (
    <TexSays tone="info">
      <p>
        Todavía no estoy activado para contestar preguntas en este servidor. Quien administra medicOS tiene que cargar la
        clave de la IA.
      </p>
    </TexSays>
  ) : null

  const canAsk = gate === null && online

  return (
    <>
      <button type="button" className={cn('chip border-dashed', className)} onClick={() => show(true)}>
        <MessageCircleQuestion aria-hidden="true" />
        Preguntarle a Tex
      </button>

      <Sheet
        open={open}
        onOpenChange={show}
        title="Preguntale a Tex"
        description="Contesta con las fuentes de la app. No indica dosis."
        tall
        footer={
          gate === null ? (
            <form className="flex w-full items-end gap-2" onSubmit={onSubmit}>
              <label htmlFor={fieldId} className="sr-only">
                Tu pregunta para Tex
              </label>
              <textarea
                id={fieldId}
                ref={field}
                className="field !min-h-12 !resize-none"
                rows={1}
                maxLength={MAX_QUESTION}
                placeholder={online ? 'Escribí tu pregunta' : 'Sin conexión'}
                enterKeyHint="send"
                autoComplete="off"
                value={draft}
                disabled={!canAsk}
                onChange={(event) => {
                  setDraft(event.target.value)
                  fit(event.target)
                }}
                onKeyDown={onKeyDown}
              />
              {/* Two buttons, never one that changes role: a tap on "stop" must not turn into a "send" halfway through. */}
              {busy ? (
                <button key="stop" type="button" className="btn btn-line btn-icon" onClick={stop} aria-label="Detener la respuesta">
                  <Square />
                </button>
              ) : (
                <button
                  key="send"
                  type="submit"
                  className="btn btn-action btn-icon"
                  disabled={!canAsk || !draft.trim()}
                  aria-label="Enviar la pregunta"
                >
                  <ArrowUp />
                </button>
              )}
            </form>
          ) : undefined
        }
      >
        {gate ?? (
          <div className="flex min-h-full flex-col gap-5">
            {exchanges.length === 0 && (
              <>
                <TexSays tone={online ? 'neutral' : 'warn'}>
                  <p>
                    {online
                      ? `Preguntame sobre ${about}: por qué la app la lee así, qué respaldo tiene cada pieza o hasta dónde llega el método.`
                      : failureCopy('offline')}
                  </p>
                </TexSays>
                <div className="flex flex-col items-start gap-2">
                  <p className="label-form">Para empezar</p>
                  {questions.map((question) => (
                    <button
                      key={question}
                      type="button"
                      className="chip !h-auto border-dashed !py-2.5 text-left !leading-[1.125rem] !whitespace-normal"
                      disabled={!canAsk}
                      onClick={() => void ask(question)}
                    >
                      {question}
                    </button>
                  ))}
                </div>
                <p className="mt-auto max-w-[62ch] text-xs text-ink-2">
                  Tex contesta con inteligencia artificial (Claude, de Anthropic) y solo con las fuentes de la app. Con cada
                  pregunta viajan los valores y la lectura que estás viendo; nunca el alias, la cama ni tus notas.
                </p>
              </>
            )}

            <div role="log" aria-live="polite" aria-busy={busy} aria-label="Conversación con Tex" className="flex flex-col gap-5">
              {exchanges.map((exchange) => (
                <div key={exchange.id} className="flex flex-col gap-3">
                  <div>
                    <p className="label-form">Tu pregunta</p>
                    <p className="mt-1 max-w-[62ch] text-[0.9375rem] leading-[1.375rem] font-[600] text-ink">{exchange.question}</p>
                  </div>
                  <Answer exchange={exchange} onRetry={() => void ask(exchange.question)} />
                </div>
              ))}
            </div>
            <div ref={end} aria-hidden="true" />
          </div>
        )}
      </Sheet>
    </>
  )
}
