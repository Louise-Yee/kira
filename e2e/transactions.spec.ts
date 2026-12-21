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

test('the keypad does arithmetic: 2.80 + 8.5 is 11.30', async ({ signIn }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'the keypad sheet is for touch screens')
  const alice = await signIn('Alice')
  const { page } = alice
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByRole('button', { name: /^Amount / }).click() // tapping the amount opens the keypad
  const amount = sheet(alice, 'Amount')
  // The big figure is drawn per character, so a screen-reader copy of it sits beside it; the last match is the one on screen.
  const figure = (text: string) => amount.getByText(text, { exact: true }).last()
  const key = (name: string) => amount.getByRole('group', { name: 'Keypad' }).getByRole('button', { name, exact: true })

  // Digits fill from the right until the first operator: 2 8 0 is 2.80, and there is no decimal point yet.
  for (const k of ['2', '8', '0']) await key(k).click()
  await expect(figure('2.80')).toBeVisible()
  await expect(key('Decimal point')).toBeDisabled()

  // After an operator it is free-form: 8 is 8, and the point works.
  await key('Plus').click()
  await expect(key('Decimal point')).toBeEnabled()
  for (const k of ['8', 'Decimal point', '5']) await key(k).click()
  await expect(amount.getByText('2.80 + 8.5', { exact: true })).toBeVisible()
  await expect(figure('11.30')).toBeVisible()

  // = works it out; Done keeps it.
  await key('Equals').click()
  await expect(amount.getByText('2.80 + 8.5', { exact: true })).toBeHidden()
  await amount.getByRole('button', { name: 'Done' }).click()
  await expectAmount(alice, '11.30')

  // Taking more away than there is leaves 0.
  await page.getByRole('button', { name: /^Amount / }).click()
  await key('Minus').click()
  for (const k of ['5', '0']) await key(k).click()
  await expect(figure('0.00')).toBeVisible()
  // Dividing by zero says so.
  await key('Divide').click()
  await key('0').click()
  await expect(amount.getByText("Can't divide by 0.")).toBeVisible()
})

test('the keyboard does arithmetic in the amount field: 280 + 8.5 is 11.30', async ({ signIn }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'a keyboard and a mouse')
  const alice = await signIn('Alice')
  const { page } = alice
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  const field = page.getByRole('textbox', { name: 'Amount' })

  // Digits fill from the right until the first operator.
  await field.pressSequentially('280')
  await expect(field).toHaveValue('2.80')
  await field.pressSequentially('+8.5')
  await expect(page.getByText('2.80 + 8.5', { exact: true })).toBeVisible()
  await expect(field).toHaveValue('11.30')

  // Enter works it out and stays on the page; leaving the field keeps the amount.
  await field.press('Enter')
  await expect(page.getByText('2.80 + 8.5', { exact: true })).toBeHidden()
  await expect(field).toHaveValue('11.30')

  // / is ÷; dividing by zero says so.
  await field.pressSequentially('/0')
  await expect(page.getByText("Can't divide by 0.")).toBeVisible()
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
