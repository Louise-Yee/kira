import { useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

type Option<V extends string> = { value: V; label: string }

type Props<V extends string> = {
  options: readonly Option<V>[]
  value: V
  onChange: (value: V) => void
  'aria-label': string
}

/** Single-select dropdown for a short list of choices. Same look as `TextField` and `DatePicker`. */
export function SelectField<V extends string>({ options, value, onChange, 'aria-label': ariaLabel }: Props<V>) {
  const [open, setOpen] = useState(false)
  const selected = options.find((o) => o.value === value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        type="button"
        aria-label={ariaLabel}
        className="flex h-12 w-full items-center justify-between gap-3 rounded-2xl bg-secondary px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="min-w-0 truncate text-left">{selected?.label}</span>
        <ChevronDown className="size-5 shrink-0 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) rounded-3xl p-2">
        <ul role="listbox" aria-label={ariaLabel}>
          {options.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                role="option"
                aria-selected={o.value === value}
                onClick={() => {
                  onChange(o.value)
                  setOpen(false)
                }}
                className={cn('flex h-11 w-full items-center gap-3 rounded-full px-3 text-base hover:bg-muted', o.value === value && 'font-semibold')}
              >
                <span className="min-w-0 flex-1 truncate text-left">{o.label}</span>
                {o.value === value && <Check className="size-5 text-primary" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
