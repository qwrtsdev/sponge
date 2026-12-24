import { markOf, PLACES, type LayoutId } from './menus.ts'

/** The code that opens a menu, for every server software. Written so that it can be pasted and then filled with life. */
export interface FormSample {
  title: string
  text: string
  buttons: { text: string; picture: string }[]
}

interface Menu {
  title: string
  text: string
  /** Up to the last one that is used. One without a text and picture keeps its place. */
  buttons: FormSample['buttons']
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
const says = (b: FormSample['buttons'][number], i: number): string => `You chose ${b.text.replace(/§./g, '').split('\n')[0] || `button ${i}`}`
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
    ...m.buttons.map((b) => `    form.button(${q(b.text)}${b.picture ? `, FormImage.Type.PATH, ${q(b.picture)}` : ''});`),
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
    ...m.buttons.map((b) => `  form.button(${js(b.text)}${b.picture ? `, ${js(b.picture)}` : ''})`),
    ...fill(m, (from, to) => `  for (let i = ${from}; i < ${to}; i++) form.button('') // the layout has ${to} places`),
    '  const answer = await form.show(player)',
    '  if (answer.canceled) return',
    ...m.buttons.flatMap((b, i) => (b.text || b.picture ? [`  if (answer.selection === ${i}) player.sendMessage(${js(says(b, i))})`] : [])),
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
    ...m.buttons.map((b) => `\t\t["text" => ${php(b.text)}${b.picture ? `, "image" => ["type" => "path", "data" => ${php(b.picture)}]` : ''}],`),
    '\t];',
    ...fill(m, (_, to) => `\twhile(count($buttons) < ${to}) $buttons[] = ["text" => ""]; // the layout has ${to} places`),
    '\t$player->sendForm(new class($buttons) implements Form{',
    '\t\tpublic function __construct(private array $buttons){}',
    '',
    '\t\tpublic function jsonSerialize() : array{',
    `\t\t\treturn ["type" => "form", "title" => ${php(m.title)}, "content" => ${php(m.text)}, "buttons" => $this->buttons];`,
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
      ...(pictures.length ? ['import org.powernukkitx.form.element.simple.ButtonImage;'] : []),
      'import org.powernukkitx.form.window.SimpleForm;',
      '',
      'void openMenu(Player player) {',
      `    SimpleForm form = new SimpleForm(${q(m.title)}, ${q(m.text)});`,
      ...m.buttons.map((b, i) => (b.text || b.picture ? `    form.addButton(${q(b.text)}, ${b.picture ? `picture(${q(b.picture.slice(folder.length))}), ` : ''}p -> chosen(p, ${i}));` : '    form.addButton(""); // stays empty')),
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
    'from endstone.form import ActionForm, Button',
    '',
    '',
    'def open_menu(player: Player) -> None:',
    '    buttons = [',
    ...m.buttons.map((b) => `        Button(${q(b.text)}${b.picture ? `, icon=${q(b.picture)}` : ''}),`),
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
    'import cn.nukkit.form.window.FormWindowSimple;',
    '',
    'void openMenu(Player player) {',
    `    FormWindowSimple form = new FormWindowSimple(${q(m.title)}, ${q(m.text)});`,
    ...m.buttons.map((b) => `    form.addButton(new ElementButton(${q(b.text)}${b.picture ? `, new ElementButtonImageData("path", ${q(b.picture)})` : ''}));`),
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
    ...m.buttons.map((b) => `  form.addButton(${js(b.text)}${b.picture ? `, ${js(b.picture)}` : ''})`),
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
    '\tbuttons := []form.Button{',
    ...m.buttons.map((b) => `\t\tform.NewButton(${q(b.text)}, ${q(b.picture)}),`),
    '\t}',
    ...fill(m, (_, to) => `\tfor len(buttons) < ${to} { // the layout has ${to} places\n\t\tbuttons = append(buttons, form.NewButton("", ""))\n\t}`),
    `\tp.SendForm(form.NewMenu(menu{}, ${q(m.title)}).WithBody(${q(m.text)}).WithButtons(buttons...))`,
    '}',
  ],
} satisfies Record<string, (m: Menu) => string[]>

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

export function serverCode(f: FormSample, engine: Engine): string {
  const layout = (Object.keys(PLACES) as LayoutId[]).find((id) => f.title.startsWith(markOf(id)))
  // empty ones at the end are filled up by a loop
  const buttons = f.buttons.slice(0, f.buttons.findLastIndex((b) => b.text || b.picture) + 1)
  return `${WRITERS[engine]({ title: f.title, text: f.text, buttons, places: layout ? PLACES[layout] : 0 }).join('\n')}\n`
}
