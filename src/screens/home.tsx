import { useState } from 'react'
import { toastUndo } from '@/lib/toast'
import { deleteTransaction, saveTransaction, useCarried, useCategories, useMonthWithin, type Transaction, type TrendWindow, type WithId } from '@/lib/db'
import { carriedIn, carryVersion } from '@/lib/carry'
import { monthlyTotals } from '@/lib/chart-data'
import { monthRange } from '@/lib/date'
import { rateOn, shownIn } from '@/lib/display'
import { useDisplayCurrency } from '@/lib/display-currency'
import { useRateSeries } from '@/lib/fx'
import type { AppUser } from '@/lib/firebase'
import { totals } from '@/lib/month-summary'
import { usePushWidget } from '@/lib/widget'
import { Fab } from '@/components/fab'
import { TransactionPage } from '@/components/transaction-page'
import { MonthView } from '@/screens/month-view'

/** `today` and `ym` live in the shell; `trend` is the shell's 6-month listener (see `useTrendWindow` in `@/lib/db`). */
export function Home({ user, today, ym, onYm, addRequest, trend }: { user: AppUser; today: string; ym: string; onYm: (ym: string) => void; addRequest: number; trend: TrendWindow }) {
  const categories = useCategories(user.uid) ?? []
  const currentYm = today.slice(0, 7)
  // A month older than the window falls back to its own listener.
  const transactions = useMonthWithin(user.uid, ym, currentYm, trend.transactions)
  // Totals in the display currency, each transaction at the rate on its own date.
  const display = useDisplayCurrency()
  const series = useRateSeries(display, ym < trend.months[0] ? ym : trend.months[0], currentYm)
  const view = shownIn(display, series)
  // The balance brought in from before this month, asked for again when a transaction dated before it changes.
  const carriedRm = useCarried(user.uid, ym, trend.transactions && carryVersion(trend.transactions, monthRange(ym).start))
  // Converted at the rate on the month's first day (one for all the months before, and the same whenever it is looked
  // at), so a foreign currency is approximate.
  const carried = carriedRm === undefined ? undefined : (carriedIn(carriedRm, view.currency, rateOn(series, monthRange(ym).start)) ?? undefined)
  // `open` and `tx` are separate so the sheet keeps its title while it slides out.
  const [sheet, setSheet] = useState<{ open: boolean; tx?: WithId<Transaction> }>({ open: false })

  // addRequest counts up each time the widget's "+" is tapped; open the sheet once per bump.
  const [seenRequest, setSeenRequest] = useState(0)
  if (addRequest !== seenRequest) {
    setSeenRequest(addRequest)
    setSheet({ open: true })
  }
  const thisMonthTx = trend.transactions?.filter((t) => t.date.startsWith(currentYm))
  usePushWidget(currentYm, thisMonthTx && totals(thisMonthTx), thisMonthTx && totals(thisMonthTx, view.amountOf), view.currency)

  return (
    <>
      <MonthView
        name={user.displayName?.split(' ')[0] ?? 'there'}
        ym={ym}
        today={today}
        onMonthChange={onYm}
        transactions={transactions}
        categories={categories}
        trend={trend.transactions && monthlyTotals(trend.transactions, trend.months, view.amountOf)}
        view={view}
        carried={carried}
        onAdd={() => setSheet({ open: true })}
        onEdit={(tx) => setSheet({ open: true, tx })}
      />
      <Fab label="Add" onClick={() => setSheet({ open: true })} />
      <TransactionPage
        open={sheet.open}
        onClose={() => setSheet((s) => ({ ...s, open: false }))}
        categories={categories}
        initial={sheet.tx}
        onSave={(draft) => saveTransaction(user.uid, draft, sheet.tx)}
        onDelete={() => sheet.tx && toastUndo('Transaction deleted', deleteTransaction(user.uid, sheet.tx.id))}
      />
    </>
  )
}
