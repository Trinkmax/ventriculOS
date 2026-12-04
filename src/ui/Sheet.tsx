import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { Drawer } from 'vaul'
import { cn } from '@/lib/cn.ts'
import { useWide } from '@/lib/hooks.ts'

/**
 * A secondary task that needs the clinician's attention for a moment: saving,
 * clinical context, sign-in. Rises from the bottom within thumb reach on a
 * phone; slides in from the right as a side panel on a wide screen.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  tall = false,
  dismissible = true,
  center = false,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  /** Sticks to the bottom edge: the sheet's actions. */
  footer?: ReactNode
  /** Use most of the screen height on a phone. */
  tall?: boolean
  /** False when the sheet must be answered: no close button, no swipe away. */
  dismissible?: boolean
  /** On a wide screen, a dialog in the middle instead of a side panel: for the welcome. */
  center?: boolean
}) {
  const wide = useWide()
  const centered = wide && center
  return (
    <Drawer.Root
      open={open}
      onOpenChange={onOpenChange}
      direction={wide && !centered ? 'right' : 'bottom'}
      dismissible={dismissible}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-[rgb(6_24_19/0.5)]" />
        <Drawer.Content
          className={cn(
            'fixed z-50 flex flex-col bg-surface text-ink outline-none',
            centered
              ? // The drawer library paints a filler below a bottom drawer; a dialog in the middle has nothing under it.
                'inset-x-0 top-[6dvh] mx-auto max-h-[88dvh] w-[min(34rem,92vw)] rounded-[var(--radius-lg)] border border-rule shadow-[var(--shadow-pop)] after:hidden'
              : wide
                ? 'inset-y-0 right-0 w-[min(30rem,92vw)] border-l border-rule shadow-[var(--shadow-pop)]'
                : cn(
                    'inset-x-0 bottom-0 rounded-t-[var(--radius-lg)] border-t border-rule',
                    tall ? 'h-[92dvh]' : 'max-h-[92dvh]',
                  ),
          )}
        >
          {!wide && dismissible && (
            <div aria-hidden="true" className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-rule-strong" />
          )}
          <header className={cn('flex shrink-0 items-start gap-3 px-5', wide ? 'pt-5' : 'pt-3', centered && 'px-7 pt-6')}>
            <div className="min-w-0 flex-1 pb-3">
              <Drawer.Title className="text-lg font-[650]">{title}</Drawer.Title>
              {description ? (
                <Drawer.Description className="mt-1 text-sm text-ink-2">{description}</Drawer.Description>
              ) : (
                <Drawer.Description className="sr-only">{title}</Drawer.Description>
              )}
            </div>
            {dismissible && (
              <Drawer.Close className="btn btn-quiet btn-icon btn-sm -mr-2" aria-label="Cerrar">
                <X />
              </Drawer.Close>
            )}
          </header>
          <div className={cn('scroll-y min-h-0 flex-1 px-5 pb-5', centered && 'px-7')}>{children}</div>
          {footer ? (
            <footer
              className={cn(
                'flex shrink-0 gap-2 border-t border-rule bg-surface px-5 pt-3',
                centered && 'rounded-b-[var(--radius-lg)] px-7',
              )}
              style={{ paddingBottom: 'max(0.75rem, var(--safe-b))' }}
            >
              {footer}
            </footer>
          ) : (
            <div className="shrink-0" style={{ height: 'var(--safe-b)' }} />
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
