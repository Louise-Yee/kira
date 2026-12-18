// Pure carry-over maths (type-only imports besides money) so scripts/check-carry.ts can run it under plain node.
import type { Transaction } from '@/lib/db'
import { convert, HOME } from './money.ts'

/** What the server summed over every transaction dated before a month, in RM sen. The deleted ones are counted
 *  separately because an aggregation can't leave out soft-deleted documents. */
export type CarrySums = { income: number; expense: number; deletedIncome: number; deletedExpense: number }

type Tx = Pick<Transaction, 'kind' | 'amount' | 'date'>

/**
 * Changes whenever a transaction dated before `before` is added, removed or edited in amount, kind or date, so the
 * carried balance is asked for again then. `transactions` are the live ones already loaded (they never hold deleted ones).
 */
export function carryVersion(transactions: readonly Tx[], before: string): string {
  let n = 0
  let income = 0
  let expense = 0
  for (const t of transactions) {
    if (t.date >= before) continue
    n++
    if (t.kind === 'income') income += t.amount
    else expense += t.amount
  }
  return `${n}:${income}:${expense}`
}

/** The balance brought into a month, in RM sen: income minus expense of everything before it, deleted ones left out. */
export const carriedSen = (s: CarrySums): number => s.income - s.deletedIncome - (s.expense - s.deletedExpense)

/**
 * The carried balance in the display currency. RM is exact. A foreign currency converts at one `rate` (display units
 * per 1 RM), so it is approximate; null when there is no rate to convert with.
 */
export function carriedIn(sen: number, currency: string, rate: number | null): number | null {
  if (currency === HOME) return sen
  return rate ? convert(sen, HOME, currency, rate) : null
}
