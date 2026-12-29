interface Rect {
  x: number
  y: number
  w: number
  h: number
}
export type Arrange = `${'x' | 'y'}-${'start' | 'middle' | 'end' | 'spread' | 'same'}`

/** The smallest box around all of them. */
export function around(boxes: readonly Rect[]): Rect {
  const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y))
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y }
}

/**
 * How far each box has to move, in whole pixels. Start, middle and end line the boxes up with {@link to}. Spread leaves the first and the
 * last one where they are and makes the gaps between all of them the same.
 */
export function arrange(boxes: readonly Rect[], how: Arrange, to: Rect): { x: number; y: number }[] {
  const [axis, where] = how.split('-') as ['x' | 'y', string], side = axis === 'x' ? 'w' : 'h', by = boxes.map(() => 0)
  if (where === 'spread') {
    const order = boxes.map((_, i) => i).sort((a, b) => boxes[a]![axis] - boxes[b]![axis] || boxes[a]![side] - boxes[b]![side])
    const first = boxes[order[0]!]!, last = boxes[order.at(-1)!]!, gap = (last[axis] + last[side] - first[axis] - boxes.reduce((n, b) => n + b[side], 0)) / Math.max(1, boxes.length - 1)
    let at = first[axis]
    for (const i of order) {
      by[i] = Math.round(at - boxes[i]![axis])
      at += boxes[i]![side] + gap
    }
  } else {
    const part = where === 'start' ? 0 : where === 'end' ? 1 : 0.5
    boxes.forEach((b, i) => (by[i] = Math.round(to[axis] + to[side] * part - (b[axis] + b[side] * part))))
  }
  return by.map((n) => ({ x: axis === 'x' ? n || 0 : 0, y: axis === 'y' ? n || 0 : 0 }))
}
