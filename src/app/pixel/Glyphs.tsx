import { useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { FIELDS, newSheet, PAGES, sheetPath } from '../../core/pixel/glyphs.ts'
import { encodePng } from '../../core/pixel/png.ts'
import { WIDEST } from '../../core/pixel/tags.ts'
import { Button, Choice, Dialog, Switcher, useVoice } from '../kit.tsx'
import { ws } from '../workspace.ts'

const HIGH: Record<number, string> = { 8: tr('8 pixels, as high as a letter'), 16: tr('16 pixels, twice as high'), 32: tr('32 pixels, 4 times as high'), 64: tr('64 pixels, 8 times as high') }

/** Makes a sheet with room for 256 characters of the pack's own. */
export function NewGlyphs({ onClose }: { onClose: () => void }) {
  const pack = ws.pack!, { attempt } = useVoice(), free = PAGES.filter((p) => !pack.has(sheetPath(p)))
  const [page, setPage] = useState(free[0] ?? 0), [begin, setBegin] = useState<'blank' | 'letters' | 'tags'>('blank'), [field, setField] = useState(16), size = begin === 'tags' ? WIDEST : field
  return (
    <div style={{ display: 'contents' }} onKeyDown={(e) => e.stopPropagation()}>
      <Dialog title={tr('New glyph sheet')} onClose={onClose}>
        <p>{tr('Room for 256 icons or letters that you can use in any text.')}</p>
        <label className="label"><span>{tr('Begin with')}</span><Switcher label={tr('Begin with')} value={begin} options={[['blank', tr('Blank')], ['letters', tr('Letters')], ['tags', tr('Rank tags')]]} onChange={setBegin} /></label>
        <label className="label"><span>{tr('Cell size')}</span><Choice label={tr('Cell size')} value={String(size)} options={FIELDS.filter((f) => begin !== 'tags' || f === WIDEST).map((f) => [String(f), HIGH[f]!] as const)} onChange={(f) => setField(Number(f))} /></label>
        <label className="label"><span>{tr('Sheet')}</span><Choice label={tr('Sheet')} value={String(page)} options={free.map((p) => [String(p), `${p.toString(16).toUpperCase()}${p < 0xe2 ? ` (${tr('replaces icons of the game')})` : ''}`] as const)} onChange={(p) => setPage(Number(p))} /></label>
        <div className="ends">
          <Button onClick={onClose}>{tr('Cancel')}</Button>
          <Button main disabled={!free.length} onClick={() => {
            onClose()
            void attempt(() => {
              pack.write(sheetPath(page), encodePng(newSheet(size, begin === 'letters')))
              ws.tagNext = begin === 'tags'
              ws.open(sheetPath(page))
            })
          }}>{tr('Create')}</Button>
        </div>
      </Dialog>
    </div>
  )
}
