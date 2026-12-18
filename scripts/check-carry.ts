// Self-check for carry-over maths: node scripts/check-carry.ts
import assert from 'node:assert/strict'
import { carriedIn, carriedSen, carryVersion } from '../src/lib/carry.ts'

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

// carryVersion: moves only when something dated before the month changes
const tx = (kind: 'income' | 'expense', amount: number, date: string) => ({ kind, amount, date })
const base = [tx('income', 1000, '2026-10-05'), tx('expense', 400, '2026-10-10'), tx('expense', 50, '2026-11-02')]
const v = carryVersion(base, '2026-11-01')
assert.equal(v, '2:1000:400') // the November one is not before November
assert.equal(carryVersion([], '2026-11-01'), '0:0:0')
assert.notEqual(carryVersion([...base, tx('expense', 1, '2026-10-31')], '2026-11-01'), v) // added before
assert.equal(carryVersion([...base, tx('expense', 1, '2026-11-30')], '2026-11-01'), v) // added in or after the month
assert.notEqual(carryVersion([tx('income', 1100, '2026-10-05'), base[1]], '2026-11-01'), v) // amount edited
assert.notEqual(carryVersion([tx('income', 1000, '2026-11-05'), base[1]], '2026-11-01'), v) // moved out of the months before
assert.notEqual(carryVersion([tx('expense', 1000, '2026-10-05'), tx('income', 400, '2026-10-10')], '2026-11-01'), v) // kinds swapped

console.log('check-carry: ok')
