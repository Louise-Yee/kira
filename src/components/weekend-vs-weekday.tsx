import { motion, useReducedMotion } from 'motion/react'
import { Money } from '@/components/money'
import { monthName } from '@/lib/date'
import { weekendVerdict, type Verdict, type WeekendSplit } from '@/lib/insights'
import { formatMoney } from '@/lib/money'
import { glide } from '@/lib/motion'
import { cn } from '@/lib/utils'

type Props = {
  split: WeekendSplit
  /** What the amounts are in; RM when absent. */
  currency?: string
  /** Today as YYYY-MM-DD, to mark the month in progress. */
  today: string
}

// Weekend is the accent, weekdays the quiet grey: the comparison is the point, and two blues read as one series.
// The grey is --muted-foreground (5.3:1 on the card in light, 6.5:1 in dark), so the de-emphasised bar still passes 3:1.
const SERIES = {
  weekend: { label: 'Weekend', fill: 'bg-chart-1' },
  weekday: { label: 'Weekday', fill: 'bg-muted-foreground' },
} as const
const KEYS = ['weekend', 'weekday'] as const

const width = (sen: number, top: number) => `${sen ? Math.max(3, (sen / top) * 100) : 0}%`

/** The answer in one line: which side costs more a day and by how many times. */
function headline({ winner, ratio }: Verdict) {
  if (winner === 'even') return <>Weekends and weekdays cost about the same</>
  const [more, less] = winner === 'weekend' ? ['Weekends', 'a weekday'] : ['Weekdays', 'a weekend day']
  if (ratio === null) return <>You only spend on {winner === 'weekend' ? 'weekends' : 'weekdays'}</>
  return (
    <>
      {more} cost you <span className="text-chart-1">{ratio}×</span> {less}
    </>
  )
}

/** Weekend against weekday spending per day over the window: a one-line verdict, the two averages and a bar pair per month. */
export function WeekendVsWeekday({ split, currency, today }: Props) {
  const reduce = useReducedMotion()
  const { weekend, weekday, months } = split
  // One scale for every bar on the card, so months can be compared with each other as well as with the average.
  const top = Math.max(1, weekend.perDay, weekday.perDay, ...months.flatMap((m) => [m.weekend.perDay, m.weekday.perDay]))
  const transition = reduce ? { duration: 0 } : glide
  const currentYm = today.slice(0, 7)

  return (
    <section className="rounded-2xl bg-card p-4">
      <h2 className="text-base text-muted-foreground">Weekend vs weekday</h2>
      <p className="mt-1 font-heading text-2xl font-bold">{headline(weekendVerdict(split))}</p>

      <ul className="mt-4 flex flex-col gap-3">
        {KEYS.map((key) => (
          <li key={key}>
            <p className="flex items-baseline justify-between gap-2">
              <span className="flex items-center gap-1.5 text-base font-semibold">
                <span className={cn('size-2.5 shrink-0 rounded-full', SERIES[key].fill)} aria-hidden />
                {SERIES[key].label}
              </span>
              <span className="text-base text-muted-foreground">
                <Money sen={split[key].perDay} currency={currency} className="font-heading text-xl font-bold text-foreground" /> a day
              </span>
            </p>
            <span className="mt-1 block h-3" aria-hidden>
              <motion.span
                className={cn('block h-full rounded-r-sm', SERIES[key].fill)}
                initial={{ width: 0 }}
                animate={{ width: width(split[key].perDay, top) }}
                transition={transition}
              />
            </span>
          </li>
        ))}
      </ul>

      <h3 className="mt-5 text-base font-semibold text-muted-foreground">By month</h3>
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
                <span key={key} className="block h-2">
                  <motion.span
                    className={cn('block h-full rounded-r-sm', SERIES[key].fill)}
                    initial={{ width: 0 }}
                    animate={{ width: width(m[key].perDay, top) }}
                    transition={transition}
                  />
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-base text-muted-foreground">Averages per day, last {months.length} months.</p>
    </section>
  )
}
