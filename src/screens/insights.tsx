import { CalendarDays } from 'lucide-react'
import { EmptyState } from '@/components/empty-state'
import { MonthSwitcher } from '@/components/month-switcher'
import { PageHeader } from '@/components/page-header'
import { SpendCalendar } from '@/components/spend-calendar'
import { WeekendVsWeekday } from '@/components/weekend-vs-weekday'
import { useMonthWithin, type TrendWindow } from '@/lib/db'
import { shownIn } from '@/lib/display'
import { useDisplayCurrency } from '@/lib/display-currency'
import { useRateSeries } from '@/lib/fx'
import { monthCalendar, weekendSplit } from '@/lib/insights'

/**
 * Two views for deciding on a credit card: what was spent on each day of a month, and weekend against weekday
 * spending over the window. `ym` is the shell's month (the same one Home shows), `trend` its 6-month listener.
 */
export function InsightsScreen({ uid, today, ym, onYm, trend }: { uid: string; today: string; ym: string; onYm: (ym: string) => void; trend: TrendWindow }) {
  const display = useDisplayCurrency()
  const currentYm = today.slice(0, 7)
  // Same rates as Home, so the two screens always agree on what an amount is worth.
  const view = shownIn(display, useRateSeries(display, ym < trend.months[0] ? ym : trend.months[0], currentYm))
  // A month older than the window falls back to its own listener, as on Home.
  const monthTx = useMonthWithin(uid, ym, currentYm, trend.transactions)
  const calendar = monthTx && monthCalendar(ym, monthTx, view.amountOf)
  const split = trend.transactions && weekendSplit(trend.transactions, trend.months, today, view.amountOf)

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Insights">
        <MonthSwitcher ym={ym} today={today} onChange={onYm} />
      </PageHeader>

      {/* Nothing is drawn until the first snapshot, so an empty month never flashes before the data arrives. */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3">
        {calendar && <SpendCalendar calendar={calendar} currency={view.currency} today={today} />}
        {split &&
          (split.total > 0 ? (
            <WeekendVsWeekday split={split} currency={view.currency} today={today} />
          ) : (
            <EmptyState icon={CalendarDays} text="Once you have logged some expenses, you will see how your weekend and weekday spending compare." />
          ))}
      </div>
    </div>
  )
}
