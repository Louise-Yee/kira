import { createContext, useContext, useEffect, useState } from 'react'

/** How a `FormPage` hears whether its form has unsaved changes. */
export const FormDirty = createContext<(dirty: boolean) => void>(() => {})

/** A form calls this with whether the user has changed anything: leaving a changed page asks first. */
export function useFormDirty(dirty: boolean) {
  const set = useContext(FormDirty)
  useEffect(() => {
    set(dirty)
    return () => set(false)
  }, [dirty, set])
}

/** Marks the form changed once `state` (everything the user can edit, as plain data) differs from how it started. */
export function useFormChanged<T>(state: T) {
  const text = JSON.stringify(state)
  const [start] = useState(text)
  useFormDirty(text !== start)
}
