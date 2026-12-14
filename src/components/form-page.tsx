import { useCallback, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { ConfirmSheet } from '@/components/confirm-sheet'
import { PillButton } from '@/components/pill-button'
import { FooterSlot, revealField } from '@/lib/dialog'
import { FormDirty } from '@/lib/form-dirty'
import { glide, pop } from '@/lib/motion'
import { useBackClose } from '@/lib/use-back-close'
import { useMediaQuery } from '@/lib/use-media-query'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** A control at the right of the title row. */
  action?: ReactNode
}

/**
 * A form as a full page: slides in over the app on phones, fades in at lg. Actions go in `SheetActions` /
 * `SheetFooter`, which pin to the bottom. Back, Escape and the system back button ask first when the form is dirty.
 */
export function FormPage({ open, onClose, title, children, action }: Props) {
  const lg = useMediaQuery('(min-width: 1024px)')
  const dirty = useRef(false)
  const setDirty = useCallback((d: boolean) => {
    dirty.current = d
  }, [])
  const [asking, setAsking] = useState(false)
  const [footer, setFooter] = useState<HTMLElement | null>(null)
  const leave = () => (dirty.current ? setAsking(true) : onClose())
  // Off while the question is up: it has its own history entry, and Keep brings this one back.
  useBackClose(open && !asking, leave)
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && leave()}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Content
              forceMount
              asChild
              aria-describedby={undefined}
              // Tapping Undo on a toast is not a tap outside: the page stays open.
              onInteractOutside={(e) => {
                if (e.target instanceof Element && e.target.closest('[data-toaster]')) e.preventDefault()
              }}
              // Like a sheet: [data-autofocus] (AmountInput) wins, and touch screens focus nothing.
              onOpenAutoFocus={(e) => {
                const el = e.target instanceof Element ? e.target.querySelector<HTMLElement>('[data-autofocus]') : null
                if (el) {
                  e.preventDefault()
                  el.focus()
                } else if (!lg) e.preventDefault()
              }}
            >
              <motion.div
                initial={lg ? { opacity: 0, scale: 0.97 } : { x: '100%' }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={lg ? { opacity: 0, scale: 0.97 } : { x: '100%' }}
                // Phones: no overshoot, or the page lifts off the screen edge.
                transition={lg ? pop : glide}
                // Under the sheets that open over it (their overlay is z-20, later in the DOM).
                className="fixed inset-0 z-20 bg-background outline-none"
              >
                <div className="mx-auto flex h-full max-w-xl flex-col">
                  <div className="flex items-center gap-3 px-5 pt-[calc(0.75rem+var(--inset-top))] pb-3 lg:pt-6">
                    <PillButton variant="secondary" size="pill-sm" className="w-11 px-0" aria-label="Back" onClick={leave}>
                      <ArrowLeft className="size-5" />
                    </PillButton>
                    <Dialog.Title className="min-w-0 flex-1 truncate font-heading text-2xl font-extrabold tracking-tight">{title}</Dialog.Title>
                    {action}
                  </div>
                  <div className="min-h-0 grow overflow-y-auto overscroll-contain px-5 pt-1" onFocusCapture={revealField}>
                    <FormDirty value={setDirty}>
                      <FooterSlot value={footer}>{children}</FooterSlot>
                    </FormDirty>
                  </div>
                  <div ref={setFooter} className="flex shrink-0 flex-col gap-2 px-5 pt-3 pb-[max(1rem,var(--inset-bottom))] empty:hidden" />
                </div>
                <ConfirmSheet
                  open={asking}
                  onClose={() => setAsking(false)}
                  title="Discard changes?"
                  text="What you entered on this page won't be saved."
                  confirmLabel="Discard"
                  onConfirm={() => {
                    setAsking(false)
                    onClose()
                  }}
                />
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}
