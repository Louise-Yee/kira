export const themes = ['system', 'light', 'dark'] as const
export type Theme = (typeof themes)[number]

/** Looks. `kira` is the default and sets no attribute; the rest are `[data-style]` blocks in index.css. */
export const styles = [
  { value: 'kira', label: 'Kira' },
  { value: 'supabase', label: 'Supabase' },
  { value: 'linear', label: 'Linear' },
  { value: 'notion', label: 'Notion' },
  { value: 'paper', label: 'Paper' },
] as const
export type Style = (typeof styles)[number]['value']

// Same keys and logic as the inline script in index.html, which applies them before first paint.
const KEY = 'kira.theme'
const STYLE_KEY = 'kira.style'

export function readTheme(): Theme {
  try {
    const v = localStorage.getItem(KEY)
    return themes.find((t) => t === v) ?? 'system'
  } catch {
    return 'system'
  }
}

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // storage blocked: the choice just won't persist
  }
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
}

export function readStyle(): Style {
  try {
    const v = localStorage.getItem(STYLE_KEY)
    return styles.find((s) => s.value === v)?.value ?? 'kira'
  } catch {
    return 'kira'
  }
}

export function setStyle(style: Style) {
  try {
    localStorage.setItem(STYLE_KEY, style)
  } catch {
    // storage blocked: the choice just won't persist
  }
  if (style === 'kira') document.documentElement.removeAttribute('data-style')
  else document.documentElement.dataset.style = style
}
