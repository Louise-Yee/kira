import { DatePicker } from '@/components/date-picker'
import { useState } from 'react'
import { EntryFields } from '@/components/entry-fields'
import { entryProblem, type Entry } from '@/lib/entry'
import { FormPage } from '@/components/form-page'
import { useFormChanged } from '@/lib/form-dirty'
import { SheetActions } from '@/components/sheet-actions'
import { success, warning } from '@/lib/haptics'
import { todayISO } from '@/lib/date'
import { useDisplayCurrency } from '@/lib/display-currency'
import { useRate } from '@/lib/fx'
import { rememberCategory, startingCategory } from '@/lib/last-category'
import { entered, toHome } from '@/lib/money'
import { toast } from '@/lib/toast'
import type { Category, Transaction, TransactionDraft, WithId } from '@/lib/db'

type Props = {
  open: boolean
  onClose: () => void
  categories: readonly WithId<Category>[]
  /** Set to edit an existing transaction; omit to add. */
  initial?: WithId<Transaction>
  onSave: (draft: TransactionDraft) => void
  onDelete?: () => void
}

export function TransactionPage({ open, onClose, initial, ...rest }: Props) {
  return (
    <FormPage open={open} onClose={onClose} title={initial ? 'Edit transaction' : 'New transaction'}>
      {/* Mounted only while open, so the form starts fresh each time. */}
      <Form initial={initial} onClose={onClose} {...rest} />
    </FormPage>
  )
}

function Form({ initial, categories, onSave, onDelete, onClose }: Omit<Props, 'open'>) {
  const display = useDisplayCurrency()
  const [entry, setEntry] = useState<Entry>({
    kind: initial?.kind ?? 'expense',
    ...entered(initial, display),
    categoryId: initial?.categoryId ?? startingCategory(categories, 'expense'),
    note: initial?.note ?? '',
  })
  const [date, setDate] = useState(initial?.date ?? todayISO())
  useFormChanged({ entry, date })
  const fetched = useRate(entry.currency, date)
  const money = toHome(entry.amount, entry.currency, entry.rate ?? fetched.rate)

  // null until the form can be saved (amount entered, a rate for a foreign one, category picked, date set).
  const draft: TransactionDraft | null =
    money && money.amount > 0 && entry.categoryId && date
      ? { kind: entry.kind, ...money, categoryId: entry.categoryId, date, note: entry.note.trim() }
      : null
  // Editing: Save waits until something differs from what is stored.
  const unchanged =
    !!initial &&
    !!draft &&
    draft.kind === initial.kind &&
    draft.amount === initial.amount &&
    draft.categoryId === initial.categoryId &&
    draft.date === initial.date &&
    draft.note === initial.note &&
    draft.original?.currency === initial.original?.currency &&
    draft.original?.amount === initial.original?.amount &&
    draft.original?.rate === initial.original?.rate
  const badge = initial?.recurringId ? 'Recurring' : initial?.splitId ? 'Split' : initial?.groupId ? 'Group' : null

  return (
    <div className="flex flex-col gap-4 pb-1">
      <SheetActions
        disabled={!draft || unchanged}
        hint={entryProblem(entry, entry.rate ?? fetched.rate) ?? (date ? null : 'Pick a date.') ?? (unchanged ? 'Change something to save.' : null)}
        onSave={() => {
          if (!draft) return
          success()
          onSave(draft)
          rememberCategory(draft.kind, draft.categoryId)
          toast('Saved')
          onClose()
        }}
        onDelete={
          initial && onDelete
            ? () => {
                warning()
                onDelete()
                onClose()
              }
            : undefined
        }
        deleteLabel="Delete transaction"
        // Undo on the toast replaces asking first.
        confirmDelete={false}
      />
      {badge && (
        <span className="w-fit rounded-full bg-accent px-3 py-1 text-base font-semibold text-accent-foreground">
          {badge}
        </span>
      )}
      <EntryFields value={entry} onChange={setEntry} categories={categories} keepCategoryId={initial?.categoryId} fetched={fetched} autoFocus={!initial}>
        <DatePicker value={date} onChange={setDate} aria-label="Date" />
      </EntryFields>
    </div>
  )
}
