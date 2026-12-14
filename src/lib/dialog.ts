import { createContext, type FocusEvent } from 'react'

/** Where a `Sheet` or `FormPage` shows its pinned actions (see `SheetFooter`). */
export const FooterSlot = createContext<HTMLElement | null>(null)

/** Keeps a focused field clear of the on-screen keyboard once the viewport has resized. Pass as `onFocusCapture`. */
export function revealField(e: FocusEvent) {
  const el = e.target
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return
  setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300)
}
