import { expect, test } from './fixtures.ts'
import { sheet, tab } from './app.ts'

test('recurring: choosing an end date opens an empty date field instead of crashing', async ({ signIn }) => {
  const alice = await signIn('Alice')
  const { page } = alice
  await tab(alice, 'Recurring')
  await page.getByRole('button', { name: 'Add recurring' }).click()
  const form = sheet(alice, 'New recurring')

  await form.getByRole('button', { name: 'Ends', exact: true }).click()
  await page.getByRole('option', { name: 'On date' }).click()
  const end = form.getByRole('button', { name: 'End date' })
  await expect(end).toHaveText('Pick a date')

  // The calendar opens and a day can be picked.
  await end.click()
  await page.getByRole('gridcell').filter({ hasText: /^28$/ }).first().click()
  await expect(end).not.toHaveText('Pick a date')
})
