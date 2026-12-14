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
      <div role="group" aria-label="Keypad" className="order-first flex flex-col gap-1 pb-1">
        <div className="grid grid-cols-5 gap-1">
          {OPERATORS.map((o) => (
            <motion.button
              key={o.key}
              type="button"
              whileTap={press}
              aria-label={o.label}
              onPointerDown={tap}
              onClick={() => onKey(o.key)}
              className={cn(
                'flex h-11 items-center justify-center rounded-full',
                o.key === '=' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground',
              )}
            >
              {o.icon}
            </motion.button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1">
          {KEYS.map((k) => {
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
                className="flex h-12 items-center justify-center rounded-2xl font-heading text-2xl font-bold active:bg-secondary disabled:text-muted-foreground/40"
              >
                {k.key === 'back' ? <Delete className="size-6" aria-hidden /> : k.text}
              </motion.button>
            )
          })}
        </div>
      </div>
    </SheetFooter>
  )
}
