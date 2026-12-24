import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { tr } from '../core/i18n.ts'
import { parseHex } from '../core/pixel/image.ts'
import { Button, Dialog, useVoice } from './kit.tsx'
import { KITS } from './kits.ts'
import { drawing, general, viewing } from './prefs.ts'
import { newPack } from './Start.tsx'
import { ws } from './workspace.ts'

/** Greets whoever opens the editor, until they say that once is enough. */
export function Welcome({ onClose, onTour }: { onClose: () => void; onTour: () => void }) {
  const { toured } = general.get(), [never, setNever] = useState(false)
  const leave = (then: () => void) => {
    if (never) general.set({ welcome: false })
    then()
  }
  return (
    <Dialog title={tr('Welcome to Sponge!')} onClose={() => leave(onClose)}>
      <p>{tr('Here you build menus, textures and icons for Minecraft Bedrock. The tour shows how in {0} steps, on an example pack that you can play with.', STEPS.length)}</p>
      <label className="row"><input type="checkbox" className="check" checked={never} onChange={(e) => setNever(e.target.checked)} />{tr('Don’t show this again')}</label>
      <div className="ends">
        <Button main={toured} data-first={toured || undefined} onClick={() => leave(onClose)}>{toured ? tr('Start') : tr('Not now')}</Button>
        <Button main={!toured} data-first={!toured || undefined} onClick={() => leave(onTour)}>{toured ? tr('Tour again') : tr('Show me around')}</Button>
      </div>
    </Dialog>
  )
}

interface Step {
  /** What it is about, as a CSS selector. */
  at: string
  title: string
  text: string
  /** The person did it themselves: the tour goes on without a click. */
  done?: () => boolean
  /** "Next" does it for them, so that nobody gets stuck. */
  help?: () => void
  begin?: () => void
  leave?: () => void
}
const PICTURE = 'textures/ui/icons/crown.png'
/** Brings a button of the page that is on or off into the wanted state. */
const turn = (name: string, on: boolean): void => {
  const b = document.querySelector<HTMLElement>(`[data-tour=${name}]`)
  if (b && (b.getAttribute('aria-pressed') === 'true') !== on) b.click()
}
/** On a phone the files lie over everything else, so they are only open while they are needed. */
const small = () => innerWidth <= 900

const STEPS: Step[] = [
  { at: '.stage', title: tr('Click the title bar'), text: tr('This menu is real. Sponge draws it the way the game does. Click the yellow bar at its top.'), done: () => ws.selected.length > 0, help: () => ws.select(['main_screen_content/menus_factory/menus_root[0]/grid/bar']) },
  { at: '.stage', title: tr('Drag it'), text: tr('Pull the bar to another place. In the file, only the line with its position changes.'), done: () => ws.pack!.unsaved.has('ui/menus.json') },
  { at: '.right', title: tr('Set exact numbers'), text: tr('Size, place, picture and color of what you chose. The small arrow beside a field takes your change back.') },
  { at: '[data-tour=try]', title: tr('Try it like a player'), text: tr('Switch this on, then press the buttons of the menu. Switch it off to go on editing.'), leave: () => turn('try', false) },
  { at: '.side', title: tr('Open a picture'), text: tr('Textures are in the same pack. Open crown.png in the folder icons.'), done: () => ws.active === PICTURE, help: () => ws.open(PICTURE), begin: () => turn('files', true), leave: () => small() && turn('files', false) },
  { at: '.stage', title: tr('Paint on it'), text: tr('Choose a color and draw. Every menu that shows this picture changes with it.'), done: () => ws.pack!.unsaved.has(PICTURE), begin: () => drawing.set({ tool: 'pencil', color: parseHex('d8453c')! }) },
  { at: '[data-tour=menu]', title: tr('Take it into the game'), text: tr('Save keeps the pack in this browser. Behind this logo you export it as .mcpack, which Minecraft opens by itself.') },
]

/** Opens the example that the tour talks about. */
export async function prepareTour(): Promise<void> {
  viewing.set({ mode: 'design' })
  await newPack(KITS[0]!, tr('Example pack'), '')
}

/** Points at one thing after the other. Everything stays usable, because people learn by doing. */
export function Tour({ onClose }: { onClose: () => void }) {
  const [at, setAt] = useState(0), [box, setBox] = useState<DOMRect | null>(null), tip = useRef<HTMLDivElement>(null), { tell } = useVoice(), step = STEPS[at]!, last = at === STEPS.length - 1
  const end = () => {
    step.leave?.()
    general.set({ toured: true })
    onClose()
    tell(tr('You find the tour again in the settings, under Help'))
  }
  const next = () => {
    if (last) return end()
    step.leave?.()
    setAt(at + 1)
  }
  const latest = useRef(next)
  latest.current = next

  // follows its target, which may move, and notices when the step is done
  useEffect(() => {
    step.begin?.()
    let frame = 0, doneSince = 0, old = ''
    const look = (now: number) => {
      const r = document.querySelector(step.at)?.getBoundingClientRect() ?? null, key = r ? `${r.x} ${r.y} ${r.width} ${r.height} ${innerWidth} ${innerHeight}` : ''
      if (key !== old) setBox(r)
      old = key
      if (step.done?.()) doneSince ||= now
      if (doneSince && now - doneSince > 700) return latest.current()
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
  }, [box, at])

  return (
    <div className="tour">
      {box && <div className="spot" style={{ translate: `${box.x}px ${box.y}px`, width: box.width, height: box.height }} />}
      <div ref={tip} key={at} className="tip" role="dialog" aria-label={step.title} aria-live="polite">
        <h3>{step.title}</h3>
        <p>{step.text}</p>
        <div className="row">
          <span className="grow muted small num">{tr('{0} of {1}', at + 1, STEPS.length)}</span>
          {!last && <Button plain onClick={end}>{tr('End tour')}</Button>}
          <Button main onClick={() => (step.done?.() || step.help?.(), next())}>{last ? tr('Finish') : tr('Next')}</Button>
        </div>
      </div>
    </div>
  )
}
