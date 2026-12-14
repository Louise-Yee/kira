// Self-check for the amount keypad's arithmetic: node scripts/check-calc.ts
import assert from 'node:assert/strict'
import { calcKeyFor, calcProblem, canDot, expressionText, pressCalc, startCalc, totalOf, type Calc, type CalcKey } from '../src/lib/calc.ts'

/** Presses the keys in order ("+" "-" "*" "/" "=" "." "back" and digits), starting from `sen`. */
const run = (sen: number, keys: string, digits = 2): Calc =>
  keys.split(' ').filter(Boolean).reduce<Calc>((c, k) => pressCalc(c, k as CalcKey, digits), startCalc(sen))
const total = (sen: number, keys: string, digits = 2) => totalOf(run(sen, keys, digits), digits)

// TNG until an operator: digits fill from the right, back drops one.
assert.equal(total(0, '1'), 1)
assert.equal(total(0, '1 2 3'), 123)
assert.equal(total(123, 'back'), 12)
assert.equal(run(0, '1 2').mode, 'tng')
assert.equal(expressionText(run(0, '1 2')), null)
// "." and "=" do nothing in TNG mode; an operator on an empty amount is ignored.
assert.deepEqual(run(0, '5 .'), startCalc(5))
assert.deepEqual(run(0, '5 ='), startCalc(5))
assert.deepEqual(run(0, '+'), startCalc(0))
assert.equal(canDot(startCalc(5), 2), false)

// The first amount stays as shown (5 is 0.05), then typing is free-form: 8 is 8.00.
assert.equal(expressionText(run(5, '+')), '0.05 +')
assert.equal(total(5, '+ 8'), 805)
// The user's example: 2.80 + 8.5.
assert.equal(expressionText(run(280, '+ 8 . 5')), '2.80 + 8.5')
assert.equal(total(280, '+ 8 . 5'), 1130)
assert.equal(canDot(run(280, '+'), 2), true)

// Precedence, with exact fractions: 1 ÷ 3 × 3 is 1, not 0.99.
assert.equal(total(200, '+ 3 * 4'), 1400)
assert.equal(total(100, '/ 3 * 3'), 100)
assert.equal(total(1250, '/ 3'), 417) // 4.1666… rounds half up
assert.equal(total(1000, '/ 8'), 125)
assert.equal(total(1000, '/ 16'), 63) // 0.625 -> 0.63
assert.equal(total(1000, '* 0 . 0 7 5'), 75) // 7.5% of 10.00
assert.equal(total(1000, '* 1 . 5'), 1500)

// Negative results are 0, worked out over the whole expression: 2 - 5 + 10 is 7.
assert.equal(total(2, '- 5'), 0)
assert.equal(total(200, '- 5 + 1 0'), 700)
assert.equal(total(200, '- 5'), 0)

// Dividing by zero: 0, with a reason.
assert.equal(total(500, '/ 0'), 0)
assert.equal(calcProblem(run(500, '/ 0')), "Can't divide by 0.")
assert.equal(calcProblem(run(500, '/ 2')), null)
assert.equal(calcProblem(startCalc(500)), null)

// A dangling operator is left out; two in a row replace each other.
assert.equal(total(280, '+'), 280)
assert.equal(total(280, '+ -  5'), 0) // 2.80 - 5
assert.equal(expressionText(run(280, '+ -')), '2.80 −')
assert.equal(total(280, '+ * 2'), 560)

// "=" collapses to one amount and goes back to TNG mode: more digits append as they do on a fresh amount.
assert.deepEqual(run(280, '+ 8 . 5 ='), startCalc(1130))
assert.equal(total(280, '+ 8 . 5 = 1'), 11301)

// Free-form operands: no leading zeros, one dot, 9 whole digits, 4 decimals.
assert.equal(expressionText(run(100, '+ 0 5')), '1.00 + 5')
assert.equal(expressionText(run(100, '+ . 5')), '1.00 + 0.5')
assert.equal(expressionText(run(100, '+ 5 . .')), '1.00 + 5.')
assert.equal(expressionText(run(100, '+ 1 2 3 4 5 6 7 8 9 0')), '1.00 + 123456789')
assert.equal(expressionText(run(100, '+ 0 . 1 2 3 4 5')), '1.00 + 0.1234')
assert.equal(total(100, '+ 5 .'), 600) // "5." counts as 5

// Backspace: a typed character, then the operator, then back to TNG mode.
assert.equal(expressionText(run(280, '+ 8 back')), '2.80 +')
assert.equal(expressionText(run(280, '+ 8 back back')), null)
assert.deepEqual(run(280, '+ 8 back back'), startCalc(280))
assert.equal(expressionText(run(280, '+ 8 . 5 back')), '2.80 + 8.')
assert.equal(expressionText(run(280, '+ 8 + 3 back back')), '2.80 + 8')

// The result is capped at 9 digits.
assert.equal(total(999_999_999, '* 9'), 999_999_999)
assert.equal(total(999_999_999, '+ 9 9 9'), 999_999_999)

// Currencies without decimals: no ".", whole units.
assert.equal(canDot(run(500, '+', 0), 0), false)
assert.equal(total(500, '+ 3', 0), 503)
assert.equal(total(500, '+ 3 . 5', 0), 535) // "." ignored: 3 then 5 -> 35
assert.equal(total(1000, '/ 3', 0), 333)
// Three decimals (KWD).
assert.equal(total(1500, '+ 0 . 5 0 5', 3), 2005)
assert.equal(total(1000, '/ 3', 3), 333)

// Physical keys
assert.equal(calcKeyFor('7'), '7')
assert.equal(calcKeyFor('+'), '+')
assert.equal(calcKeyFor('-'), '-')
assert.equal(calcKeyFor('*'), '*')
assert.equal(calcKeyFor('x'), '*')
assert.equal(calcKeyFor('X'), '*')
assert.equal(calcKeyFor('/'), '/')
assert.equal(calcKeyFor('.'), '.')
assert.equal(calcKeyFor('='), '=')
assert.equal(calcKeyFor('Enter'), '=')
assert.equal(calcKeyFor('Backspace'), 'back')
assert.equal(calcKeyFor('a'), null)
assert.equal(calcKeyFor('Tab'), null)
assert.equal(calcKeyFor('10'), null)

console.log('calc ok')
