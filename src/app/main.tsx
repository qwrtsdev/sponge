import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { useVoice, Voices } from './kit.tsx'
import { Net } from './Net.tsx'
import { general, setTheme } from './prefs.ts'
import { hearTouchpad } from './pinch.ts'
import { asProgram } from './program.ts'
import { AskGameFiles } from './start/GameFiles.tsx'
import { Settings } from './Settings.tsx'
import { SITE } from './site.ts'
import { Start } from './start/Start.tsx'
import { Tour, Welcome } from './start/Welcome.tsx'
import { KITS } from './start/kits.ts'
import { answerClose, onDesktop } from '../storage/desktop.ts'
import { listProjects, type Project } from '../storage/projects.ts'
import { language, tr } from '../core/i18n.ts'
import { keyOf } from '../core/keys.ts'
import { learnUrl } from './wiki/learn.ts'
import { practice, prepareLesson, type Step } from './wiki/lessons.ts'
import { useWorkspace, ws } from './workspace.ts'

setTheme(general.get().theme)
asProgram()
hearTouchpad()
document.documentElement.lang = language

// The bridge puts its address and secret behind "#", which browsers never send anywhere. It leaves the address line right away.
const address = /[#&]bridge=([^&]+)/.exec(location.hash)?.[1] ?? sessionStorage.getItem('sponge:bridge')
if (address) {
  sessionStorage.setItem('sponge:bridge', address)
  history.replaceState(null, '', location.pathname + location.search)
}

// the page was loaded again, so the pack that was open comes back. Whoever comes from another page sees the start
const back = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'navigate' ? null : sessionStorage.getItem('sponge:open')
sessionStorage.removeItem('sponge:open')

// the bridge runs on this computer anyway and must never be answered from a cache
// a tab can be closed at any time, and phones do it without asking
addEventListener('pagehide', ws.settle)
document.addEventListener('visibilitychange', () => document.hidden && ws.settle())
if (import.meta.env.PROD && !address && !onDesktop) void navigator.serviceWorker?.register(`${SITE}sw.js`).catch(() => {})

// lets tests look inside
if (import.meta.env.DEV) Object.assign(window, { ws })

/** "/app/?lesson=flow", from the wiki. */
const wanted = new URLSearchParams(location.search).get('lesson')
if (wanted) history.replaceState(null, '', location.pathname + location.hash)

function Root() {
  const w = useWorkspace(), { attempt, ask, tell } = useVoice(), [open, setOpen] = useState(false), settings = () => setOpen(true)
  // whoever comes from the bridge wants to work on that pack
  const [welcome, setWelcome] = useState(!address && !back && !wanted && !sessionStorage.getItem('sponge:greeted') && (general.get().welcome || (onDesktop && !general.get().discordKnown))), [tour, setTour] = useState(0), [lesson, setLesson] = useState<{ slug: string; steps: Step[] } | null>(null)
  const before = useRef<Project | null>(null)
  const startTour = () => attempt(async () => {
    setWelcome(false)
    setOpen(false)
    setTour(0)
    if (ws.kept) before.current = ws.project
    await practice(KITS[0]!)
    setTour(Date.now())
  })
  // the program has one window for the editor: a lesson begins in it, and afterwards the pack from before is there again
  const startLesson = (slug: string) => attempt(async () => {
    if (ws.kept) before.current = ws.project
    const course = await prepareLesson(slug)
    if (course) setTimeout(() => setLesson({ slug, steps: course.steps }), 600)
  })
  const endLesson = (slug: string): void => {
    if (!onDesktop) return location.assign(learnUrl('lessons'))
    setLesson(null)
    void endTour()
    const won = sessionStorage.getItem('sponge:finished') === slug
    sessionStorage.removeItem('sponge:finished')
    if (won) window.open(learnUrl('lessons').replace('#', `?done=${slug}#`), '_blank', 'noopener')
  }
  useEffect(() => {
    const begin = (e: Event): void => { setOpen(false); setWelcome(false); setTour(0); setLesson(null); void startLesson((e as CustomEvent<string>).detail) }
    document.addEventListener('sponge:lesson', begin)
    return () => document.removeEventListener('sponge:lesson', begin)
  }, [])
  // the window of the program was told to close. In a browser the page asks by itself, see App.tsx
  useEffect(() => {
    let asked = false
    const close = async (): Promise<void> => {
      if (asked) return void answerClose('here')
      asked = true
      void answerClose('here')
      const open = ws.kept && ws.store?.kind !== 'browser' && ws.pack && ws.pack.unsaved.size > 0
      if (open && (await ask({ title: tr('Close Sponge?'), text: tr('Unsaved changes stay here for next time.'), yes: tr('Close') })) === null) return void (asked = false)
      // what is not saved is kept as well, but nobody can know that
      const word = !open && ws.kept && ws.pack && ws.pack.unsaved.size > 0
      if (word) tell(tr('Your work is kept for next time'))
      await Promise.all([Promise.race([ws.settled().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]), new Promise((r) => setTimeout(r, word ? 1100 : 0))])
      await answerClose('leave')
    }
    const listen = (): void => void close()
    document.addEventListener('sponge:leave', listen)
    return () => document.removeEventListener('sponge:leave', listen)
  }, [ask])
  // the example goes, and the pack from before is there again
  const endTour = () => attempt(async () => {
    const p = before.current
    before.current = null
    setTour(0)
    // straight to it, the start page in between would only cost time
    if (!p) return ws.close()
    try {
      await ws.reopen(p)
    } catch (e) {
      ws.close()
      throw e
    }
  })
  useEffect(() => {
    if (address) void attempt(() => ws.openBridge(address))
    else if (wanted) void attempt(async () => {
      const course = await prepareLesson(wanted)
      // the preview is there a moment later
      if (course) setTimeout(() => setLesson({ slug: wanted, steps: course.steps }), 600)
    })
    else if (back) void attempt(async () => {
      const p = (await listProjects()).find((x) => x.id === back)
      if (p) await ws.reopen(p)
    })
  }, [attempt])
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (keyOf(e) !== ',' || !(e.ctrlKey || e.metaKey)) return
      e.preventDefault()
      setOpen((o) => !o)
    }
    addEventListener('keydown', down)
    return () => removeEventListener('keydown', down)
  }, [])
  return (
    <>
      {w.pack ? <App settings={settings} /> : <Start settings={settings} />}
      {open && <Settings onClose={() => setOpen(false)} onTour={() => void startTour()} />}
      {welcome && <Welcome onClose={() => (sessionStorage.setItem('sponge:greeted', '1'), setWelcome(false))} onTour={() => void startTour()} />}
      {!welcome && !tour && <AskGameFiles />}
      {lesson && w.pack && <Tour key={lesson.slug} lesson={lesson.slug} steps={lesson.steps} onClose={() => endLesson(lesson.slug)} />}
      {tour > 0 && w.pack && <Tour key={tour} onClose={() => void endTour()} />}
    </>
  )
}

createRoot(document.getElementById('app')!).render(
  <Voices>
    <Net>
      <Root />
    </Net>
  </Voices>,
)
