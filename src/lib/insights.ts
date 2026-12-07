// Pure spending-insights maths (type-only imports) so scripts/check-insights.ts can run it under plain node.
import type { Transaction } from '@/lib/db'
import type { AmountOf } from './month-summary.ts'

type Tx = Pick<Transaction, 'kind' | 'amount' | 'date'>
const own = (t: Pick<Transaction, 'amount'>) => t.amount

const parts = (iso: string) => iso.split('-').map(Number)
const pad = (n: number) => String(n).padStart(2, '0')
/** 28-31. */
export const daysInMonth = (ym: string) => {
  const [y, m] = parts(`${ym}-01`)
  return new Date(y, m, 0).getDate()
}

/** Saturday or Sunday, by the local date. */
export function isWeekend(iso: string): boolean {
  const [y, m, d] = parts(iso)
  const dow = new Date(y, m - 1, d).getDay()
  return dow === 0 || dow === 6
}

export type DaySpend = {
  /** YYYY-MM-DD */
  date: string
  /** Day of the month, 1-31. */
  day: number
  weekend: boolean
  /** Expense in sen. */
  amount: number
}

export type MonthCalendar = {
  /** "YYYY-MM" */
  ym: string
  /** Every day of the month, the 1st first. */
  days: DaySpend[]
  /** Blank cells before the 1st so the grid starts on Monday (0-6). */
  lead: number
  /** The month's biggest single day, in sen; 0 when nothing was spent. */
  max: number
  /** The month's expense, in sen. */
  total: number
}

/** Expense per day of `ym` for a Monday-first calendar grid. Income and other months are ignored. */
export function monthCalendar<T extends Tx>(ym: string, txs: readonly T[], amountOf: AmountOf<T> = own): MonthCalendar {
  const [y, m] = parts(`${ym}-01`)
  const sums = new Map<number, number>()
  for (const t of txs) {
    if (t.kind !== 'expense' || !t.date.startsWith(ym)) continue
    const day = Number(t.date.slice(8, 10))
    sums.set(day, (sums.get(day) ?? 0) + amountOf(t))
  }
  const days = Array.from({ length: daysInMonth(ym) }, (_, i) => {
    const day = i + 1
    const date = `${ym}-${pad(day)}`
    return { date, day, weekend: isWeekend(date), amount: sums.get(day) ?? 0 }
  })
  return {
    ym,
    days,
    lead: (new Date(y, m - 1, 1).getDay() + 6) % 7,
    max: Math.max(0, ...days.map((d) => d.amount)),
    total: days.reduce((n, d) => n + d.amount, 0),
  }
}

export type Bucket = {
  total: number
  /** Days counted, including ones with nothing logged. */
  days: number
  /** Average per day in sen, rounded to the sen. 0 when no day is counted. */
  perDay: number
}
export type MonthSplit = { ym: string; weekend: Bucket; weekday: Bucket }
export type WeekendSplit = {
  /** One row per month of `yms`, in that order. */
  months: MonthSplit[]
  weekend: Bucket
  weekday: Bucket
  /** The whole window's expense, in sen. */
  total: number
  /** The weekend's share of it, 0-100. */
  weekendPercent: number
}

export type Verdict = {
  winner: 'weekend' | 'weekday' | 'even'
  /** How many times more a day the winner costs, to one decimal (whole from 10×). Null when the other side spent nothing. */
  ratio: number | null
}

/** Which of weekend and weekday costs more a day, and by how much. Within 10% of each other counts as even. */
export function weekendVerdict({ weekend, weekday }: Pick<WeekendSplit, 'weekend' | 'weekday'>): Verdict {
  const hi = Math.max(weekend.perDay, weekday.perDay)
  const lo = Math.min(weekend.perDay, weekday.perDay)
  if (hi === 0 || hi <= lo * 1.1) return { winner: 'even', ratio: 1 }
  const winner = weekend.perDay > weekday.perDay ? 'weekend' : 'weekday'
  if (lo === 0) return { winner, ratio: null }
  const r = hi / lo
  return { winner, ratio: r >= 10 ? Math.round(r) : Math.round(r * 10) / 10 }
}

const bucket = (total: number, days: number): Bucket => ({ total, days, perDay: days ? Math.round(total / days) : 0 })

/**
 * Weekend (Sat + Sun) against weekday spending for the months `yms`. Compared per day, because a month has about
 * three weekdays for every weekend day. Only days up to `today` count, and only expenses dated on or before it, so a
 * month in progress isn't judged on part of its days while carrying all of its spending. A day with nothing logged
 * is a zero-spend day.
 */
export function weekendSplit<T extends Tx>(txs: readonly T[], yms: readonly string[], today: string, amountOf: AmountOf<T> = own): WeekendSplit {
  const currentYm = today.slice(0, 7)
  const sums = new Map(yms.map((ym) => [ym, { weekend: 0, weekday: 0 }]))
  for (const t of txs) {
    const row = sums.get(t.date.slice(0, 7))
    if (t.kind !== 'expense' || t.date > today || !row) continue
    if (isWeekend(t.date)) row.weekend += amountOf(t)
    else row.weekday += amountOf(t)
  }
  const months = yms.map((ym) => {
    // A month already over counts every day; the current one up to today; a later one none.
    const last = ym < currentYm ? daysInMonth(ym) : ym === currentYm ? Number(today.slice(8, 10)) : 0
    let weekendDays = 0
    for (let d = 1; d <= last; d++) if (isWeekend(`${ym}-${pad(d)}`)) weekendDays++
    const row = sums.get(ym)!
    return { ym, weekend: bucket(row.weekend, weekendDays), weekday: bucket(row.weekday, last - weekendDays) }
  })
  const sum = (pick: (m: MonthSplit) => Bucket) => months.reduce((n, m) => ({ total: n.total + pick(m).total, days: n.days + pick(m).days }), { total: 0, days: 0 })
  const weekendSum = sum((m) => m.weekend)
  const weekdaySum = sum((m) => m.weekday)
  const weekend = bucket(weekendSum.total, weekendSum.days)
  const weekday = bucket(weekdaySum.total, weekdaySum.days)
  const total = weekend.total + weekday.total
  return { months, weekend, weekday, total, weekendPercent: total ? Math.round((weekend.total / total) * 100) : 0 }
}

/**
 * How strongly to tint a calendar day: 0 when nothing was spent, else 1-4. The steps are spaced geometrically from
 * one whole unit up to `max` (the month's busiest day), so one big fixed cost doesn't leave every other day on the
 * lightest step. `unit` is one whole unit in the same minor units as the amounts (100 sen).
 */
export function tintStep(amount: number, max: number, unit: number): number {
  if (amount <= 0 || max <= 0) return 0
  if (max <= unit) return 4
  const share = Math.log(Math.max(amount, unit) / unit) / Math.log(max / unit)
  return Math.min(4, Math.max(1, Math.ceil(share * 4)))
}

/**
 * The amount that gets the deepest tint: the 90th percentile of the days with spending (nearest rank), so one
 * outlier doesn't push every other day onto the two lightest steps. With fewer than 10 such days it's the busiest
 * day, as a percentile of so few days is just noise. Days above it share the top step.
 */
export function tintScale(days: { amount: number }[]): number {
  const spent = days.map((d) => d.amount).filter((a) => a > 0).sort((a, b) => a - b)
  if (spent.length < 10) return spent[spent.length - 1] ?? 0
  return spent[Math.ceil(spent.length * 0.9) - 1]
}

/**
 * A calendar cell's amount, short enough for a ~40px cell: "12", "1.2k", "15k". `digits` is the currency's decimal
 * places. The exact amount is shown when the day is tapped.
 */
export function compactAmount(amount: number, digits = 2): string {
  const whole = amount / 10 ** digits
  const rounded = Math.round(whole)
  // A day with a little spending is never "0", which would read as nothing spent.
  if (amount > 0 && rounded < 1) return '<1'
  if (rounded < 1000) return String(rounded)
  const k = whole / 1000
  // Past 9.95k the tenth is dropped: "10k", never "10.0k".
  return k < 9.95 ? `${k.toFixed(1)}k` : `${Math.round(k)}k`
}
