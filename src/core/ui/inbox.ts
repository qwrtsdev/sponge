import type { El } from './build.ts'
import type { Box } from './layout.ts'

interface Rect {
  x: number
  y: number
  w: number
  h: number
}
/** Boxes are often two or three pixels bigger than what is seen of them. */
const SLACK = 3
const WRAPPERS = new Set(['panel', 'stack_panel', 'grid', 'collection_panel', 'factory', 'scroll_view', 'input_panel', 'screen'])

/**
 * The elements that somebody means who draws a box around them. A row that only holds three buttons is not seen, so its buttons are
 * meant; a window with a background is one thing, so the window is. {@link skip} leaves elements out with everything in them.
 */
export function inBox(root: El, boxes: ReadonlyMap<El, Box>, r: Rect, skip: (el: El) => boolean = () => false): El[] {
  const out: El[] = []
  const shown = (el: El): boolean => el.visible && !el.offState && !skip(el)
  const seen = (el: El): Rect | null => {
    const b = boxes.get(el)
    if (!b || b.w <= 0 || b.h <= 0) return null
    if (!b.clip) return b
    const x = Math.max(b.x, b.clip.x), y = Math.max(b.y, b.clip.y), w = Math.min(b.x + b.w, b.clip.x + b.clip.w) - x, h = Math.min(b.y + b.h, b.clip.y + b.clip.h) - y
    return w > 0 && h > 0 ? { x, y, w, h } : null
  }
  const inside = (b: Rect, of: Rect, slack = SLACK): boolean => b.x >= of.x - slack && b.y >= of.y - slack && b.x + b.w <= of.x + of.w + slack && b.y + b.h <= of.y + of.h + slack
  const kids = (el: El): El[] => el.children.filter(shown)
  /** Something that is seen as one thing: a picture, a text, a button, or a box that one of them fills. */
  const isThing = (el: El): boolean => {
    if (!WRAPPERS.has(el.type)) return true
    const b = seen(el)
    return !!b && kids(el).some((c) => {
      const s = WRAPPERS.has(c.type) ? null : seen(c)
      return !!s && s.w * s.h >= b.w * b.h * 0.75
    })
  }
  const visit = (el: El): void => {
    const b = seen(el)
    if (el !== root && b && inside(b, r) && (isThing(el) || !kids(el).some(seen))) out.push(el)
    else kids(el).forEach(visit)
  }
  visit(root)
  if (out.length) return out

  // nothing is inside as a whole: what the box touches, in the smallest element around it
  let around = root
  for (let next: El | undefined = root; next; next = kids(around).findLast((c) => {
    const b = seen(c)
    return !!b && WRAPPERS.has(c.type) && inside(r, b, 0)
  })) around = next
  return kids(around).filter((c) => {
    const b = seen(c)
    return !!b && b.x < r.x + r.w && r.x < b.x + b.w && b.y < r.y + r.h && r.y < b.y + b.h && !inside(r, b, 0)
  })
}
