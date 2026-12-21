import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { AmountSheet } from '@/components/amount-sheet'
import { CurrencySelect } from '@/components/currency-select'
import { calcKeyFor, calcProblem, expressionText, pressCalc, startCalc, totalOf, type Calc } from '@/lib/calc'
import { currencySymbol, digitsToSen, formatSen, minorDigits, HOME } from '@/lib/money'
import { pop } from '@/lib/motion'
import { useBlink } from '@/lib/use-blink'
import { useTouch } from '@/lib/use-media-query'
import { cn } from '@/lib/utils'

type Props = {
  /** Integer sen (minor units of `currency`). 0 means empty. */
  value: number
  onChange: (sen: number) => void
  /** ISO code; RM when absent. */
  currency?: string
  /** Makes the prefix a currency picker. */
  onCurrency?: (currency: string) => void
  autoFocus?: boolean
  /** On touch screens, tapping the amount opens a keypad sheet instead of the OS keyboard. Works anywhere, in a form page or a sheet. */
  pad?: boolean
  /** `sm` for rows in a list (split items), `lg` (default) for the one big amount on a form. */
  size?: 'lg' | 'sm'
  className?: string
}

/**
 * TNG-style entry: digits fill from the right (0.00 -> 0.01 -> 0.12 -> 1.23).
 * A real numeric input so the phone's number pad opens; typing, backspace and paste
 * all go through digitsToSen.
 */
export function AmountInput({ value, onChange, currency = HOME, onCurrency, autoFocus, pad, size = 'lg', className }: Props) {
  const ref = useRef<HTMLInputElement>(null)
  const touch = useTouch()
  const usePad = !!pad && touch
  const [picking, setPicking] = useState(false)
  const focus = autoFocus && !touch
  const [focused, setFocused] = useState(false)
  const caret = useRef<HTMLSpanElement>(null)
  const reduce = useReducedMotion()
  const prev = useRef(value)
  // Custom caret: solid right after a press, then blinks.
  const { restart, stop } = useBlink(caret, 'opacity')
  useEffect(() => (focused ? restart() : stop()), [focused, value, restart, stop])
  const font = cn('font-extrabold tracking-tight tabular-nums', size === 'sm' ? 'text-2xl' : 'text-6xl')
  const digits = minorDigits(currency)
  const text = formatSen(value, digits)

  // Typing arithmetic with a keyboard (`pad` amounts only): digits fill from the right until the first operator, then
  // it is the keypad's calculator. `held` is dropped whenever the amount changed behind its back (a reset, a paste).
  const [held, setHeld] = useState<Calc>(() => startCalc(value))
  const calc = totalOf(held, digits) === value ? held : startCalc(value)
  const typesSums = !!pad && !usePad
  const expression = typesSums ? expressionText(calc) : null
  const problem = typesSums ? calcProblem(calc) : null
  const press = (e: KeyboardEvent<HTMLInputElement>) => {
    const key = calcKeyFor(e.key)
    if (!typesSums || !key || e.ctrlKey || e.metaKey || e.altKey) return
    // Until the first operator the field is the plain TNG one, so only an operator starts a sum.
    if (calc.mode === 'tng' && !'+-*/'.includes(key)) return
    e.preventDefault()
    const next = pressCalc(calc, key, digits)
    setHeld(next)
    onChange(totalOf(next, digits))
  }

  // Typing in the middle makes no sense in this model: keep the caret at the end.
  useLayoutEffect(() => {
    const el = ref.current
    if (el) el.setSelectionRange(el.value.length, el.value.length)
  }, [value])

  // Tiny spring pop on each change.
  useEffect(() => {
    const el = ref.current
    if (el && !reduce && prev.current !== value) {
      animate(el, { scale: 1.06 }, { duration: 0 })
      animate(el, { scale: 1 }, pop)
    }
    prev.current = value
  }, [value, reduce])

  return (
    <>
      {typesSums && (
        // Always there, so the figure doesn't jump when the first operator comes in.
        <p aria-live="polite" className={cn('min-h-6 text-center font-heading text-base', problem ? 'text-destructive' : 'text-muted-foreground')}>
          {problem ?? expression}
        </p>
      )}
      <div
        className={cn(
          'flex justify-center gap-2 font-heading',
          // A small amount sits in a row, so it needs the field look to read as something you can type into.
          size === 'sm'
            ? 'relative h-12 items-center rounded-2xl bg-secondary px-4 focus-within:ring-2 focus-within:ring-ring'
            : 'items-baseline',
          className,
        )}
      >
        {onCurrency ? (
          <CurrencySelect value={currency} onChange={onCurrency} className="self-center" />
        ) : (
          <span className={cn('font-bold text-muted-foreground', size === 'sm' ? 'text-base' : 'text-3xl')}>
            {currencySymbol(currency)}
          </span>
        )}
        {usePad ? (
          <button
            type="button"
            onClick={() => setPicking(true)}
            aria-label={`Amount ${text}`}
            className={cn('min-h-11 rounded-inner', size === 'sm' && 'after:absolute after:inset-0 after:rounded-2xl', font, value === 0 ? 'text-muted-foreground' : 'text-foreground')}
          >
            {text}
          </button>
        ) : (
          // The hidden mirror sizes the box to the exact text, so the caret sits right at the end of it.
          <span className="relative inline-grid">
            <span aria-hidden className={cn('invisible col-start-1 row-start-1 whitespace-pre', font)}>
              {text}
            </span>
            <input
              ref={ref}
              value={text}
              onChange={(e) => {
                if (calc.mode === 'tng') onChange(digitsToSen(e.target.value))
              }}
              onKeyDown={press}
              onFocus={() => setFocused(true)}
              onBlur={() => {
                setFocused(false)
                // Leaving the field settles a sum, as `=` does.
                if (calc.mode === 'expr') setHeld(startCalc(totalOf(calc, digits)))
              }}
              onSelect={(e) => {
                const el = e.currentTarget
                const end = el.value.length
                if (el.selectionStart !== end || el.selectionEnd !== end) el.setSelectionRange(end, end)
              }}
              inputMode="numeric"
              autoFocus={focus}
              data-autofocus={focus || undefined}
              autoComplete="off"
              aria-label="Amount"
              className={cn(
                'col-start-1 row-start-1 min-h-11 w-0 min-w-full bg-transparent caret-transparent outline-none',
                font,
                value === 0 ? 'text-muted-foreground' : 'text-foreground',
              )}
            />
            {focused && (
              <span
                ref={caret}
                aria-hidden
                className={cn('absolute inset-y-0 left-full my-auto ml-px rounded-full bg-primary', size === 'sm' ? 'h-6 w-0.5' : 'h-12 w-1')}
              />
            )}
          </span>
        )}
      </div>
      {usePad && <AmountSheet open={picking} onClose={() => setPicking(false)} value={value} onChange={onChange} currency={currency} />}
    </>
  )
}
