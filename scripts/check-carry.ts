// Self-check for carry-over maths: node scripts/check-carry.ts
import assert from 'node:assert/strict'
import { carriedIn, carriedSen } from '../src/lib/carry.ts'

// income minus expense, the soft-deleted ones taken back out
assert.equal(carriedSen({ income: 0, expense: 0, deletedIncome: 0, deletedExpense: 0 }), 0) // nothing before the month
assert.equal(carriedSen({ income: 100000, expense: 40000, deletedIncome: 0, deletedExpense: 0 }), 60000)
assert.equal(carriedSen({ income: 1000, expense: 10330, deletedIncome: 0, deletedExpense: 0 }), -9330) // overspent carries as negative
assert.equal(carriedSen({ income: 100000, expense: 40000, deletedIncome: 20000, deletedExpense: 5000 }), 45000)
// a deleted expense that was the only thing: it no longer counts, so the balance goes back up
assert.equal(carriedSen({ income: 0, expense: 5000, deletedIncome: 0, deletedExpense: 5000 }), 0)

// display currency: RM as stored, foreign at one rate, none without a rate
assert.equal(carriedIn(-9330, 'MYR', null), -9330)
assert.equal(carriedIn(-9330, 'MYR', 0.31), -9330) // the rate is ignored for RM
assert.equal(carriedIn(10000, 'SGD', 0.31), 3100)
assert.equal(carriedIn(-10000, 'SGD', 0.31), -3100)
assert.equal(carriedIn(10000, 'SGD', null), null)

console.log('check-carry: ok')
