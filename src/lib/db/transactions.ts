import { useMemo } from 'react'
import { doc, orderBy, query, where } from 'firebase/firestore'
import { inTrendWindow, monthRange, monthsRange, trendMonths } from '@/lib/date'
import { col, newId, save, softDelete } from './core'
import type { Transaction, TransactionDraft, WithId } from './types'
import { useDocs } from './use-docs'

export const monthQuery = (uid: string, ym: string) => {
  const { start, end } = monthRange(ym)
  return query(col(uid, 'transactions'), where('date', '>=', start), where('date', '<', end), orderBy('date', 'desc'))
}

export const monthsQuery = (uid: string, fromYm: string, toYm: string) => {
  const { start, end } = monthsRange(fromYm, toYm)
  return query(col(uid, 'transactions'), where('date', '>=', start), where('date', '<', end), orderBy('date', 'desc'))
}

/** Transactions of one month, newest first. `enabled: false` skips the listener (undefined until enabled). */
export function useMonth(uid: string, ym: string, enabled = true) {
  const q = useMemo(() => (enabled ? monthQuery(uid, ym) : null), [uid, ym, enabled])
  return useDocs(q)
}

/** Transactions of the whole months fromYm..toYm, newest first, through one listener. */
export function useMonths(uid: string, fromYm: string, toYm: string) {
  const q = useMemo(() => monthsQuery(uid, fromYm, toYm), [uid, fromYm, toYm])
  return useDocs(q)
}

/**
 * Transactions of one month, newest first: taken from `windowTx` (the trend-window listener, which stays up for the
 * whole app) when it covers `ym`, else from a listener for that month alone. Undefined while loading.
 */
export function useMonthWithin(uid: string, ym: string, currentYm: string, windowTx: WithId<Transaction>[] | undefined) {
  const inWindow = inTrendWindow(ym, currentYm)
  const older = useMonth(uid, ym, !inWindow)
  return inWindow ? windowTx?.filter((t) => t.date.startsWith(ym)) : older
}

/**
 * The 6 months ending at `currentYm` and every transaction in them, through one listener.
 * Mount this once, as high as the app goes: Firestore releases a query's target and resume token when its last
 * listener detaches, so a listener mounted per screen re-reads every document in the window on each switch.
 */
export type TrendWindow = {
  /** The months covered, oldest first; the last one is the current month. */
  months: string[]
  /** Every transaction in those months, newest first; undefined while the first snapshot is loading. */
  transactions: WithId<Transaction>[] | undefined
}

export function useTrendWindow(uid: string, currentYm: string): TrendWindow {
  const months = useMemo(() => trendMonths(currentYm), [currentYm])
  return { months, transactions: useMonths(uid, months[0], currentYm) }
}

/** Create (no `existing`) or update a transaction. Keeps createdAt and the recurring/split links when editing. */
export function saveTransaction(uid: string, draft: TransactionDraft, existing?: WithId<Transaction>) {
  const now = Date.now()
  const id = existing?.id ?? newId(uid, 'transactions')
  save(doc(col(uid, 'transactions'), id), {
    ...draft,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    // Firestore rejects undefined fields, so only carry links that exist.
    ...(existing?.recurringId ? { recurringId: existing.recurringId } : {}),
    ...(existing?.occurrence ? { occurrence: existing.occurrence } : {}),
    ...(existing?.splitId ? { splitId: existing.splitId } : {}),
  })
}

/** Soft-delete a transaction. Returns the undo. */
export const deleteTransaction = (uid: string, id: string) => softDelete(doc(col(uid, 'transactions'), id))
