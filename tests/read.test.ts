import { describe, expect, it } from 'vitest'
import { askCode, ENGINES, formCode, serverCode } from '../src/core/templates/servers.ts'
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
  it('questions with two buttons are read back, from every server', () => {
    const wanted = { kind: 'confirm', title: 'ui:confirm:"Sure"?', text: "It's\ngone", buttons: [{ text: '§cDelete', picture: '' }, { text: 'Keep', picture: '' }] }
    for (const [e] of ENGINES) expect(readForms(askCode(wanted.title, wanted.text, ['§cDelete', 'Keep'], e)), e).toEqual([wanted])
    // beside other forms, which stay what they are
    const all = ENGINES.map(([e]) => [serverCode(f, e), askCode('Q', 'T', ['A', 'B'], e), formCode('Fields', [{ kind: 'toggle', text: 'Sound' }], e), serverCode(f, e)].join('\n').replaceAll('<?php', ''))
    ENGINES.forEach(([e], i) => expect(readForms((e === 'php' ? '<?php' : '') + all[i]).map((x) => [x.kind, x.title]), e).toEqual([[undefined, f.title], ['confirm', 'Q'], [undefined, f.title]]))
  })
  it('questions of the usual libraries are read', () => {
    const two = (code: string) => readForms(code).map((x) => [x.kind, x.title, x.text, ...x.buttons.map((b) => b.text)])
    expect(two('<?php $p->sendForm(new ModalForm("Leave?", "Really", function(Player $p, bool $yes) : void{ $p->sendMessage("a"); }, "Go", "Stay"));')).toEqual([['confirm', 'Leave?', 'Really', 'Go', 'Stay']])
    expect(two('<?php $form = new ModalForm(function(Player $p, $data){ if($data === null) return; }); $form->setTitle("Leave?"); $form->setContent("Really"); $form->setButton1("Go"); $form->setButton2("Stay"); $p->sendForm($form);')).toEqual([['confirm', 'Leave?', 'Really', 'Go', 'Stay']])
    expect(two('new ModalForm("Leave?", "Really").text("Go", "Stay").onYes(p -> p.kill()).send(player);')).toEqual([['confirm', 'Leave?', 'Really', 'Go', 'Stay']])
    // the game has its own words when a server gives none
    expect(two('new ModalForm("Leave?").send(player);')).toEqual([['confirm', 'Leave?', '', 'Yes', 'No']])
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
  it.each(ENGINES)('are read back from our code for %s', (engine) => {
    const g = { title: 'ui:list:Item "shop" for $5', text: "It's\nopen", buttons: [{ text: '§lWool\n§r§e4', picture: 'textures/blocks/wool' }, { text: '', picture: '' }, { text: 'Back', picture: '' }] }
    expect(readForms(serverCode(g, engine))).toEqual([g])
  })
  it.each(ENGINES)('keep what stands between the buttons: %s', (engine) => {
    const g = { title: 'ui:list:Settings', text: 'a', buttons: [{ text: 'Your "match"', picture: '', kind: 'header' as const }, { text: 'Solo', picture: 'textures/a' }, { text: '', picture: '', kind: 'divider' as const }, { text: "It's\nnew", picture: '', kind: 'label' as const }, { text: 'Back', picture: '' }] }
    // Geyser cannot send them
    expect(readForms(serverCode(g, engine))).toEqual([engine === 'geyser' ? { ...g, buttons: g.buttons.filter((b) => !b.kind) } : g])
    // the answer counts only the buttons, and layouts with fixed places have no room for anything else
    if (engine === 'java') expect(serverCode(g, engine)).toContain('p -> chosen(p, 1)')
    if (engine === 'js') expect(serverCode(g, engine)).toContain("selection === 1) player.sendMessage('You chose Back')")
    expect(serverCode({ ...g, title: 'ui:question:Sure?' }, engine)).not.toMatch(/Your|new"/)
  })
  it.each(ENGINES)('forms with fields are left alone: %s', (engine) => {
    const a = { title: 'ui:list:A', text: 'a', buttons: [{ text: 'A1', picture: '' }] }
    const other = formCode('Fields', [{ kind: 'label', text: 'No' }, { kind: 'header', text: 'No' }, { kind: 'divider', text: '' }, { kind: 'dropdown', text: 'No', options: ['x'] }], engine)
    expect(readForms(serverCode(a, engine) + other)).toEqual([a])
    expect(readForms(other + serverCode(a, engine))).toEqual([a])
  })
  it('are read from the libraries that people use', () => {
    const want = [{ title: 'ui:grid:Games', text: 'Hi …!', buttons: [{ text: 'Bed', picture: 'textures/ui/bed' }, { text: 'Back', picture: '' }] }]
    const styles: Record<string, string> = {
      Cumulus: `player.sendForm(SimpleForm.builder().title("ui:grid:Games").content("Hi " + name + "!").button("Bed", FormImage.Type.PATH, "textures/ui/bed").button("Back").validResultHandler(r -> r.clickedButtonId()).build());`,
      FormAPI: `<?php
        # new SimpleForm("old", "x")
        $form = new SimpleForm(function(Player $p, ?int $data){ if($data === null) return; });
        $form->setTitle("ui:grid:Games"); $form->setContent("Hi " . $player->getName() . "!");
        $form->addButton("Bed", SimpleForm::IMAGE_TYPE_PATH, "textures/ui/bed"); $form->addButton("Back");`,
      pmforms: `$p->sendForm(new MenuForm("ui:grid:Games", "Hi " . $name . "!", [new MenuOption("Bed", new FormIcon("textures/ui/bed", FormIcon::IMAGE_TYPE_PATH)), new MenuOption("Back")], function(Player $p, int $i) : void{}));`,
      EasyUI: `$f = new SimpleForm("ui:grid:Games", "Hi {$name}!"); $f->addButton(new Button("Bed", new ButtonIcon("textures/ui/bed"), function(Player $p){})); $f->addButton(new Button("Back"));`,
      Endstone: `def open(player):
    # ActionForm(title="old")
    player.send_form(ActionForm(title="ui:grid:Games", content=f"Hi {player.name}!", buttons=[Button("Bed", icon="textures/ui/bed"), Button("Back")]))`,
      LeviLamina: "player.sendForm(mc.newSimpleForm().setTitle('ui:grid:Games').setContent(`Hi ${player.name}!`).addButton('Bed', 'textures/ui/bed').addButton('Back'), (pl, id) => {})",
      Dragonfly: 'p.SendForm(form.NewMenu(games{}, "ui:grid:Games").WithBody("Hi " + name + "!").WithButtons(form.NewButton("Bed", "textures/ui/bed"), form.NewButton("Back", "")))',
      JSON: '{"type": "form", "title": "ui:grid:Games", "content": "Hi …!", "buttons": [{"text": "Bed", "image": {"type": "path", "data": "textures/ui/bed"}}, {"text": "Back"}]}',
    }
    for (const [name, code] of Object.entries(styles)) expect([name, readForms(code)]).toEqual([name, want])
  })
  it.each(ENGINES)('two forms in one file keep their buttons apart: %s', (engine) => {
    const a = { title: 'ui:list:A', text: 'a', buttons: [{ text: 'A1', picture: '' }, { text: 'A2', picture: 'textures/a' }] }, b = { title: 'ui:list:B', text: 'b', buttons: [{ text: 'B1', picture: 'textures/b' }] }
    expect(readForms(serverCode(a, engine) + serverCode(b, engine))).toEqual([a, b])
  })
})
