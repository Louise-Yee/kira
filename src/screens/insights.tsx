import { useMemo, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { EmptyState } from '@/components/empty-state'
import { MonthSwitcher } from '@/components/month-switcher'
import { PageHeader } from '@/components/page-header'
import { SpendCalendar } from '@/components/spend-calendar'
import { Toggle } from '@/components/toggle'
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
  // Rent and subscriptions land on fixed dates whatever the day is, so they can drown out the weekend pattern.
  const [leaveOutRecurring, setLeaveOutRecurring] = useState(false)
  // Same rates as Home, so the two screens always agree on what an amount is worth.
  const view = shownIn(display, useRateSeries(display, ym < trend.months[0] ? ym : trend.months[0], currentYm))
  // A month older than the window falls back to its own listener, as on Home.
  const monthAll = useMonthWithin(uid, ym, currentYm, trend.transactions)
  const windowAll = trend.transactions
  const hasRecurring = !!windowAll?.some((x) => x.recurringId) || !!monthAll?.some((x) => x.recurringId)
  const monthTx = useMemo(() => (leaveOutRecurring ? monthAll?.filter((x) => !x.recurringId) : monthAll), [monthAll, leaveOutRecurring])
  const windowTx = useMemo(() => (leaveOutRecurring ? windowAll?.filter((x) => !x.recurringId) : windowAll), [windowAll, leaveOutRecurring])
  const calendar = monthTx && monthCalendar(ym, monthTx, view.amountOf)
  const split = windowTx && weekendSplit(windowTx, trend.months, today, view.amountOf)

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Insights">
        <MonthSwitcher ym={ym} today={today} onChange={onYm} />
      </PageHeader>

      {/* Only offered once there is a recurring payment to leave out; it stays while on, so it can always be turned off. */}
      {(hasRecurring || leaveOutRecurring) && (
        <section className="rounded-2xl bg-card px-3 py-2">
          <Toggle label="Leave out recurring" checked={leaveOutRecurring} onChange={setLeaveOutRecurring} description="Rent, subscriptions and other repeating payments" />
        </section>
      )}

      {/* Nothing is drawn until the first snapshot, so an empty month never flashes before the data arrives. */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3">
        {calendar && <SpendCalendar calendar={calendar} currency={view.currency} today={today} />}
        {split &&
          (split.total > 0 ? (
            <WeekendVsWeekday split={split} currency={view.currency} today={today} />
          ) : (
            <EmptyState
              icon={CalendarDays}
              text={
                leaveOutRecurring
                  ? 'Nothing is left once recurring payments are out. Turn the switch off to see everything.'
                  : 'Once you have logged some expenses, you will see how your weekend and weekday spending compare.'
              }
            />
          ))}
      </div>
    </div>
  )
}
