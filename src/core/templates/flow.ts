import { cardText, FIELDS, STATES, WIDTHS, type Card } from './cards.ts'
import { placesOf } from './menus.ts'
import { formCode, js, php, q, type Between, type Engine, type Input } from './servers.ts'

/** A button as people write it: with values in its text, a condition, or once for every entry of a list. */
export interface FlowButton {
  text: string
  picture: string
  kind?: Between
  /** Name of the menu it opens, or "<" for the one before. */
  to?: string
  /** Name of a condition: without it the button is not there. */
  when?: string
  /** Name of a list: it is there once for every entry. */
  each?: string
  /** Further values that go into the same text, see cards.ts. {@link text} is its name. */
  card?: Card
}
/** What the server knows, with examples for the preview. */
export interface Known {
  values?: Record<string, string>
  flags?: Record<string, boolean>
  lists?: Record<string, Record<string, string>[]>
}
export interface FlowMenu extends Known {
  name: string
  kind: string
  title: string
  text: string
  buttons: readonly FlowButton[]
  inputs?: Input[]
}

// ---- values, conditions and lists ----

/** {votes}, {player_name}. Numbers in braces are something else. */
export const VALUE = /\{([a-z]\w*)\}/gi
export const valuesIn = (...texts: string[]): string[] => [...new Set(texts.flatMap((t) => [...t.matchAll(VALUE)].map((m) => m[1]!)))]
export const fillIn = (text: string, known: Record<string, string | undefined>): string => text.replace(VALUE, (all, name: string) => known[name] ?? all)

/** Every text of a button: its own, and what a card has besides. */
export const wordsOf = (b: Pick<FlowButton, 'text' | 'card'>): string[] => [b.text, ...(b.card ? [...FIELDS.slice(1), 'note' as const].map((f) => b.card![f as Exclude<typeof f, 'name'>] ?? '') : [])]
/** With all its values in it, as the server sends it. A place without a name and picture stays empty. */
function packed(b: FlowButton, known: Record<string, string | undefined>): string {
  const put = (t: string): string => fillIn(t, known)
  if (!b.card || (!b.text && !b.picture)) return put(b.text)
  return cardText(put(b.text), Object.fromEntries(Object.entries(b.card).map(([k, v]) => [k, typeof v === 'string' && k !== 'state' ? put(v) : v])))
}

/** The buttons as a player sees them, and which one of the example each of them is. A menu with fixed places keeps the place of a hidden one. */
export function expand(m: Pick<FlowMenu, 'title' | 'buttons'> & Known): { button: FlowButton; from: number; entry?: number }[] {
  const places = placesOf(m.title, m.buttons.length)
  return m.buttons.flatMap((b, from) => {
    const put = (more: Record<string, string>, entry?: number) => ({ button: { ...b, text: packed(b, { ...m.values, ...more }), picture: fillIn(b.picture, { ...m.values, ...more }) }, from, ...(entry === undefined ? {} : { entry }) })
    if (b.when && m.flags?.[b.when] === false) return places ? [{ button: { text: '', picture: '' }, from }] : []
    return b.each ? (m.lists?.[b.each] ?? []).map((row, i) => put(row, i)) : [put({})]
  })
}
/** The names of a button's own values, which every entry of its list has. */
export const fieldsOf = (b: FlowButton, m: Known): string[] => (b.each ? valuesIn(...wordsOf(b), b.picture).filter((v) => m.values?.[v] === undefined) : [])

// ---- the way through the menus ----

const isForm = (m: FlowMenu): boolean => m.kind === 'form' || m.kind === 'confirm' || m.kind === 'input'
/** The menu itself and every one that can be reached from it. */
export function reached(all: readonly FlowMenu[], start: FlowMenu): FlowMenu[] {
  const out = [start]
  for (const m of out) for (const b of m.buttons) {
    const to = b.to && b.to !== '<' && m.kind !== 'input' ? all.find((x) => x.name === b.to) : undefined
    if (to && isForm(to) && !out.includes(to)) out.push(to)
  }
  return out
}
/** Whether the simple code is not enough. */
export const needsFlow = (all: readonly FlowMenu[], m: FlowMenu): boolean => (m.kind === 'form' || m.kind === 'confirm') && (reached(all, m).length > 1 || m.buttons.some((b) => b.when || b.each || b.card) || valuesIn(m.title, m.text, ...m.buttons.map((b) => b.text)).length > 0)

// ---- the languages ----

interface Lang {
  text: (s: string) => string
  plus: string
  /** A value inside a text. */
  put: (name: string) => string
  /** A value of an entry inside a text. */
  field: (item: string, name: string) => string
  variable: (name: string, value: string, number: boolean) => string
  flag: (name: string, on: boolean) => string
  list: (name: string, rows: Record<string, string>[]) => string[]
  when: (name: string, lines: string[], or: string[]) => string[]
  each: (item: string, list: string, lines: string[]) => string[]
  menu: (title: string, text: string, places: number) => string
  /** {@link item}: inside of a loop. */
  button: (text: string, picture: string, action: string, item: string | null) => string
  between: (kind: Between, text: string) => string
  say: (text: string) => string
  open: (name: string) => string
  nothing: string
  show: string
  ask: (parts: [string, string, string, string], actions: [string, string]) => string[]
  /** How a function is called, and its first and last line. */
  name: (words: string[]) => string
  begin: (name: string) => string
  end: string[]
  remark: string
  /** Imports and helpers, for what is used. */
  head: (use: Use) => string[]
}
interface Use { cards: boolean; menu: boolean; ask: boolean; between: boolean; picture: boolean; lists: boolean; values: boolean }

const camel = (words: string[]): string => words.map((w, i) => (i ? w[0]!.toUpperCase() + w.slice(1) : w)).join('')
const block = (lines: string[], tab = '    '): string[] => lines.map((l) => (l ? tab + l : l))
const some = (on: boolean, ...lines: string[]): string[] => (on ? lines : [])

/** Three kinds of Java servers and two of JavaScript differ only in what sends the form. */
const java = (more: Pick<Lang, 'say' | 'head'> & { player: string }): Lang => ({
  text: q, plus: ' + ', put: (n) => n, field: (item, n) => `${item}.get(${q(n)})`,
  variable: (n, v, number) => (number ? `int ${n} = ${v};` : `String ${n} = ${q(v)};`), flag: (n, on) => `boolean ${n} = ${on};`,
  list: (n, rows) => [`List<Map<String, String>> ${n} = List.of(`, ...rows.map((r, i) => `    Map.of(${Object.entries(r).flatMap(([k, v]) => [q(k), q(v)]).join(', ')})${i < rows.length - 1 ? ',' : ''}`), ');'],
  when: (n, a, b) => [`if (${n}) {`, ...block(a), ...(b.length ? ['} else {', ...block(b)] : []), '}'], each: (item, list, a) => [`for (Map<String, String> ${item} : ${list}) {`, ...block(a), '}'],
  menu: (t, x, places) => `Menu menu = new Menu(${t}, ${x}, ${places});`, button: (t, p, a) => `menu.button(${t}, ${p}, ${a});`, between: (k, t) => `menu.${k}(${t});`,
  open: (n) => `() -> ${n}(player)`, nothing: '() -> {}', show: 'menu.show(player);', ask: ([t, x, y, n], [a, b]) => [`ask(player, ${t}, ${x}, ${y}, ${n},`, `    ${a},`, `    ${b});`],
  name: (w) => camel(['open', ...w]), begin: (n) => `void ${n}(${more.player} player) {`, end: ['}'], remark: '// ', say: more.say, head: more.head,
})
const script = (more: Pick<Lang, 'say' | 'head'> & { begin: string }): Lang => ({
  text: js, plus: ' + ', put: (n) => n, field: (item, n) => `${item}.${n}`,
  variable: (n, v, number) => `const ${n} = ${number ? v : js(v)}`, flag: (n, on) => `const ${n} = ${on}`,
  list: (n, rows) => [`const ${n} = [`, ...rows.map((r) => `  { ${Object.entries(r).map(([k, v]) => `${k}: ${js(v)}`).join(', ')} },`), ']'],
  when: (n, a, b) => [`if (${n}) {`, ...block(a, '  '), ...(b.length ? ['} else {', ...block(b, '  ')] : []), '}'], each: (item, list, a) => [`for (const ${item} of ${list}) {`, ...block(a, '  '), '}'],
  menu: (t, x, places) => `const menu = new Menu(${t}, ${x}, ${places})`, button: (t, p, a) => `menu.button(${t}, ${p}, ${a})`, between: (k, t) => `menu.${k}(${t})`,
  open: (n) => `() => ${n}(player)`, nothing: '() => {}', show: 'menu.show(player)', ask: ([t, x, y, n], [a, b]) => [`ask(player, ${t}, ${x}, ${y}, ${n},`, `  ${a},`, `  ${b})`],
  name: (w) => camel(['open', ...w]), begin: (n) => `${more.begin} ${n}(player) {`, end: ['}'], remark: '// ', say: more.say, head: more.head,
})

const LANGS: Record<Engine, Lang> = {
  geyser: java({
    player: 'UUID', say: (t) => `() -> System.out.println(player + ": " + ${t})`,
    head: (u) => [
      '// Geyser with Floodgate, on Paper, Velocity and others. Players of Java Edition have no forms',
      ...some(u.menu, 'import java.util.ArrayList;'), ...some(u.menu || u.lists, 'import java.util.List;'), ...some(u.lists, 'import java.util.Map;'), 'import java.util.UUID;',
      ...some(u.ask, 'import org.geysermc.cumulus.form.ModalForm;'), ...some(u.menu, 'import org.geysermc.cumulus.form.SimpleForm;', 'import org.geysermc.cumulus.util.FormImage;'), 'import org.geysermc.floodgate.api.FloodgateApi;',
      ...some(u.menu, '', '/** A menu that remembers what each of its buttons does. */', 'class Menu {', '    private final SimpleForm.Builder form;', '    private final List<Runnable> actions = new ArrayList<>();', '    private final int places;', '',
        '    Menu(String title, String text, int places) {', '        form = SimpleForm.builder().title(title).content(text);', '        this.places = places;', '    }', '',
        '    void button(String text, String picture, Runnable action) {', '        if (places > 0 && actions.size() == places) return; // no room', '        if (picture.isEmpty()) form.button(text);', '        else form.button(text, FormImage.Type.PATH, picture);', '        actions.add(action);', '    }', '',
        '    void show(UUID player) {', '        if (!FloodgateApi.getInstance().isFloodgatePlayer(player)) return;', '        while (actions.size() < places) button("", "", () -> {}); // the layout needs all its places', '        form.validResultHandler(answer -> actions.get(answer.clickedButtonId()).run());', '        FloodgateApi.getInstance().sendForm(player, form.build());', '    }', '}'),
      ...some(u.ask, '', 'void ask(UUID player, String title, String text, String yes, String no, Runnable first, Runnable second) {', '    if (!FloodgateApi.getInstance().isFloodgatePlayer(player)) return;', '    ModalForm.Builder form = ModalForm.builder().title(title).content(text).button1(yes).button2(no);', '    form.validResultHandler(answer -> (answer.clickedFirst() ? first : second).run());', '    FloodgateApi.getInstance().sendForm(player, form.build());', '}'),
    ],
  }),
  java: java({
    player: 'Player', say: (t) => `() -> player.sendMessage(${t})`,
    head: (u) => [
      '// PowerNukkitX',
      ...some(u.lists, 'import java.util.List;', 'import java.util.Map;'), 'import org.powernukkitx.Player;', ...some(u.between, 'import org.powernukkitx.form.element.ElementDivider;', 'import org.powernukkitx.form.element.ElementHeader;', 'import org.powernukkitx.form.element.ElementLabel;'),
      ...some(u.menu, 'import org.powernukkitx.form.element.simple.ButtonImage;'), ...some(u.ask, 'import org.powernukkitx.form.window.ModalForm;'), ...some(u.menu, 'import org.powernukkitx.form.window.SimpleForm;',
        '', '/** A menu that knows how many places it has. */', 'class Menu {', '    private final SimpleForm form;', '    private final int places;', '    private int used = 0;', '',
        '    Menu(String title, String text, int places) {', '        form = new SimpleForm(title, text);', '        this.places = places;', '    }', '',
        '    void button(String text, String picture, Runnable action) {', '        if (places > 0 && used == places) return; // no room', '        used++;', '        if (picture.isEmpty()) form.addButton(text, p -> action.run());', '        else form.addButton(text, new ButtonImage(ButtonImage.Type.PATH, picture), p -> action.run());', '    }',
        ...some(u.between, '    void header(String text) { form.addElement(new ElementHeader(text)); }', '    void label(String text) { form.addElement(new ElementLabel(text)); }', '    void divider(String text) { form.addElement(new ElementDivider()); }'), '',
        '    void show(Player player) {', '        while (used < places) button("", "", () -> {}); // the layout needs all its places', '        form.send(player);', '    }', '}'),
      ...some(u.ask, '', 'void ask(Player player, String title, String text, String yes, String no, Runnable first, Runnable second) {', '    ModalForm form = new ModalForm(title).content(text);', '    form.yes(yes, p -> first.run());', '    form.no(no, p -> second.run());', '    form.send(player);', '}'),
    ],
  }),
  nukkit: java({
    player: 'Player', say: (t) => `() -> player.sendMessage(${t})`,
    head: (u) => [
      '// Nukkit and Nukkit-MOT',
      ...some(u.menu, 'import java.util.ArrayList;'), ...some(u.menu || u.lists, 'import java.util.List;'), ...some(u.lists, 'import java.util.Map;'), 'import cn.nukkit.Player;', ...some(u.menu, 'import cn.nukkit.form.element.ElementButton;', 'import cn.nukkit.form.element.ElementButtonImageData;'),
      ...some(u.between, 'import cn.nukkit.form.element.ElementDivider;', 'import cn.nukkit.form.element.ElementHeader;', 'import cn.nukkit.form.element.ElementLabel;'), ...some(u.ask, 'import cn.nukkit.form.window.FormWindowModal;'), ...some(u.menu, 'import cn.nukkit.form.window.FormWindowSimple;',
        '', '/** A menu that remembers what each of its buttons does. */', 'class Menu {', '    private final FormWindowSimple form;', '    private final List<Runnable> actions = new ArrayList<>();', '    private final int places;', '',
        '    Menu(String title, String text, int places) {', '        form = new FormWindowSimple(title, text);', '        this.places = places;', '    }', '',
        '    void button(String text, String picture, Runnable action) {', '        if (places > 0 && actions.size() == places) return; // no room', '        form.addButton(picture.isEmpty() ? new ElementButton(text) : new ElementButton(text, new ElementButtonImageData("path", picture)));', '        actions.add(action);', '    }',
        ...some(u.between, '    void header(String text) { form.addElement(new ElementHeader(text)); }', '    void label(String text) { form.addElement(new ElementLabel(text)); }', '    void divider(String text) { form.addElement(new ElementDivider()); }'), '',
        '    void show(Player player) {', '        while (actions.size() < places) button("", "", () -> {}); // the layout needs all its places', '        form.addHandler((p, id) -> {', '            if (!form.wasClosed()) actions.get(form.getResponse().getClickedButtonId()).run();', '        });', '        player.showFormWindow(form);', '    }', '}'),
      ...some(u.ask, '', 'void ask(Player player, String title, String text, String yes, String no, Runnable first, Runnable second) {', '    FormWindowModal form = new FormWindowModal(title, text, yes, no);', '    form.addHandler((p, id) -> {', '        if (!form.wasClosed()) (form.getResponse().getClickedButtonId() == 0 ? first : second).run();', '    });', '    player.showFormWindow(form);', '}'),
    ],
  }),
  js: script({
    begin: 'export function', say: (t) => `() => player.sendMessage(${t})`,
    head: (u) => [
      '// Script API. Use these forms: the newer CustomForm and MessageBox are not drawn with JSON UI',
      `import { ${[...some(u.menu, 'ActionFormData'), ...some(u.ask, 'MessageFormData')].join(', ')} } from '@minecraft/server-ui'`,
      ...some(u.menu, '', '/** A menu that remembers what each of its buttons does. */', 'class Menu {', '  actions = []', '', '  constructor(title, text, places) {', '    this.form = new ActionFormData().title(title).body(text)', '    this.places = places', '  }', '',
        '  button(text, picture, action) {', '    if (this.places && this.actions.length === this.places) return // no room', '    if (picture) this.form.button(text, picture)', '    else this.form.button(text)', '    this.actions.push(action)', '  }',
        ...some(u.between, '  header(text) { this.form.header(text) }', '  label(text) { this.form.label(text) }', '  divider() { this.form.divider() }'), '',
        '  async show(player) {', "    while (this.actions.length < this.places) this.button('', '', () => {}) // the layout needs all its places", '    const answer = await this.form.show(player)', '    if (!answer.canceled) this.actions[answer.selection]()', '  }', '}'),
      ...some(u.ask, '', 'async function ask(player, title, text, yes, no, first, second) {', '  const answer = await new MessageFormData().title(title).body(text).button1(yes).button2(no).show(player)', '  if (!answer.canceled) (answer.selection === 0 ? first : second)()', '}'),
    ],
  }),
  lse: script({
    begin: 'function', say: (t) => `() => player.tell(${t})`,
    head: (u) => [
      '// LeviLamina with LegacyScriptEngine',
      ...some(u.menu, '', '/** A menu that remembers what each of its buttons does. */', 'class Menu {', '  constructor(title, text, places) {', '    this.form = mc.newSimpleForm().setTitle(title).setContent(text)', '    this.actions = []', '    this.places = places', '  }', '',
        '  button(text, picture, action) {', '    if (this.places && this.actions.length === this.places) return // no room', '    if (picture) this.form.addButton(text, picture)', '    else this.form.addButton(text)', '    this.actions.push(action)', '  }',
        ...some(u.between, '  header(text) { this.form.addHeader(text) }', '  label(text) { this.form.addLabel(text) }', '  divider() { this.form.addDivider() }'), '',
        '  show(player) {', "    while (this.actions.length < this.places) this.button('', '', () => {}) // the layout needs all its places", '    player.sendForm(this.form, (player, button) => {', '      if (button != null) this.actions[button]()', '    })', '  }', '}'),
      ...some(u.ask, '', 'function ask(player, title, text, yes, no, first, second) {', '  player.sendModalForm(title, text, yes, no, (player, answer) => {', '    if (answer != null) (answer ? first : second)()', '  })', '}'),
    ],
  }),
  php: {
    text: php, plus: ' . ', put: (n) => `$${n}`, field: (item, n) => `$${item}[${php(n)}]`,
    variable: (n, v, number) => `$${n} = ${number ? v : php(v)};`, flag: (n, on) => `$${n} = ${on};`,
    list: (n, rows) => [`$${n} = [`, ...rows.map((r) => `\t[${Object.entries(r).map(([k, v]) => `${php(k)} => ${php(v)}`).join(', ')}],`), '];'],
    when: (n, a, b) => [`if($${n}){`, ...block(a, '\t'), ...(b.length ? ['}else{', ...block(b, '\t')] : []), '}'], each: (item, list, a) => [`foreach($${list} as $${item}){`, ...block(a, '\t'), '}'],
    menu: (t, x, places) => `$menu = new Menu(${t}, ${x}, ${places});`, button: (t, p, a) => `$menu->button(${t}, ${p}, ${a});`, between: (k, t) => `$menu->text("${k}", ${t});`,
    open: (n) => `fn() => ${n}($player)`, nothing: 'fn() => null', say: (t) => `fn() => $player->sendMessage(${t})`, show: '$player->sendForm($menu);',
    ask: ([t, x, y, n], [a, b]) => [`$player->sendForm(new Question(${t}, ${x}, ${y}, ${n},`, `\t${a},`, `\t${b}));`],
    name: (w) => camel(['open', ...w]), begin: (n) => `function ${n}(Player $player) : void{`, end: ['}'], remark: '// ',
    head: (u) => [
      '<?php', '// PocketMine-MP and Axolotl-PM, without a library', 'use pocketmine\\form\\Form;', 'use pocketmine\\player\\Player;',
      ...some(u.menu, '', '/** A menu that remembers what each of its buttons does. */', 'class Menu implements Form{', '\tprivate array $rows = [];', '\tprivate array $actions = [];', '', '\tpublic function __construct(private string $title, private string $text, private int $places){}', '',
        '\tpublic function button(string $text, string $picture, \\Closure $action) : void{', '\t\tif($this->places > 0 && count($this->actions) === $this->places) return; // no room', '\t\t$this->rows[] = ["text" => $text] + ($picture === "" ? [] : ["image" => ["type" => "path", "data" => $picture]]);', '\t\t$this->actions[] = $action;', '\t}',
        ...some(u.between, '', '\tpublic function text(string $kind, string $text) : void{', '\t\t$this->rows[] = ["type" => $kind, "text" => $text];', '\t}'), '',
        '\tpublic function jsonSerialize() : array{', '\t\twhile(count($this->actions) < $this->places) $this->button("", "", fn() => null); // the layout needs all its places', ...(u.between ? ['\t\t$mixed = count($this->rows) > count($this->actions);', '\t\t$rows = $mixed ? array_map(fn($row) => $row + ["type" => "button"], $this->rows) : $this->rows;', '\t\treturn ["type" => "form", "title" => $this->title, "content" => $this->text, $mixed ? "elements" : "buttons" => $rows];'] : ['\t\treturn ["type" => "form", "title" => $this->title, "content" => $this->text, "buttons" => $this->rows];']), '\t}', '',
        '\tpublic function handleResponse(Player $player, $data) : void{', '\t\tif(is_int($data) && isset($this->actions[$data])) ($this->actions[$data])();', '\t}', '}'),
      ...some(u.ask, '', 'class Question implements Form{', '\tpublic function __construct(private string $title, private string $text, private string $yes, private string $no, private \\Closure $first, private \\Closure $second){}', '',
        '\tpublic function jsonSerialize() : array{', '\t\treturn ["type" => "modal", "title" => $this->title, "content" => $this->text, "button1" => $this->yes, "button2" => $this->no];', '\t}', '', '\tpublic function handleResponse(Player $player, $data) : void{', '\t\tif(is_bool($data)) ($data ? $this->first : $this->second)();', '\t}', '}'),
    ],
  },
  python: {
    text: q, plus: ' + ', put: (n) => `str(${n})`, field: (item, n) => `${item}[${q(n)}]`,
    variable: (n, v, number) => `${n} = ${number ? v : q(v)}`, flag: (n, on) => `${n} = ${on ? 'True' : 'False'}`,
    list: (n, rows) => [`${n} = [`, ...rows.map((r) => `    {${Object.entries(r).map(([k, v]) => `${q(k)}: ${q(v)}`).join(', ')}},`), ']'],
    when: (n, a, b) => [`if ${n}:`, ...block(a), ...(b.length ? ['else:', ...block(b)] : [])], each: (item, list, a) => [`for ${item} in ${list}:`, ...block(a)],
    menu: (t, x, places) => `menu = Menu(${t}, ${x}, ${places})`, button: (t, p, a, item) => `menu.button(${t}, ${p}, ${item ? a.replace(/^lambda:/, `lambda ${item}=${item}:`) : a})`, between: (k, t) => `menu.elements.append(${{ header: `Header(${t})`, label: `Label(${t})`, divider: 'Divider()' }[k]})`,
    open: (n) => `lambda: ${n}(player)`, nothing: 'lambda: None', say: (t) => `lambda: player.send_message(${t})`, show: 'menu.show(player)', ask: ([t, x, y, n], [a, b]) => [`ask(player, ${t}, ${x}, ${y}, ${n},`, `    ${a},`, `    ${b})`],
    name: (w) => ['open', ...w].join('_'), begin: (n) => `def ${n}(player: Player) -> None:`, end: [], remark: '# ',
    head: (u) => [
      '# Endstone', 'from endstone import Player', `from endstone.form import ${[...some(u.menu, 'ActionForm', 'Button'), ...some(u.between, 'Divider', 'Header', 'Label'), ...some(u.ask, 'MessageForm')].join(', ')}`, '',
      ...some(u.menu, '', 'class Menu:', '    """A menu that remembers what each of its buttons does."""', '', '    def __init__(self, title: str, text: str, places: int) -> None:', '        self.title, self.text, self.places = title, text, places', '        self.elements, self.actions = [], []', '',
        '    def button(self, text: str, picture: str, action) -> None:', '        if self.places and len(self.actions) == self.places:', '            return  # no room', '        self.elements.append(Button(text, icon=picture) if picture else Button(text))', '        self.actions.append(action)', '',
        '    def show(self, player: Player) -> None:', '        while len(self.actions) < self.places:  # the layout needs all its places', '            self.button("", "", lambda: None)', '        player.send_form(ActionForm(title=self.title, content=self.text, buttons=self.elements, on_submit=lambda player, button: self.actions[button]()))', ''),
      ...some(u.ask, '', 'def ask(player: Player, title: str, text: str, yes: str, no: str, first, second) -> None:', '    player.send_form(MessageForm(title=title, content=text, button1=yes, button2=no, on_submit=lambda player, button: (first if button == 0 else second)()))', ''),
    ],
  },
  go: {
    text: q, plus: ' + ', put: (n) => `fmt.Sprint(${n})`, field: (item, n) => `${item}[${q(n)}]`,
    variable: (n, v, number) => `${n} := ${number ? v : q(v)}`, flag: (n, on) => `${n} := ${on}`,
    list: (n, rows) => [`${n} := []map[string]string{`, ...rows.map((r) => `\t{${Object.entries(r).map(([k, v]) => `${q(k)}: ${q(v)}`).join(', ')}},`), '}'],
    when: (n, a, b) => [`if ${n} {`, ...block(a, '\t'), ...(b.length ? ['} else {', ...block(b, '\t')] : []), '}'], each: (item, list, a) => [`for _, ${item} := range ${list} {`, ...block(a, '\t'), '}'],
    menu: (t, x, places) => `menu := &Menu{title: ${t}, text: ${x}, places: ${places}}`, button: (t, p, a) => `menu.button(${t}, ${p}, ${a})`, between: (k, t) => `menu.elements = append(menu.elements, ${{ header: `form.NewHeader(${t})`, label: `form.NewLabel(${t})`, divider: 'form.Divider{}' }[k]})`,
    open: (n) => n, nothing: 'func(*player.Player) {}', say: (t) => `func(p *player.Player) { p.Message(${t}) }`, show: 'menu.show(p)', ask: ([t, x, y, n], [a, b]) => [`ask(p, ${t}, ${x}, ${y}, ${n},`, `\t${a},`, `\t${b})`],
    name: (w) => ['open', ...w].map((x) => x[0]!.toUpperCase() + x.slice(1)).join(''), begin: (n) => `func ${n}(p *player.Player) {`, end: ['}'], remark: '// ',
    head: (u) => [
      '// Dragonfly. It tells which button was pressed by its text and picture, so do not make two alike', 'package menus', '', 'import (', ...some(u.values || u.cards, '\t"fmt"'), ...some(u.cards, '\t"strings"'), ...some(u.values || u.cards, ''), '\t"github.com/df-mc/dragonfly/server/player"', '\t"github.com/df-mc/dragonfly/server/player/form"', '\t"github.com/df-mc/dragonfly/server/world"', ')',
      ...some(u.menu, '', '// Menu remembers what each of its buttons does.', 'type Menu struct {', '\ttitle, text string', '\tplaces      int', '\telements    []form.MenuElement', '\tbuttons     []form.Button', '\tactions     []func(*player.Player)', '}', '',
        'func (m *Menu) button(text, picture string, action func(*player.Player)) {', '\tif m.places > 0 && len(m.buttons) == m.places {', '\t\treturn // no room', '\t}', '\tb := form.NewButton(text, picture)', '\tm.elements, m.buttons, m.actions = append(m.elements, b), append(m.buttons, b), append(m.actions, action)', '}', '',
        'func (m *Menu) show(p *player.Player) {', '\tfor len(m.buttons) < m.places { // the layout needs all its places', '\t\tm.button("", "", func(*player.Player) {})', '\t}', '\tf := form.NewMenu(answer{m}, m.title).WithBody(m.text)', ...(u.between ? ['\tif len(m.elements) > len(m.buttons) {', '\t\tp.SendForm(f.WithElements(m.elements...))', '\t\treturn', '\t}'] : []), '\tp.SendForm(f.WithButtons(m.buttons...))', '}', '',
        'type answer struct{ menu *Menu }', '', 'func (a answer) Submit(s form.Submitter, pressed form.Button, _ *world.Tx) {', '\tfor i, b := range a.menu.buttons {', '\t\tif b == pressed {', '\t\t\ta.menu.actions[i](s.(*player.Player))', '\t\t\treturn', '\t\t}', '\t}', '}'),
      ...some(u.ask, '', 'type question struct {', '\tYes, No       form.Button', '\tfirst, second func(*player.Player)', '}', '', 'func (q question) Submit(s form.Submitter, pressed form.Button, _ *world.Tx) {', '\tif pressed == q.Yes {', '\t\tq.first(s.(*player.Player))', '\t} else {', '\t\tq.second(s.(*player.Player))', '\t}', '}', '',
        'func ask(p *player.Player, title, text, yes, no string, first, second func(*player.Player)) {', '\tanswers := question{Yes: form.NewButton(yes, ""), No: form.NewButton(no, ""), first: first, second: second}', '\tp.SendForm(form.NewModal(answers, title).WithBody(text))', '}'),
    ],
  },
}

/** Puts all values of a card into one text, as cardText in cards.ts does. */
const CARD: Record<Engine, string[]> = (() => {
  const all = (call: (name: string, width: number) => string, plus: string): string => FIELDS.map((f) => call(f, WIDTHS[f])).join(plus), about = ['Several values in one button. The pack cuts them apart by their length in bytes.', 'Rarity goes from 0 to 5. State: 0 normal, 1 locked, 2 chosen, 3 done.']
  const java = [`/** ${about[0]}`, ` *  ${about[1]} */`, 'String card(String name, String second, String price, String tag, String count, int rarity, int state, String note) {', `    return "§" + rarity + "§" + (6 + state) + ${all((n, w) => `fit(${n}, ${w})`, ' + ')} + note;`, '}', '',
    'String fit(String text, int width) {', '    String s = "§r" + text;', '    while (size(s) > width || s.endsWith("§")) s = s.substring(0, s.length() - 1);', '    int rest = width - size(s);', '    return s + (rest % 2 == 1 && rest > 2 ? "§r" + " ".repeat(rest - 3) : " ".repeat(rest));', '}', '',
    'int size(String text) {', '    return text.getBytes(java.nio.charset.StandardCharsets.UTF_8).length;', '}']
  const script = [`/** ${about[0]}`, ` *  ${about[1]} */`, 'function card(name, second, price, tag, count, rarity, state, note) {', `  return \`§\${rarity}§\${6 + state}\` + ${all((n, w) => `fit(${n}, ${w})`, ' + ')} + note`, '}', '',
    'function fit(text, width) {', "  const signs = [...('§r' + text)], size = () => signs.reduce((n, c) => n + (c < '\\x80' ? 1 : c < '\\u0800' ? 2 : c.length === 1 ? 3 : 4), 0)", "  while (size() > width || signs[signs.length - 1] === '§') signs.pop()", '  const rest = width - size()', "  return signs.join('') + (rest % 2 && rest > 2 ? '§r' + ' '.repeat(rest - 3) : ' '.repeat(rest))", '}']
  return {
    geyser: java, java, nukkit: java, js: script, lse: script,
    php: [`/** ${about[0]}`, ` *  ${about[1]} */`, 'function card(string $name, string $second, string $price, string $tag, string $count, int $rarity, int $state, string $note) : string{', `\treturn "§" . $rarity . "§" . (6 + $state) . ${all((n, w) => `fit($${n}, ${w})`, ' . ')} . $note;`, '}', '',
      'function fit(string $text, int $width) : string{', '\t$s = "§r" . $text;', '\twhile(strlen($s) > $width || str_ends_with($s, "§")) $s = mb_substr($s, 0, -1, "UTF-8");', '\t$rest = $width - strlen($s);', '\treturn $s . ($rest % 2 === 1 && $rest > 2 ? "§r" . str_repeat(" ", $rest - 3) : str_repeat(" ", $rest));', '}'],
    python: ['', 'def card(name: str, second: str, price: str, tag: str, count: str, rarity: int, state: int, note: str) -> str:', `    """${about[0]}`, '', `    ${about[1]}"""`, `    return f"§{rarity}§{6 + state}" + ${all((n, w) => `fit(${n}, ${w})`, ' + ')} + note`, '', '',
      'def fit(text: str, width: int) -> str:', '    s = "§r" + text', '    while len(s.encode()) > width or s.endswith("§"):', '        s = s[:-1]', '    rest = width - len(s.encode())', '    return s + ("§r" + " " * (rest - 3) if rest % 2 and rest > 2 else " " * rest)', ''],
    go: [`// card puts several values into one button. The pack cuts them apart by their length in bytes.`, `// ${about[1]}`, 'func card(name, second, price, tag, count string, rarity, state int, note string) string {', `\treturn fmt.Sprintf("§%d§%d", rarity, 6+state) + ${all((n, w) => `fit(${n}, ${w})`, ' + ')} + note`, '}', '',
      'func fit(text string, width int) string {', '\ts := "§r" + text', '\tfor len(s) > width || strings.HasSuffix(s, "§") {', '\t\tr := []rune(s)', '\t\ts = string(r[:len(r)-1])', '\t}', '\trest := width - len(s)', '\tif rest%2 == 1 && rest > 2 {', '\t\treturn s + "§r" + strings.Repeat(" ", rest-3)', '\t}', '\treturn s + strings.Repeat(" ", rest)', '}'],
  }
})()

// ---- writing ----

/** Words that mean something in one of the languages, or stand for something in the code around. */
const TAKEN = new Set('abstract and any as assert async await boolean break byte case catch chan char class const continue def default defer del do double elif else enum except export extends false final finally float fn for foreach form from func function global go goto if implements import in int interface is lambda list let long map menu native new nil none nonlocal not null or package pass player private protected public raise range return self short static str string struct super switch synchronized this throw throws true try type typeof var void volatile while with yield p q fmt text title'.split(' '))
const safe = (name: string): string => (TAKEN.has(name.toLowerCase()) ? `${name}_value` : name)
const isNumber = (v: string): boolean => /^-?(0|[1-9]\d{0,8})$/.test(v)
const singular = (list: string): string => (/[^s]s$/.test(list) ? list.slice(0, -1) : `one_${list}`)

/** Turns "{votes} votes" into code: the text of the language, with the values between its parts. */
function sentence(l: Lang, text: string, value: (name: string) => string): string {
  if (!valuesIn(text).length) return l.text(text)
  const parts = text.split(VALUE).map((s, i) => (i % 2 ? value(s) : s && l.text(s))).filter(Boolean)
  // a number alone would not be a text
  return (/^['"]/.test(parts[0]!) || /^(str|fmt)/.test(parts[0]!) ? parts : [l.text(''), ...parts]).join(l.plus)
}

const REMARK = 'Put in what your server knows. These are the examples from Sponge'
const plain = (text: string): string => text.replace(/§./g, '').split('\n')[0]!

/** The code for a menu and all menus that its buttons lead to, with values, conditions and lists. */
export function flowCode(all: readonly FlowMenu[], start: FlowMenu, engine: Engine): string {
  const l = LANGS[engine], menus = reached(all, start), names = new Map<FlowMenu, string>(), tab = engine === 'php' || engine === 'go' ? '\t' : engine === 'js' || engine === 'lse' ? '  ' : '    '
  for (const [i, m] of menus.entries()) {
    const words = plain(m.name).normalize('NFKD').toLowerCase().match(/[a-z][a-z0-9]*/g) ?? [], used = new Set(names.values())
    let name = l.name(words.length ? words : ['menu', ...(i ? [String(i + 1)] : [])])
    for (let n = 2; used.has(name); n++) name = l.name([...(words.length ? words : ['menu']), String(n)])
    names.set(m, name)
  }
  const before = (m: FlowMenu): FlowMenu | undefined => menus.find((x) => x !== m && x.buttons.some((b) => b.to === m.name))
  const use: Use = { cards: false, menu: menus.some((m) => m.kind === 'form'), ask: menus.some((m) => m.kind === 'confirm'), between: false, picture: true, lists: false, values: false }
  const body = menus.filter((m) => m.kind !== 'input').flatMap((m) => {
    const places = placesOf(m.title, m.buttons.length), buttons = places || m.kind === 'confirm' ? m.buttons.filter((b) => !b.kind) : m.buttons, asks = m.kind === 'confirm'
    const loops = new Map(asks ? [] : buttons.filter((b) => b.each).map((b) => [b, new Set(fieldsOf(b, m))])), taken = new Map<string, string>()
    /** A name of its own for everything: a value and a list may be called the same. */
    const called = (kind: 'value' | 'when' | 'list' | 'entry', name: string): string => {
      const key = `${kind} ${name}`, known = taken.get(key)
      if (known) return known
      let mine = safe(name)
      if ([...taken.values()].includes(mine)) mine = `${mine}_${kind}`
      taken.set(key, mine)
      return mine
    }
    const outside = (n: string): string => ((use.values = true), l.put(called('value', n)))
    const action = (b: FlowButton | undefined, value: (n: string) => string): string => {
      const to = b?.to === '<' ? before(m) : b?.to ? menus.find((x) => x.name === b.to) : undefined
      return to ? l.open(names.get(to)!) : !b || b.to === '<' ? l.nothing : l.say(sentence(l, `You chose ${plain(b.text) || 'this'}`, value))
    }
    const lines: string[] = [], known: string[] = []
    // everything that is used is written down first
    const texts = [m.title, m.text, ...(asks ? buttons.slice(0, 2) : buttons).flatMap((b) => [...wordsOf(b), b.picture])], own = new Set([...loops.values()].flatMap((s) => [...s])), values = valuesIn(...texts).filter((v) => !own.has(v) || m.values?.[v] !== undefined)
    for (const v of values) known.push(l.variable(called('value', v), m.values?.[v] ?? v, isNumber(m.values?.[v] ?? v)))
    if (!asks) {
      for (const w of new Set(buttons.flatMap((b) => b.when ?? []))) known.push(l.flag(called('when', w), m.flags?.[w] !== false))
      for (const name of new Set([...loops.keys()].map((b) => b.each!))) {
        use.lists = true
        const fields = new Set([...loops].filter(([b]) => b.each === name).flatMap(([, f]) => [...f])), rows = (m.lists?.[name] ?? []).map((r) => Object.fromEntries([...fields].map((f) => [f, r[f] ?? ''])))
        known.push(...l.list(called('list', name), rows.length ? rows : [Object.fromEntries([...fields].map((f) => [f, '']))]))
      }
    }
    if (known.length) lines.push(l.remark + REMARK, ...known, '')
    if (asks) {
      const [yes, no] = buttons
      lines.push(...l.ask([m.title, m.text, yes?.text ?? '', no?.text ?? ''].map((t) => sentence(l, t, outside)) as [string, string, string, string], [action(yes, outside), action(no, outside)]))
    } else {
      lines.push(l.menu(sentence(l, m.title, outside), sentence(l, m.text, outside), places))
      // empty ones at the end are filled up by the menu itself
      const last = places ? buttons.findLastIndex((b) => b.text || b.picture) + 1 : buttons.length
      let silent = false
      for (const b of buttons.slice(0, last)) {
        const item = b.each ? called('entry', singular(b.each)) : null, fields = loops.get(b), value = (n: string): string => (item && fields!.has(n) ? l.field(item, n) : outside(n)), words = wordsOf(b).map((t) => sentence(l, t, value)), text = b.card && !b.kind && (b.text || b.picture) ? `card(${[...words.slice(0, -1), String(b.card.rarity ?? 0), String(STATES.indexOf(b.card.state ?? 'normal')), words.at(-1)].join(', ')})` : words[0]!
        if (b.card) use.cards = true
        if (b.kind && engine === 'geyser') {
          if (!silent) lines.push(`${l.remark}Geyser cannot send headings, texts and lines between the buttons, so they are left out`)
          silent = true
          continue
        }
        if (b.kind) use.between = true
        let own = [b.kind ? l.between(b.kind, text) : l.button(text, sentence(l, b.picture, value), b.text || b.picture ? action(b, value) : l.nothing, item)]
        if (item) own = l.each(item, called('list', b.each!), own)
        if (b.when) own = l.when(called('when', b.when), own, places && !item ? [l.button(l.text(''), l.text(''), l.nothing, null)] : [])
        lines.push(...own)
      }
      lines.push(l.show)
    }
    return ['', ...(engine === 'python' ? [''] : []), l.begin(names.get(m)!), ...block(lines, tab), ...l.end]
  })
  // forms with fields have a writer of their own. Its imports go to the others
  const imports: string[] = [], rest = menus.filter((m) => m.kind === 'input').flatMap((m) => {
    const name = names.get(m)!, tail = name.replace(/^open_?/i, '')
    const code = formCode(m.title, m.inputs ?? [], engine).trimEnd().replace(/\b(openForm|open_form|OpenForm)\b/g, name).replace(/\banswered\b/g, `answered_${tail}`).replace(/\bfields\b(?=( struct|\)|\{))/g, `fields${tail}`).split('\n')
    const start = code.findIndex((x) => /^(void|export|function|def|type|\/\/ The names)/.test(x))
    imports.push(...code.slice(0, start).filter((x) => /^(import|use|from) .+[^(]$/.test(x)))
    return ['', ...(engine === 'python' ? [''] : []), ...code.slice(start)]
  })
  const head = use.menu || use.ask ? [...l.head(use), ...some(use.cards, '', ...CARD[engine])] : [], at = head.findLastIndex((x) => /^(import|use|from) .+[^(]$/.test(x)), fresh = [...new Set(imports)].filter((x) => !head.includes(x))
  return `${[...head.slice(0, at + 1), ...fresh, ...head.slice(at + 1), ...body, ...rest].join('\n').trimStart()}\n`
}

/** Puts the values into code that has "{votes}" in its texts, and writes them down at the beginning of the first function. */
export function withValues(code: string, values: Record<string, string>, engine: Engine): string {
  const l = LANGS[engine], quote = engine === 'js' || engine === 'lse' ? "'" : '"', used = valuesIn(code).filter((n) => values[n] !== undefined)
  if (!used.length) return code
  let out = code.replace(VALUE, (all, n: string) => (used.includes(n) ? `${quote}${l.plus}${l.put(safe(n))}${l.plus}${quote}` : all))
  // nothing is added to a text that already is one
  out = out.replaceAll(`${l.plus}${quote}${quote}`, '')
  if (engine === 'python' || engine === 'go') out = out.replaceAll(`${quote}${quote}${l.plus}`, '')
  // as the name of an entry a sum needs brackets
  if (engine === 'lse') out = out.replace(/([{,] )('(?:[^'\\]|\\.)*'(?: \+ (?:\w+|'(?:[^'\\]|\\.)*'))+):/g, '$1[$2]:')
  const lines = out.split('\n'), at = lines.findIndex((x) => /^(export |async |function |void |def |func )[^;]*[{:]$/.test(x)) + 1, tab = /^\s*/.exec(lines[at] ?? '')![0]
  lines.splice(at, 0, tab + l.remark + REMARK, ...used.map((n) => tab + l.variable(safe(n), values[n]!, isNumber(values[n]!))))
  out = lines.join('\n')
  return engine === 'go' && out.includes('fmt.') && !out.includes('"fmt"') ? out.replace('import (\n', 'import (\n\t"fmt"\n') : out
}
