import { useRef, useState } from 'react'
import { motion } from 'motion/react'
import { ExpressionLine } from '@/components/expression-line'
import { Numpad } from '@/components/numpad'
import { PillButton } from '@/components/pill-button'
import { Sheet, SheetFooter } from '@/components/sheet'
import { calcProblem, canDot, expressionText, pressCalc, startCalc, totalOf, type CalcKey } from '@/lib/calc'
import { currencySymbol, formatSen, minorDigits } from '@/lib/money'
import { soft } from '@/lib/motion'
import { cn } from '@/lib/utils'

type Props = {
  open: boolean
  onClose: () => void
  /** Integer minor units of `currency`, as the sheet opens. */
  value: number
  /** Called after every key with the amount as it stands (the expression worked out). */
  onChange: (sen: number) => void
  currency: string
}

/**
 * The keypad for one amount, in a sheet. On touch screens `AmountInput` opens it instead of the OS keyboard.
 * Digits fill from the right until the first operator (+ − × ÷); after that it is an ordinary calculator.
 */
export function AmountSheet({ open, onClose, ...rest }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title="Amount" size="tall">
      {/* Mounted only while open, so it starts from the amount as it is now. */}
      <Pad onClose={onClose} {...rest} />
    </Sheet>
  )
}

function Pad({ onClose, value, onChange, currency }: Omit<Props, 'open'>) {
  const digits = minorDigits(currency)
  const [calc, setCalc] = useState(() => startCalc(value))
  // Quick taps can land before a re-render, so each press builds on the last one, not on a stale state.
  const latest = useRef(calc)
  // Off until the first key, so the figure the sheet opens with is simply there; every change after that animates.
  const [typed, setTyped] = useState(false)
  const sen = totalOf(calc, digits)
  const text = formatSen(sen, digits)
  const expression = expressionText(calc)
  const problem = calcProblem(calc)

  const press = (key: CalcKey) => {
    latest.current = pressCalc(latest.current, key, digits)
    setCalc(latest.current)
    setTyped(true)
    onChange(totalOf(latest.current, digits))
  }

  return (
    <>
      <div aria-live="polite" className="flex flex-col items-center pb-2 font-heading">
        <ExpressionLine expression={expression} problem={problem} />
        <p className="flex items-baseline gap-2">
          <span className="text-3xl font-bold text-muted-foreground">{currencySymbol(currency)}</span>
          <span className="sr-only">{text}</span>
          {/* Only the last character is new: it is keyed on the whole text so it replays, and rises out of the clip.
              The others keep a stable key and just stay put. Clipped so the slide never changes the height. */}
          <span
            aria-hidden
            className={cn('flex overflow-hidden text-6xl font-extrabold tracking-tight tabular-nums', sen === 0 ? 'text-muted-foreground' : 'text-foreground')}
          >
            {Array.from(text).map((ch, i, all) => {
              const fromRight = all.length - 1 - i
              return fromRight === 0 ? (
                <motion.span
                  key={`new-${text}`}
                  initial={typed ?{ opacity: 0, y: 24 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={soft}
                >
                  {ch}
                </motion.span>
              ) : (
                <span key={fromRight}>{ch}</span>
              )
            })}
          </span>
        </p>
      </div>
      <Numpad onKey={press} dot={canDot(calc, digits)} />
      <SheetFooter>
        <PillButton onClick={onClose}>Done</PillButton>
      </SheetFooter>
    </>
  )
}
