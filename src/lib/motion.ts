// Playful but restrained: springs with a small overshoot, never linear/sine.
export const pop = { type: 'spring', bounce: 0.35, duration: 0.5 } as const
export const soft = { type: 'spring', bounce: 0.2, duration: 0.4 } as const
export const press = { scale: 0.96 } as const
// A deeper press for small tiles (calendar days), where 4% is under 2px and doesn't read as a click.
export const pressHard = { scale: 0.88 } as const
// No overshoot: for size animations (width to auto) where bounce makes the end snap.
export const glide = { type: 'spring', bounce: 0, duration: 0.4 } as const
