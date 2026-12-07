import { motion, useReducedMotion } from 'motion/react'
import { Money } from '@/components/money'
import { monthName } from '@/lib/date'
import type { WeekendSplit } from '@/lib/insights'
import { formatMoney } from '@/lib/money'
import { glide } from '@/lib/motion'
import { cn } from '@/lib/utils'

type Props = {
  split: WeekendSplit
  /** What the amounts are in; RM when absent. */
  currency?: string
  /** Today as YYYY-MM-DD, for the note about the month in progress. */
  today: string
}

// Weekend is the accent, weekdays the quiet grey: the comparison is the point, and two blues read as one series.
// The grey is --muted-foreground (5.3:1 on the card in light, 6.5:1 in dark), so the de-emphasised bar still passes 3:1.
const SERIES = {
  weekend: { label: 'Weekend', when: 'Sat + Sun', swatch: 'bg-chart-1' },
  weekday: { label: 'Weekday', when: 'Mon–Fri', swatch: 'bg-muted-foreground' },
} as const
const KEYS = ['weekend', 'weekday'] as const

const bar = (sen: number, top: number) => `${sen ? Math.max(3, (sen / top) * 100) : 0}%`
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`

/** Weekend against weekday spending per day, over the window, with the split of the total and a row per month. */
export function WeekendVsWeekday({ split, currency, today }: Props) {
  const reduce = useReducedMotion()
  const { weekend, weekday, months, total, weekendPercent } = split
  const weekdayPercent = total ? 100 - weekendPercent : 0
  // One scale for every bar on the card, so months can be compared with each other as well as with the average.
  const top = Math.max(1, weekend.perDay, weekday.perDay, ...months.flatMap((m) => [m.weekend.perDay, m.weekday.perDay]))
  const transition = reduce ? { duration: 0 } : glide
  const currentYm = today.slice(0, 7)

  return (
    <section className="rounded-2xl bg-card p-4">
      <h2 className="font-heading text-xl font-bold">Weekend vs weekday</h2>
      <p className="mt-1 text-base text-muted-foreground">Average spent a day, last {months.length} months</p>

      <div className="mt-3 grid grid-cols-2 gap-3">
        {KEYS.map((key) => {
          const s = SERIES[key]
          const b = split[key]
          return (
            <div key={key} className="min-w-0">
              <p className="flex items-center gap-1.5 text-base font-semibold">
                <span className={cn('size-2.5 shrink-0 rounded-full', s.swatch)} aria-hidden />
                {s.label}
              </p>
              <Money sen={b.perDay} currency={currency} className="mt-0.5 block font-heading text-2xl font-bold" />
              <p className="text-base text-muted-foreground">{s.when}</p>
              <p className="text-base text-muted-foreground">{days(b.days)}</p>
            </div>
          )
        })}
      </div>

      {/* The whole window's spending split in two, thin: the figures sit in the list under it. */}
      <div className="mt-4 flex h-2 gap-0.5" role="img" aria-label={`Of ${total ? 'all spending' : 'no spending'}, ${weekendPercent}% was at the weekend`}>
        <motion.span
          className="h-full rounded-l-full bg-chart-1"
          initial={{ width: 0 }}
          animate={{ width: `${weekendPercent}%` }}
          transition={transition}
        />
        <motion.span
          className="h-full flex-1 rounded-r-full bg-muted-foreground"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={transition}
        />
      </div>
      <dl className="mt-3 flex flex-col gap-1">
        {KEYS.map((key) => {
          const s = SERIES[key]
          const b = split[key]
          return (
            <div key={key} className="flex items-center gap-2">
              <span className={cn('size-2.5 shrink-0 rounded-full', s.swatch)} aria-hidden />
              <dt className="flex-1 text-base">{s.label}</dt>
              <dd className="text-base text-muted-foreground tabular-nums">{key === 'weekend' ? weekendPercent : weekdayPercent}%</dd>
              <dd className="w-28 text-right text-base font-semibold tabular-nums">
                <Money sen={b.total} currency={currency} />
              </dd>
            </div>
          )
        })}
      </dl>

      <h3 className="mt-5 text-base font-semibold text-muted-foreground">Per day, by month</h3>
      <ul className="mt-2 flex flex-col gap-3">
        {months.map((m) => (
          <li
            key={m.ym}
            aria-label={`${monthName(m.ym)}: weekend ${formatMoney(m.weekend.perDay, currency)} a day, weekday ${formatMoney(m.weekday.perDay, currency)} a day`}
            className="flex items-center gap-2"
          >
            <span className={cn('w-10 shrink-0 text-base', m.ym === currentYm ? 'font-semibold' : 'text-muted-foreground')}>{monthName(m.ym).slice(0, 3)}</span>
            <span className="flex min-w-0 flex-1 flex-col gap-1" aria-hidden>
              {KEYS.map((key) => (
                <span key={key} className="flex items-center gap-2">
                  <span className="h-2 min-w-0 flex-1">
                    <motion.span
                      className={cn('block h-full rounded-r-sm', SERIES[key].swatch)}
                      initial={{ width: 0 }}
                      animate={{ width: bar(m[key].perDay, top) }}
                      transition={transition}
                    />
                  </span>
                  <span className="w-28 shrink-0 text-right text-base tabular-nums">
                    <Money sen={m[key].perDay} currency={currency} />
                  </span>
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-base text-muted-foreground">
        {monthName(currentYm)} counts up to today. A day with nothing logged counts as zero.
      </p>
    </section>
  )
}
