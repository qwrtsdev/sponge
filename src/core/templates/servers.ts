import { layoutOf, PLACES } from './menus.ts'

/** The code that opens a menu, for every server software. Written so that it can be pasted and then filled with life. */
export interface FormSample {
  /** A question with exactly two buttons, which is another kind of form. */
  kind?: 'confirm'
  title: string
  text: string
  /** With a {@link Between} it is not a button, but something that stands between them. */
  buttons: { text: string; picture: string; kind?: Between }[]
}
export type Between = 'header' | 'label' | 'divider'

/** A row of a form with fields. The value is the state of a switch ("true"), a number, the option that is chosen or the example text of a field. A slider has its two ends as options. */
export interface Input {
  kind: 'label' | 'header' | 'divider' | 'toggle' | 'slider' | 'step_slider' | 'dropdown' | 'input'
  text: string
  value?: string
  options?: string[]
}

interface Menu {
  title: string
  text: string
  /** Up to the last one that is used. One without a text and picture keeps its place. */
  buttons: (FormSample['buttons'][number] & { nth: number })[]
  /** How many places the layout always has. 0: any number. */
  places: number
}

const escaped = (s: string): string => s.replaceAll('\\', '\\\\').replaceAll('\n', '\\n')
/** Java, Python and Go write texts alike. */
const q = (s: string): string => `"${escaped(s).replaceAll('"', '\\"')}"`
const js = (s: string): string => `'${escaped(s).replaceAll("'", "\\'")}'`
/** In double quotes, because PHP knows \n only there. A $ would begin a variable. */
const php = (s: string): string => `"${escaped(s).replaceAll('"', '\\"').replaceAll('$', '\\$')}"`

const fill = (m: Menu, line: (from: number, to: number) => string): string[] => (m.places > m.buttons.length ? [line(m.buttons.length, m.places)] : [])
const says = (b: Menu['buttons'][number]): string => `You chose ${b.text.replace(/§./g, '').split('\n')[0] || `button ${b.nth}`}`
/** Headings, texts and lines: a call for each kind, "Header(…)". */
const between = (b: Menu['buttons'][number], [header, label, divider]: [string, string, string], text: (s: string) => string): string => (b.kind === 'divider' ? divider : `${b.kind === 'header' ? header : label}(${text(b.text)})`)
const mixed = (m: Menu, kind?: Between): boolean => m.buttons.some((b) => (kind ? b.kind === kind : b.kind))
const pictured = (m: Menu): boolean => m.buttons.some((b) => b.picture)

const WRITERS = {
  geyser: (m: Menu) => [
    '// Geyser with Floodgate, on Paper, Velocity and others. Players of Java Edition have no forms',
    'import java.util.UUID;',
    'import org.geysermc.cumulus.form.SimpleForm;',
    ...(pictured(m) ? ['import org.geysermc.cumulus.util.FormImage;'] : []),
    'import org.geysermc.floodgate.api.FloodgateApi;',
    '',
    'void openMenu(UUID player) {',
    '    if (!FloodgateApi.getInstance().isFloodgatePlayer(player)) return;',
    `    SimpleForm.Builder form = SimpleForm.builder().title(${q(m.title)}).content(${q(m.text)});`,
    ...(mixed(m) ? ['    // Geyser cannot send headings, texts and lines between the buttons, so they are left out'] : []),
    ...m.buttons.filter((b) => !b.kind).map((b) => `    form.button(${q(b.text)}${b.picture ? `, FormImage.Type.PATH, ${q(b.picture)}` : ''});`),
    ...fill(m, (from, to) => `    for (int i = ${from}; i < ${to}; i++) form.button(""); // the layout has ${to} places`),
    '    form.validResultHandler(answer -> chosen(player, answer.clickedButtonId()));',
    '    FloodgateApi.getInstance().sendForm(player, form.build());',
    '}',
    '',
    'void chosen(UUID player, int button) {',
    '    System.out.println(player + " chose button " + button);',
    '}',
  ],
  js: (m: Menu) => [
    '// Script API. Use ActionFormData: the newer CustomForm is not drawn with JSON UI',
    "import { ActionFormData } from '@minecraft/server-ui'",
    '',
    'export async function openMenu(player) {',
    `  const form = new ActionFormData().title(${js(m.title)}).body(${js(m.text)})`,
    ...m.buttons.map((b) => (b.kind ? `  form.${between(b, ['header', 'label', 'divider()'], js)}` : `  form.button(${js(b.text)}${b.picture ? `, ${js(b.picture)}` : ''})`)),
    ...fill(m, (from, to) => `  for (let i = ${from}; i < ${to}; i++) form.button('') // the layout has ${to} places`),
    '  const answer = await form.show(player)',
    '  if (answer.canceled) return',
    ...(mixed(m) ? ['  // only the buttons are counted, from 0'] : []),
    ...m.buttons.flatMap((b) => (!b.kind && (b.text || b.picture) ? [`  if (answer.selection === ${b.nth}) player.sendMessage(${js(says(b))})`] : [])),
    '}',
  ],
  php: (m: Menu) => [
    '<?php',
    '// PocketMine-MP and Axolotl-PM, without a library',
    'use pocketmine\\form\\Form;',
    'use pocketmine\\player\\Player;',
    '',
    'function openMenu(Player $player) : void{',
    '\t$buttons = [',
    ...m.buttons.map((b) => `\t\t[${mixed(m) ? `"type" => "${b.kind ?? 'button'}", ` : ''}"text" => ${php(b.text)}${b.picture ? `, "image" => ["type" => "path", "data" => ${php(b.picture)}]` : ''}],`),
    '\t];',
    ...fill(m, (_, to) => `\twhile(count($buttons) < ${to}) $buttons[] = ["text" => ""]; // the layout has ${to} places`),
    '\t$player->sendForm(new class($buttons) implements Form{',
    '\t\tpublic function __construct(private array $buttons){}',
    '',
    '\t\tpublic function jsonSerialize() : array{',
    `\t\t\treturn ["type" => "form", "title" => ${php(m.title)}, "content" => ${php(m.text)}, "${mixed(m) ? 'elements' : 'buttons'}" => $this->buttons];`,
    '\t\t}',
    '',
    '\t\tpublic function handleResponse(Player $player, $data) : void{',
    '\t\t\tif(!is_int($data)) return; // closed',
    '\t\t\t$player->sendMessage("Button " . $data);',
    '\t\t}',
    '\t});',
    '}',
  ],
  java: (m: Menu) => {
    const pictures = m.buttons.map((b) => b.picture).filter(Boolean)
    // the folder that all pictures share is written only once
    let folder = pictures[0]?.replace(/[^/]*$/, '') ?? ''
    while (!pictures.every((p) => p.startsWith(folder))) folder = folder.replace(/[^/]*\/$/, '')
    return [
      '// PowerNukkitX',
      'import org.powernukkitx.Player;',
      ...(['Divider', 'Header', 'Label'] as const).filter((k) => mixed(m, k.toLowerCase() as Between)).map((k) => `import org.powernukkitx.form.element.Element${k};`),
      ...(pictures.length ? ['import org.powernukkitx.form.element.simple.ButtonImage;'] : []),
      'import org.powernukkitx.form.window.SimpleForm;',
      '',
      'void openMenu(Player player) {',
      `    SimpleForm form = new SimpleForm(${q(m.title)}, ${q(m.text)});`,
      ...m.buttons.map((b) => (b.kind ? `    form.addElement(new ${between(b, ['ElementHeader', 'ElementLabel', 'ElementDivider()'], q)});` : b.text || b.picture ? `    form.addButton(${q(b.text)}, ${b.picture ? `picture(${q(b.picture.slice(folder.length))}), ` : ''}p -> chosen(p, ${b.nth}));` : '    form.addButton(""); // stays empty')),
      ...fill(m, (from, to) => `    for (int i = ${from}; i < ${to}; i++) form.addButton(""); // the layout has ${to} places`),
      '    form.send(player);',
      '}',
      '',
      'void chosen(Player player, int button) {',
      '    player.sendMessage("Button " + button);',
      '}',
      ...(pictures.length ? ['', 'ButtonImage picture(String name) {', `    return new ButtonImage(ButtonImage.Type.PATH, ${folder ? `${q(folder)} + ` : ''}name);`, '}'] : []),
    ]
  },
  python: (m: Menu) => [
    '# Endstone',
    'from endstone import Player',
    `from endstone.form import ActionForm, Button${(['Divider', 'Header', 'Label'] as const).filter((k) => mixed(m, k.toLowerCase() as Between)).map((k) => `, ${k}`).join('')}`,
    '',
    '',
    'def open_menu(player: Player) -> None:',
    '    buttons = [',
    ...m.buttons.map((b) => (b.kind ? `        ${between(b, ['Header', 'Label', 'Divider()'], q)},` : `        Button(${q(b.text)}${b.picture ? `, icon=${q(b.picture)}` : ''}),`)),
    '    ]',
    ...fill(m, (_, to) => `    buttons += [Button("")] * (${to} - len(buttons))  # the layout has ${to} places`),
    `    player.send_form(ActionForm(title=${q(m.title)}, content=${q(m.text)}, buttons=buttons, on_submit=chosen))`,
    '',
    '',
    'def chosen(player: Player, button: int) -> None:',
    '    player.send_message(f"Button {button}")',
  ],
  nukkit: (m: Menu) => [
    '// Nukkit and Nukkit-MOT',
    'import cn.nukkit.Player;',
    'import cn.nukkit.form.element.ElementButton;',
    ...(pictured(m) ? ['import cn.nukkit.form.element.ElementButtonImageData;'] : []),
    ...(['Divider', 'Header', 'Label'] as const).filter((k) => mixed(m, k.toLowerCase() as Between)).map((k) => `import cn.nukkit.form.element.Element${k};`),
    'import cn.nukkit.form.window.FormWindowSimple;',
    '',
    'void openMenu(Player player) {',
    `    FormWindowSimple form = new FormWindowSimple(${q(m.title)}, ${q(m.text)});`,
    ...m.buttons.map((b) => (b.kind ? `    form.addElement(new ${between(b, ['ElementHeader', 'ElementLabel', 'ElementDivider()'], q)});` : `    form.addButton(new ElementButton(${q(b.text)}${b.picture ? `, new ElementButtonImageData("path", ${q(b.picture)})` : ''}));`)),
    ...fill(m, (from, to) => `    for (int i = ${from}; i < ${to}; i++) form.addButton(new ElementButton("")); // the layout has ${to} places`),
    '    form.addHandler((p, id) -> {',
    '        if (!form.wasClosed()) p.sendMessage("Button " + form.getResponse().getClickedButtonId());',
    '    });',
    '    player.showFormWindow(form);',
    '}',
  ],
  lse: (m: Menu) => [
    '// LeviLamina with LegacyScriptEngine',
    'function openMenu(player) {',
    `  const form = mc.newSimpleForm().setTitle(${js(m.title)}).setContent(${js(m.text)})`,
    ...m.buttons.map((b) => (b.kind ? `  form.${between(b, ['addHeader', 'addLabel', 'addDivider()'], js)}` : `  form.addButton(${js(b.text)}${b.picture ? `, ${js(b.picture)}` : ''})`)),
    ...fill(m, (from, to) => `  for (let i = ${from}; i < ${to}; i++) form.addButton('') // the layout has ${to} places`),
    '  player.sendForm(form, (player, button) => {',
    '    if (button == null) return // closed',
    "    player.tell('Button ' + button)",
    '  })',
    '}',
  ],
  go: (m: Menu) => [
    '// Dragonfly. It tells which button was pressed by its text, so give each one its own',
    'package menus',
    '',
    'import (',
    '\t"github.com/df-mc/dragonfly/server/player"',
    '\t"github.com/df-mc/dragonfly/server/player/form"',
    '\t"github.com/df-mc/dragonfly/server/world"',
    ')',
    '',
    'type menu struct{}',
    '',
    'func (menu) Submit(s form.Submitter, pressed form.Button, _ *world.Tx) {',
    '\ts.(*player.Player).Message("You chose " + pressed.Text)',
    '}',
    '',
    'func OpenMenu(p *player.Player) {',
    `\tbuttons := []form.${mixed(m) ? 'MenuElement' : 'Button'}{`,
    ...m.buttons.map((b) => `\t\tform.${b.kind ? between(b, ['NewHeader', 'NewLabel', 'Divider{}'], q) : `NewButton(${q(b.text)}, ${q(b.picture)})`},`),
    '\t}',
    ...fill(m, (_, to) => `\tfor len(buttons) < ${to} { // the layout has ${to} places\n\t\tbuttons = append(buttons, form.NewButton("", ""))\n\t}`),
    `\tp.SendForm(form.NewMenu(menu{}, ${q(m.title)}).WithBody(${q(m.text)}).With${mixed(m) ? 'Elements' : 'Buttons'}(buttons...))`,
    '}',
  ],
} satisfies Record<string, (m: Menu) => string[]>

/** An {@link Input} as the writers need it. */
interface Row {
  kind: Input['kind']
  text: string
  /** Example text of a field. */
  hint: string
  on: boolean
  from: number
  to: number
  options: string[]
  /** Where a slider stands, or which option is chosen. */
  start: number
  /** Its place among all rows, and among those that can be answered. */
  at: number
  nth: number
  /** What the sample code calls it: 'Nickname: '. */
  name: string
}
const silent = (kind: Input['kind']): boolean => kind === 'label' || kind === 'header' || kind === 'divider'
const rowsOf = (inputs: Input[]): Row[] => {
  let nth = 0
  return inputs.map(({ kind, text, value = '', options = [] }, at) => {
    // whole numbers, because some servers take nothing else
    const [from = 0, to = 10] = options.map((o) => Math.round(Number(o)) || 0), slider = kind === 'slider'
    return { kind, text, hint: value, on: value === 'true', from, to, options, start: slider ? Math.min(to, Math.max(from, Math.round(Number(value)) || from)) : Math.max(0, options.indexOf(value)), at, nth: silent(kind) ? -1 : nth++, name: `${text.replace(/§./g, '').split('\n')[0]}: ` }
  })
}
const NO_ANSWER = 'texts, headings and lines have no answer'
const has = (rows: Row[], ...kinds: Input['kind'][]): boolean => rows.some((r) => kinds.includes(r.kind))
const lists = (rows: Row[]): string[] => (has(rows, 'dropdown', 'step_slider') ? ['a list answers with the number of the option, from 0'] : [])
const answered = (rows: Row[], line: (r: Row) => string): string[] => rows.filter((r) => r.nth >= 0).map(line)
/** Java and Go: a getter for each kind of row. */
type Getters = Record<'toggle' | 'slider' | 'step_slider' | 'dropdown' | 'input', string>
const listOf = (r: Row, text: (s: string) => string): string => r.options.map(text).join(', ')

/** Sends a form with fields and tells every answer. */
const FORMS: Record<keyof typeof WRITERS, (title: string, rows: Row[]) => string[]> = {
  geyser: (title, rows) => {
    const get: Getters = { toggle: 'asToggle', slider: 'asSlider', step_slider: 'asStepSlider', dropdown: 'asDropdown', input: 'asInput' }
    const make = (r: Row): string => ({ label: `label(${q(r.text)})`, header: `label(${q(`§l${r.text}`)})`, divider: 'label("")', toggle: `toggle(${q(r.text)}, ${r.on})`, slider: `slider(${q(r.text)}, ${r.from}, ${r.to}, 1, ${r.start})`, step_slider: `stepSlider(${q(r.text)}, List.of(${listOf(r, q)}), ${r.start})`, dropdown: `dropdown(${q(r.text)}, List.of(${listOf(r, q)}), ${r.start})`, input: `input(${q(r.text)}, ${q(r.hint)})` })[r.kind]
    return [
      '// Geyser with Floodgate, on Paper, Velocity and others. Players of Java Edition have no forms',
      ...(has(rows, 'dropdown', 'step_slider') ? ['import java.util.List;'] : []),
      'import java.util.UUID;',
      'import org.geysermc.cumulus.form.CustomForm;',
      'import org.geysermc.floodgate.api.FloodgateApi;',
      '',
      'void openForm(UUID player) {',
      '    if (!FloodgateApi.getInstance().isFloodgatePlayer(player)) return;',
      `    CustomForm.Builder form = CustomForm.builder().title(${q(title)});`,
      ...(has(rows, 'header', 'divider') ? ['    // Geyser has no headings and lines, so they are texts'] : []),
      ...rows.map((r) => `    form.${make(r)};`),
      '    form.validResultHandler(answer -> {',
      '        // read them in this order, each one once',
      ...lists(rows).map((l) => `        // ${l}`),
      ...answered(rows, (r) => `        System.out.println(${q(r.name)} + answer.${get[r.kind as keyof Getters]}());`),
      '    });',
      '    FloodgateApi.getInstance().sendForm(player, form.build());',
      '}',
    ]
  },
  js: (title, rows) => {
    const make = (r: Row): string => ({ label: `label(${js(r.text)})`, header: `header(${js(r.text)})`, divider: 'divider()', toggle: `toggle(${js(r.text)}, { defaultValue: ${r.on} })`, slider: `slider(${js(r.text)}, ${r.from}, ${r.to}, { defaultValue: ${r.start} })`, step_slider: `dropdown(${js(r.text)}, [${listOf(r, js)}], { defaultValueIndex: ${r.start} }) // there is no slider with steps here`, dropdown: `dropdown(${js(r.text)}, [${listOf(r, js)}], { defaultValueIndex: ${r.start} })`, input: `textField(${js(r.text)}, ${js(r.hint)})` })[r.kind]
    return [
      '// Script API. Use ModalFormData: the newer CustomForm is not drawn with JSON UI',
      "import { ModalFormData } from '@minecraft/server-ui'",
      '',
      'export async function openForm(player) {',
      `  const form = new ModalFormData().title(${js(title)})`,
      ...rows.map((r) => `  form.${make(r)}`),
      '  const answer = await form.show(player)',
      '  if (answer.canceled) return',
      `  const answers = (answer.formValues ?? []).filter((a) => a != null) // ${NO_ANSWER}`,
      ...lists(rows).map((l) => `  // ${l}`),
      ...answered(rows, (r) => `  player.sendMessage(${js(r.name)} + answers[${r.nth}])`),
      '}',
    ]
  },
  php: (title, rows) => {
    const more = (r: Row): string => ({ label: '', header: '', divider: '', toggle: `, "default" => ${r.on}`, slider: `, "min" => ${r.from}, "max" => ${r.to}, "step" => 1, "default" => ${r.start}`, step_slider: `, "steps" => [${listOf(r, php)}], "default" => ${r.start}`, dropdown: `, "options" => [${listOf(r, php)}], "default" => ${r.start}`, input: `, "placeholder" => ${php(r.hint)}` })[r.kind]
    return [
      '<?php',
      '// PocketMine-MP and Axolotl-PM, without a library',
      'use pocketmine\\form\\Form;',
      'use pocketmine\\form\\FormValidationException;',
      'use pocketmine\\player\\Player;',
      '',
      'function openForm(Player $player) : void{',
      '\t$player->sendForm(new class implements Form{',
      '\t\tpublic function jsonSerialize() : array{',
      `\t\t\treturn ["type" => "custom_form", "title" => ${php(title)}, "content" => [`,
      ...rows.map((r) => `\t\t\t\t["type" => "${r.kind}", "text" => ${php(r.text)}${more(r)}],`),
      '\t\t\t]];',
      '\t\t}',
      '',
      '\t\tpublic function handleResponse(Player $player, $data) : void{',
      '\t\t\tif(!is_array($data)) return; // closed',
      `\t\t\t$answers = array_values(array_filter($data, "is_scalar")); // ${NO_ANSWER}`,
      `\t\t\tif(count($answers) !== ${rows.filter((r) => r.nth >= 0).length}) throw new FormValidationException("Wrong number of answers");`,
      ...lists(rows).map((l) => `\t\t\t// ${l}`),
      ...answered(rows, (r) => `\t\t\t$player->sendMessage(${php(r.name)} . ${r.kind === 'toggle' ? `($answers[${r.nth}] ? "on" : "off")` : `$answers[${r.nth}]`});`),
      '\t\t}',
      '\t});',
      '}',
    ]
  },
  java: (title, rows) => {
    const get: Getters = { toggle: 'getToggleResponse(#)', slider: 'getSliderResponse(#)', step_slider: 'getStepSliderResponse(#).elementText()', dropdown: 'getDropdownResponse(#).elementText()', input: 'getInputResponse(#)' }
    const make = (r: Row): string => ({ label: `addLabel(${q(r.text)})`, header: `addElement(new ElementHeader(${q(r.text)}))`, divider: 'addElement(new ElementDivider())', toggle: `addToggle(${q(r.text)}, ${r.on})`, slider: `addSlider(${q(r.text)}, ${r.from}, ${r.to}, 1, ${r.start})`, step_slider: `addStepSlider(${q(r.text)}, List.of(${listOf(r, q)}), ${r.start})`, dropdown: `addDropdown(${q(r.text)}, List.of(${listOf(r, q)}), ${r.start})`, input: `addInput(${q(r.text)}, ${q(r.hint)})` })[r.kind]
    return [
      '// PowerNukkitX',
      ...(has(rows, 'dropdown', 'step_slider') ? ['import java.util.List;'] : []),
      'import org.powernukkitx.Player;',
      ...(has(rows, 'divider') ? ['import org.powernukkitx.form.element.ElementDivider;'] : []),
      ...(has(rows, 'header') ? ['import org.powernukkitx.form.element.ElementHeader;'] : []),
      'import org.powernukkitx.form.window.CustomForm;',
      '',
      'void openForm(Player player) {',
      `    CustomForm form = new CustomForm(${q(title)});`,
      ...(has(rows, 'input') ? ['    // PowerNukkitX disconnects a player whose answers are longer than 1024 characters together'] : []),
      ...rows.map((r) => `    form.${make(r)};`),
      '    form.onSubmit((p, answer) -> {',
      '        // the numbers count every row, from 0',
      ...answered(rows, (r) => `        p.sendMessage(${q(r.name)} + answer.${get[r.kind as keyof Getters].replace('#', String(r.at))});`),
      '    });',
      '    form.send(player);',
      '}',
    ]
  },
  python: (title, rows) => {
    const make = (r: Row): string => ({ label: `Label(${q(r.text)})`, header: `Header(${q(r.text)})`, divider: 'Divider()', toggle: `Toggle(${q(r.text)}, ${r.on ? 'True' : 'False'})`, slider: `Slider(${q(r.text)}, ${r.from}, ${r.to}, 1, ${r.start})`, step_slider: `StepSlider(${q(r.text)}, [${listOf(r, q)}], ${r.start})`, dropdown: `Dropdown(${q(r.text)}, [${listOf(r, q)}], ${r.start})`, input: `TextInput(${q(r.text)}, ${q(r.hint)})` })[r.kind]
    return [
      '# Endstone',
      'import json',
      '',
      'from endstone import Player',
      `from endstone.form import ${[...new Set(['ModalForm', ...rows.map((r) => make(r).split('(')[0]!)])].sort().join(', ')}`,
      '',
      '',
      'def open_form(player: Player) -> None:',
      '    controls = [',
      ...rows.map((r) => `        ${make(r)},`),
      '    ]',
      `    player.send_form(ModalForm(title=${q(title)}, controls=controls, on_submit=answered))`,
      '',
      '',
      'def answered(player: Player, answer: str) -> None:',
      `    answers = [a for a in json.loads(answer) if a is not None]  # ${NO_ANSWER}`,
      ...lists(rows).map((l) => `    # ${l}`),
      ...answered(rows, (r) => `    player.send_message(${q(r.name)} + str(answers[${r.nth}]))`),
    ]
  },
  nukkit: (title, rows) => {
    const get: Getters = { toggle: 'getToggleResponse(#)', slider: 'getSliderResponse(#)', step_slider: 'getStepSliderResponse(#).getElementContent()', dropdown: 'getDropdownResponse(#).getElementContent()', input: 'getInputResponse(#)' }
    const make = (r: Row): string => ({ label: `Label(${q(r.text)})`, header: `Header(${q(r.text)})`, divider: 'Divider()', toggle: `Toggle(${q(r.text)}, ${r.on})`, slider: `Slider(${q(r.text)}, ${r.from}, ${r.to}, 1, ${r.start})`, step_slider: `StepSlider(${q(r.text)}, List.of(${listOf(r, q)}), ${r.start})`, dropdown: `Dropdown(${q(r.text)}, List.of(${listOf(r, q)}), ${r.start})`, input: `Input(${q(r.text)}, ${q(r.hint)})` })[r.kind]
    return [
      '// Nukkit and Nukkit-MOT',
      ...(has(rows, 'dropdown', 'step_slider') ? ['import java.util.List;'] : []),
      'import cn.nukkit.Player;',
      ...[...new Set(rows.map((r) => `import cn.nukkit.form.element.Element${make(r).split('(')[0]};`))].sort(),
      'import cn.nukkit.form.response.FormResponseCustom;',
      'import cn.nukkit.form.window.FormWindowCustom;',
      '',
      'void openForm(Player player) {',
      `    FormWindowCustom form = new FormWindowCustom(${q(title)});`,
      ...rows.map((r) => `    form.addElement(new Element${make(r)});`),
      '    form.addHandler((p, id) -> {',
      '        if (form.wasClosed()) return;',
      '        FormResponseCustom answer = form.getResponse(); // the numbers count every row, from 0',
      ...answered(rows, (r) => `        p.sendMessage(${q(r.name)} + answer.${get[r.kind as keyof Getters].replace('#', String(r.at))});`),
      '    });',
      '    player.showFormWindow(form);',
      '}',
    ]
  },
  lse: (title, rows) => {
    const make = (r: Row): string => ({ label: `addLabel(${js(r.text)})`, header: `addHeader(${js(r.text)})`, divider: 'addDivider()', toggle: `addSwitch(${js(r.text)}, ${r.on})`, slider: `addSlider(${js(r.text)}, ${r.from}, ${r.to}, 1, ${r.start})`, step_slider: `addStepSlider(${js(r.text)}, [${listOf(r, js)}], ${r.start})`, dropdown: `addDropdown(${js(r.text)}, [${listOf(r, js)}], ${r.start})`, input: `addInput(${js(r.text)}, ${js(r.hint)})` })[r.kind]
    return [
      '// LeviLamina with LegacyScriptEngine',
      'function openForm(player) {',
      `  const form = mc.newCustomForm().setTitle(${js(title)})`,
      ...rows.map((r) => `  form.${make(r)}`),
      '  player.sendForm(form, (player, data) => {',
      '    if (data == null) return // closed',
      `    const answers = data.filter((a) => a != null) // ${NO_ANSWER}`,
      ...lists(rows).map((l) => `    // ${l}`),
      ...answered(rows, (r) => `    player.tell(${js(r.name)} + answers[${r.nth}])`),
      '  })',
      '}',
    ]
  },
  go: (title, rows) => {
    const make = (r: Row): string => ({ label: `form.NewLabel(${q(r.text)})`, header: `form.NewHeader(${q(r.text)})`, divider: 'form.Divider{}', toggle: `form.NewToggle(${q(r.text)}, ${r.on})`, slider: `form.NewSlider(${q(r.text)}, ${r.from}, ${r.to}, 1, ${r.start})`, step_slider: `form.NewStepSlider(${q(r.text)}, []string{${listOf(r, q)}}, ${r.start})`, dropdown: `form.NewDropdown(${q(r.text)}, []string{${listOf(r, q)}}, ${r.start})`, input: `form.NewInput(${q(r.text)}, "", ${q(r.hint)})` })[r.kind]
    const row = (r: Row): string => `Row${r.at}`, wide = `Row${rows.length - 1}`.length + 1
    return [
      '// Dragonfly',
      'package menus',
      '',
      'import (',
      '\t"github.com/df-mc/dragonfly/server/player"',
      '\t"github.com/df-mc/dragonfly/server/player/form"',
      '\t"github.com/df-mc/dragonfly/server/world"',
      ')',
      '',
      '// The names of the rows are yours to choose, but they have to begin with a capital letter.',
      'type fields struct {',
      ...rows.map((r) => `\t${row(r).padEnd(wide)}form.${make(r).replace(/^form\.(New)?(\w+).*$/s, '$2')}`),
      '}',
      '',
      'func (f fields) Submit(s form.Submitter, _ *world.Tx) {',
      ...lists(rows).map((l) => `\t// ${l}`),
      ...answered(rows, (r) => `\ts.(*player.Player).Message(${q(r.name.trimEnd())}, f.${row(r)}.Value())`),
      '}',
      '',
      'func OpenForm(p *player.Player) {',
      '\tp.SendForm(form.New(fields{',
      ...rows.map((r) => `\t\t${`${row(r)}:`.padEnd(wide + 1)}${make(r)},`),
      `\t}, ${q(title)}))`,
      '}',
    ]
  },
}

/** Asks a question with two buttons. */
const ASKS: Record<keyof typeof WRITERS, (title: string, text: string, yes: string, no: string) => string[]> = {
  geyser: (title, text, yes, no) => [
    '// Geyser with Floodgate, on Paper, Velocity and others. Players of Java Edition have no forms',
    'import java.util.UUID;',
    'import org.geysermc.cumulus.form.ModalForm;',
    'import org.geysermc.floodgate.api.FloodgateApi;',
    '',
    'void ask(UUID player) {',
    '    if (!FloodgateApi.getInstance().isFloodgatePlayer(player)) return;',
    `    ModalForm.Builder form = ModalForm.builder().title(${q(title)}).content(${q(text)});`,
    `    form.button1(${q(yes)}).button2(${q(no)});`,
    '    form.validResultHandler(answer -> System.out.println("Button " + (answer.clickedFirst() ? 1 : 2)));',
    '    FloodgateApi.getInstance().sendForm(player, form.build());',
    '}',
  ],
  js: (title, text, yes, no) => [
    '// Script API. Use MessageFormData: the newer MessageBox is not drawn with JSON UI',
    "import { MessageFormData } from '@minecraft/server-ui'",
    '',
    'export async function ask(player) {',
    `  const form = new MessageFormData().title(${js(title)}).body(${js(text)})`,
    `  form.button1(${js(yes)}).button2(${js(no)})`,
    '  const answer = await form.show(player)',
    '  if (answer.canceled) return',
    "  player.sendMessage('Button ' + (answer.selection === 0 ? 1 : 2))",
    '}',
  ],
  php: (title, text, yes, no) => [
    '<?php',
    '// PocketMine-MP and Axolotl-PM, without a library',
    'use pocketmine\\form\\Form;',
    'use pocketmine\\player\\Player;',
    '',
    'function ask(Player $player) : void{',
    '\t$player->sendForm(new class implements Form{',
    '\t\tpublic function jsonSerialize() : array{',
    `\t\t\treturn ["type" => "modal", "title" => ${php(title)}, "content" => ${php(text)}, "button1" => ${php(yes)}, "button2" => ${php(no)}];`,
    '\t\t}',
    '',
    '\t\tpublic function handleResponse(Player $player, $data) : void{',
    '\t\t\tif(!is_bool($data)) return; // closed',
    '\t\t\t$player->sendMessage("Button " . ($data ? 1 : 2));',
    '\t\t}',
    '\t});',
    '}',
  ],
  java: (title, text, yes, no) => [
    '// PowerNukkitX',
    'import org.powernukkitx.Player;',
    'import org.powernukkitx.form.window.ModalForm;',
    '',
    'void ask(Player player) {',
    `    ModalForm form = new ModalForm(${q(title)}).content(${q(text)});`,
    `    form.yes(${q(yes)}, p -> p.sendMessage("Button 1"));`,
    `    form.no(${q(no)}, p -> p.sendMessage("Button 2"));`,
    '    form.send(player);',
    '}',
  ],
  python: (title, text, yes, no) => [
    '# Endstone. The question is MessageForm here, a ModalForm has fields',
    'from endstone import Player',
    'from endstone.form import MessageForm',
    '',
    '',
    'def ask(player: Player) -> None:',
    `    player.send_form(MessageForm(title=${q(title)}, content=${q(text)}, button1=${q(yes)}, button2=${q(no)}, on_submit=answered))`,
    '',
    '',
    'def answered(player: Player, button: int) -> None:',
    '    player.send_message(f"Button {button + 1}")',
  ],
  nukkit: (title, text, yes, no) => [
    '// Nukkit and Nukkit-MOT',
    'import cn.nukkit.Player;',
    'import cn.nukkit.form.window.FormWindowModal;',
    '',
    'void ask(Player player) {',
    `    FormWindowModal form = new FormWindowModal(${q(title)}, ${q(text)}, ${q(yes)}, ${q(no)});`,
    '    form.addHandler((p, id) -> {',
    '        if (!form.wasClosed()) p.sendMessage("Button " + (form.getResponse().getClickedButtonId() + 1));',
    '    });',
    '    player.showFormWindow(form);',
    '}',
  ],
  lse: (title, text, yes, no) => [
    '// LeviLamina with LegacyScriptEngine',
    'function ask(player) {',
    `  player.sendModalForm(${js(title)}, ${js(text)}, ${js(yes)}, ${js(no)}, (player, first) => {`,
    '    if (first == null) return // closed',
    "    player.tell('Button ' + (first ? 1 : 2))",
    '  })',
    '}',
  ],
  go: (title, text, yes, no) => [
    '// Dragonfly. It tells which button was pressed by its text, so give each one its own',
    'package menus',
    '',
    'import (',
    '\t"github.com/df-mc/dragonfly/server/player"',
    '\t"github.com/df-mc/dragonfly/server/player/form"',
    '\t"github.com/df-mc/dragonfly/server/world"',
    ')',
    '',
    'type question struct {',
    '\tYes, No form.Button',
    '}',
    '',
    'func (question) Submit(s form.Submitter, pressed form.Button, _ *world.Tx) {',
    '\ts.(*player.Player).Message("You chose " + pressed.Text)',
    '}',
    '',
    'func Ask(p *player.Player) {',
    `\tanswers := question{Yes: form.NewButton(${q(yes)}, ""), No: form.NewButton(${q(no)}, "")}`,
    `\tp.SendForm(form.NewModal(answers, ${q(title)}).WithBody(${q(text)}))`,
    '}',
  ],
}

/** Sends a title: 4 seconds, without fading, because a piece on the screen reads it at once. */
const TITLES: Record<keyof typeof WRITERS, (t: string, sub: string) => string[]> = {
  geyser: (t, s) => ['// Paper. Geyser passes titles on to Bedrock players', 'import org.bukkit.entity.Player;', '', 'void show(Player player) {', `    player.sendTitle(${q(t)}, ${q(s)}, 0, 80, 0);`, '}'],
  js: (t, s) => ['// Script API', 'export function show(player) {', `  player.onScreenDisplay.setTitle(${js(t)}, { ${s ? `subtitle: ${js(s)}, ` : ''}fadeInDuration: 0, stayDuration: 80, fadeOutDuration: 0 })`, '}'],
  php: (t, s) => ['<?php', '// PocketMine-MP and Axolotl-PM', 'use pocketmine\\player\\Player;', '', 'function show(Player $player) : void{', `\t$player->sendTitle(${php(t)}, ${php(s)}, 0, 80, 0);`, '}'],
  java: (t, s) => ['// PowerNukkitX', 'import org.powernukkitx.Player;', '', 'void show(Player player) {', `    player.sendTitle(${q(t)}, ${q(s)}, 0, 80, 0);`, '}'],
  python: (t, s) => ['# Endstone', 'from endstone import Player', '', '', 'def show(player: Player) -> None:', `    player.send_title(${q(t)}, ${q(s)}, 0, 80, 0)`],
  nukkit: (t, s) => ['// Nukkit and Nukkit-MOT', 'import cn.nukkit.Player;', '', 'void show(Player player) {', `    player.sendTitle(${q(t)}, ${q(s)}, 0, 80, 0);`, '}'],
  lse: (t, s) => ['// LeviLamina with LegacyScriptEngine. 2 is a title, 3 the line below it', 'function show(player) {', ...(s ? [`  player.setTitle(${js(s)}, 3, 0, 80, 0)`] : []), `  player.setTitle(${js(t)}, 2, 0, 80, 0)`, '}'],
  go: (t, s) => ['// Dragonfly', 'package menus', '', 'import (', '\t"time"', '', '\t"github.com/df-mc/dragonfly/server/player"', '\t"github.com/df-mc/dragonfly/server/player/title"', ')', '', 'func Show(p *player.Player) {', `\tp.SendTitle(title.New(${q(t)})${s ? `.WithSubtitle(${q(s)})` : ''}.WithFadeInDuration(0).WithDuration(4 * time.Second).WithFadeOutDuration(0))`, '}'],
}
export const titleCode = (title: string, subtitle: string, engine: Engine): string => `${TITLES[engine](title, subtitle).join('\n')}\n`

export type Engine = keyof typeof WRITERS
/** By how many servers use them. */
export const ENGINES: readonly (readonly [Engine, string])[] = [['geyser', 'Geyser (Java servers)'], ['js', 'Script API'], ['php', 'PocketMine'], ['java', 'PowerNukkitX'], ['python', 'Endstone'], ['nukkit', 'Nukkit'], ['lse', 'LeviLamina'], ['go', 'Dragonfly']]

export const formCode = (title: string, inputs: Input[], engine: Engine): string => `${FORMS[engine](title, rowsOf(inputs)).join('\n')}\n`

export const askCode = (title: string, text: string, [yes, no]: readonly [string, string], engine: Engine): string => `${ASKS[engine](title, text, yes, no).join('\n')}\n`

export function serverCode(f: Omit<FormSample, 'kind'>, engine: Engine): string {
  const layout = layoutOf(f.title)
  const places = layout ? PLACES[layout] : 0
  // a layout with fixed places counts everything, so there must be only buttons in it
  const all = places ? f.buttons.filter((b) => !b.kind) : f.buttons
  let nth = 0
  // empty ones at the end are filled up by a loop
  const buttons = all.slice(0, all.findLastIndex((b) => b.text || b.picture || b.kind) + 1).map((b) => ({ ...b, nth: b.kind ? -1 : nth++ }))
  return `${WRITERS[engine]({ title: f.title, text: f.text, buttons, places }).join('\n')}\n`
}
