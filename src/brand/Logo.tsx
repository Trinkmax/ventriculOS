import { cn } from '@/lib/cn.ts'
import { MONOGRAM, WORDMARK } from './marks.ts'

type MarkProps = {
  /** Set the height; the width follows. */
  className?: string
  /** Read out as "medicOS". Leave off where a label nearby already names the app. */
  labelled?: boolean
}

function Mark({ mark, className, labelled = false }: MarkProps & { mark: typeof WORDMARK | typeof MONOGRAM }) {
  return (
    <svg
      viewBox={mark.viewBox}
      className={cn('block w-auto shrink-0 fill-current', className)}
      role={labelled ? 'img' : undefined}
      aria-label={labelled ? 'medicOS' : undefined}
      aria-hidden={labelled ? undefined : true}
      focusable="false"
    >
      <path d={mark.d} />
    </svg>
  )
}

/** The medicOS wordmark, in the ink of whatever it sits on. */
export function Logo(props: MarkProps) {
  return <Mark mark={WORDMARK} {...props} />
}

/** The short form, "mOS": the app icon, and the phone header when the patient selector needs the room. */
export function Monogram(props: MarkProps) {
  return <Mark mark={MONOGRAM} {...props} />
}
