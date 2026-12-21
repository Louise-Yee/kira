import { DatePicker } from '@/components/date-picker'
import { useState } from 'react'
import { EntryFields } from '@/components/entry-fields'
import { entryProblem, type Entry } from '@/lib/entry'
import { PillButton } from '@/components/pill-button'
import { Section } from '@/components/section'
import { RadioGroup } from '@/components/radio-group'
import { SelectField } from '@/components/select-field'
import { FormPage } from '@/components/form-page'
import { SheetFooter } from '@/components/sheet'
import { SheetActions } from '@/components/sheet-actions'
import { TextField } from '@/components/text-field'
import { Toggle } from '@/components/toggle'
import { error, success, warning } from '@/lib/haptics'
import { shortDate, todayISO } from '@/lib/date'
import { useDisplayCurrency } from '@/lib/display-currency'
import { useRate } from '@/lib/fx'
import { useFormChanged } from '@/lib/form-dirty'
import { rememberCategory, startingCategory } from '@/lib/last-category'
import { entered, toHome } from '@/lib/money'
import type { Category, Recurring, RecurringDraft, WithId } from '@/lib/db'
import { nextDate, restartFloor, scheduleChanged, type Freq, type RecurrenceEnd } from '@/lib/recurrence'

type Props = {
  open: boolean
  onClose: () => void
  categories: readonly WithId<Category>[]
  /** Set to edit an existing rule; omit to add. */
  initial?: WithId<Recurring>
  onSave: (draft: RecurringDraft) => void
  /** How many transactions the rule has posted. Rejects when offline. */
  countTransactions: () => Promise<number>
  /** Rejects when offline, in which case nothing was deleted. */
  onDelete: (withTransactions: boolean) => Promise<void>
}

type Preset = Exclude<Freq, 'day'> | 'custom'

const presetOptions = [
  { value: 'week', label: 'Weekly' },
  { value: 'month', label: 'Monthly' },
  { value: 'year', label: 'Yearly' },
  { value: 'custom', label: 'Custom' },
] as const satisfies readonly { value: Preset; label: string }[]

const unitOptions = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
] as const satisfies readonly { value: Freq; label: string }[]

const endOptions = [
  { value: 'never', label: 'Never' },
  { value: 'date', label: 'On date' },
  { value: 'count', label: 'After' },
] as const satisfies readonly { value: RecurrenceEnd['type']; label: string }[]

export function RecurringPage({ open, onClose, initial, ...rest }: Props) {
  return (
    <FormPage open={open} onClose={onClose} title={initial ? 'Edit recurring' : 'New recurring'}>
      {/* Mounted only while open, so the form starts fresh each time. */}
      <Form initial={initial} onClose={onClose} {...rest} />
    </FormPage>
  )
}

/** A whole number from 1 to 999, or null. */
const wholeNumber = (text: string) => (/^\d{1,3}$/.test(text) && Number(text) >= 1 ? Number(text) : null)

const initialPreset = (r?: Recurring): Preset =>
  !r ? 'month' : r.interval === 1 && r.freq !== 'day' ? r.freq : 'custom'

function Form({ initial, categories, onSave, countTransactions, onDelete, onClose }: Omit<Props, 'open'>) {
  const display = useDisplayCurrency()
  const [entry, setEntry] = useState<Entry>({
    kind: initial?.kind ?? 'expense',
    ...entered(initial, display),
    categoryId: initial?.categoryId ?? startingCategory(categories, 'expense'),
    note: initial?.note ?? '',
  })
  const [preset, setPreset] = useState(() => initialPreset(initial))
  const [interval, setInterval] = useState(String(initial?.interval ?? 1))
  const [unit, setUnit] = useState<Freq>(initial?.freq ?? 'month')
  const [today] = useState(todayISO)
  // null until the user touches the start date, so a frequency change can move it for them.
  const [pickedStart, setPickedStart] = useState<string | null>(null)
  const [endType, setEndType] = useState<RecurrenceEnd['type']>(initial?.end.type ?? 'never')
  const [endDate, setEndDate] = useState(initial?.end.type === 'date' ? initial.end.value : '')
  const [endCount, setEndCount] = useState(initial?.end.type === 'count' ? String(initial.end.value) : '')
  const [paused, setPaused] = useState(initial?.paused ?? false)
  useFormChanged({ entry, preset, interval, unit, pickedStart, endType, endDate, endCount, paused })

  // The latest rate: each payment is converted again when it posts, so this one is an estimate.
  const fetched = useRate(entry.currency)
  const money = toHome(entry.amount, entry.currency, entry.rate ?? fetched.rate)
  const freq: Freq = preset === 'custom' ? unit : preset
  const n = preset === 'custom' ? wholeNumber(interval) : 1
  const count = wholeNumber(endCount)

  // Changing the schedule of a rule that has posted starts a new rule. It must not begin before the old
  // rule's next due date, or the dates already posted would be posted again.
  const floor = initial && initial.posted > 0 ? restartFloor(initial, initial.posted) : null
  const freqChanged = !!initial && (freq !== initial.freq || n !== initial.interval)
  const startDate = pickedStart ?? (freqChanged && floor ? floor : (initial?.startDate ?? today))
  const restarts = !!floor && (freqChanged || startDate !== initial?.startDate)
  const tooEarly = restarts && startDate < floor
  // An end date before the start (the start moved past it) counts as not picked, so the field shows empty again.
  const shownEnd = endDate >= startDate ? endDate : ''
  const end: RecurrenceEnd | null =
    endType === 'never'
      ? { type: 'never' }
      : endType === 'date'
        ? shownEnd
          ? { type: 'date', value: shownEnd }
          : null
        : count
          ? { type: 'count', value: count }
          : null
  // null until the form can be saved.
  const draft: RecurringDraft | null =
    money && money.amount > 0 && entry.categoryId && startDate && !tooEarly && n && end
      ? {
          kind: entry.kind,
          ...money,
          categoryId: entry.categoryId,
          note: entry.note.trim(),
          freq,
          interval: n,
          startDate,
          end,
          paused,
        }
      : null

  // Upcoming dates: from what's already posted when the schedule is unchanged, else from the start.
  const resumes = initial && draft && !scheduleChanged(initial, draft)
  const preview: string[] = []
  for (let i = 0; draft && i < 3; i++) {
    const d = nextDate(draft, (resumes ? initial.posted : 0) + i)
    if (!d) break
    preview.push(shortDate(d))
  }

  return (
    <div className="flex flex-col gap-4 pb-1">
      <EntryFields value={entry} onChange={setEntry} categories={categories} keepCategoryId={initial?.categoryId} fetched={fetched} autoFocus={!initial} />

      <Section title="Repeat">
        <RadioGroup options={presetOptions} value={preset} onChange={setPreset} />
        {preset === 'custom' && (
          <div className="flex items-center gap-3">
            <span className="px-1 text-base font-semibold text-muted-foreground">Every</span>
            <TextField
              inputMode="numeric"
              value={interval}
              onChange={(e) => setInterval(e.target.value.replace(/\D/g, '').slice(0, 3))}
              aria-label="Repeat every"
              className="w-20 shrink-0 text-center"
            />
            <SelectField options={unitOptions} value={unit} onChange={setUnit} aria-label="Repeat unit" />
          </div>
        )}
      </Section>

      <Section title="Ends">
        <SelectField options={endOptions} value={endType} onChange={setEndType} aria-label="Ends" />
      </Section>

      {/* With an end date or count, it sits beside Starts so the range reads on one row. */}
      <div className={endType === 'never' ? 'grid gap-3' : 'grid grid-cols-2 gap-3'}>
        <Section title="Starts">
          <DatePicker value={startDate} min={restarts ? floor : undefined} onChange={setPickedStart} aria-label="Start date" />
        </Section>
        {endType === 'date' && (
          <Section title="Ends on">
            <DatePicker value={shownEnd} min={startDate} onChange={setEndDate} placeholder="Pick a date" aria-label="End date" />
          </Section>
        )}
        {endType === 'count' && (
          <Section title="Payments">
            <TextField
              inputMode="numeric"
              value={endCount}
              onChange={(e) => setEndCount(e.target.value.replace(/\D/g, '').slice(0, 3))}
              placeholder="How many"
              aria-label="Number of payments"
            />
          </Section>
        )}
      </div>
      {tooEarly && (
        <p className="-mt-2 px-1 text-base text-destructive">
          A changed schedule can't start before {shortDate(floor)}, when the next payment was due.
        </p>
      )}

      {initial && <Toggle label="Active" checked={!paused} onChange={(on) => setPaused(!on)} description={paused ? 'Paused: no payments are posted.' : undefined} />}

      {preview.length > 0 && (
        <p className="px-1 text-base text-muted-foreground">
          {resumes ? 'Next' : 'Starts'}: {preview.join(', ')}
          {preview.length === 3 && '…'}
        </p>
      )}
      {initial && (
        <p className="px-1 text-base text-muted-foreground">
          Changes apply to future payments. Payments already posted stay as they are.
        </p>
      )}

      <Actions
        disabled={!draft}
        hint={
          entryProblem(entry, entry.rate ?? fetched.rate) ??
          (n ? null : 'Enter how often it repeats.') ??
          (tooEarly ? `Start on or after ${shortDate(floor)}.` : null) ??
          (end ? null : endType === 'date' ? 'Pick an end date.' : 'Enter the number of payments.')
        }
        onSave={() => {
          if (!draft) return
          success()
          onSave(draft)
          rememberCategory(draft.kind, draft.categoryId)
          onClose()
        }}
        canDelete={!!initial}
        countTransactions={countTransactions}
        onDelete={onDelete}
        onClose={onClose}
      />
    </div>
  )
}

type Del = { phase: 'idle' } | { phase: 'checking' } | { phase: 'offline' } | { phase: 'ready'; count: number }

/** Save + trash. Delete needs the server (it counts what was posted), so it is blocked while offline. */
function Actions({
  disabled,
  onSave,
  canDelete,
  countTransactions,
  onDelete,
  onClose,
  hint,
}: Pick<Props, 'countTransactions' | 'onDelete' | 'onClose'> & { disabled: boolean; hint: string | null; onSave: () => void; canDelete: boolean }) {
  const [del, setDel] = useState<Del>({ phase: 'idle' })
  const run = (withTransactions: boolean) => {
    warning()
    setDel({ phase: 'checking' })
    onDelete(withTransactions).then(onClose, () => {
      error()
      setDel({ phase: 'offline' })
    })
  }

  if (del.phase === 'idle') {
    return (
      <SheetActions
        disabled={disabled}
        hint={hint}
        onSave={onSave}
        deleteLabel="Delete rule"
        confirmDelete={false}
        onDelete={
          canDelete
            ? () => {
                setDel({ phase: 'checking' })
                countTransactions().then(
                  (count) => setDel({ phase: 'ready', count }),
                  () => setDel({ phase: 'offline' }),
                )
              }
            : undefined
        }
      />
    )
  }
  if (del.phase === 'checking') return <SheetFooter><PillButton disabled>Checking…</PillButton></SheetFooter>
  if (del.phase === 'offline') {
    return (
      <SheetFooter>
        <p className="px-1 text-base text-muted-foreground">
          Can't delete right now (you may be offline). It has to check what the rule posted first.
        </p>
        <PillButton variant="secondary" onClick={() => setDel({ phase: 'idle' })}>
          Back
        </PillButton>
      </SheetFooter>
    )
  }
  return (
    <SheetFooter>
      <PillButton variant="destructive" onClick={() => run(false)}>
        {del.count > 0 ? 'Delete rule, keep past transactions' : 'Delete rule'}
      </PillButton>
      {del.count > 0 && (
        <PillButton variant="destructive" onClick={() => run(true)}>
          Delete rule and its {del.count} transaction{del.count === 1 ? '' : 's'}
        </PillButton>
      )}
      <PillButton variant="secondary" onClick={() => setDel({ phase: 'idle' })}>
        Keep
      </PillButton>
    </SheetFooter>
  )
}
