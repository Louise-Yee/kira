// Self-check for which category a form starts from: node scripts/check-category-pick.ts
import assert from 'node:assert/strict'
import { pickCategory } from '../src/lib/category-pick.ts'

const cats = [
  { id: 'food', kind: 'expense' as const },
  { id: 'rent', kind: 'expense' as const },
  { id: 'salary', kind: 'income' as const },
  { id: 'side', kind: 'income' as const },
]

// The first preferred id that exists, for that kind.
assert.equal(pickCategory(cats, 'expense', ['rent']), 'rent')
assert.equal(pickCategory(cats, 'income', ['side']), 'side')
// Order of preference: the category being edited beats the last one used.
assert.equal(pickCategory(cats, 'expense', ['rent', 'food']), 'rent')
// A preferred id that is gone, archived (filtered out by the caller) or of the other kind is skipped.
assert.equal(pickCategory(cats, 'expense', ['gone', 'rent']), 'rent')
assert.equal(pickCategory(cats, 'expense', ['salary']), 'food')
assert.equal(pickCategory(cats, 'income', ['rent']), 'salary')
// Nothing preferred, or nothing usable: the first of the kind.
assert.equal(pickCategory(cats, 'expense', []), 'food')
assert.equal(pickCategory(cats, 'expense', [null, undefined]), 'food')
assert.equal(pickCategory(cats, 'income', ['gone']), 'salary')
// No category of that kind at all.
assert.equal(pickCategory([{ id: 'food', kind: 'expense' }], 'income', ['food']), null)
assert.equal(pickCategory([], 'expense', ['food']), null)
console.log('category-pick ok')
