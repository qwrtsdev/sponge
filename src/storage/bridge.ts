import { tr } from '../core/i18n.ts'
import { unzip } from '../core/pack/zip.ts'
import type { Change, Store } from './store.ts'

export interface BridgeInfo {
  name: string
  folder: string
  deploy: string | null
}

/** The bridge says that there is no such file. Everything else that goes wrong tells nothing about the file. */
class Missing extends Error {}

/** The other side of bridge/bridge.ts. {@link address} is "port.secret" from the page's address. */
export async function openBridge(address: string): Promise<Store & { info: BridgeInfo }> {
  const dot = address.indexOf('.'), port = Number(address.slice(0, dot)), token = address.slice(dot + 1)
  if (!Number.isInteger(port) || port < 1 || port > 65_535 || !token) throw new Error(tr('The address of the bridge is not complete'))
  const base = location.port === String(port) ? '' : `http://127.0.0.1:${port}`

  const call = async (method: string, path: string, body?: Uint8Array, signal?: AbortSignal): Promise<Response> => {
    const response = await fetch(`${base}/bridge/${path}`, { method, headers: { authorization: `Bearer ${token}` }, body: (body as BodyInit | undefined) ?? null, signal: signal ?? null }).catch((e: unknown) => {
      if (signal?.aborted) throw e
      throw new Error(tr('The bridge does not answer. Is it still running?'))
    })
    if (response.status === 401) throw new Error(tr('The bridge restarted. Open its new address.'))
    if (response.status === 404) throw new Missing(await response.text())
    if (!response.ok) throw new Error((await response.text()) || tr('The bridge answered {0}', response.status))
    return response
  }
  const file = (path: string) => `file?path=${encodeURIComponent(path)}`
  const info = (await (await call('GET', 'info')).json()) as BridgeInfo

  const store: Store & { info: BridgeInfo } = {
    kind: 'bridge',
    name: info.name,
    info,
    async load() {
      const bytes = new Uint8Array(await (await call('GET', 'pack')).arrayBuffer())
      return bytes.length ? unzip(bytes) : new Map()
    },
    async save(changes) {
      for (const c of changes) await (c.bytes ? call('PUT', file(c.path), c.bytes) : call('DELETE', file(c.path)))
    },
    watch(onChange) {
      const stop = new AbortController()
      const waiting = new Set<string>()
      let timer = 0
      const flush = async () => {
        const paths = [...waiting]
        waiting.clear()
        const changes: Change[] = []
        for (const path of paths) {
          try {
            changes.push({ path, bytes: new Uint8Array(await (await call('GET', file(path))).arrayBuffer()) })
          } catch (e) {
            if (e instanceof Missing) changes.push({ path, bytes: null })
            else waiting.add(path) // asked again with the next change
          }
        }
        if (changes.length) onChange(changes)
      }
      const run = async () => {
        while (!stop.signal.aborted) {
          try {
            const reader = (await call('GET', 'changes', undefined, stop.signal)).body!.pipeThrough(new TextDecoderStream()).getReader()
            for (let rest = ''; ; ) {
              const { done, value } = await reader.read()
              if (done) break
              const lines = (rest + value).split('\n')
              rest = lines.pop()!
              for (const l of lines) if (l) waiting.add(l)
              clearTimeout(timer)
              if (waiting.size) timer = window.setTimeout(() => void flush(), 150)
            }
          } catch {
            // the bridge is gone; it may come back
          }
          await new Promise((r) => setTimeout(r, 3_000))
        }
      }
      void run()
      return () => stop.abort()
    },
  }
  if (info.deploy) {
    store.deploy = async (onText) => {
      const reader = (await call('POST', 'deploy')).body!.pipeThrough(new TextDecoderStream()).getReader()
      let end = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        end = (end + value).slice(-40)
        onText(value.replace(/\x1b\[[0-9;]*m/g, ''))
      }
      return end.includes('[exit 0]')
    }
  }
  return store
}
