import { expect, test } from './fixtures.ts'
import { expectAmount, pickCategory, sheet, tab, typeAmount } from './app.ts'

test('sign in, sign out', async ({ signIn }) => {
  const alice = await signIn('Alice')
  await expect(alice.page.getByRole('heading', { name: 'Hi, Alice' })).toBeVisible()
  await tab(alice, 'Settings')
  await alice.page.getByRole('button', { name: 'Sign out' }).click()
  await expect(alice.page.getByRole('button', { name: 'Continue with Google' })).toBeVisible()
})

test('leaving the form page asks first only when something was changed', async ({ signIn }) => {
  const alice = await signIn('Alice')
  const { page } = alice
  const add = page.getByRole('button', { name: 'Add', exact: true })
  const form = sheet(alice, 'New transaction')

  // Nothing entered: Back closes it straight away.
  await add.click()
  if (await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) await sheet(alice, 'Amount').getByRole('button', { name: 'Done' }).click()
  await form.getByRole('button', { name: 'Back' }).click()
  await expect(form).toBeHidden()

  // Something entered: it asks. Keep stays on the page, Discard leaves.
  await add.click()
  await typeAmount(alice, '500')
  await form.getByRole('button', { name: 'Back' }).click()
  const ask = sheet(alice, 'Discard changes?')
  await expect(ask).toBeVisible()
  await ask.getByRole('button', { name: 'Keep' }).click()
  await expect(ask).toBeHidden()
  await expectAmount(alice, '5.00')
  await form.getByRole('button', { name: 'Back' }).click()
  await sheet(alice, 'Discard changes?').getByRole('button', { name: 'Discard' }).click()
  await expect(form).toBeHidden()
  await expect(page.getByRole('button', { name: /Nasi lemak/ })).toHaveCount(0)
})

test('add, edit and delete a transaction', async ({ signIn }) => {
  const alice = await signIn('Alice')
  const { page } = alice
  // The month's "Out" card (the trend chart further down has its own "Out" legend).
  const out = page.getByText('Out', { exact: true }).first().locator('..')

  await page.getByRole('button', { name: 'Add', exact: true }).click()
  const add = sheet(alice, 'New transaction')
  await typeAmount(alice, '1250')
  await expectAmount(alice, '12.50')
  await pickCategory(alice, 'Food')
  await add.getByLabel('Note').fill('Nasi lemak')
  await add.getByRole('button', { name: 'Save' }).click()
  await expect(add).toBeHidden()

  const row = page.getByRole('button', { name: /Nasi lemak/ })
  await expect(row).toContainText('−RM 12.50')
  await expect(out).toContainText('RM 12.50')

  await row.click()
  const edit = sheet(alice, 'Edit transaction')
  await typeAmount(alice, '2000')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(row).toContainText('−RM 20.00')
  await expect(out).toContainText('RM 20.00')

  // Delete has no "are you sure": the toast offers Undo instead.
  await row.click()
  await edit.getByRole('button', { name: 'Delete transaction' }).click()
  await expect(row).toBeHidden()
  await expect(out).toContainText('RM 0.00')
  const toast = page.getByRole('status').filter({ hasText: 'Transaction deleted' })
  await toast.getByRole('button', { name: 'Undo' }).click()
  await expect(row).toContainText('−RM 20.00')
  await expect(out).toContainText('RM 20.00')

  // Left alone, it stays deleted once the toast is gone.
  await row.click()
  await edit.getByRole('button', { name: 'Delete transaction' }).click()
  await expect(toast).toBeHidden({ timeout: 6000 })
  await expect(row).toBeHidden()
})
