// Pure: no React or Firebase imports, so scripts/check-category-pick.ts runs under plain node.
import type { Kind } from './db/types.ts'

type Pickable = { id: string; kind: Kind }

/**
 * The category to start from when a form opens or its kind changes: the first of `prefer` (in order, e.g. the
 * category being edited, then the last one used) that is in `categories` and of `kind`, else the first category of
 * that kind, else null. Callers filter out archived categories first.
 */
export function pickCategory(categories: readonly Pickable[], kind: Kind, prefer: readonly (string | null | undefined)[]): string | null {
  const ofKind = categories.filter((c) => c.kind === kind)
  for (const id of prefer) {
    if (id && ofKind.some((c) => c.id === id)) return id
  }
  return ofKind[0]?.id ?? null
}
