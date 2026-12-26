import type { Pack } from '../pack/pack.ts'
import { valueAt } from './animate.ts'
import { Builder, type Built, type El, type Sample } from './build.ts'
import { BUILTIN } from './data/builtin.ts'
import { Layout, type LayoutOptions } from './layout.ts'
import { Library, type SourceFile } from './library.ts'
import { drawList } from './paint.ts'

/** One finished screen: what is there, where it is, and what is wrong with it. */
export interface Screen extends Built {
  builder: Builder
  layout: Layout
}

let builtin: Library | null = null
export const builtinLibrary = (): Library => (builtin ??= new Library(BUILTIN))

/** UI files of the pack. Files the game never loads are included too; the checks say so. */
export function packSources(pack: Pack): SourceFile[] {
  return pack
    .paths()
    .filter((p) => /^ui\/.*\.json$/i.test(p))
    .map((path) => ({ path, text: pack.text(path)!, origin: 'pack' }))
}

export interface ScreenOptions extends Omit<LayoutOptions, 'sample'> {
  sample: Sample
  hover?: string | null
  pressed?: string | null
  chosen?: ReadonlyMap<string, number>
  /** Seconds after it was opened, for what moves. Without it everything is at rest. */
  time?: number
}

export function openScreen(library: Library, reference: string, o: ScreenOptions): Screen {
  const builder = new Builder(library, o), built = builder.build(reference), layout = new Layout(builder, o)
  if (o.time !== undefined) for (const el of built.all) for (const m of el.motions) {
    const v = valueAt(m, o.time)
    if (v !== undefined) el.props[m.prop] = v
  }
  if (built.root) layout.run(built.root)
  return { ...built, builder, layout }
}

/** Everything that is drawn: what it is and where. Two screens can be compared with it, whatever their elements are called. */
export const drawnOn = (s: Screen): Set<string> => new Set(s.root ? drawList(s.root, s.layout).map(({ el, box, kind }) => `${kind} ${box.text ?? ''} ${String(s.builder.value(el, '#texture') ?? el.props.texture ?? '')} ${[box.x, box.y, box.w, box.h].map(Math.round).join()}`) : [])

/** What the game enlarges its pixels by, and the size of the screen in those pixels. Without {@link at} it is the biggest it would take. */
export function guiSize(width: number, height: number, desktop: boolean, at = 0): { scale: number; w: number; h: number } {
  const [bw, bh] = desktop ? [376, 250] : [320, 210]
  const scale = at || Math.max(1, Math.min(8, Math.floor(width / bw), Math.floor(height / bh)))
  return { scale, w: Math.ceil(width / scale), h: Math.ceil(height / scale) }
}

/** Finds an element by the names on the way to it, such as "body/content/row0". */
export function findEl(root: El | null, ...names: string[]): El | undefined {
  let at: El | undefined = root ?? undefined
  for (const n of names) {
    let next: El | undefined
    const todo = at ? [...at.children] : []
    while (todo.length && !next) {
      const e = todo.shift()!
      if (e.name === n) next = e
      else todo.push(...e.children)
    }
    at = next
  }
  return at
}
