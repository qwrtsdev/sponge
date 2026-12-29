import { useEffect, useRef, useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { bytesOf } from '../../core/pixel/image.ts'
import { textBitmap } from '../../core/pixel/letters.ts'
import { addTag, tagBitmap, type Tag } from '../../core/pixel/tags.ts'
import { Button, Dialog, Text, useVoice } from '../kit.tsx'
import { ws } from '../workspace.ts'

const PRESETS: readonly (readonly [string, Partial<Tag>])[] = [
  ['OWNER', { fill: '#c8102e', end: null, ink: '#ffffff' }], ['ADMIN', { fill: '#e8590c', end: null, ink: '#ffffff' }], ['MOD', { fill: '#2f9e44', end: null, ink: '#ffffff' }],
  ['VIP', { fill: '#f2b01e', end: null, ink: '#3a2500' }], ['LEGEND', { fill: '#7a3fc0', end: '#c2409b', ink: '#ffffff' }], ['MEMBER', { fill: '#5b6470', end: null, ink: '#ffffff' }],
]

/** Writes a rank on a plate and saves it as one character. With {@link onDone} the character goes there, otherwise it is copied. */
export function TagMaker({ onClose, onDone }: { onClose: () => void; onDone?: (char: string) => void }) {
  const [tag, setTag] = useState<Tag>({ text: 'VIP', fill: '#f2b01e', end: null, ink: '#3a2500', capitals: true }), { attempt, tell } = useVoice(), canvas = useRef<HTMLCanvasElement>(null), picture = tagBitmap(tag), { missing } = textBitmap({ text: tag.capitals ? tag.text.toUpperCase() : tag.text, color: 0xffffffff, bold: false, shadow: false, scale: 1 }), change = (more: Partial<Tag>) => setTag({ ...tag, ...more })
  useEffect(() => {
    const c = canvas.current!
    c.width = picture?.width ?? 1
    c.height = picture?.height ?? 1
    if (picture) c.getContext('2d')!.putImageData(new ImageData(bytesOf(picture), picture.width, picture.height), 0, 0)
  }, [tag])
  const save = () => void attempt(async () => {
    const char = addTag(ws.pack!, picture!)
    if (!char) throw new Error(tr('All glyph sheets are in use'))
    onClose()
    if (onDone) return onDone(char)
    await navigator.clipboard.writeText(char)
    tell(tr('Tag copied. Paste it into a chat format or a name'))
  })
  return (
    <div style={{ display: 'contents' }} onKeyDown={(e) => e.stopPropagation()}>
      <Dialog title={tr('Rank tag')} onClose={onClose}>
        <p>{tr('A word on a colored plate that counts as one character. It works in the chat, in names and on the scoreboard.')}</p>
        <div className="tag-shown"><canvas ref={canvas} className="pixels" style={{ width: (picture?.width ?? 0) * 4 }} role="img" aria-label={tr('Preview')} />{picture && <span className="muted">Alex</span>}</div>
        <div className="tag-presets">{PRESETS.map(([text, look]) => <Button key={text} onClick={() => setTag({ ...tag, ...look, text })}><i aria-hidden style={{ background: `linear-gradient(90deg, ${look.fill}, ${look.end ?? look.fill})` }} />{text}</Button>)}</div>
        <div className="label"><span>{tr('Text')}</span><Text live label={tr('Text')} value={tag.text} onChange={(text) => change({ text })} /></div>
        {!picture && <p className="small bad" role="status">{tag.text.trim() ? tr('Too wide. About ten letters fit.') : tr('Write a word first')}</p>}
        {picture && missing.length > 0 && <p className="small bad" role="status">{tr('The pixel font has no {0}', missing.join(' '))}</p>}
        <div className="inks">
          <label><input type="color" value={tag.fill} onChange={(e) => change({ fill: e.target.value })} />{tr('Plate')}</label>
          <span className="end"><label><input type="checkbox" className="check" checked={tag.end !== null} onChange={(e) => change({ end: e.target.checked ? '#c2409b' : null })} />{tr('Gradient to')}</label><input type="color" aria-label={tr('Gradient to')} disabled={tag.end === null} value={tag.end ?? tag.fill} onChange={(e) => change({ end: e.target.value })} /></span>
          <label><input type="color" value={tag.ink} onChange={(e) => change({ ink: e.target.value })} />{tr('Letters')}</label>
          <label><input type="checkbox" className="check" checked={tag.capitals} onChange={(e) => change({ capitals: e.target.checked })} />{tr('Capitals')}</label>
        </div>
        <div className="ends"><Button onClick={onClose}>{tr('Cancel')}</Button><Button main disabled={!picture || missing.length > 0} onClick={save}>{onDone ? tr('Add to text') : tr('Save and copy')}</Button></div>
      </Dialog>
    </div>
  )
}
