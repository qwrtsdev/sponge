import { describe, expect, it } from 'vitest'
import { allFormsCode, buttonsOf, dataFormCode, reachedForms } from '../src/core/forms/code.ts'
import { EMPTY_FORM, followForm, fromServer, holds, leadTo, newRow, readForm, renameInput, said, startOf, troubleOf, writeForm, type DataForm, type RowKind } from '../src/core/forms/form.ts'
import { createPack } from '../src/core/pack/create.ts'
import { ENGINES } from '../src/core/templates/servers.ts'

const form = (more: Partial<DataForm>): DataForm => ({ ...structuredClone(EMPTY_FORM), title: 'Settings', ...more })
const all: RowKind[] = ['header', 'label', 'spacer', 'divider', 'button', 'buttons', 'image', 'toggle', 'slider', 'dropdown', 'textField']
const pack = { texturePath: (p: string) => (p.startsWith('textures/mine') ? `${p}.png` : null) }
const settings = form({ values: { coins: '120' }, rows: [
  { kind: 'label', text: 'You have {coins} coins' }, { kind: 'toggle', name: 'music', text: 'Music', value: 'true', description: 'In the lobby' },
  { kind: 'slider', name: 'volume', text: 'Volume', value: '40', min: 0, max: 100, step: 5, shown: 'music' }, { kind: 'label', text: 'Now: {volume} %', shown: '!music' },
  { kind: 'dropdown', name: 'team', text: 'Team', value: '1', items: ['Red', 'Blue'] }, { kind: 'button', text: 'Shop', to: 'shop', locked: '!music', tooltip: 'Opens it', picture: 'textures/mine/coin' }, { kind: 'button', text: 'Done', to: 'close' },
] }), shop = form({ kind: 'message', title: 'Shop', text: 'Buy it, {player}?', answers: [{ text: 'Yes', to: 'settings' }, { text: 'No' }, { text: 'Later' }], side: true })
const both = [{ name: 'settings', form: settings }, { name: 'shop', form: shop }]

describe('data-driven forms', () => {
  it('are read as they were written, and whatever somebody typed is no crash', () => {
    expect(readForm(writeForm(settings))).toEqual(settings)
    expect(readForm(writeForm(shop))).toMatchObject({ kind: 'message', side: true, answers: [{ text: 'Yes' }, { text: 'No' }, { text: 'Later' }] })
    for (const t of [undefined, '', '[]', '{"rows": 3, "title": 5, "answers": [1]}']) expect(readForm(t).rows).toEqual([])
  })
  it('know what changes by itself, and what the server puts in', () => {
    expect([fromServer(settings), fromServer(shop)]).toEqual([['coins'], ['player']])
    expect(said(settings, { ...startOf(settings), volume: '55' })).toEqual({ coins: '120', music: 'true', volume: '55', team: 'Blue' })
    expect([holds('music', { music: 'true' }, true), holds('!music', { music: 'true' }, true), holds(undefined, {}, true), holds('always', {}, false)]).toEqual([true, false, true, true])
  })
  it('begin without a mistake, and mistakes are found', () => {
    const f = form({})
    for (const k of all) f.rows.push(newRow(k, f))
    expect(troubleOf(f, pack, [])).toEqual([{ row: 6, text: 'Choose a picture' }])
    expect(new Set(f.rows.map((r) => r.name).filter(Boolean)).size).toBe(4)
    const bad = form({ rows: [{ kind: 'button', text: '§aGo', to: 'nowhere', picture: 'textures/items/apple' }, { kind: 'toggle', name: 'a', text: '\ue100' }, { kind: 'slider', name: 'a', text: '', min: 5, max: 5, shown: 'gone' }, { kind: 'buttons', buttons: [] }] })
    expect(troubleOf(bad, pack, []).map((t) => t.row)).toEqual([0, 0, 0, 1, 2, 2, 3, 2])
    expect(troubleOf(settings, pack, ['shop'])).toEqual([])
  })
})

describe('code for data-driven forms', () => {
  it('has everything that can be reached', () => {
    expect(reachedForms(both, both[0]!).map((f) => f.name)).toEqual(['settings', 'shop'])
    expect(reachedForms([both[0]!], both[0]!)).toHaveLength(1)
  })
  it('of the Script API', () => expect(dataFormCode(both, both[0]!, 'js', 'my-pack-id')).toMatchInlineSnapshot(`
    "// Script API: @minecraft/server-ui 2.4.0 or newer, game 26.70
    import { CustomForm, MessageBox, ObservableBoolean, ObservableNumber, ObservableString } from '@minecraft/server-ui'

    export async function openSettings(player) {
      const coins = '120' // your value
      // what the player can change. It counts at once, there is no send button
      const music = new ObservableBoolean(true, { clientWritable: true })
      const volume = new ObservableNumber(40, { clientWritable: true })
      const team = new ObservableNumber(1, { clientWritable: true })
      const live1Now = () => \`Now: \${volume.getData()} %\`
      const live1 = new ObservableString(live1Now())
      volume.subscribe(() => live1.setData(live1Now()))
      const musicOff = new ObservableBoolean(!music.getData())
      music.subscribe((on) => musicOff.setData(!on))
      let next
      const form = new CustomForm(player, 'Settings')
        .label(\`You have \${coins} coins\`)
        .toggle('Music', music, { description: 'In the lobby' })
        .slider('Volume', volume, 0, 100, { step: 5, visible: music })
        .label(live1, { visible: musicOff })
        .dropdown('Team', team, [{ label: 'Red', value: 0 }, { label: 'Blue', value: 1 }])
        .button('Shop', () => { next = openShop; form.close() }, { imageDetails: { imageSrc: 'textures/mine/coin.png', imagePackId: 'my-pack-id' }, tooltip: 'Opens it', disabled: musicOff })
        .button('Done', () => form.close())
        .closeButton()
      // ends when the player closes the form: "ClientClosed", or "UserBusy" if something else was open
      const reason = await form.show()
      if (reason !== 'UserBusy') console.log(music.getData(), volume.getData(), team.getData())
      next?.(player)
    }

    export async function openShop(player) {
      const playerName = '' // your value
      const { selection } = await new MessageBox(player, 'Shop', { showHorizontalButtons: true })
        .body(\`Buy it, \${playerName}?\`)
        .button1('Yes')
        .button2('No')
        .button3WithOptions('Later')
        .show()
      // counts from 1. Nothing is selected when the player leaves it
      if (selection === 1) await openSettings(player)
      if (selection === 2) player.sendMessage('You chose No')
      if (selection === 3) player.sendMessage('You chose Later')
    }
    "
  `))
  it('of Nukkit-MOT', () => expect(dataFormCode(both, both[0]!, 'nukkit', 'x')).toMatchInlineSnapshot(`
    "// Nukkit-MOT from 23 December 2026 on, for game 26.70
    import cn.nukkit.Player;
    import cn.nukkit.ddui.CustomForm;
    import cn.nukkit.ddui.MessageBox;
    import cn.nukkit.ddui.Observable;
    import cn.nukkit.ddui.ObservableOptions;
    import cn.nukkit.ddui.element.DropdownElement;
    import cn.nukkit.ddui.element.options.ButtonOptions;
    import cn.nukkit.ddui.element.options.LabelOptions;
    import cn.nukkit.ddui.element.options.SliderElementOptions;
    import cn.nukkit.ddui.element.options.ToggleOptions;
    import java.util.List;

    public final class Forms {
        public static void openSettings(Player player) {
            String coins = "120"; // your value
            Observable<Boolean> music = new Observable<>(true, ObservableOptions.builder().clientWritable(true).build());
            Observable<Long> volume = new Observable<>(40L, ObservableOptions.builder().clientWritable(true).build());
            Observable<Long> team = new Observable<>(1L, ObservableOptions.builder().clientWritable(true).build());
            Observable<String> live1 = new Observable<>("Now: " + volume.getValue() + " %");
            volume.subscribe(value -> { live1.setValue("Now: " + volume.getValue() + " %"); return null; });
            Observable<Boolean> musicOff = new Observable<>(!music.getValue());
            music.subscribe(value -> { musicOff.setValue(!music.getValue()); return null; });
            CustomForm form = new CustomForm("Settings");
            form.label("You have " + coins + " coins");
            form.toggle("Music", music, ToggleOptions.builder().description("In the lobby").build());
            form.slider("Volume", 0, 100, volume, SliderElementOptions.builder().visible(music).build());
            form.label(live1, LabelOptions.builder().visible(musicOff).build());
            form.dropdown("Team", List.of(DropdownElement.Item.builder().label("Red").value(0L).build(), DropdownElement.Item.builder().label("Blue").value(1L).build()), team);
            form.button("Shop", p -> { form.close(p); openShop(p); }, ButtonOptions.builder().tooltip("Opens it").disabled(musicOff).build());
            form.button("Done", p -> form.close(p));
            form.closeButton();
            form.show(player);
        }

        // Nukkit-MOT takes two buttons here, so the third one is left out
        public static void openShop(Player player) {
            String playerName = ""; // your value
            MessageBox box = new MessageBox("Shop")
                    .body("Buy it, " + playerName + "?")
                    .button1("Yes", p -> openSettings(p))
                    .button2("No", p -> p.sendMessage("You chose No"));
            box.show(player);
        }
    }
    "
  `))
  it('of a whole pack is one file', () => {
    expect(allFormsCode(both, 'js', 'x').name).toBe('forms.js')
    for (const [e] of ENGINES) expect(allFormsCode(both, e, 'x').text).toMatch(/Settings[^]*Buy it/)
  })
  it('says for all others that there is no call yet, and gives a classic form', () => {
    for (const [e] of ENGINES) if (!['js', 'nukkit', 'java'].includes(e)) expect(dataFormCode(both, both[0]!, e, 'x')).toMatch(/has no call for the new forms yet[^]*Volume/)
  })
})

describe('names', () => {
  const form: DataForm = { ...EMPTY_FORM, title: 'Shop {coins}', rows: [{ kind: 'slider', name: 'amount', text: 'How many', value: '1', min: 1, max: 9 }, { kind: 'label', text: 'You get {amount}' }, { kind: 'button', text: 'Buy', name: 'buy', to: '', locked: '!sure' }, { kind: 'toggle', name: 'sure', text: 'Sure' }, { kind: 'button', text: 'Leave', name: 'leave', to: 'close' }, { kind: 'button', text: 'Plain', to: '' }] }
  const code = (e: 'js' | 'java' | 'nukkit' | 'php', f = form) => dataFormCode([{ name: 'shop', form: f }], { name: 'shop', form: f }, e, 'id')
  it('a button with a name calls its function, with what the player entered', () => {
    expect(code('js')).toContain(".button('Buy', () => onBuy(player, { amount: amount.getData(), sure: sure.getData() })")
    expect(code('js')).toContain('function onBuy(player, values) {')
    expect(code('js')).toContain('{ onLeave(player, { amount: amount.getData(), sure: sure.getData() }); form.close() }')
    expect(code('js')).toContain("player.sendMessage('You pressed Plain')")
    expect(code('nukkit')).toMatch(/onBuy\(p, amount\.getValue\(\), sure\.getValue\(\)\)[^]*static void onBuy\(Player player, Long amount, Boolean sure\)/)
  })
  it('a server that only hears a number gets the list', () => {
    const f: DataForm = { ...EMPTY_FORM, kind: 'message', title: 'Q', text: 'Sure?', answers: [{ text: 'Yes', name: 'yes' }, { text: 'No', name: 'no' }] }
    expect(code('php', f)).toContain('0 is yes, 1 is no')
    expect(code('js', f)).toContain('if (selection === 1) onYes(player)')
  })
  it('another name for an input goes along in texts and conditions', () => {
    const next = renameInput(renameInput(form, 0, 'count'), 3, 'ok')
    expect([next.rows[0]!.name, next.rows[1]!.text, next.rows[2]!.locked, next.title]).toEqual(['count', 'You get {count}', '!ok', 'Shop {coins}'])
  })
  it('two of the same name are a mistake', () => {
    expect(troubleOf({ ...form, rows: [...form.rows, { kind: 'button', text: 'x', name: 'amount', to: '' }] }, pack, []).map((t) => t.text)).toEqual(['Two rows are called "amount"'])
    expect(troubleOf(form, pack, [])).toEqual([])
  })
})

it('a button is led to another form by its place among all buttons, and the place on the table is kept', () => {
  const f: DataForm = { ...EMPTY_FORM, title: 'A', spot: [10, -4], rows: [{ kind: 'button', text: '1', to: '' }, { kind: 'label', text: 'x' }, { kind: 'buttons', buttons: [{ text: '2', to: '' }, { text: '3', to: '' }] }, { kind: 'button', text: '4', to: 'close' }] }
  const tos = (x: DataForm) => buttonsOf(x).map((b) => b.to)
  expect([tos(leadTo(f, 2, 'shop')), tos(leadTo(f, 3, 'shop')), tos(f)]).toEqual([['', '', 'shop', 'close'], ['', '', '', 'shop'], ['', '', '', 'close']])
  expect(readForm(writeForm(f)).spot).toEqual([10, -4])
  expect(leadTo({ ...EMPTY_FORM, kind: 'message' }, 1, 'shop').answers.map((a) => a.to)).toEqual(['close', 'shop'])
})

it('another name for a form goes along in the buttons that open it', () => {
  const p = createPack('A', '')
  for (const { name, form: f } of both) p.editText(`forms/${name}.json`, 'x', writeForm(f))
  const edits = followForm(p, 'shop', 'market')
  expect(edits.map(([path]) => path)).toEqual(['forms/settings.json'])
  expect(buttonsOf(readForm(edits[0]![1])).map((b) => b.to)).toContain('market')
})

it('reads a form with wrong kinds of values without breaking', () => {
  const f = readForm('{"kind":"custom","title":5,"rows":[{"kind":"slider","name":"v","text":0,"min":"a","max":9},{"kind":"dropdown","name":"d","items":[1,null,"x"]},{"kind":"buttons","buttons":[null,{"text":{}}]},{"kind":"dropdown","items":7}]}')
  expect(f.rows).toMatchObject([{ kind: 'slider', text: '0', max: 9 }, { kind: 'dropdown', items: ['1', '', 'x'] }, { kind: 'buttons', buttons: [{ text: '' }] }, { kind: 'dropdown', text: '' }])
  expect(f.rows[0]).not.toHaveProperty('min')
})
