// Self-check for the insights maths: node scripts/check-insights.ts
import assert from 'node:assert/strict'
import { compactAmount, daysInMonth, isWeekend, monthCalendar, tintStep, tintScale, weekendSplit, weekendVerdict } from '../src/lib/insights.ts'

const side = (perDay: number) => ({ total: perDay, days: 1, perDay })
// weekendVerdict: who costs more a day, and by how many times
assert.deepEqual(weekendVerdict({ weekend: side(12767), weekday: side(7801) }), { winner: 'weekend', ratio: 1.6 })
assert.deepEqual(weekendVerdict({ weekend: side(1000), weekday: side(1300) }), { winner: 'weekday', ratio: 1.3 })
assert.deepEqual(weekendVerdict({ weekend: side(1050), weekday: side(1000) }), { winner: 'even', ratio: 1 }) // within 10%
assert.deepEqual(weekendVerdict({ weekend: side(0), weekday: side(1000) }), { winner: 'weekday', ratio: null })
assert.deepEqual(weekendVerdict({ weekend: side(0), weekday: side(0) }), { winner: 'even', ratio: 1 })
assert.deepEqual(weekendVerdict({ weekend: side(25000), weekday: side(1000) }), { winner: 'weekend', ratio: 25 }) // whole from 10×

const tx = (kind: 'expense' | 'income', amount: number, date: string) => ({ kind, amount, date })

// weekends
assert.equal(isWeekend('2026-12-05'), true) // Saturday
assert.equal(isWeekend('2026-12-06'), true) // Sunday
assert.equal(isWeekend('2026-12-07'), false) // Monday
assert.equal(isWeekend('2026-12-04'), false) // Friday
assert.equal(isWeekend('2026-11-29'), true)

// monthCalendar: Monday-first grid, expense only, one entry per day
const nov = monthCalendar('2026-11', [
  tx('expense', 500, '2026-11-01'),
  tx('expense', 300, '2026-11-01'),
  tx('expense', 1200, '2026-11-17'),
  tx('income', 99999, '2026-11-05'),
  tx('expense', 99999, '2026-10-31'),
  tx('expense', 99999, '2026-12-01'),
])
assert.equal(nov.ym, '2026-11')
assert.equal(nov.lead, 6) // 1 Nov 2026 is a Sunday, the last column
assert.equal(nov.days.length, 30)
assert.deepEqual(nov.days[0], { date: '2026-11-01', day: 1, weekend: true, amount: 800 })
assert.deepEqual(nov.days[16], { date: '2026-11-17', day: 17, weekend: false, amount: 1200 })
assert.equal(nov.days[4].amount, 0) // the income day
assert.equal(nov.max, 1200)
assert.equal(nov.total, 2000)

assert.equal(monthCalendar('2026-12', []).lead, 1) // 1 Dec 2026 is a Tuesday
assert.equal(monthCalendar('2026-02', []).days.length, 28)
assert.equal(monthCalendar('2024-02', []).days.length, 29)
assert.deepEqual(monthCalendar('2026-11', []), { ym: '2026-11', days: nov.days.map((d) => ({ ...d, amount: 0 })), lead: 6, max: 0, total: 0 })

// weekendSplit: per-day averages over the days that have happened
const yms = ['2026-09', '2026-10', '2026-11', '2026-12']
const split = weekendSplit(
  [
    tx('expense', 2200, '2026-10-07'), // a Wednesday: 22 weekdays in October -> RM 1.00 a day
    tx('expense', 900, '2026-11-07'), // a Saturday: 9 weekend days in November -> RM 1.00 a day
    tx('expense', 2100, '2026-11-10'), // a Tuesday: 21 weekdays in November -> RM 1.00 a day
    tx('expense', 600, '2026-12-05'), // Saturday: 2 weekend days so far -> RM 3.00 a day
    tx('expense', 500, '2026-12-07'), // Monday: 5 weekdays so far -> RM 1.00 a day
    tx('expense', 9999, '2026-12-20'), // not spent yet
    tx('income', 9999, '2026-11-01'),
    tx('expense', 9999, '2026-08-31'), // outside the window
  ],
  yms,
  '2026-12-07',
)
assert.deepEqual(split.months[0], { ym: '2026-09', weekend: { total: 0, days: 8, perDay: 0 }, weekday: { total: 0, days: 22, perDay: 0 } })
assert.deepEqual(split.months[1].weekend, { total: 0, days: 9, perDay: 0 })
assert.deepEqual(split.months[1].weekday, { total: 2200, days: 22, perDay: 100 })
assert.deepEqual(split.months[2].weekend, { total: 900, days: 9, perDay: 100 })
assert.deepEqual(split.months[2].weekday, { total: 2100, days: 21, perDay: 100 })
assert.deepEqual(split.months[3].weekend, { total: 600, days: 2, perDay: 300 })
assert.deepEqual(split.months[3].weekday, { total: 500, days: 5, perDay: 100 })
assert.deepEqual(split.weekend, { total: 1500, days: 28, perDay: 54 }) // 8 + 9 + 9 + 2 weekend days
assert.deepEqual(split.weekday, { total: 4800, days: 70, perDay: 69 }) // 22 + 22 + 21 + 5 weekdays
assert.equal(split.total, 6300)
assert.equal(split.weekendPercent, 24) // 1500 / 6300

// a month that hasn't started counts no days; nothing logged is no divide by zero
const ahead = weekendSplit([tx('expense', 100, '2027-01-02')], ['2026-12', '2027-01'], '2026-12-07')
assert.deepEqual(ahead.months[1], { ym: '2027-01', weekend: { total: 0, days: 0, perDay: 0 }, weekday: { total: 0, days: 0, perDay: 0 } })
assert.deepEqual(weekendSplit([], ['2026-12'], '2026-12-07'), {
  months: [{ ym: '2026-12', weekend: { total: 0, days: 2, perDay: 0 }, weekday: { total: 0, days: 5, perDay: 0 } }],
  weekend: { total: 0, days: 2, perDay: 0 },
  weekday: { total: 0, days: 5, perDay: 0 },
  total: 0,
  weekendPercent: 0,
})

// the average rounds to the sen
assert.equal(weekendSplit([tx('expense', 100, '2026-12-07')], ['2026-12'], '2026-12-07').weekday.perDay, 20) // 100 / 5
assert.equal(weekendSplit([tx('expense', 100, '2026-12-05')], ['2026-12'], '2026-12-07').weekend.perDay, 50) // 100 / 2

// tintScale: the 90th percentile of the spending days, the busiest day when there are few
const day = (amount: number) => ({ amount })
assert.equal(tintScale([]), 0)
assert.equal(tintScale([day(0), day(0)]), 0)
assert.equal(tintScale([day(500), day(0), day(9000)]), 9000) // under 10 days: the busiest
const twenty = [...Array.from({ length: 19 }, (_, i) => day((i + 1) * 100)), day(1_000_000)]
assert.equal(tintScale(twenty), 1800) // 18th of 20 by size; the RM 10,000 outlier doesn't set the scale
assert.equal(tintScale(twenty.slice().reverse()), 1800) // order doesn't matter
assert.equal(tintStep(1_000_000, tintScale(twenty), 100), 4) // the outlier still gets the top step

// tintStep: geometric steps from one whole unit to the busiest day
assert.equal(tintStep(0, 150000, 100), 0)
assert.equal(tintStep(150000, 150000, 100), 4) // the busiest day
assert.equal(tintStep(500, 150000, 100), 1) // RM 5 against RM 1,500
assert.equal(tintStep(2000, 150000, 100), 2) // RM 20
assert.equal(tintStep(10000, 150000, 100), 3) // RM 100
assert.equal(tintStep(50000, 150000, 100), 4) // RM 500
assert.equal(tintStep(1, 150000, 100), 1) // under one unit still shows
assert.equal(tintStep(0, 0, 100), 0)
assert.equal(tintStep(50, 80, 100), 4) // every day under one unit: nothing to spread
const steps = [1, 50, 99, 100, 101, 500, 2000, 10000, 50000, 150000].map((a) => tintStep(a, 150000, 100))
assert.deepEqual(steps, [...steps].sort((a, b) => a - b)) // never gets lighter as the amount grows

// compactAmount: fits a calendar cell; the exact amount is a tap away
assert.equal(compactAmount(0), '0')
assert.equal(compactAmount(1234), '12')
assert.equal(compactAmount(20), '<1') // RM 0.20 is not "0"
assert.equal(compactAmount(99940), '999')
assert.equal(compactAmount(99950), '1.0k') // rounds up to a thousand rather than spilling four digits
assert.equal(compactAmount(123450), '1.2k')
assert.equal(compactAmount(1235000), '12k')
assert.equal(compactAmount(999999), '10k') // not "10.0k"
assert.equal(compactAmount(123400), '1.2k')
assert.equal(compactAmount(3000, 0), '3.0k') // a currency with no minor unit
for (const a of [0, 1, 999, 1000, 12345, 99999, 100000, 123450, 999999, 1234567]) assert.ok(compactAmount(a).length <= 4)

// daysInMonth
assert.equal(daysInMonth('2026-02'), 28)
assert.equal(daysInMonth('2024-02'), 29)
assert.equal(daysInMonth('2026-12'), 31)

console.log('check-insights: ok')
