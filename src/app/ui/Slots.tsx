import { useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { lying } from '../../core/templates/chests.ts'
import { progressOf, withoutProgress, withProgress } from '../../core/templates/menus.ts'
import { Text } from '../kit.tsx'
import type { Scene } from '../scenes.ts'
import { ws } from '../workspace.ts'
import { RichText } from './RichText.tsx'
import { Thumb } from './TexturePicker.tsx'

/** The picture of an item: most have one of their own, blocks are drawn with theirs. */
const pictureOf = (item: string): string => (ws.pictures.texture(`textures/items/${item}`) ? `textures/items/${item}` : `textures/blocks/${item}`)

/** The 27 places of a real chest. A click on one shows what lies in it. {@link start} is the one that was clicked in the preview. */
export function Slots({ scene, start }: { scene: Scene; start?: number }) {
  const all = lying(scene.buttons), [at, setAt] = useState(start ?? all[0]?.slot ?? 0), b = scene.buttons[at] ?? { text: '', picture: '' }, count = progressOf(b.text) ?? 1, name = withoutProgress(b.text)
  const put = (more: { item?: string; name?: string; count?: number }, join = false) => ws.changeScene((s) => {
    const n = more.count ?? count, buttons = Array.from({ length: 27 }, (_, i) => s.buttons[i] ?? { text: '', picture: '' }), text = more.name ?? name
    buttons[at] = { ...buttons[at]!, picture: more.item ?? b.picture, text: n > 1 ? withProgress(text, n) : text }
    return { ...s, buttons }
  }, join)
  return (
    <div style={{ display: 'grid', gap: 9 }}>
      <div className="slots" role="group" aria-label={tr('Places of the chest')}>
        {Array.from({ length: 27 }, (_, i) => {
          const x = all.find((l) => l.slot === i)
          return <button key={i} type="button" aria-pressed={i === at} aria-label={x ? tr('Place {0}: {1}', i, x.item) : tr('Place {0}, empty', i)} title={x?.item} onClick={() => setAt(i)}>{x && <Thumb name={pictureOf(x.item)} size={22} />}{x && x.count > 1 && <span>{x.count}</span>}</button>
        })}
      </div>
      <div className="label"><span>{tr('Item in place {0}', at)}</span><Text live mono label={tr('Item in place {0}', at)} placeholder="golden_apple" value={b.picture} check={(v) => /^([a-z\d_.-]+:)?[a-z\d_.]*$/.test(v)} onChange={(v, more) => put({ item: v.trim() }, more)} /></div>
      {b.picture && (
        <>
          <div className="label"><span>{tr('Its name')}</span><RichText label={tr('Its name')} value={name} placeholder={tr('as in the game')} onChange={(v, more) => put({ name: v }, more)} /></div>
          <label className="label"><span>{tr('How many')}</span><input type="number" className="field num" min={1} max={64} value={count} onChange={(e) => put({ count: Math.min(64, Math.max(1, Number(e.target.value) || 1)) })} /></label>
        </>
      )}
    </div>
  )
}
