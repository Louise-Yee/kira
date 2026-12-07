import { expect, test, type User } from './fixtures.ts'
import { pickCategory, sheet, tab, typeAmount } from './app.ts'

/** Sets the browser's date (the clock keeps running) and reloads, so the app opens on that day. */
async function openOn(u: User, iso: string) {
  await u.page.clock.setFixedTime(new Date(`${iso}T12:00:00`))
  await u.page.reload()
  await expect(u.page.getByRole('button', { name: 'Insights', includeHidden: true })).toBeAttached()
}

/** Logs an expense dated today (the browser's today) in Food. */
async function addExpense(u: User, digits: string, note: string) {
  await tab(u, 'Home')
  await u.page.getByRole('button', { name: 'Add', exact: true }).click()
  const form = sheet(u, 'New transaction')
  await typeAmount(u, digits)
  await pickCategory(u, 'Food')
  await form.getByLabel('Note').fill(note)
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(form).toBeHidden()
}

test('insights: spent per day and weekend vs weekday', async ({ signIn }) => {
  const alice = await signIn('Alice')
  const { page } = alice

  // Sunday 6 Dec 2026 and Monday 7 Dec 2026.
  await openOn(alice, '2026-12-06')

  // With nothing logged there is no comparison to show yet.
  await tab(alice, 'Insights')
  await expect(page.getByRole('heading', { name: 'Insights', level: 1 })).toBeVisible()
  await expect(page.getByText('Once you have logged some expenses')).toBeVisible()
  await expect(page.getByText('Nothing spent in December yet.')).toBeVisible()

  await addExpense(alice, '5000', 'Sunday lunch')
  await openOn(alice, '2026-12-07')
  await addExpense(alice, '2000', 'Monday lunch')

  await tab(alice, 'Insights')
  // Today is Monday the 7th, so the app calls the 6th "Yesterday".
  const sunday = page.getByRole('button', { name: /^Yesterday: RM 50\.00 spent$/ })
  const monday = page.getByRole('button', { name: /^Today: RM 20\.00 spent$/ })
  await expect(sunday).toBeVisible()
  await expect(monday).toBeVisible()

  // The readout starts on the latest day with spending and follows the day tapped.
  const readout = page.locator('[aria-live="polite"]').filter({ hasText: /Today|Yesterday/ })
  await expect(readout).toContainText('Today')
  await expect(readout).toContainText('RM 20.00')
  await sunday.click()
  await expect(readout).toContainText('Yesterday')
  await expect(readout).toContainText('RM 50.00')
  await expect(sunday).toHaveAttribute('aria-pressed', 'true')
  await expect(monday).toHaveAttribute('aria-pressed', 'false')

  // The tiles average over the whole window (July to December: 46 weekend days, 114 weekdays, only the days up to today
  // in December): RM 50 / 46 and RM 20 / 114. The December row has the month on its own: 2 weekend days, 5 weekdays.
  const card = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Weekend vs weekday', exact: true }) })
  await expect(card.getByText('Weekends cost you 6.1× a weekday')).toBeVisible() // RM 1.09 against RM 0.18 a day
  await expect(card.getByText('RM 1.09')).toBeVisible()
  await expect(card.getByText('RM 0.18')).toBeVisible()
  await expect(card.getByRole('listitem', { name: 'December: weekend RM 25.00 a day, weekday RM 4.00 a day' })).toBeVisible() // 50 / 2, 20 / 5
  await expect(card.getByText('Averages per day, last 6 months.')).toBeVisible()

  // The month switcher is shared with Home: both screens show the month that was picked.
  const previous = page.getByRole('button', { name: 'Previous month' })
  await expect(previous).toHaveCount(1) // Home's page has finished sliding out
  await previous.click()
  await expect(page.getByText('Nothing spent in November yet.')).toBeVisible()
  await tab(alice, 'Home')
  // Scoped to Home's own header: Insights' page may still be sliding out beside it.
  const homeHeader = page.locator('header').filter({ has: page.getByRole('heading', { name: 'Hi, Alice', level: 1 }) })
  await expect(homeHeader.getByText('November 2026')).toBeVisible()
  await homeHeader.getByRole('button', { name: 'Next month' }).click()
  await expect(homeHeader.getByText('December 2026')).toBeVisible()
})

test('insights: the calendar is Monday first and lists every day', async ({ signIn }) => {
  const alice = await signIn('Alice')
  const { page } = alice
  await openOn(alice, '2026-12-07')
  await tab(alice, 'Insights')
  const cells = page.getByRole('group', { name: /Spending per day/ }).getByRole('button')
  // 1 Dec 2026 is a Tuesday, so the 1st is the second column: one spacer comes before it.
  await expect(cells).toHaveCount(31)
  await expect(cells.first()).toHaveAccessibleName(/^Tue, 1 Dec: nothing spent$/)
  await expect(page.getByRole('button', { name: /^Yesterday: nothing spent$/ })).toBeVisible() // Sunday the 6th
  await expect(page.getByRole('button', { name: /^Sat, 5 Dec: nothing spent$/ })).toBeVisible()
  // A day that hasn't happened is "not yet", not "nothing spent", and can't be picked.
  await expect(page.getByRole('button', { name: /^Fri, 11 Dec: not yet$/ })).toBeDisabled()
  await expect(page.getByRole('button', { name: /^Today: nothing spent$/ })).toBeEnabled()
  // Reading across: Mon, Tue, Wed, Thu, Fri, Sat, Sun, with the weekend ones in the last two columns.
  const header = page.getByRole('group', { name: /Spending per day/ }).locator('p')
  await expect(header).toHaveText(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
})

test('insights: recurring payments can be left out', async ({ signIn }) => {
  const alice = await signIn('Alice')
  const { page } = alice
  await openOn(alice, '2026-12-07')
  await addExpense(alice, '2000', 'Monday lunch')

  // With nothing recurring there is nothing to leave out, so the switch isn't offered.
  await tab(alice, 'Insights')
  await expect(page.getByRole('switch', { name: 'Leave out recurring' })).toHaveCount(0)

  // A monthly rule starting today posts its first payment straight away.
  await tab(alice, 'Recurring')
  await page.getByRole('button', { name: 'Add recurring' }).click()
  const form = sheet(alice, 'New recurring')
  await typeAmount(alice, '3000')
  await pickCategory(alice, 'Food')
  await form.getByLabel('Note').fill('Gym')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(form).toBeHidden()

  await tab(alice, 'Insights')
  await expect(page.getByRole('button', { name: /^Today: RM 50\.00 spent$/ })).toBeVisible() // RM 20 lunch + RM 30 gym
  const leaveOut = page.getByRole('switch', { name: 'Leave out recurring' })
  await expect(leaveOut).toHaveAttribute('aria-checked', 'false')

  await leaveOut.click()
  await expect(leaveOut).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('button', { name: /^Today: RM 20\.00 spent$/ })).toBeVisible()
  // The comparison drops it too: RM 20 over the 114 weekdays up to today is RM 0.18 a day, not RM 0.44.
  await expect(page.getByText('RM 0.18')).toBeVisible()

  await leaveOut.click()
  await expect(page.getByRole('button', { name: /^Today: RM 50\.00 spent$/ })).toBeVisible()
})

test('insights: the Add button belongs to Home only', async ({ signIn }) => {
  const alice = await signIn('Alice')
  const { page } = alice
  const add = page.getByRole('button', { name: 'Add', exact: true })
  await expect(add).toHaveCount(1)
  await tab(alice, 'Insights')
  await expect(add).toHaveCount(0)
  await tab(alice, 'Home')
  await expect(add).toHaveCount(1)
})
