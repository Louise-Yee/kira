// The amount keypad's arithmetic: pure, no React or Firebase imports, so scripts/check-calc.ts runs under plain node.
//
// Two modes. TNG (digits fill from the right, 5 -> 0.05) until the first operator; then free-form (5 is 5, "." for
// decimals). Operands are exact fractions (no floats) and only the final result is rounded to the currency's minor unit.
import { pressKey, senToDecimal } from './money.ts'

export type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
export type Op = '+' | '-' | '*' | '/'
export type CalcKey = Digit | '.' | 'back' | '=' | Op

export type Calc =
  | { mode: 'tng'; sen: number }
  /** `parts[i]` is the text of the i-th operand and `ops[i]` sits between `parts[i]` and `parts[i + 1]`. The last part is empty while an operator waits for its operand. */
  | { mode: 'expr'; parts: string[]; ops: Op[] }

export const startCalc = (sen: number): Calc => ({ mode: 'tng', sen })

const MAX_SEN = 999_999_999n // 9 digits, as in digitsToSen
const OPERAND = /^\d{1,9}(\.\d{0,4})?$/ // up to 9 whole digits and 4 decimals (so "× 0.075" works)
const SYMBOL: Record<Op, string> = { '+': '+', '-': '−', '*': '×', '/': '÷' }

const isOp = (key: CalcKey): key is Op => key === '+' || key === '-' || key === '*' || key === '/'

// --- exact fractions -------------------------------------------------------------------------------------------

type Frac = { n: bigint; d: bigint }

const gcd = (a: bigint, b: bigint): bigint => {
  let x = a < 0n ? -a : a
  let y = b < 0n ? -b : b
  while (y) [x, y] = [y, x % y]
  return x
}

function frac(n: bigint, d: bigint): Frac {
  const g = gcd(n, d) || 1n
  return d < 0n ? { n: -n / g, d: -d / g } : { n: n / g, d: d / g }
}

/** "12.5" -> 25/2, "5." -> 5, "" -> null. */
function parse(text: string): Frac | null {
  const [whole = '', decimals = ''] = text.split('.')
  if (!whole && !decimals) return null
  return frac(BigInt(whole + decimals || '0'), 10n ** BigInt(decimals.length))
}

/** The value of the expression (a dangling operator is left out), or `null` after a division by zero. */
function evaluate(parts: readonly string[], ops: readonly Op[]): Frac | null {
  const dangling = parts.length > 1 && parts[parts.length - 1] === ''
  const nums = (dangling ? parts.slice(0, -1) : parts).map((p) => parse(p) ?? frac(0n, 1n))
  const os = dangling ? ops.slice(0, -1) : ops
  // × and ÷ first, left to right; what is left is a chain of + and −.
  const terms: Frac[] = [nums[0]]
  const adds: Op[] = []
  for (const [i, op] of os.entries()) {
    const b = nums[i + 1]
    const a = terms[terms.length - 1]
    if (op === '*') terms[terms.length - 1] = frac(a.n * b.n, a.d * b.d)
    else if (op === '/') {
      if (b.n === 0n) return null
      terms[terms.length - 1] = frac(a.n * b.d, a.d * b.n)
    } else {
      adds.push(op)
      terms.push(b)
    }
  }
  return adds.reduce((acc, op, i) => {
    const b = terms[i + 1]
    return op === '+' ? frac(acc.n * b.d + b.n * acc.d, acc.d * b.d) : frac(acc.n * b.d - b.n * acc.d, acc.d * b.d)
  }, terms[0])
}

/** Round half up to the minor unit; negatives count as 0 and the 9-digit cap applies. */
function toSen(f: Frac, digits: number): number {
  if (f.n <= 0n) return 0
  const unit = 10n ** BigInt(digits)
  const sen = (f.n * unit * 2n + f.d) / (f.d * 2n)
  return Number(sen > MAX_SEN ? MAX_SEN : sen)
}

// --- the keypad ------------------------------------------------------------------------------------------------

/** What the amount is right now, in minor units: the number itself, or the expression worked out. */
export function totalOf(c: Calc, digits: number): number {
  if (c.mode === 'tng') return c.sen
  const value = evaluate(c.parts, c.ops)
  return value ? toSen(value, digits) : 0
}

/** The typed expression ("2.80 + 8.5"), or null while it's a plain number. */
export function expressionText(c: Calc): string | null {
  if (c.mode === 'tng') return null
  return c.parts.map((p, i) => (i === 0 ? p : `${SYMBOL[c.ops[i - 1]]} ${p}`.trim())).join(' ')
}

/** Why the total can't be trusted ("Can't divide by 0."), or null. */
export function calcProblem(c: Calc): string | null {
  return c.mode === 'expr' && evaluate(c.parts, c.ops) === null ? "Can't divide by 0." : null
}

/** A physical keyboard key (`KeyboardEvent.key`) as a calculator key, or null when it isn't one. `x` and `*` both mean ×. */
export function calcKeyFor(key: string): CalcKey | null {
  if (/^\d$/.test(key)) return key as Digit
  switch (key) {
    case '+':
    case '-':
    case '*':
    case '/':
    case '.':
    case '=':
      return key
    case 'x':
    case 'X':
      return '*'
    case 'Enter':
      return '='
    case 'Backspace':
      return 'back'
    default:
      return null
  }
}

/** The decimal point only works while doing arithmetic, in a currency that has decimals. */
export const canDot = (c: Calc, digits: number): boolean => c.mode === 'expr' && digits > 0

/** One press on the keypad. `digits` is the currency's minor-unit digits (2 for RM, 0 for JPY). */
export function pressCalc(c: Calc, key: CalcKey, digits: number): Calc {
  if (c.mode === 'tng') {
    if (isOp(key)) return c.sen > 0 ? { mode: 'expr', parts: [senToDecimal(c.sen, digits), ''], ops: [key] } : c
    if (key === '=' || key === '.') return c
    return { mode: 'tng', sen: pressKey(c.sen, key) }
  }

  const last = c.parts.length - 1
  const part = c.parts[last]
  const withLast = (text: string): Calc => ({ mode: 'expr', parts: [...c.parts.slice(0, last), text], ops: c.ops })

  if (isOp(key)) {
    // Two operators in a row: the second one replaces the first.
    if (part === '') return { mode: 'expr', parts: c.parts, ops: [...c.ops.slice(0, -1), key] }
    return { mode: 'expr', parts: [...c.parts, ''], ops: [...c.ops, key] }
  }
  if (key === '=') return { mode: 'tng', sen: totalOf(c, digits) }
  if (key === 'back') {
    if (part !== '') return withLast(part.slice(0, -1))
    // Nothing typed after the operator: take the operator back.
    const parts = c.parts.slice(0, -1)
    const ops = c.ops.slice(0, -1)
    return ops.length === 0 ? { mode: 'tng', sen: totalOf({ mode: 'expr', parts, ops }, digits) } : { mode: 'expr', parts, ops }
  }
  if (key === '.') {
    if (digits === 0 || part.includes('.')) return c
    return withLast(part === '' ? '0.' : `${part}.`)
  }
  const next = part === '0' ? key : part + key
  return OPERAND.test(next) ? withLast(next) : c
}
