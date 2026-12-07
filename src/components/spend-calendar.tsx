import { useState } from 'react'
import { motion } from 'motion/react'
import { Money } from '@/components/money'
import { dayLabel, monthName } from '@/lib/date'
import { compactAmount, tintScale, tintStep, type MonthCalendar } from '@/lib/insights'
import { formatMoney, minorDigits } from '@/lib/money'
import { select } from '@/lib/haptics'
import { pop, pressHard } from '@/lib/motion'
import { cn } from '@/lib/utils'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
// How much cobalt goes into each cell's surface; step 0 is the plain cell. Capped at 64%: past that the full ink
// drops under 4.5:1 on the light themes (Notion's reaches 4.65 at 64%, 3.6 at 80%).
const TINT = [0, 16, 32, 48, 64]
// How much of the full ink the date gets on each step, so it reads quieter than the amount. Each is a little above
// the least that holds 4.5:1 in every theme, light and dark, on both the weekday and weekend surface (0.725, 0.75,
// 0.8, 0.875, 1): a tinted cell needs a stronger date than a plain one, and the deepest tint needs all of it.
const DATE_INK = [75, 80, 85, 90, 100]
// Every past day is a cell, so the month reads as a grid. A weekend cell sits on the full secondary surface and a
// weekday on a lighter one, so the Sat/Sun columns still stand out without any tint.
const base = (weekend: boolean) => (weekend ? 'var(--secondary)' : 'color-mix(in oklab, var(--secondary) 60%, var(--card))')
const fill = (step: number, weekend: boolean) => `color-mix(in oklab, var(--chart-1) ${TINT[step]}%, ${base(weekend)})`

type Props = {
  calendar: MonthCalendar
  /** What the amounts are in; RM when absent. */
  currency?: string
  /** Today as YYYY-MM-DD, so the day read out can say "Today". */
  today: string
}

/** Every day of the month as a Monday-first grid, tinted by how much was spent on it. Tap a day for its exact amount. */
export function SpendCalendar({ calendar, currency, today }: Props) {
  const { ym, days, lead } = calendar
  const scale = tintScale(days)
  // The day picked to read its amount; until one is picked, the latest day with spending in the month shown.
  const [picked, setPicked] = useState<string | null>(null)
  const shown = days.find((d) => d.date === picked) ?? days.findLast((d) => d.amount > 0)
  const digits = minorDigits(currency ?? 'MYR')

  return (
    <section className="rounded-2xl bg-card p-4">
      <h2 className="font-heading text-xl font-bold">Spent per day</h2>

      {/* The gap grows with the screen: at 360px, seven columns can't spare more than 4px without squeezing "1.5k". */}
      <div className="mt-3 grid grid-cols-7 gap-1 min-[400px]:gap-1.5 md:gap-2" role="group" aria-label={`Spending per day in ${monthName(ym)}`}>
        {WEEKDAYS.map((w, i) => (
          <p key={w} className={cn('text-center text-base text-muted-foreground', i >= 5 && 'font-semibold text-foreground')} aria-hidden>
            {w}
          </p>
        ))}
        {/* Spacers so the 1st lands on its weekday. */}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`lead-${i}`} aria-hidden />
        ))}
        {days.map((d, i) => {
          const step = tintStep(d.amount, scale, 10 ** digits)
          const active = shown?.date === d.date
          // A day that hasn't happened isn't "RM 0": it has no cell fill, is dimmed and can't be picked.
          const future = d.date > today
          return (
            <motion.button
              key={d.date}
              type="button"
              disabled={future}
              whileTap={future ? undefined : pressHard}
              onClick={() => {
                // A tick when the selection moves, like the tab bar's; tapping the picked day again does nothing.
                if (!active) select()
                setPicked(d.date)
              }}
              aria-pressed={active}
              // The full amount is in the label, so a screen reader never has to make do with "1.2k".
              aria-label={`${dayLabel(d.date, today)}: ${future ? 'not yet' : d.amount ? `${formatMoney(d.amount, currency)} spent` : 'nothing spent'}`}
              style={{ backgroundColor: future ? 'transparent' : fill(step, d.weekend) }}
              className={cn(
                'relative flex h-13 min-w-0 flex-col items-center justify-center gap-0.5 rounded-sm text-base leading-none outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40',
                // The picked day rises over its neighbours while it is popped up.
                active && 'z-10',
                'text-foreground',
              )}
              initial={{ opacity: 0, scale: 0.9 }}
              // The picked day pops up a little; the stagger delay is only for fading in, never for a later pick.
              animate={{ opacity: 1, scale: active ? 1.08 : 1 }}
              transition={{ scale: pop, opacity: { ...pop, delay: Math.min(i, 12) * 0.03 } }}
            >
              {/* 85% ink: the quietest the date can be and still read at 4.5:1 on the darkest tint, in both themes. */}
              {/* The date is the quiet line: regular weight and a step-matched share of the ink (see DATE_INK). */}
              <span className="tabular-nums" style={{ color: `color-mix(in oklab, var(--foreground) ${DATE_INK[step]}%, transparent)` }}>
                {d.day}
              </span>
              {/* The amount is the answer, so it carries the weight; an empty day keeps the line so the dates stay in rows. */}
              <span className="h-4 font-bold text-foreground tabular-nums">{d.amount ? compactAmount(d.amount, digits) : ''}</span>
              {/* The ring lands on the cell from slightly outside it, with the same spring. */}
              {active && (
                <motion.span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 rounded-sm ring-2 ring-foreground"
                  initial={{ opacity: 0, scale: 1.3 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={pop}
                />
              )}
            </motion.button>
          )
        })}
      </div>

      {/* The picked day as its own tile, so the answer to a tap is easy to find. Radius 8px: the card's 24px minus its 16px padding. */}
      <div className="mt-3 flex min-h-12 items-center justify-between gap-3 rounded-sm bg-secondary px-4 py-2" aria-live="polite">
        {shown ? (
          <>
            <span className="text-base text-muted-foreground">{dayLabel(shown.date, today)}</span>
            <Money sen={shown.amount} currency={currency} className="font-heading text-xl font-bold" />
          </>
        ) : (
          <span className="text-base text-muted-foreground">Nothing spent in {monthName(ym)} yet.</span>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2 text-base text-muted-foreground" aria-hidden>
        <span>Less</span>
        {TINT.map((_, step) => (
          <span key={step} className="size-4 rounded-sm" style={{ backgroundColor: fill(step, false) }} />
        ))}
        <span>More</span>
      </div>
    </section>
  )
}
