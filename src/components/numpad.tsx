import { Delete } from 'lucide-react'
import { motion } from 'motion/react'
import { SheetFooter } from '@/components/sheet'
import { press as tap } from '@/lib/haptics'
import { press } from '@/lib/motion'
import { type Key } from '@/lib/money'

const KEYS: (Key | null)[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', null, '0', 'back']

/** The amount keypad, pinned above a sheet's actions (see `AmountSheet`). */
export function Numpad({ onKey }: { onKey: (key: Key) => void }) {
  return (
    <SheetFooter>
      {/* order-first: above the Done row, which is the same footer. */}
      <div role="group" aria-label="Keypad" className="order-first grid grid-cols-3 gap-1 pb-1">
        {KEYS.map((k, i) =>
          k === null ? (
            <span key={i} />
          ) : (
            <motion.button
              key={k}
              type="button"
              whileTap={press}
              aria-label={k === 'back' ? 'Delete' : k}
              onPointerDown={tap}
              onClick={() => onKey(k)}
              className="flex h-12 items-center justify-center rounded-2xl font-heading text-2xl font-bold active:bg-secondary"
            >
              {k === 'back' ? <Delete className="size-6" aria-hidden /> : k}
            </motion.button>
          ),
        )}
      </div>
    </SheetFooter>
  )
}
