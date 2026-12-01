import { useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { motion } from 'motion/react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { press } from '@/lib/motion'
import { cn } from '@/lib/utils'

type Props<T extends string> = {
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
  'aria-label': string
  className?: string
}

/** A pill that opens a styled list of options (a popover, so the list follows the theme instead of the OS picker). */
export function Select<T extends string>({ value, options, onChange, className, 'aria-label': label }: Props<T>) {
  const [open, setOpen] = useState(false)
  const current = options.find((o) => o.value === value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <motion.button
          type="button"
          whileTap={press}
          aria-label={label}
          className={cn('flex h-11 shrink-0 items-center gap-2 rounded-full bg-secondary pr-3 pl-4 text-base font-semibold', className)}
        >
          {current?.label}
          <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
        </motion.button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto min-w-40 gap-1 p-1.5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => {
              onChange(o.value)
              setOpen(false)
            }}
            className="flex h-11 items-center justify-between gap-4 rounded-inner px-3 text-left text-base font-semibold hover:bg-secondary"
          >
            {o.label}
            {o.value === value && <Check className="size-4 text-primary" aria-hidden />}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  )
}
