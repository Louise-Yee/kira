import { AnimatePresence, motion } from 'motion/react'
import { soft } from '@/lib/motion'
import { cn } from '@/lib/utils'

type Props = {
  /** The sum so far, as `expressionText` gives it; null when there isn't one. */
  expression: string | null
  /** What is wrong with the sum, as `calcProblem` gives it; wins over the expression. */
  problem: string | null
  /** Announce changes to screen readers. Off when a parent live region already covers it. */
  live?: boolean
}

/**
 * The small line above an amount that shows the sum being worked out. The row is always there, so the figure below
 * doesn't jump; the text itself fades in and slides up when it first appears (and again when it turns into a problem).
 * While the sum just grows, the text changes in place.
 */
export function ExpressionLine({ expression, problem, live }: Props) {
  const text = problem ?? expression
  return (
    <p
      aria-live={live ? 'polite' : undefined}
      className={cn('relative min-h-6 overflow-hidden text-center font-heading text-base', problem ? 'text-destructive' : 'text-muted-foreground')}
    >
      {/* popLayout takes the leaving text out of the flow, so it never stacks with the arriving one and the row keeps its height. */}
      <AnimatePresence initial={false} mode="popLayout">
        {text && (
          <motion.span
            key={problem ? 'problem' : 'sum'}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={soft}
            className="block"
          >
            {text}
          </motion.span>
        )}
      </AnimatePresence>
    </p>
  )
}
