import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { parseHex } from '../../core/pixel/image.ts'
import { onDesktop } from '../../storage/desktop.ts'
import { Button, Dialog, Icon, useVoice } from '../kit.tsx'
import { drawing, general } from '../prefs.ts'
import { PRIVACY, SITE } from '../site.ts'
import { finished, nowIs, turn, type Step } from '../wiki/lessons.ts'
import { ws } from '../workspace.ts'

/** Greets whoever opens the editor, until they say that once is enough. */
export function Welcome({ onClose, onTour }: { onClose: () => void; onTour: () => void }) {
  const { toured } = general.get(), [never, setNever] = useState(false), [discord, setDiscord] = useState(general.get().discord)
  const leave = (then: () => void) => {
    if (never) general.set({ welcome: false })
    if (onDesktop) general.set({ discord, discordKnown: true })
    then()
  }
  return (
    <Dialog title={tr('Welcome to Sponge!')} onClose={() => leave(onClose)}>
      <p>{tr('Build menus and pictures for Minecraft Bedrock. See how in {0} short steps, on an example pack.', TOUR.length)}</p>
      {onDesktop && <div className="told"><div className="banner" aria-hidden="true">
        <Icon name="discord" />
        <div><img className="pixels" src={`${SITE}icon.png`} width={48} height={48} alt="" /><span><b>Sponge</b><br />Drawing pixels</span></div>
      </div>
      <div className="row"><label className="row"><input type="checkbox" className="check" checked={discord} onChange={(e) => setDiscord(e.target.checked)} />{tr('Show on Discord what I am doing')}</label><a className="small" href={PRIVACY} target="_blank" rel="noreferrer">{tr('Privacy')}</a></div></div>}
      <label className="row"><input type="checkbox" className="check" checked={never} onChange={(e) => setNever(e.target.checked)} />{tr('Don’t show this again')}</label>
      <div className="ends">
        <Button main={toured} data-first={toured || undefined} onClick={() => leave(onClose)}>{toured ? tr('Start') : tr('Not now')}</Button>
        <Button main={!toured} data-first={!toured || undefined} onClick={() => leave(onTour)}>{toured ? tr('Tour again') : tr('Show me around')}</Button>
      </div>
    </Dialog>
  )
}

const PICTURE = 'textures/ui/icons/crown.png'
const TOUR: Step[] = [
  { at: '.stage', title: tr('Click the window'), text: tr('This looks as it does in the game. Click the yellow bar at the top: it takes the whole window.'), done: () => ws.selected.length > 0, help: () => ws.select(['main_screen_content/menus_factory/menus_root[0]/grid']) },
  { at: '.stage', title: tr('Drag it'), text: tr('Drag the window somewhere else. Only its position changes in the file.'), done: () => ws.pack!.unsaved.has('ui/menus.json') },
  { at: '.right', title: tr('Set exact values'), text: tr('Size, place and look as numbers. The small arrow undoes a field.'), begin: () => [...document.querySelectorAll('.right .part')].at(-1)?.scrollIntoView() },
  { at: '[data-tour=try]', title: tr('Test as a player'), text: tr('Turn this on to use the menu like a player.'), leave: () => turn('try', false) },
  { at: '.stage', title: tr('Open a picture'), text: tr('Double click the crown to draw on it. All pictures are also on the left.'), done: () => ws.active === PICTURE, help: () => ws.open(PICTURE) },
  { at: '.stage', title: tr('Edit the texture'), text: tr('Pick a color and draw. Every menu with this picture changes too.'), begin: () => drawing.set({ tool: 'pencil', color: parseHex('d8453c')! }) },
  { at: '[data-tour=menu]', title: tr('Export to Minecraft'), text: tr('Click the logo to export your pack for Minecraft. This one is only practice and is not saved.') },
]

/** Points at one thing after the other. Everything stays usable, because people learn by doing. */
export function Tour({ steps: STEPS = TOUR, lesson, onClose }: { steps?: Step[]; lesson?: string; onClose: () => void }) {
  const [at, setAt] = useState(0), [box, setBox] = useState<DOMRect | null>(null), tip = useRef<HTMLDivElement>(null), { tell } = useVoice(), step = STEPS[at]!, last = at === STEPS.length - 1
  // a step that has to be done tells its reason afterwards, all others at once
  const [told, setTold] = useState(false), tells = !!step.why && (told || !step.done)
  const end = () => {
    step.leave?.()
    if (lesson && last) finished(lesson)
    onClose()
    if (lesson) return
    general.set({ toured: true })
    tell(tr('The tour is also in Settings, Help'))
  }
  const next = () => {
    if (last) return end()
    step.leave?.()
    setTold(false)
    setAt(at + 1)
  }
  const latest = useRef(next), was_ = useRef(nowIs()), telling = useRef(tells)
  telling.current = tells
  latest.current = step.why && !tells ? () => setTold(true) : next

  // follows its target, which may move, and notices when the step is done
  useEffect(() => {
    step.begin?.()
    const was = nowIs()
    was_.current = was
    let frame = 0, doneSince = 0, old = ''
    const look = (now: number) => {
      const r = document.querySelector(step.at)?.getBoundingClientRect() ?? null, key = r ? `${r.x} ${r.y} ${r.width} ${r.height} ${innerWidth} ${innerHeight}` : ''
      if (key !== old) setBox(r)
      old = key
      if (step.done?.(was)) doneSince ||= now
      // a reason stays until it was read
      if (doneSince && now - doneSince > 700 && !telling.current) {
        latest.current()
        if (!step.why) return
      }
      frame = requestAnimationFrame(look)
    }
    frame = requestAnimationFrame(look)
    return () => cancelAnimationFrame(frame)
  }, [step])

  // beside the target where there is room, otherwise inside of it, at its lower edge
  useLayoutEffect(() => {
    const el = tip.current
    if (!el) return
    const b = box ?? new DOMRect(0, 0, innerWidth, innerHeight), w = el.offsetWidth, h = el.offsetHeight, gap = 12, middleX = b.x + (b.width - w) / 2, middleY = b.y + (b.height - h) / 2
    const spots: [number, number][] = [[middleX, b.bottom + gap], [b.right + gap, middleY], [b.x - w - gap, middleY], [middleX, b.y - h - gap]]
    const fits = spots.find(([x, y]) => (x === middleX || (x >= gap && x + w <= innerWidth - gap)) && (y === middleY || (y >= gap && y + h <= innerHeight - gap))) ?? [middleX, b.bottom - h - gap]
    el.style.translate = `${Math.round(Math.max(gap, Math.min(innerWidth - w - gap, fits[0])))}px ${Math.round(Math.max(gap, Math.min(innerHeight - h - gap, fits[1])))}px`
  }, [box, at, tells])

  return (
    <div className="tour">
      {box && <div className="spot" style={{ translate: `${box.x}px ${box.y}px`, width: box.width, height: box.height }} />}
      <div ref={tip} key={at} className="tip" role="dialog" aria-label={step.title} aria-live="polite">
        <h3>{step.title}</h3>
        <p className={tells && step.done ? 'muted' : ''}>{step.text}</p>
        {tells && <p className="why"><strong>{tr('Why?')}</strong> {step.why}</p>}
        <div className="row">
          <span className="grow muted small num">{tr('{0} of {1}', at + 1, STEPS.length)}</span>
          {!last && <Button plain onClick={end}>{lesson ? tr('End lesson') : tr('End tour')}</Button>}
          <Button main onClick={() => { if (!tells) step.done?.(was_.current) || step.help?.(); latest.current() }}>{last && (tells || !step.why) ? tr('Finish') : tr('Next')}</Button>
        </div>
      </div>
    </div>
  )
}
