import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn.ts'

/**
 * Tex, the studio's mascot: a pixel-art speech bubble with a cap. Here he is the
 * colleague who explains: he names what the numbers mean, says how to measure a
 * value, and stays out of the way of the task.
 */

export type TexPose = 'hola' | 'analiza' | 'ayuda' | 'logro'

const POSES: Record<TexPose, { src: string; w: number; h: number; alt: string }> = {
  hola: { src: '/tex/hola.webp', w: 520, h: 412, alt: 'Tex saluda' },
  analiza: { src: '/tex/analiza.webp', w: 520, h: 419, alt: 'Tex revisa un gráfico' },
  ayuda: { src: '/tex/ayuda.webp', w: 520, h: 468, alt: 'Tex con auriculares' },
  logro: { src: '/tex/logro.webp', w: 520, h: 408, alt: 'Tex levanta un trofeo' },
}

export function Tex({
  pose = 'hola',
  width = 96,
  idle = false,
  className,
  decorative = true,
}: {
  pose?: TexPose
  width?: number
  idle?: boolean
  className?: string
  /** Decorative by default: the words next to him carry the meaning. */
  decorative?: boolean
}) {
  const p = POSES[pose]
  return (
    <img
      src={p.src}
      width={width}
      height={Math.round((width * p.h) / p.w)}
      alt={decorative ? '' : p.alt}
      aria-hidden={decorative || undefined}
      draggable={false}
      className={cn('tex-img shrink-0 select-none', idle && 'tex-idle', className)}
    />
  )
}

const FACE = { w: 424, h: 301 }
const FRAMES = ['/tex/habla-1.webp', '/tex/habla-2.webp', '/tex/habla-3.webp'] as const

/** Tex's face. Blinks now and then; moves his mouth while `talking`. */
export function TexFace({
  width = 44,
  talking = false,
  className,
}: {
  width?: number
  talking?: boolean
  className?: string
}) {
  const [frame, setFrame] = useState(0)

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFrame(0)
      return
    }
    if (talking) {
      // Mouth: smile ↔ "o", stepped like a two-frame sprite.
      let open = false
      const id = setInterval(() => {
        open = !open
        setFrame(open ? 2 : 0)
      }, 150)
      return () => {
        clearInterval(id)
        setFrame(0)
      }
    }
    // Idle: a blink every few seconds.
    let timer: ReturnType<typeof setTimeout>
    const schedule = (): void => {
      timer = setTimeout(
        () => {
          setFrame(1)
          timer = setTimeout(() => {
            setFrame(0)
            schedule()
          }, 140)
        },
        2600 + Math.random() * 3200,
      )
    }
    schedule()
    return () => clearTimeout(timer)
  }, [talking])

  const height = Math.round((width * FACE.h) / FACE.w)
  return (
    <span
      aria-hidden="true"
      className={cn('relative inline-block shrink-0 select-none', className)}
      style={{ width, height }}
    >
      {FRAMES.map((src, i) => (
        <img
          key={src}
          src={src}
          width={width}
          height={height}
          alt=""
          draggable={false}
          className="tex-img absolute inset-0"
          style={{ visibility: i === frame ? 'visible' : 'hidden' }}
        />
      ))}
    </span>
  )
}

export type TexTone = 'neutral' | 'celebrate' | 'warn' | 'info'

/** Tex beside his stepped-corner bubble. */
export function TexSays({
  children,
  tone = 'neutral',
  pose,
  talking = false,
  faceWidth = 52,
  className,
}: {
  children: ReactNode
  tone?: TexTone
  /** A full-body pose instead of the face, for moments with room. */
  pose?: TexPose
  talking?: boolean
  faceWidth?: number
  className?: string
}) {
  return (
    <div className={cn('flex items-start gap-3', className)}>
      {pose ? (
        <Tex pose={pose} width={Math.round(faceWidth * 1.5)} className="mt-0.5" />
      ) : (
        <TexFace width={faceWidth} talking={talking} className="mt-1" />
      )}
      <div className="tex-bubble min-w-0 flex-1" data-tail="left" data-tone={tone}>
        {children}
      </div>
    </div>
  )
}

/**
 * Text that Tex types out. The whole sentence is in the page from the start for
 * screen readers, and a tap finishes it at once: nobody waits for an animation
 * to read something.
 */
export function useTyped(text: string, msPerChar = 16): { shown: string; typing: boolean; finish: () => void } {
  const [count, setCount] = useState(text.length)
  const first = useRef(true)

  useEffect(() => {
    if (first.current) {
      // The first message is simply there; only changes are typed.
      first.current = false
      setCount(text.length)
      return
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCount(text.length)
      return
    }
    setCount(0)
    let i = 0
    const id = setInterval(() => {
      i += 2
      setCount(i)
      if (i >= text.length) clearInterval(id)
    }, msPerChar)
    return () => clearInterval(id)
  }, [text, msPerChar])

  const done = count >= text.length
  return { shown: done ? text : text.slice(0, count), typing: !done, finish: () => setCount(text.length) }
}

export function TexTalking({
  text,
  tone = 'neutral',
  faceWidth = 52,
  className,
  footer,
}: {
  text: string
  tone?: TexTone
  faceWidth?: number
  className?: string
  footer?: ReactNode
}) {
  const { shown, typing, finish } = useTyped(text)
  return (
    <div className={cn('flex items-start gap-3', className)} onClick={typing ? finish : undefined}>
      <TexFace width={faceWidth} talking={typing} className="mt-1" />
      <div className="tex-bubble min-w-0 flex-1" data-tail="left" data-tone={tone}>
        <p className="sr-only">{text}</p>
        {/* Reserve the final height so the page never jumps while he types. */}
        <p aria-hidden="true" className="relative">
          <span className="invisible">{text}</span>
          <span className="absolute inset-0">{shown}</span>
        </p>
        {footer}
      </div>
    </div>
  )
}
