/**
 * The words of the page in the language of the person. The English text is the key, so the code stays readable and a missing
 * translation shows English. The language is decided once, when the page loads; a new choice loads the page again.
 */
export type Language = 'en' | 'th'

function decide(): Language {
  if (typeof document === 'undefined') return 'en' // tests and the bridge
  // a landing page exists once per language and says which one it is
  const page = document.documentElement.dataset.lang
  if (page) return page === 'th' ? 'th' : 'en'
  let chosen: unknown
  try {
    chosen = (JSON.parse(localStorage.getItem('sponge:general') ?? '{}') as { lang?: unknown }).lang
  } catch {
    // like a first visit
  }
  if (chosen === 'en' || chosen === 'th') return chosen
  return navigator.language.toLowerCase().startsWith('th') ? 'th' : 'en'
}

export const language = decide()
const words: Record<string, string> = language === 'th' ? (await import('./th.ts')).TH : {}

/** Fills {0}, {1} … in a text with values, after finding it in the language of the person. */
export const tr = (text: string, ...values: (string | number | undefined)[]): string => fill(words[text] ?? text, values)
export const fill = (text: string, values: (string | number | undefined)[]): string => (values.length ? text.replace(/\{(\d)\}/g, (_, i) => String(values[Number(i)] ?? '')) : text)

/** A name inside a sentence: "Text field" becomes "text field", and "NPC dialog" stays. */
export const within = (name: string): string => name.replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase())
