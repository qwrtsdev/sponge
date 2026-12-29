import { useEffect, useMemo, useRef, useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { createPack } from '../../core/pack/create.ts'
import type { Pack } from '../../core/pack/pack.ts'
import type { Bitmap } from '../../core/pixel/image.ts'
import { decodePng } from '../../core/pixel/png.ts'
import { CORNERS, DEFAULT_THEME, drawnByHand, LOGO, setLogo, setTheme, themeOf, tooLight, type MenuTheme } from '../../core/templates/art.ts'
import { isFreeLayout, layoutOf, type LayoutId } from '../../core/templates/menus.ts'
import { Button, Dialog, Switcher, useVoice } from '../kit.tsx'
import { readPicture } from '../pixel/stage.ts'
import { general } from '../prefs.ts'
import { fillKit, sceneFor } from '../start/kits.ts'
import { ws } from '../workspace.ts'
import { menuPainter } from './preview.ts'
import { drawWorld } from './background.ts'

const PRESETS: readonly (readonly [string, MenuTheme])[] = [
  ['Sponge', DEFAULT_THEME],
  [tr('Red'), { main: '#c8102e', end: null, panel: '#1f1f21', button: '#2e2e31', corners: 'square' }],
  [tr('Gradient'), { main: '#0075b8', end: '#7a12f5', panel: '#2b2c30', button: '#3b3c41', corners: 'square' }],
  [tr('Blue'), { main: '#2563c4', end: null, panel: '#161c2b', button: '#2a3552', corners: 'square' }],
  [tr('Purple'), { main: '#6d28b8', end: null, panel: '#17131f', button: '#473d52', corners: 'block' }],
  [tr('Gold'), { main: '#a87914', end: null, panel: '#14151a', button: '#2a2b33', corners: 'step' }],
  [tr('Forest'), { main: '#3f7a35', end: null, panel: '#23281f', button: '#3d4635', corners: 'round' }],
  [tr('Pink'), { main: '#c2417c', end: null, panel: '#241a21', button: '#48323f', corners: 'round' }],
  [tr('Gray'), { main: '#6b6e76', end: null, panel: '#1c1d20', button: '#34363b', corners: 'square' }],
]
export const CORNER_NAMES: Record<MenuTheme['corners'], string> = { square: tr('Square'), round: tr('Round'), step: tr('Notched'), block: tr('Blocks') }
const PARTS = [['main', tr('Main color')], ['panel', tr('Panel')], ['button', tr('Buttons')]] as const
const W = 340, H = 212

/** Colors, corners and logo of all menus that began with our look. Nothing changes in the pack before "Apply". */
export function ThemeDialog({ onClose }: { onClose: () => void }) {
  const pack = ws.pack!, [theme, setTheTheme] = useState(() => themeOf(pack) ?? DEFAULT_THEME), [logo, setTheLogo] = useState<Bitmap | null>(() => (pack.has(LOGO) ? pack.bitmap(LOGO) : null)), { attempt } = useVoice()
  const kept = useMemo(() => drawnByHand(pack), []), canvas = useRef<HTMLCanvasElement>(null), change = (more: Partial<MenuTheme>) => setTheTheme({ ...theme, ...more })
  // the menu that is open, or one with a bit of everything
  const layout = useMemo((): LayoutId => { const s = ws.scenes[ws.scene], id = s && layoutOf(s.title); return !id || id === 'real_chest' || id === 'confirm' || isFreeLayout(id) ? 'quests' : id }, [])
  const [sample, setSample] = useState<Pack | null>(null)
  useEffect(() => {
    const p = createPack('x', '', () => '')
    void fillKit(p, { layouts: [layout], hud: false }, 'sponge').catch(() => {}).then(() => setSample(p))
  }, [])
  useEffect(() => {
    const p = sample, pen = canvas.current!.getContext('2d')!
    if (!p) return
    setTheme(p, theme)
    setLogo(p, logo)
    pen.resetTransform()
    pen.imageSmoothingEnabled = false
    pen.scale(2, 2)
    pen.drawImage(drawWorld(W, H), 0, 0)
    menuPainter(p)(pen, sceneFor(layout), W, H)
  }, [sample, theme, logo])
  const choose = () => {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' })
    i.onchange = () => i.files?.[0] && void attempt(async () => {
      const b = await readPicture(i.files![0]!, decodePng)
      if (b.width > 512 || b.height > 512) throw new Error(tr('The logo may be 512 x 512 pixels at most'))
      setTheLogo(b)
    })
    i.click()
  }
  const apply = () => {
    pack.together('Menu theme', () => {
      setTheme(pack, theme)
      if (logo !== (pack.has(LOGO) ? pack.bitmap(LOGO) : null)) setLogo(pack, logo)
    })
    general.set({ style: 'sponge' })
    onClose()
  }
  const hard = [theme.main, theme.end ?? theme.main, theme.button].some(tooLight)
  return (
    <Dialog className="theme" title={tr('Menu theme')} onClose={onClose}>
      <div className="wants">
        <div className="label"><span>{tr('Presets')}</span><div className="presets">{PRESETS.map(([name, t]) => (
          <button key={name} type="button" aria-pressed={JSON.stringify(t) === JSON.stringify(theme)} onClick={() => setTheTheme(t)}>
            <span aria-hidden style={{ background: `linear-gradient(90deg, ${t.main}, ${t.end ?? t.main}) top / 100% 8px no-repeat, linear-gradient(${t.button}, ${t.button}) center 14px / 70% 8px no-repeat, ${t.panel}` }} />
            {name}
          </button>
        ))}</div></div>
        <div className="label"><span>{tr('Colors')}</span><div className="inks">
          {PARTS.map(([part, name]) => <label key={part}><input type="color" value={theme[part]} onChange={(e) => change({ [part]: e.target.value })} />{name}</label>)}
          <span className="end"><label><input type="checkbox" checked={theme.end !== null} onChange={(e) => change({ end: e.target.checked ? '#7a12f5' : null })} />{tr('Gradient to')}</label><input type="color" aria-label={tr('Gradient to')} disabled={theme.end === null} value={theme.end ?? theme.main} onChange={(e) => change({ end: e.target.value })} /></span>
        </div></div>
        <div className="label"><span>{tr('Corners')}</span><Switcher label={tr('Corners')} value={theme.corners} options={CORNERS.map((c) => [c, CORNER_NAMES[c]] as const)} onChange={(corners) => change({ corners })} /></div>
        <div className="label"><span>{tr('Logo')}</span><div className="row"><Button icon="image" onClick={choose}>{logo ? tr('Replace logo') : tr('Choose logo')}</Button>{logo && <Button plain icon="trash" onClick={() => setTheLogo(null)}>{tr('Remove')}</Button>}</div></div>
        {hard && <p className="small" role="status">{tr('White text is hard to read on a color this light.')}</p>}
      </div>
      <div className="seen">
        <canvas ref={canvas} width={W * 2} height={H * 2} role="img" aria-label={tr('Preview')} />
        <p className="muted small">{tr('Counts for everything from the Sponge starter, and for the frames of cards. What you add later follows too.')}{kept.length > 0 && ` ${tr(kept.length === 1 ? tr('{0} picture that you have changed by hand stays as it is.') : tr('{0} pictures that you have changed by hand stay as they are.'), kept.length)}`}</p>
      </div>
      <div className="ends"><Button onClick={onClose}>{tr('Cancel')}</Button><Button main onClick={apply}>{tr('Apply')}</Button></div>
    </Dialog>
  )
}
