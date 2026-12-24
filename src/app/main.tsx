import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { App, setTheme } from './App.tsx'
import { useVoice, Voices } from './kit.tsx'
import { Start } from './Start.tsx'
import './styles.css'
import { useWorkspace, ws } from './workspace.ts'

setTheme((localStorage.getItem('sponge:theme') as 'light' | 'dark' | 'auto' | null) ?? 'auto')

// The bridge puts its address and secret behind "#", which browsers never send anywhere. It leaves the address line right away.
const address = /[#&]bridge=([^&]+)/.exec(location.hash)?.[1] ?? sessionStorage.getItem('sponge:bridge')
if (address) {
  sessionStorage.setItem('sponge:bridge', address)
  history.replaceState(null, '', location.pathname + location.search)
}

// lets tests look inside
if (import.meta.env.DEV) Object.assign(window, { ws })

function Root() {
  const w = useWorkspace(), { attempt } = useVoice()
  useEffect(() => {
    if (address) void attempt(() => ws.openBridge(address))
  }, [attempt])
  return w.pack ? <App /> : <Start />
}

createRoot(document.getElementById('app')!).render(
  <Voices>
    <Root />
  </Voices>,
)
