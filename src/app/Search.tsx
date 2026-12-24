import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { tr } from '../core/i18n.ts'
import { replaceIn, searcher, searchPack, type Hit, type SearchOptions } from '../core/search.ts'
import { fileIcon } from './Files.tsx'
import { Button, Icon, Tool, useVoice } from './kit.tsx'
import { viewing } from './prefs.ts'
import { useWorkspace, ws } from './workspace.ts'

// stays while the panel is closed
let last = { find: '', by: '', options: { exact: false, word: false, pattern: false } as SearchOptions }
const SHOWN = 300

/** Searches the texts of all files, and replaces one hit, a file, or everything. */
export function Search({ onClose }: { onClose: () => void }) {
  const pack = useWorkspace().pack!, { ask, tell } = useVoice(), [now, setNow] = useState(last), field = useRef<HTMLInputElement>(null)
  const put = (more: Partial<typeof last>) => setNow((last = { ...now, ...more })), { find, by, options } = now, slow = useDeferredValue(now)
  const result = useMemo((): { files: ReturnType<typeof searchPack>; wrong: string | null } => {
    if (!slow.find) return { files: [], wrong: null }
    try {
      return { files: searchPack(pack, searcher(slow.find, slow.options)), wrong: null }
    } catch (e) {
      return { files: [], wrong: (e as Error).message }
    }
  }, [slow, pack.version])
  const { files, wrong } = result, count = files.reduce((n, f) => n + f.hits.length, 0)
  const replace = (paths: string[], only?: Hit) => pack.editTexts(tr('Replace'), paths.map((p) => [p, replaceIn(pack.text(p)!, searcher(find, options), by, options, only)]))
  let left = SHOWN
  return (
    <section className="sheet search" style={{ bottom: 28 }} aria-label={tr('Search in all files')} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), onClose())}>
      <div className="head">
        <input ref={field} className="field" type="search" autoFocus placeholder={tr('Search in all files')} aria-label={tr('Search in all files')} value={find} spellCheck={false} onFocus={(e) => e.target.select()} onChange={(e) => put({ find: e.target.value })} />
        <Tool icon="text-start-a" label={tr('Capital and small letters count')} on={options.exact} onClick={() => put({ options: { ...options, exact: !options.exact } })} />
        <Tool icon="text-cursor" label={tr('Only whole words')} on={options.word} onClick={() => put({ options: { ...options, word: !options.word } })} />
        <Tool icon="brackets" label={tr('Regular expression')} on={options.pattern} onClick={() => put({ options: { ...options, pattern: !options.pattern } })} />
        <input className="field" placeholder={tr('Replace with')} aria-label={tr('Replace with')} title={options.pattern ? tr('$1 stands for the first group') : undefined} value={by} spellCheck={false} onChange={(e) => put({ by: e.target.value })} />
        <Button disabled={!count} onClick={() => void ask({ title: tr('Replace {0} places in {1} files?', count, files.length), text: tr('Undo takes it back at once.'), yes: tr('Replace all') }).then((yes) => yes !== null && (replace(files.map((f) => f.path)), tell(tr('{0} places replaced', count))))}>{tr('Replace all')}</Button>
        <Tool tiny icon="close" label={tr('Close')} onClick={onClose} />
      </div>
      <div className="scroll">
        {files.map(({ path, hits }) => {
          const some = hits.slice(0, Math.max(0, left))
          left -= hits.length
          return some.length > 0 && (
            <div key={path} role="group" aria-label={path}>
              <div className="row file-row"><Icon name={fileIcon(path)} size={12} /><span className="mono small cut grow">{path}</span><span className="muted small num">{hits.length}</span><Button plain onClick={() => replace([path])}>{tr('Replace here')}</Button></div>
              {some.map((h) => (
                <div key={h.from} className="found">
                  <button type="button" className="hit" onClick={() => (viewing.get().mode === 'design' && viewing.set({ mode: 'split' }), ws.show(path, [], h.from))}>
                    <span className="muted num">{h.line}</span><code className="cut">{h.around.slice(0, h.at)}<mark>{h.around.slice(h.at, h.at + h.to - h.from)}</mark>{h.around.slice(h.at + h.to - h.from)}</code>
                  </button>
                  <Tool tiny icon="repeat" label={tr('Replace this one, line {0}', h.line)} onClick={() => replace([path], h)} />
                </div>
              ))}
            </div>
          )
        })}
        {wrong ? <p className="empty bad">{wrong}</p> : find && !files.length ? <p className="empty">{tr('Nothing found')}</p> : count > SHOWN && <p className="empty">{tr('and {0} more', count - SHOWN)}</p>}
      </div>
    </section>
  )
}
