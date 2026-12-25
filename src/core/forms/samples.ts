import type { Pack } from '../pack/pack.ts'
import { EMPTY_FORM, FORMS, writeForm, type DataForm } from './form.ts'

const form = (more: Partial<DataForm>): DataForm => ({ ...structuredClone(EMPTY_FORM), ...more })
/** Three forms that lead to each other and show what is new: values that change live, rows with a condition, and buttons beside inputs. */
export const SAMPLES: Record<string, DataForm> = {
  settings: form({ title: 'Settings', rows: [
    { kind: 'label', text: 'Every change counts at once.' }, { kind: 'spacer' },
    { kind: 'toggle', name: 'music', text: 'Music', description: 'In the lobby', value: 'true' },
    { kind: 'slider', name: 'volume', text: 'Volume', value: '60', min: 0, max: 100, step: 5, shown: 'music' },
    { kind: 'dropdown', name: 'particles', text: 'Particles', value: '1', items: ['Few', 'Normal', 'Many'] },
    { kind: 'spacer' }, { kind: 'label', text: '§eMusic: {volume} %, particles: {particles}' }, { kind: 'spacer' },
    { kind: 'button', text: 'Shop', to: 'shop' },
  ] }),
  shop: form({ title: 'Shop', values: { coins: '340' }, rows: [
    { kind: 'label', text: 'You have §e{coins}§r coins.' }, { kind: 'spacer' },
    { kind: 'slider', name: 'amount', text: 'Wool', description: 'One coin for each', value: '16', min: 1, max: 64, step: 1 },
    { kind: 'spacer' }, { kind: 'button', text: 'Buy', to: 'confirm' }, { kind: 'button', text: 'Back', to: 'settings' },
  ] }),
  confirm: form({ kind: 'message', title: 'Buy it?', text: 'Wool for {price} coins. This cannot be undone.', values: { price: '16' }, answers: [{ text: 'Buy', to: 'shop' }, { text: 'Cancel', to: 'shop' }], side: true }),
}
export const addSamples = (pack: Pack): void => pack.editTexts('Add form', Object.entries(SAMPLES).map(([name, f]) => [`${FORMS}${name}.json`, writeForm(f)] as const))
/** A new form with something in it already, under a name that is free. */
export function addForm(pack: Pack, kind: DataForm['kind']): string {
  const stem = kind === 'message' ? 'question' : 'form'
  let path = `${FORMS}${stem}.json`
  for (let i = 2; pack.has(path); i++) path = `${FORMS}${stem}${i}.json`
  pack.editText(path, 'Add form', writeForm(kind === 'message' ? form({ kind, title: 'Are you sure?', text: 'This cannot be undone.' }) : form({ title: 'My form', rows: [{ kind: 'label', text: 'Pick something.' }, { kind: 'spacer' }, { kind: 'button', text: 'Play', to: '' }] })))
  return path
}
