import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { useVoice, Voices } from './kit.tsx'
import { Net } from './Net.tsx'
import { general, setTheme } from './prefs.ts'
import { AskGameFiles } from './start/GameFiles.tsx'
import { Settings } from './Settings.tsx'
import { SITE } from './site.ts'
import { Start } from './start/Start.tsx'
import { Tour, Welcome } from './start/Welcome.tsx'
import { KITS } from './start/kits.ts'
import { listProjects, type Project } from '../storage/projects.ts'
import { language } from '../core/i18n.ts'
import { keyOf } from '../core/keys.ts'
import { learnUrl } from './wiki/learn.ts'
import { practice, prepareLesson, type Step } from './wiki/lessons.ts'
import { useWorkspace, ws } from './workspace.ts'

setTheme(general.get().theme)
document.documentElement.lang = language

// The bridge puts its address and secret behind "#", which browsers never send anywhere. It leaves the address line right away.
const address = /[#&]bridge=([^&]+)/.exec(location.hash)?.[1] ?? sessionStorage.getItem('sponge:bridge')
if (address) {
  sessionStorage.setItem('sponge:bridge', address)
  history.replaceState(null, '', location.pathname + location.search)
}

// the page was loaded again on purpose, for another language
const back = sessionStorage.getItem('sponge:back')
sessionStorage.removeItem('sponge:back')

// the bridge runs on this computer anyway and must never be answered from a cache
// a tab can be closed at any time, and phones do it without asking
addEventListener('pagehide', ws.settle)
document.addEventListener('visibilitychange', () => document.hidden && ws.settle())
if (import.meta.env.PROD && !address) void navigator.serviceWorker?.register(`${SITE}sw.js`).catch(() => {})

// lets tests look inside
if (import.meta.env.DEV) Object.assign(window, { ws })

/** "/app/?lesson=flow", from the wiki. */
const wanted = new URLSearchParams(location.search).get('lesson')
if (wanted) history.replaceState(null, '', location.pathname + location.hash)

function Root() {
  const w = useWorkspace(), { attempt } = useVoice(), [open, setOpen] = useState(false), settings = () => setOpen(true)
  // whoever comes from the bridge wants to work on that pack
  const [welcome, setWelcome] = useState(!address && !back && !wanted && general.get().welcome), [tour, setTour] = useState(0), [lesson, setLesson] = useState<{ slug: string; steps: Step[] } | null>(null)
  const before = useRef<Project | null>(null)
  const startTour = () => attempt(async () => {
    setWelcome(false)
    setOpen(false)
    setTour(0)
    if (ws.kept) before.current = ws.project
    await practice(KITS[0]!)
    setTour(Date.now())
  })
  // the example goes, and the pack from before is there again
  const endTour = () => attempt(async () => {
    const p = before.current
    before.current = null
    setTour(0)
    ws.close()
    if (p) await ws.reopen(p)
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
      {welcome && <Welcome onClose={() => setWelcome(false)} onTour={() => void startTour()} />}
      {!welcome && !tour && <AskGameFiles />}
      {lesson && w.pack && <Tour key={lesson.slug} lesson={lesson.slug} steps={lesson.steps} onClose={() => location.assign(learnUrl('lessons'))} />}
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
