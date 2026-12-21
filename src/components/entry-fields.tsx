import type { ReactNode } from 'react'
import { AmountInput } from '@/components/amount-input'
import { CategoryPicker } from '@/components/category-picker'
import { RateField } from '@/components/rate-field'
import { Section } from '@/components/section'
import { RadioGroup } from '@/components/radio-group'
import { TextField } from '@/components/text-field'
import type { Category, Kind, WithId } from '@/lib/db'
import type { Entry } from '@/lib/entry'
import { startingCategory } from '@/lib/last-category'
import { HOME } from '@/lib/money'

type Props = {
  value: Entry
  onChange: (value: Entry) => void
  categories: readonly WithId<Category>[]
  /** An archived category stays pickable when it is the one already in use. */
  keepCategoryId?: string
  autoFocus?: boolean
  /** The rate for `value.currency`, from `useRate`. */
  fetched: { rate: number | null; loading: boolean }
  /** Rendered in its own "Date" section above the note (the transaction's date field). */
  children?: ReactNode
}

const kindOptions = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
] as const satisfies readonly { value: Kind; label: string }[]

/**
 * The fields a transaction and a recurring rule share: amount, kind, category, note. The kind toggle sets which
 * categories the dropdown lists; switching it starts from the last category used for that kind.
 */
export function EntryFields({ value, onChange, categories, keepCategoryId, autoFocus, fetched, children }: Props) {
  const choices = categories.filter((c) => c.kind === value.kind && (!c.archived || c.id === keepCategoryId))
  return (
    <>
      <AmountInput
        value={value.amount}
        onChange={(amount) => onChange({ ...value, amount })}
        currency={value.currency}
        onCurrency={(currency) => onChange({ ...value, currency, rate: null })}
        autoFocus={autoFocus}
        pad
      />
      {value.currency !== HOME && (
        <RateField
          key={value.currency}
          currency={value.currency}
          value={value.rate}
          onChange={(rate) => onChange({ ...value, rate })}
          fetched={fetched}
          amount={value.amount}
        />
      )}
      <Section
        title="Category"
        action={
          <RadioGroup
            options={kindOptions}
            value={value.kind}
            onChange={(kind) => onChange({ ...value, kind, categoryId: startingCategory(categories, kind, keepCategoryId) })}
            className="w-fit"
          />
        }
      >
        <CategoryPicker categories={choices} value={value.categoryId} onChange={(categoryId) => onChange({ ...value, categoryId })} />
      </Section>
      {children && <Section title="Date">{children}</Section>}
      <Section title="Note">
        <TextField
          value={value.note}
          onChange={(e) => onChange({ ...value, note: e.target.value })}
          placeholder="Note (optional)"
          aria-label="Note"
          maxLength={200}
        />
      </Section>
    </>
  )
}
