import { Delete, Divide, Equal, Minus, Plus, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { SheetFooter } from '@/components/sheet'
import type { CalcKey, Op } from '@/lib/calc'
import { press as tap } from '@/lib/haptics'
import { press } from '@/lib/motion'
import { cn } from '@/lib/utils'

const OPERATORS: { key: Op | '='; label: string; icon: ReactNode }[] = [
  { key: '+', label: 'Plus', icon: <Plus className="size-5" aria-hidden /> },
  { key: '-', label: 'Minus', icon: <Minus className="size-5" aria-hidden /> },
  { key: '*', label: 'Times', icon: <X className="size-5" aria-hidden /> },
  { key: '/', label: 'Divide', icon: <Divide className="size-5" aria-hidden /> },
  { key: '=', label: 'Equals', icon: <Equal className="size-5" aria-hidden /> },
]

const KEYS: { key: CalcKey; label: string; text?: string }[] = [
  ...(['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const).map((d) => ({ key: d, label: d, text: d })),
  { key: '.', label: 'Decimal point', text: '.' },
  { key: '0', label: '0', text: '0' },
  { key: 'back', label: 'Delete' },
]

/**
 * Digits sit on columns 1, 3 and 5 of the operators' 5-column grid (under + × =); columns 2 and 4 are left empty.
 * Each digit's tappable area (the ::after) reaches into the empty cells beside it, so a tap between two digits
 * still lands on one of them. The edge columns reach inward only, so nothing sticks out of the sheet.
 */
const DIGIT_CELL = [
  'col-start-1 after:right-[-75%] after:left-0',
  'col-start-3 after:inset-x-[-75%]',
  'col-start-5 after:right-0 after:left-[-75%]',
] as const

type Props = {
  onKey: (key: CalcKey) => void
  /** The decimal point works only while doing arithmetic (and in a currency that has decimals). */
  dot: boolean
}

/** The amount keypad, pinned above a sheet's actions (see `AmountSheet`): operators on top, then the digits. */
export function Numpad({ onKey, dot }: Props) {
  return (
    <SheetFooter>
      {/* order-first: above the Done row, which is the same footer. */}
      <div role="group" aria-label="Keypad" className="order-first grid grid-cols-5 gap-x-1.5 gap-y-2 pb-2">
        {OPERATORS.map((o) => (
          <motion.button
            key={o.key}
            type="button"
            whileTap={press}
            aria-label={o.label}
            onPointerDown={tap}
            onClick={() => onKey(o.key)}
            className={cn(
              'flex h-12 items-center justify-center rounded-lg',
              o.key === '=' ? 'bg-primary text-primary-foreground' : 'bg-accent text-accent-foreground',
            )}
          >
            {o.icon}
          </motion.button>
        ))}
        {KEYS.map((k, i) => {
          const off = k.key === '.' && !dot
          return (
            <motion.button
              key={k.key}
              type="button"
              whileTap={off ? undefined : press}
              aria-label={k.label}
              disabled={off}
              onPointerDown={off ? undefined : tap}
              onClick={() => onKey(k.key)}
              className={cn(
                'relative flex h-12 items-center justify-center rounded-lg bg-secondary font-heading text-xl font-bold text-secondary-foreground',
                'after:absolute after:-inset-y-1 disabled:text-muted-foreground/40',
                DIGIT_CELL[i % 3],
              )}
            >
              {k.key === 'back' ? <Delete className="size-5" aria-hidden /> : k.text}
            </motion.button>
          )
        })}
      </div>
    </SheetFooter>
  )
}
