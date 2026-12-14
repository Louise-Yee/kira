import { useRef, useState } from 'react'
import { Numpad } from '@/components/numpad'
import { PillButton } from '@/components/pill-button'
import { Sheet, SheetFooter } from '@/components/sheet'
import { calcProblem, canDot, expressionText, pressCalc, startCalc, totalOf, type CalcKey } from '@/lib/calc'
import { currencySymbol, formatSen, minorDigits } from '@/lib/money'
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
  const sen = totalOf(calc, digits)
  const expression = expressionText(calc)
  const problem = calcProblem(calc)

  const press = (key: CalcKey) => {
    latest.current = pressCalc(latest.current, key, digits)
    setCalc(latest.current)
    onChange(totalOf(latest.current, digits))
  }

  return (
    <>
      <div aria-live="polite" className="flex flex-col items-center pb-2 font-heading">
        {/* Always there, so the figure doesn't jump when the first operator comes in. */}
        <p className={cn('min-h-6 text-base', problem ? 'text-destructive' : 'text-muted-foreground')}>{problem ?? expression}</p>
        <p className="flex items-baseline gap-2">
          <span className="text-3xl font-bold text-muted-foreground">{currencySymbol(currency)}</span>
          <span className={cn('text-6xl font-extrabold tracking-tight tabular-nums', sen === 0 ? 'text-muted-foreground' : 'text-foreground')}>
            {formatSen(sen, digits)}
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
