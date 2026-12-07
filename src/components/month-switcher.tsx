import { motion } from 'motion/react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addMonths, monthLabel } from '@/lib/date'
import { press } from '@/lib/motion'

type Props = {
  /** Month being shown, "YYYY-MM". */
  ym: string
  /** Today as YYYY-MM-DD; the month can't go past it. */
  today: string
  onChange: (ym: string) => void
}

/** ‹ November 2026 › between two round buttons. The right one is disabled on the current month. */
export function MonthSwitcher({ ym, today, onChange }: Props) {
  return (
    <div className="flex items-center justify-between">
      <motion.button
        type="button"
        whileTap={press}
        onClick={() => onChange(addMonths(ym, -1))}
        aria-label="Previous month"
        className="flex size-11 items-center justify-center rounded-full bg-secondary"
      >
        <ChevronLeft className="size-5" />
      </motion.button>
      <p className="font-heading text-xl font-bold">{monthLabel(ym)}</p>
      <motion.button
        type="button"
        whileTap={press}
        onClick={() => onChange(addMonths(ym, 1))}
        disabled={ym >= today.slice(0, 7)}
        aria-label="Next month"
        className="flex size-11 items-center justify-center rounded-full bg-secondary disabled:opacity-40"
      >
        <ChevronRight className="size-5" />
      </motion.button>
    </div>
  )
}
