import { Numpad } from '@/components/numpad'
import { PillButton } from '@/components/pill-button'
import { Sheet, SheetFooter } from '@/components/sheet'
import type { Key } from '@/lib/money'
import { cn } from '@/lib/utils'

type Props = {
  open: boolean
  onClose: () => void
  /** The amount as shown ("12.30"), and the symbol before it. */
  text: string
  symbol: string
  /** Nothing typed yet: the amount is muted. */
  empty: boolean
  onKey: (key: Key) => void
}

/** The keypad for one amount, in a sheet. On touch screens `AmountInput` opens it instead of the OS keyboard. */
export function AmountSheet({ open, onClose, text, symbol, empty, onKey }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title="Amount" size="tall">
      <p aria-live="polite" className="flex items-baseline justify-center gap-2 pb-2 font-heading">
        <span className="text-3xl font-bold text-muted-foreground">{symbol}</span>
        <span className={cn('text-6xl font-extrabold tracking-tight tabular-nums', empty ? 'text-muted-foreground' : 'text-foreground')}>{text}</span>
      </p>
      <Numpad onKey={onKey} />
      <SheetFooter>
        <PillButton onClick={onClose}>Done</PillButton>
      </SheetFooter>
    </Sheet>
  )
}
