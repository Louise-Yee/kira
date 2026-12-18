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

const cacheKey = (uid: string, ym: string) => `kira.carried.${uid}.${ym}`

/** The last carried balance this device got for the month, so offline (or while loading) a recent one still shows. */
function readCached(uid: string, ym: string): number | undefined {
  try {
    const raw = localStorage.getItem(cacheKey(uid, ym))
    const n = raw === null ? NaN : Number(raw)
    return Number.isInteger(n) ? n : undefined
  } catch {
    return undefined
  }
}

function writeCached(uid: string, ym: string, sen: number) {
  try {
    localStorage.setItem(cacheKey(uid, ym), String(sen))
  } catch {
    // storage blocked: the balance is just asked for again next time
  }
}

/**
 * The balance brought into month `ym` (income minus expense of everything before it), in RM sen. Not a listener: it
 * asks the server when `ym` changes and whenever `version` does (see `carryVersion`), keeping the previous value until
 * the new one is in. While it loads, and when the server can't be reached, it is the last one this device got for that
 * month, or undefined if there is none. `version` undefined waits (the transactions it is made from haven't loaded).
 */
export function useCarried(uid: string, ym: string, version: string | undefined): number | undefined {
  const key = `${uid}|${ym}`
  const [state, setState] = useState<{ key: string; sen: number }>()
  useEffect(() => {
    if (version === undefined) return
    let live = true
    fetchCarrySums(uid, ym).then(
      (sums) => {
        const sen = carriedSen(sums)
        writeCached(uid, ym, sen)
        if (live) setState({ key, sen })
      },
      (e) => live && reportError(e instanceof Error ? e : new Error('carry-over aggregation failed')),
    )
    return () => {
      live = false
    }
  }, [uid, ym, key, version])
  // Another month's value would be wrong here.
  return state?.key === key ? state.sen : readCached(uid, ym)
}
