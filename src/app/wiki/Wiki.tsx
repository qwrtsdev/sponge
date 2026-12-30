import { useRef, type PointerEvent } from 'react'
import { tr } from '../../core/i18n.ts'
import { onDesktop } from '../../storage/desktop.ts'
import { Tool } from '../kit.tsx'
import { learnUrl } from './learn.ts'

/** The wiki in a window that lies over the editor and blocks nothing, so that one can read and work at the same time. */
export function Wiki({ slug, onClose }: { slug: string; onClose: () => void }) {
  const box = useRef<HTMLElement>(null), frame = useRef<HTMLIFrameElement>(null)
  const carry = (e: PointerEvent<HTMLElement>): void => {
    if ((e.target as Element).closest('button')) return
    const head = e.currentTarget, b = box.current!, r = b.getBoundingClientRect(), [dx, dy] = [e.clientX - r.x, e.clientY - r.y]
    // also over the page inside, which would keep the pointer for itself
    head.setPointerCapture(e.pointerId)
    let x = r.x, y = r.y
    // only moved as a picture, because drawing the page inside again and again takes longer
    b.style.willChange = 'translate'
    head.onpointermove = (m) => {
      // its bar always stays in reach
      x = Math.min(innerWidth - 80, Math.max(80 - r.width, m.clientX - dx))
      y = Math.min(innerHeight - 40, Math.max(0, m.clientY - dy))
      b.style.translate = `${x - r.x}px ${y - r.y}px`
    }
    head.onpointerup = head.onpointercancel = () => {
      head.onpointermove = head.onpointerup = head.onpointercancel = null
      Object.assign(b.style, { left: `${x}px`, top: `${y}px`, right: 'auto', translate: '', willChange: '' })
    }
  }
  return (
    <aside ref={box} className="wiki" role="dialog" aria-label={tr('Learn')} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), onClose())}>
      <div className="head" onPointerDown={carry}>
        <h3 className="grow">{tr('Learn')}</h3>
        <Tool tiny icon="external-link" label={onDesktop ? tr('Open in a window of its own') : tr('Open in a new tab')} onClick={() => void open(frame.current!.contentWindow!.location.href, '_blank', 'noopener')} />
        <Tool tiny icon="close" label={tr('Close {0}', tr('Learn'))} onClick={onClose} />
      </div>
      <iframe ref={frame} src={learnUrl(slug)} title={tr('Learn')} />
    </aside>
  )
}
