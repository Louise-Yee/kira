import type { Kind } from '@/lib/db'
import { pickCategory } from '@/lib/category-pick'

// One key per kind, in this browser only (a saved transaction records it; nothing is synced).
const key = (kind: Kind) => `kira:last-category:${kind}`

/** The category last used for a saved transaction of this kind, or null. It may since have been archived or deleted. */
export function readLastCategory(kind: Kind): string | null {
  try {
    return localStorage.getItem(key(kind))
  } catch {
    return null
  }
}

/**
 * The category a form of this kind starts from: the one being edited (`keepId`, even if archived), else the last one
 * used, else the first. Archived categories are never offered otherwise.
 */
export function startingCategory(categories: readonly { id: string; kind: Kind; archived: boolean }[], kind: Kind, keepId?: string): string | null {
  const usable = categories.filter((c) => !c.archived || c.id === keepId)
  return pickCategory(usable, kind, [keepId, readLastCategory(kind)])
}

export function rememberCategory(kind: Kind, categoryId: string) {
  try {
    localStorage.setItem(key(kind), categoryId)
  } catch {
    // storage blocked: the next form just starts from the first category
  }
}
