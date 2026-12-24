/** Fills {0}, {1} … in a text with values. */
export const t = (text: string, ...values: (string | number)[]): string => text.replace(/\{(\d)\}/g, (_, i) => String(values[Number(i)] ?? ''))
