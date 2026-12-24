/** Lines that differ: the old ones from a to b, and the new ones from c to d. The ends are not part of it. */
export interface Hunk {
  a: number
  b: number
  c: number
  d: number
}

/** Above this many comparisons a change is shown as one block. That takes thousands of different lines on both sides. */
const MOST = 30_000_000

/** What has to change in {@link old} to get {@link now}, in as few lines as possible. */
export function diffLines(old: readonly string[], now: readonly string[]): Hunk[] {
  let from = 0, m = old.length, n = now.length
  while (from < m && from < n && old[from] === now[from]) from++
  while (m > from && n > from && old[m - 1] === now[n - 1]) m--, n--
  const h = m - from, w = n - from
  if (!h && !w) return []
  if (!h || !w || h * w > MOST) return [{ a: from, b: m, c: from, d: n }]
  // the longest common part, counted from the end
  const same = Array.from({ length: h + 1 }, () => new Uint16Array(w + 1))
  for (let i = h - 1; i >= 0; i--) for (let j = w - 1; j >= 0; j--) same[i]![j] = old[from + i] === now[from + j] ? same[i + 1]![j + 1]! + 1 : Math.max(same[i + 1]![j]!, same[i]![j + 1]!)
  const out: Hunk[] = []
  for (let i = 0, j = 0; i < h || j < w; ) {
    if (i < h && j < w && old[from + i] === now[from + j]) {
      i++
      j++
      continue
    }
    const hunk = { a: from + i, b: 0, c: from + j, d: 0 }
    while ((i < h || j < w) && !(i < h && j < w && old[from + i] === now[from + j])) j >= w || (i < h && same[i + 1]![j]! >= same[i]![j + 1]!) ? i++ : j++
    out.push({ ...hunk, b: from + i, d: from + j })
  }
  return out
}

/** Puts the old lines of one difference back. */
export const takeBack = (old: readonly string[], now: readonly string[], h: Hunk): string[] => [...now.slice(0, h.c), ...old.slice(h.a, h.b), ...now.slice(h.d)]
