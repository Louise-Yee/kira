import type { ReactNode } from 'react'

type Props = {
  title?: string
  /** A control at the right of the heading (e.g. a toggle), on the same line. */
  action?: ReactNode
  children: ReactNode
}

const heading = 'px-1 text-base font-semibold text-muted-foreground'

/** A titled group of rows or fields inside a sheet. */
export function Section({ title, action, children }: Props) {
  return (
    <section className="flex flex-col gap-2">
      {action ? (
        <div className="flex items-center justify-between gap-3">
          <h3 className={heading}>{title}</h3>
          {action}
        </div>
      ) : (
        title && <h3 className={heading}>{title}</h3>
      )}
      {children}
    </section>
  )
}
