import { useId } from 'react'
import type { KeyboardEvent } from 'react'
import { motion } from 'motion/react'
import { press, soft } from '@/lib/motion'
import { cn } from '@/lib/utils'

type Option<V extends string> = { value: V; label: string }

type Props<V extends string> = {
  options: readonly Option<V>[]
  value: V
  onChange: (value: V) => void
  className?: string
  /** Size to the labels instead of filling the row; the options get roomier padding. */
  fit?: boolean
}

/** Pill radio group: one option is always selected, and a thumb slides between them. */
export function RadioGroup<V extends string>({ options, value, onChange, className, fit }: Props<V>) {
  const id = useId()

  // Arrow keys move the selection and the focus together, like a native radio group.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const at = options.findIndex((o) => o.value === value)
    const next = (at + step + options.length) % options.length
    onChange(options[next].value)
    e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus()
  }

  return (
    <div role="radiogroup" onKeyDown={onKeyDown} className={cn('flex rounded-full bg-secondary p-2', fit && 'w-fit', className)}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <motion.button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            whileTap={press}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative h-11 flex-1 rounded-full text-base font-semibold',
              // Filling the row, the labels share what room there is (four fit a phone); sized to the labels they get more air.
              fit ? 'px-3' : 'px-1.5',
              active ? 'text-primary-foreground' : 'text-muted-foreground',
            )}
          >
            {active && (
              <motion.span
                layoutId={id}
                transition={soft}
                className="absolute inset-0 rounded-full bg-primary"
              />
            )}
            <span className="relative">{o.label}</span>
          </motion.button>
        )
      })}
    </div>
  )
}
