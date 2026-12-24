import { describe, expect, it } from 'vitest'
import { serverCode } from '../src/core/templates/menus.ts'
import { readForms } from '../src/core/templates/read.ts'

describe('forms in server code', () => {
  const f = { title: 'ui:shop:Item "shop"', text: "It's\nopen", buttons: [{ text: '§lWool\n§r§e4', picture: 'textures/blocks/wool' }, { text: 'Back', picture: '' }] }
  it('are read back from our own code', () => {
    const js = readForms(serverCode(f, 'js'))
    // the loop that fills up is written once, and its button is empty
    expect(js[0]).toMatchObject({ title: f.title, text: f.text })
    expect(js[0]!.buttons.slice(0, 2)).toEqual(f.buttons)
    const java = readForms(serverCode(f, 'java'))[0]!
    expect([java.title, java.text]).toEqual([f.title, f.text])
    expect(java.buttons.slice(0, 2)).toEqual(f.buttons)
  })
  it('are read from other styles', () => {
    const code = `
      // new SimpleForm("not this", "")
      String title = "ui:grid:Games";
      SimpleForm a = new SimpleForm(title);
      a.setContent("Hello " + player.getName() + "!");
      a.addButton(new ElementButton("Bed Wars", new ElementButtonImageData("path", "textures/ui/bed.png")));
      a.addButton("Online: " + count, new ButtonImage(ButtonImage.Type.PATH, "textures/ui/x"), p -> p.sendMessage("no"));
      const b = new ActionFormData().title(\`Hi \${player.name}\`).body('x').button({ rawtext: [] }).button('Yes', 'textures/ui/check')`
    const [a, b] = readForms(code)
    expect(a).toEqual({ title: 'ui:grid:Games', text: 'Hello …!', buttons: [{ text: 'Bed Wars', picture: 'textures/ui/bed' }, { text: 'Online: …', picture: 'textures/ui/x' }] })
    expect(b).toEqual({ title: 'Hi …', text: 'x', buttons: [{ text: '…', picture: '' }, { text: 'Yes', picture: 'textures/ui/check' }] })
  })
  it('do not trip over anything', () => {
    for (const s of ['', '(((', '"open', 'new SimpleForm(', 'form.addButton("x")', '/* new SimpleForm("a", "b") */']) expect(readForms(s).length).toBeLessThan(2)
    expect(readForms('/* new SimpleForm("a", "b") */')).toEqual([])
  })
})
