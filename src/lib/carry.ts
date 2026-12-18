// Pure carry-over maths (type-only imports besides money) so scripts/check-carry.ts can run it under plain node.
import { convert, HOME } from './money.ts'

/** What the server summed over every transaction dated before a month, in RM sen. The deleted ones are counted
 *  separately because an aggregation can't leave out soft-deleted documents. */
export type CarrySums = { income: number; expense: number; deletedIncome: number; deletedExpense: number }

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
