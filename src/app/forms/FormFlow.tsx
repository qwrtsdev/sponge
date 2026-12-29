import { useMemo } from 'react'
import { tr } from '../../core/i18n.ts'
import { buttonsOf } from '../../core/forms/code.ts'
import { followForm, FORMS, formsOf, leadTo, startOf, writeForm, type DataForm, type FormRow } from '../../core/forms/form.ts'
import { addForm } from '../../core/forms/samples.ts'
import { Button, MenuList, Pop, type MenuItem } from '../kit.tsx'
import { Board, type Node } from '../ui/Flow.tsx'
import { useWorkspace, ws } from '../workspace.ts'
import { FormView } from './FormView.tsx'

const noop = (): void => undefined
/** All data-driven forms of the pack, with an arrow from a button to the form that it opens. */
export function FormFlow({ from, onOpen, onTry, onClose }: { /** The form that was open. It comes first. */ from: string; onOpen: (path: string) => void; onTry: (path: string) => void; onClose: () => void }) {
  const { pack, version } = useWorkspace(), forms = useMemo(() => formsOf(pack!), [pack, version])
  const nodes = useMemo(() => forms.map(({ name, form }, id): Node => {
    const message = form.kind === 'message'
    return {
      id, name, spot: form.spot, shot: <span className="shot-form"><FormView still form={form} state={startOf(form)} onState={noop} play chosen={-1} onChoose={noop} onOrder={noop} onPress={noop} onClose={noop} scale={0.75} /></span>,
      special: [...(message ? [] : [{ label: tr('Stays open'), to: '' }]), { label: tr('Closes the form'), to: 'close' }],
      ways: buttonsOf(form).flatMap((b, at) => {
        // a picture that nobody can press leads nowhere
        if ((b as FormRow).kind === 'image' && b.to === undefined) return []
        const to = b.to || (message ? 'close' : '')
        return [{ at, text: (b.text ?? '').replace(/§./g, '').split('\n')[0]! || b.picture?.split('/').pop() || tr('Picture'), to, note: to === 'close' ? tr('closes') : undefined }]
      }),
    }
  }).sort((a, b) => Number(b.name === from) - Number(a.name === from)), [forms, from])
  const save = (label: string, change: (f: DataForm, id: number) => DataForm): void => pack!.editTexts(label, forms.map(({ name, form }, id) => [`${FORMS}${name}.json`, writeForm(change(form, id))] as const))
  const pathOf = (id: number): string => `${FORMS}${forms[id]!.name}.json`
  const more = (id: number): (MenuItem | null)[] => [
    { label: tr('Edit'), icon: 'pencil', run: () => onOpen(pathOf(id)) },
    { label: tr('Duplicate'), icon: 'copy', run: () => {
      const { name, form } = forms[id]!, { spot: _, ...rest } = form
      let n = 2
      while (pack!.has(`${FORMS}${name}_${n}.json`)) n++
      pack!.editText(`${FORMS}${name}_${n}.json`, tr('Duplicate'), writeForm(rest))
    } },
    null,
    { label: tr('Delete'), icon: 'trash', bad: true, off: forms.length < 2, run: () => {
      const { name } = forms[id]!, path = pathOf(id)
      // buttons that led to it lead nowhere
      pack!.editTexts(tr('Delete'), [...followForm(pack!, name, '').filter(([p]) => p !== path), [path, null]])
      ws.closeTab(path)
    } },
  ]
  return (
    <Board nodes={nodes} hint={tr('Drag from a button to the form that it opens.')} onOpen={(i) => onOpen(pathOf(i))} onTry={(i) => onTry(pathOf(i))} onClose={onClose} more={more}
      add={<Pop menu button={(b) => <Button icon="plus" {...b}>{tr('Add form')}</Button>}>{(close) => <MenuList close={close} items={[{ label: tr('Form'), run: () => void addForm(pack!, 'custom') }, { label: tr('Message box'), run: () => void addForm(pack!, 'message') }]} />}</Pop>}
      onLead={(i, at, to, spots) => save(tr('Connect forms'), (f, id) => ({ ...(id === i ? leadTo(f, at, to) : f), spot: spots.get(id)! }))}
      onPlace={(spots) => save(spots ? tr('Move a form') : tr('Tidy up'), (f, id) => ({ ...f, spot: spots?.get(id) }))} />
  )
}
