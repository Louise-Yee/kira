import { useEffect, useState } from 'react'
import { getAggregateFromServer, query, sum, where } from 'firebase/firestore'
import { carriedSen, type CarrySums } from '@/lib/carry'
import { monthRange } from '@/lib/date'
import { col, reportError } from './core'
import type { Kind } from './types'

/**
 * RM sen of every `kind` transaction dated before `before`, added up on the server: it costs about one read per 1,000
 * documents, not one each. `deleted` adds up only the soft-deleted ones (an aggregation can't leave them out).
 * Needs the composite indexes in firestore.indexes.json.
 */
async function sumBefore(uid: string, kind: Kind, before: string, deleted: boolean): Promise<number> {
  const q = query(col(uid, 'transactions'), where('kind', '==', kind), where('date', '<', before), ...(deleted ? [where('deletedAt', '>', 0)] : []))
  return (await getAggregateFromServer(q, { total: sum('amount') })).data().total
}

/** Rejects when offline: aggregations always ask the server. */
export async function fetchCarrySums(uid: string, ym: string): Promise<CarrySums> {
  const before = monthRange(ym).start
  const [income, expense, deletedIncome, deletedExpense] = await Promise.all([
    sumBefore(uid, 'income', before, false),
    sumBefore(uid, 'expense', before, false),
    sumBefore(uid, 'income', before, true),
    sumBefore(uid, 'expense', before, true),
  ])
  return { income, expense, deletedIncome, deletedExpense }
}

/**
 * The balance brought into month `ym` (income minus expense of everything before it), in RM sen. Undefined while it
 * loads, and when the server can't be reached. Not a listener: it asks again when `ym` changes and whenever
 * `version` does, so pass something that changes when the transactions do. The old value stays until the new one is in.
 */
export function useCarried(uid: string, ym: string, version: string): number | undefined {
  const [state, setState] = useState<{ ym: string; sen: number }>()
  useEffect(() => {
    let live = true
    fetchCarrySums(uid, ym).then(
      (sums) => live && setState({ ym, sen: carriedSen(sums) }),
      (e) => live && reportError(e instanceof Error ? e : new Error('carry-over aggregation failed')),
    )
    return () => {
      live = false
    }
  }, [uid, ym, version])
  // Another month's value would be wrong here.
  return state?.ym === ym ? state.sen : undefined
}
