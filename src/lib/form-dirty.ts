import { createContext, useContext, useEffect } from 'react'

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
