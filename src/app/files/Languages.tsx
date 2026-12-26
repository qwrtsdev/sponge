import { lazy, Suspense, useDeferredValue, useMemo, useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { LANGUAGES } from '../../core/pack/check.ts'
import { langFile, putText, readTable, withLanguage } from '../../core/pack/lang.ts'
import { Button, Picker, Pop, Switcher, Text, Tool, useVoice } from '../kit.tsx'
import { viewing } from '../prefs.ts'
import { useWorkspace } from '../workspace.ts'

/** Languages the game does not have. It takes them when a file names them. */
const MORE = ['th_TH', 'vi_VN', 'ms_MY', 'ar_SA', 'he_IL', 'hi_IN', 'fil_PH', 'ro_RO']
const Code = lazy(() => import('./Code.tsx')), SHOWN = 300

/** A language file: as a table with all languages side by side, or as text. */
export function Languages({ path }: { path: string }) {
  const { table } = viewing.use()
  return (
    <div className="center langs">
      <div className="bar">
        <Switcher label={tr('View')} value={table ? 'table' : 'text'} options={[['table', tr('Table')], ['text', tr('Text')]]} onChange={(v) => viewing.set({ table: v === 'table' })} />
        {table && <Controls />}
      </div>
      {table ? <Table /> : <Suspense fallback={<div className="code" />}><Code path={path} /></Suspense>}
    </div>
  )
}

const nameOf = (code: string): string => {
  try {
    return new Intl.DisplayNames(undefined, { type: 'language' }).of(code.replace('_', '-')) ?? code
  } catch {
    return code
  }
}

function Controls() {
  const pack = useWorkspace().pack!, { ask } = useVoice(), { languages, rows } = readTable(pack)
  const addText = async () => {
    const key = await ask({ title: tr('New text'), text: tr('Use this name as text in a menu.'), yes: tr('Create'), field: { label: tr('Name'), value: 'menu.', check: (v) => (!/^[^\s=#][^\s=]*$/.test(v) ? tr('A name without spaces and =') : rows.some((r) => r.key === v) ? tr('This name is there already') : null) } })
    if (key) pack.editText(langFile(languages[0] ?? 'en_US'), tr('New text'), putText(pack.text(langFile(languages[0] ?? 'en_US')) ?? '', key, key))
  }
  return (
    <>
      <Button icon="plus" onClick={() => void addText()}>{tr('New text')}</Button>
      <Pop width={290} button={(b) => <Button icon="plus" {...b}>{tr('Language')}</Button>}>
        {(close) => <Picker placeholder={tr('Find a language')} options={[...LANGUAGES, ...MORE].filter((l) => !languages.includes(l)).map((id) => ({ id, label: nameOf(id), note: id }))} onPick={(l) => {
          close()
          const names = pack.json('texts/language_names.json'), file = 'texts/language_names.json'
          pack.editTexts(tr('New language'), [
            [langFile(l), ''], ['texts/languages.json', languages.reduce((t, x) => withLanguage(t, x), withLanguage(pack.text('texts/languages.json'), l))],
            ...(LANGUAGES.has(l) ? [] : [[file, `${JSON.stringify([...(Array.isArray(names) ? names : []), [l, new Intl.DisplayNames(l.replace('_', '-'), { type: 'language' }).of(l.split('_')[0]!) ?? l]], null, 2)}\n`] as const]),
          ])
        }} />}
      </Pop>
    </>
  )
}

function Table() {
  const pack = useWorkspace().pack!, { languages, rows } = useMemo(() => readTable(pack), [pack, pack.version]), [find, setFind] = useState(''), [missing, setMissing] = useState(false), words = useDeferredValue(find.trim().toLowerCase())
  const lacking = rows.filter((r) => languages.some((l) => r.texts[l] === undefined)), some = (missing ? lacking : rows).filter((r) => !words || r.key.toLowerCase().includes(words) || Object.values(r.texts).some((t) => t.toLowerCase().includes(words)))
  const put = (l: string, key: string, value: string | null) => pack.editText(langFile(l), tr('Change a text'), putText(pack.text(langFile(l))!, key, value))
  return (
    <>
      <div className="row" style={{ padding: '8px 12px' }}>
        <div className="grow"><input className="field" type="search" placeholder={tr('Find text')} aria-label={tr('Find text')} value={find} onChange={(e) => setFind(e.target.value)} /></div>
        <label className="row small nowrap"><input type="checkbox" className="check" checked={missing} onChange={(e) => setMissing(e.target.checked)} />{tr('Only missing ones ({0})', lacking.length)}</label>
      </div>
      <div className="scroll grow">
        <table className="texts">
          <thead><tr><th scope="col">{tr('Name')}</th>{languages.map((l) => <th key={l} scope="col">{nameOf(l)} <span className="muted small">{l}</span></th>)}<th /></tr></thead>
          <tbody>
            {some.slice(0, SHOWN).map((r) => (
              <tr key={r.key}>
                <th scope="row" className="mono small">{r.key}</th>
                {languages.map((l) => <td key={l} className={r.texts[l] === undefined ? 'missing' : ''}><Text label={`${r.key}, ${l}`} value={r.texts[l] ?? ''} placeholder={r.texts[l] === undefined ? tr('missing') : ''} onChange={(v) => put(l, r.key, v)} /></td>)}
                <td><Tool tiny icon="trash" label={tr('Delete {0} in all languages', r.key)} onClick={() => pack.editTexts(tr('Delete a text'), languages.map((l) => [langFile(l), putText(pack.text(langFile(l))!, r.key, null)]))} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!some.length && <p className="empty">{rows.length ? tr('Nothing found') : tr('There are no texts yet.')}</p>}
        {some.length > SHOWN && <p className="empty">{tr('and {0} more', some.length - SHOWN)}</p>}
      </div>
    </>
  )
}
