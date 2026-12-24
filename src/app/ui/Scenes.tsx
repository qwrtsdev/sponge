import { useMemo, useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { readForms } from '../../core/templates/read.ts'
import { Button, Choice, Dialog, Icon, Picker, Pop, Text, Tool } from '../kit.tsx'
import { newScene, titleMarks, type Scene } from '../scenes.ts'
import { ws } from '../workspace.ts'
import { RichText } from './RichText.tsx'
import { TexturePicker } from './TexturePicker.tsx'

const KINDS = [['form', tr('Server menu')], ['hud', tr('Screen texts and scoreboard')], ['element', tr('One element or screen')]] as const

/** Lets the user decide what the server "sends", so that menus can be tried without a server. */
export function ScenePanel({ scene }: { scene: Scene }) {
  const put = (more: Partial<Scene>) => ws.setScenes(ws.scenes.map((s, i) => (i === ws.scene ? { ...s, ...more } : s)))
  const marks = titleMarks(ws.pack!), [reading, setReading] = useState(false)
  return (
    <div className="stack scroll" style={{ gap: 12, padding: '4px 8px 8px', maxHeight: '62dvh' }}>
      <div className="row">
        <Text label={tr('Name of this example')} value={scene.name} onChange={(name) => ws.setScenes(ws.scenes.map((s, i) => ({ ...s, ...(i === ws.scene ? { name } : {}), buttons: s.buttons.map((b) => (b.to === scene.name ? { ...b, to: name } : b)) })))} />
        <Tool icon="copy" label={tr('Copy this example')} onClick={() => ws.setScenes([...ws.scenes, { ...structuredClone(scene), name: tr('{0} copy', scene.name) }], ws.scenes.length)} />
        <Tool icon="trash" label={tr('Delete this example')} disabled={ws.scenes.length < 2} onClick={() => ws.setScenes(ws.scenes.filter((_, i) => i !== ws.scene), 0)} />
      </div>
      <label className="label">
        <span>{tr('What is shown')}</span>
        <Choice label={tr('What is shown')} value={scene.kind} options={KINDS} onChange={(kind) => put({ kind })} />
      </label>
      {scene.kind === 'element' && (
        <div className="label">
          <span>{tr('Element')}</span>
          <Pop width={340} button={(b) => <Button {...b}><span className="cut mono">{scene.element || tr('Choose element')}</span></Button>}>
            {(close) => <Picker placeholder={tr('Find element')} options={[...ws.library.defs.values()].map((d) => ({ id: d.id, note: d.parts.at(-1)!.origin === 'pack' ? d.parts.at(-1)!.file : tr('The game') }))} onPick={(element) => (close(), put({ element }))} />}
          </Pop>
        </div>
      )}
      <div className="label">
        <span>{tr('Title')}</span>
        <RichText label={tr('Title')} value={scene.title} onChange={(title) => put({ title })} />
      </div>
      {marks.length > 0 && scene.kind === 'form' && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {marks.map((m) => (
            <button key={m} type="button" className="btn mono small" style={{ minHeight: 26, padding: '1px 8px 3px' }} title={tr('This pack looks for it in the title')} onClick={() => put({ title: scene.title.includes(m) ? scene.title.replace(m, '') : m + scene.title })}>
              {m}
            </button>
          ))}
        </div>
      )}
      {scene.kind !== 'hud' && (
        <div className="label">
          <span>{tr('Text')}</span>
          <RichText label={tr('Text')} area value={scene.text} onChange={(text) => put({ text })} />
        </div>
      )}
      {scene.kind === 'hud' && (
        <>
          <div className="label"><span>{tr('Subtitle')}</span><RichText label={tr('Subtitle')} value={scene.subtitle} onChange={(subtitle) => put({ subtitle })} /></div>
          <div className="label"><span>{tr('Line above the hotbar')}</span><RichText label={tr('Line above the hotbar')} value={scene.actionbar} onChange={(actionbar) => put({ actionbar })} /></div>
          <div className="label"><span>{tr('Scoreboard title')}</span><RichText label={tr('Scoreboard title')} value={scene.sidebar.title} onChange={(title) => put({ sidebar: { ...scene.sidebar, title } })} /></div>
          <div className="label"><span>{tr('Scoreboard lines')}</span><RichText label={tr('Scoreboard lines')} area value={scene.sidebar.lines.join('\n')} onChange={(t) => put({ sidebar: { ...scene.sidebar, lines: t.split('\n') } })} /></div>
        </>
      )}
      {scene.kind !== 'hud' && (
        <div>
          <div className="row" style={{ marginBottom: 4 }}>
            <h3 className="grow">{tr('Buttons')}</h3>
            <span className="muted small num">{scene.buttons.length}</span>
            <Tool tiny icon="plus" label={tr('Add button')} onClick={() => put({ buttons: [...scene.buttons, { text: tr('Button {0}', scene.buttons.length + 1), picture: '' }] })} />
          </div>
          <div style={{ display: 'grid', gap: 6 }}>
            {scene.buttons.map((b, i) => {
              const set = (more: Partial<typeof b>) => put({ buttons: scene.buttons.map((x, n) => (n === i ? { ...x, ...more } : x)) })
              return (
                <div key={i} className="row" style={{ gap: 5, alignItems: 'start' }}>
                  <span className="muted small num" style={{ width: 14, paddingTop: 5 }}>{i}</span>
                  <div className="grow" style={{ display: 'grid', gap: 4 }}>
                    <RichText label={tr('Text of button {0}', i)} value={b.text} placeholder={tr('no text')} onChange={(text) => set({ text })} />
                    <TexturePicker value={b.picture} onChange={(picture) => set({ picture })} />
                    {ws.scenes.length > 1 && <Choice label={tr('Button {0} opens in Try it', i)} value={b.to ?? ''} options={[['', tr('opens nothing')], ['<', tr('goes back')], ...ws.scenes.filter((s) => s !== scene).map((s) => [s.name, tr('opens {0}', s.name)] as const)]} onChange={(to) => set({ to })} />}
                  </div>
                  <Tool tiny icon="close" label={tr('Remove button {0}', i)} onClick={() => put({ buttons: scene.buttons.filter((_, n) => n !== i) })} />
                </div>
              )
            })}
          </div>
        </div>
      )}
      <details>
        <summary className="small muted" style={{ cursor: 'pointer' }}>{tr('Further values')}</summary>
        <Text label={tr('Further values')} area mono placeholder={'#my_value = 5'} value={Object.entries(scene.extra).map(([k, v]) => `${k} = ${v}`).join('\n')} onChange={(t) => put({ extra: Object.fromEntries(t.split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])) })} />
      </details>
      <hr />
      <Button plain onClick={() => setReading(true)}><Icon name="code" size={12} />{tr('Read examples from server code…')}</Button>
      {reading && <ReadCode onClose={() => setReading(false)} />}
      <Button plain onClick={() => ws.setScenes([...ws.scenes, newScene({ name: tr('Example {0}', ws.scenes.length + 1) })], ws.scenes.length)}><Icon name="plus" size={12} />{tr('New example')}</Button>
    </div>
  )
}

/** Paste the code that sends a form, and the preview shows what it sends. */
function ReadCode({ onClose }: { onClose: () => void }) {
  const [code, setCode] = useState(''), forms = useMemo(() => readForms(code), [code]), used = new Set(ws.scenes.map((s) => s.name))
  const nameOf = (title: string, i: number): string => {
    const plain = title.replace(/^ui:\w+:|§./g, '').trim() || tr('Form {0}', i + 1)
    let name = plain
    for (let n = 2; used.has(name); n++) name = `${plain} ${n}`
    used.add(name)
    return name
  }
  return (
    <div style={{ display: 'contents' }} onKeyDown={(e) => e.stopPropagation()}>
      <Dialog title={tr('Read examples from server code')} className="wide" onClose={onClose}>
        <p>{tr('Paste Java for PowerNukkitX or JavaScript for the Script API. Nothing is run, and it stays on this device.')}</p>
        <textarea className="field mono" data-first rows={12} spellCheck={false} aria-label={tr('Server code')} value={code} onChange={(e) => setCode(e.target.value)} />
        {code.trim() && <p className={forms.length ? '' : 'muted'}>{forms.length ? tr(forms.length === 1 ? tr('{0} form found: {1}') : tr('{0} forms found: {1}'), forms.length, forms.map((f) => `${f.title.replace(/§./g, '') || '…'} (${f.buttons.length})`).join(', ')) : tr('No form found. It should have “new SimpleForm(” or “new ActionFormData()” in it.')}</p>}
        <div className="ends">
          <Button onClick={onClose}>{tr('Cancel')}</Button>
          <Button main disabled={!forms.length} onClick={() => {
            const at = ws.scenes.length
            ws.setScenes([...ws.scenes, ...forms.map((f, i) => newScene({ ...f, name: nameOf(f.title, i) }))], at)
            onClose()
          }}>{tr('Add as examples')}</Button>
        </div>
      </Dialog>
    </div>
  )
}
