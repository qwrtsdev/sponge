import { useEffect, useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { checkPath } from '../../core/pack/pack.ts'
import { createBitmap } from '../../core/pixel/image.ts'
import { encodePng } from '../../core/pixel/png.ts'
import { Button, Dialog, Icon, mix, Switcher, useVoice } from '../kit.tsx'
import { SITE } from '../site.ts'
import { Seen } from '../ui/GamePictures.tsx'
import { Thumb } from '../ui/TexturePicker.tsx'
import { ws } from '../workspace.ts'

type For = 'ui' | 'items' | 'blocks'
interface Known { path: string; name: string; words: string; at: number | null }
const KINDS = [
  ['ui', 'image', tr('Menu picture'), tr('For buttons, logos and backgrounds')],
  ['items', 'sword', tr('Item'), tr('Swords, food, tools')],
  ['blocks', 'box', tr('Block'), tr('What the world is built from')],
  ['glyph', 'message-text', tr('Chat icon'), tr('A small picture inside a text')],
] as const
const SHOWN = 120
/** The game has no Thai of its own. These are the words that people look for first. */
const THAI: Record<string, string> = Object.fromEntries('ดาบ=sword ธนู=bow ลูกธนู=arrow ขวาน=axe พลั่ว=shovel จอบ=hoe ที่ขุด=pickaxe อีเต้อ=pickaxe โล่=shield หมวก=helmet เกราะ=chestplate กางเกง=leggings รองเท้า=boots แอปเปิล=apple แอปเปิ้ล=apple ขนมปัง=bread เนื้อ=beef ไก่=chicken หมู=porkchop ปลา=cod เค้ก=cake แครอท=carrot มันฝรั่ง=potato แตงโม=melon ไข่=egg เพชร=diamond ทอง=gold เหล็ก=iron มรกต=emerald ถ่าน=coal ทองแดง=copper หนังสือ=book แผนที่=map เข็มทิศ=compass นาฬิกา=clock ถัง=bucket เรือ=boat ประตู=door ป้าย=sign ยา=potion หิน=stone ดิน=dirt หญ้า=grass ทราย=sand ไม้=planks ท่อนไม้=log ใบไม้=leaves กระจก=glass ขนแกะ=wool อิฐ=brick คอนกรีต=concrete น้ำแข็ง=ice หิมะ=snow ฟักทอง=pumpkin เตา=furnace คบเพลิง=torch ดอกไม้=flower'.split(' ').map((p) => p.split('=') as [string, string]))

/** What the game has, with the place in the sheet of sprites. Loaded when the list is needed. */
let known: Promise<{ columns: number; items: Known[]; blocks: Known[] }> | null = null
const load = () => (known ??= import('../../core/ui/data/gameNames.ts').then(({ COLUMNS, GAME_NAMES }) => {
  let at = 0
  const [items, blocks] = (['items', 'blocks'] as const).map((kind) => GAME_NAMES[kind].split(' ').map((entry): Known => {
    const [file, java] = entry.split('=') as [string, string?], // the ones "carried" are only seen in the hand, so they keep the name that says so
      own = file.split('/').pop()!, plain = (java && !own.includes('carried') ? java : own).replace(/_+/g, ' ').trim()
    return { path: `textures/${kind}/${file}`, name: plain[0]!.toUpperCase() + plain.slice(1), words: `${file} ${plain}`.toLowerCase(), at: java === undefined ? null : at++ }
    // the ones with a picture first
  })) as [Known[], Known[]]
  for (const all of [items, blocks]) all.sort((a, b) => Number(a.at === null) - Number(b.at === null) || a.name.localeCompare(b.name))
  return { columns: COLUMNS, items, blocks }
}))

/** Asks what a new picture is for, so that nobody has to know the folders and names of the game. */
export function NewPicture({ onClose, onGlyph }: { onClose: () => void; onGlyph: () => void }) {
  const pack = ws.pack!, { attempt } = useVoice(), [kind, setKind] = useState<For>('ui'), [all, setAll] = useState<Awaited<ReturnType<typeof load>> | null>(null)
  const [name, setName] = useState('icon'), [typed, setTyped] = useState(''), [chosen, setChosen] = useState<Known | null>(null), [size, setSize] = useState('16')
  useEffect(() => { if (kind !== 'ui' && !all) void attempt(async () => setAll(await load())) }, [kind])
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean), found = kind === 'ui' || !all ? [] : all[kind].filter((k) => words.every((w) => k.words.includes(w) || (THAI[w] && k.words.includes(THAI[w]))))
  const bare = name.trim().replace(/\.png$/i, ''), path = kind === 'ui' ? bare && `${bare.includes('/') ? '' : 'textures/ui/'}${bare}.png` : chosen && `${chosen.path}.png`, there = !!path && pack.has(path)
  let wrong: string | null = null
  if (path && kind === 'ui') try { checkPath(path) } catch (e) { wrong = (e as Error).message }
  return (
    <div style={{ display: 'contents' }} onKeyDown={(e) => e.stopPropagation()}>
      <Dialog title={tr('New picture')} className="new-picture" onClose={onClose}>
        <form onSubmit={(e) => {
          e.preventDefault()
          if (!path || wrong) return
          onClose()
          void attempt(() => {
            if (!there) pack.write(path, encodePng(createBitmap(Number(size), Number(size))))
            ws.open(path)
          })
        }}>
          <div className="kinds" role="group" aria-label={tr('What is it for?')}>
            {KINDS.map(([id, icon, title, about]) => (
              <button key={id} type="button" className="card" aria-pressed={id === 'glyph' ? undefined : kind === id} onClick={() => (id === 'glyph' ? onGlyph() : (setKind(id), setChosen(null), setTyped('')))}>
                <Icon name={icon} size={24} /><strong>{title}</strong><span className="muted small">{about}</span>
              </button>
            ))}
          </div>
          <div className="what">{kind === 'ui' ? (
            <label className="label"><span>{tr('Name')}</span><input className="field" autoFocus value={name} aria-invalid={!!wrong} spellCheck={false} onChange={(e) => setName(e.target.value)} />{wrong && <span className="bad small">{wrong}</span>}</label>
          ) : (
            <>
              <input key={`find ${kind}`} className="field" autoFocus aria-label={kind === 'items' ? tr('Find item') : tr('Find block')} placeholder={kind === 'items' ? tr('Find item') : tr('Find block')} value={typed} spellCheck={false} onChange={(e) => setTyped(e.target.value)} />
              <div className="known scroll" role="group" aria-label={kind === 'items' ? tr('Items') : tr('Blocks')} key={`list ${kind} ${typed}`}>
                {found.slice(0, SHOWN).map((k) => (
                  <button key={k.path} type="button" aria-pressed={chosen === k} title={k.path} onClick={() => setChosen(k)}>
                    {k.at !== null ? <i className="sprite" style={{ backgroundImage: `url("${SITE}start/sprites.png")`, backgroundPosition: `${(k.at % all!.columns) * -32}px ${Math.floor(k.at / all!.columns) * -32}px`, backgroundSize: `${all!.columns * 32}px` }} /> : ws.game.state === 'on' ? <Seen size={32}><Thumb name={k.path} size={32} /></Seen> : <i className="sprite none"><Icon name="image" size={12} /></i>}
                    <span>{k.name}</span>
                  </button>
                ))}
                {all && !found.length && <p className="muted small">{tr('Nothing found')}</p>}
              </div>
              <p className="small muted">{mix('Icons in this list: {0}', <a href="https://github.com/Athemis/PixelPerfectionCE" target="_blank" rel="noreferrer">Pixel Perfection, XSSheep</a>)}</p>
            </>
          )}</div>
          {!there && <div className="label"><span>{tr('Size')}</span><Switcher label={tr('Size')} value={size} options={['16', '32', '64'].map((n) => [n, `${n} x ${n}`] as const)} onChange={setSize} /></div>}
          <p className="small muted says">{path && !wrong && <>{there ? tr('Your pack has this picture already.') : chosen ? tr('Every {0} in the game gets your picture. It starts empty.', chosen.name.toLowerCase()) : ''} <span className="mono">{path}</span></>}</p>
          <div className="ends">
            <Button onClick={onClose}>{tr('Cancel')}</Button>
            <Button type="submit" main disabled={!path || !!wrong}>{there ? tr('Open picture') : tr('Create picture')}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
