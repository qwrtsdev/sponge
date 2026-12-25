import type { MenuFacts, PromptInput } from '../core/assistant/prompt.ts'
import { formName, formsOf, isFormFile, writeForm } from '../core/forms/form.ts'
import { stringify, type Json, type JsonObject } from '../core/json.ts'
import type { Pack } from '../core/pack/pack.ts'
import { placesOf } from '../core/templates/menus.ts'
import type { El } from '../core/ui/build.ts'
import type { Finding } from '../core/ui/check.ts'
import { isObject, type Library } from '../core/ui/library.ts'
import { openScreen } from '../core/ui/screen.ts'
import { sampleOf, type Scene } from './scenes.ts'

/** The first three are the names of the game's protocol, which every server software builds on. */
const TYPES: Record<Scene['kind'], string> = {
  form: 'Form with buttons (type `form`)', confirm: 'Question with two buttons (type `modal`)', input: 'Form with fields (type `custom_form`), answers come in the order of the rows', chest: 'Real chest whose name is the title', hud: 'Texts while playing', toast: 'Notification (toast)',
  npc: 'Dialog of an NPC', loading: 'Loading screen', element: 'One element',
}

function menuFacts(s: Scene): MenuFacts {
  const more: string[] = []
  let n = 0
  const buttons = s.buttons.map((b) => ({ number: b.kind ? null : s.kind === 'confirm' ? ['first', 'second'][n++]! : n++, text: b.kind ? `(${b.kind}) ${b.text}` : b.text, picture: b.picture, opens: b.to === '<' ? 'the menu before' : b.to ? `"${b.to}"` : '' }))
  // empty places at the end say nothing. How many there are is told beside the title
  while (buttons.length && !buttons.at(-1)!.text && !buttons.at(-1)!.picture) buttons.pop()
  s.inputs?.forEach((r, i) => more.push(`${i}: ${r.kind} "${r.text}"${r.options?.length ? `, ${r.options.join(' / ')}` : ''}${r.value ? `, at first ${r.value}` : ''}`))
  if (s.kind === 'hud') {
    if (s.subtitle) more.push(`Subtitle: ${s.subtitle}`)
    if (s.actionbar) more.push(`Line above the hotbar: ${s.actionbar}`)
    if (s.sidebar.title) more.push(`Scoreboard: ${s.sidebar.title}: ${s.sidebar.lines.join(' / ')}`)
    if (s.boss.text) more.push(`Boss bar: ${s.boss.text}, ${s.boss.fill} percent`)
    if (s.chat.length) more.push(`Chat: ${s.chat.join(' / ')}`)
  }
  for (const [name, value] of Object.entries(s.values ?? {})) if (JSON.stringify(s).includes(`{${name}}`)) more.push(`{${name}} is filled in by the server, for example "${String(value)}"`)
  return { name: s.name, type: TYPES[s.kind], title: s.title, text: s.kind === 'input' ? '' : s.text, places: s.kind === 'form' ? placesOf(s.title, s.buttons.length) : 0, buttons: s.kind === 'input' ? [] : buttons, more }
}

/** The outermost entries of the pack that the menu of an example is made of, on computers and on phones. */
export function entriesOf(pack: Pack, library: Library, scene: Scene): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>(), add = (file: string, key: unknown): void => { if (typeof key === 'string' && pack.has(file) && key in (pack.json(file) as JsonObject)) out.set(file, (out.get(file) ?? new Set()).add(key)) }
  // the other menus of a pack are there as well, only hidden
  const elsewhere = (el: El): boolean => { for (let a: El | null = el; a; a = a.parent) if (!a.visible && a.chain.some((c) => c.body.$mark !== undefined)) return true; return false }
  for (const phone of [false, true]) {
    const { sample, root } = sampleOf(scene, { $desktop_screen: !phone, $pocket_screen: phone, $touch: phone })
    for (const el of openScreen(library, root, { width: 480, height: 270, sample }).all) {
      if (elsewhere(el)) continue
      if (el.where) add(el.where.file, el.where.path[0])
      for (const c of el.chain) add(c.file, c.path[0])
    }
  }
  // movements are only named in texts such as "@menus.fade_in"
  const todo = [...out].flatMap(([f, keys]) => [...keys].map((k) => [f, k] as const))
  for (const [file, key] of todo) for (const [, ns, name] of JSON.stringify((pack.json(file) as JsonObject)[key] ?? null).matchAll(/"@(\w+)\.([\w.]+)"/g)) {
    const at = pack.paths().find((p) => /^ui\/.*\.json$/.test(p) && (pack.json(p) as JsonObject | undefined)?.namespace === ns), k = at && Object.keys(pack.json(at) as JsonObject).find((x) => x.split('@')[0] === name)
    if (at && k && !out.get(at)?.has(k)) add(at, k), todo.push([at, k])
  }
  return out
}

type Both = [string, string]
const VANILLA: Record<string, Both> = {
  server_form: ['puts the menus in place of the normal form', 'ใส่เมนูแทนฟอร์มปกติของเกม'], popup_dialog: ['puts a menu in place of the normal question with two buttons', 'ใส่เมนูแทนคำถามสองปุ่มของเกม'],
  chest_screen: ['puts a window over real chests', 'ใส่หน้าต่างแทนหน้าจอกล่องจริง'], pocket_containers: ['puts a window over real chests on phones', 'ใส่หน้าต่างแทนหน้าจอกล่องจริงบนมือถือ'], hud_screen: ['texts while playing', 'ข้อความระหว่างเล่น'], scoreboards: ['the scoreboard', 'สกอร์บอร์ด'],
  toast_screen: ['notifications', 'การแจ้งเตือน'], npc_interact_screen: ['the dialog of an NPC', 'บทสนทนา NPC'], progress_screen: ['the loading screen', 'หน้าจอโหลด'],
}
const FOLDERS: [RegExp, string, Both][] = [
  [/^manifest\.json$/, 'manifest.json', ['name, id and version of the pack', 'ชื่อ id และเวอร์ชันของแพ็ก']], [/^ui\/_ui_defs\.json$/, 'ui/_ui_defs.json', ['list of all own files in `ui/`, or the game does not read them', 'รายการไฟล์ของแพ็กใน `ui/` ถ้าไม่อยู่ในนี้เกมจะไม่อ่าน']],
  [/^forms\//, 'forms/', ['plans of the data-driven forms, which my editor turns into code. The game does not read them', 'แบบร่างของฟอร์ม data-driven ซึ่งโปรแกรมแก้ไขแปลงเป็นโค้ด เกมไม่อ่านไฟล์นี้']], [/^textures\//, 'textures/', ['pictures', 'รูป']], [/^font\//, 'font/', ['own characters that can stand in texts', 'ตัวอักษรที่สร้างเองสำหรับใส่ในข้อความ']],
  [/^sounds\//, 'sounds/', ['sounds', 'เสียง']], [/^texts\//, 'texts/', ['translations', 'คำแปล']], [/^particles\//, 'particles/', ['effects', 'เอฟเฟกต์']],
]
/** What a file is for, in a few words. */
function aboutOf(pack: Pack, path: string): Both {
  const known = VANILLA[/^ui\/(\w+)\.json$/.exec(path)?.[1] ?? '']
  if (known) return known
  const own = pack.json(path), names = isObject(own ?? undefined) ? Object.keys(own as JsonObject).filter((k) => k !== 'namespace').map((k) => k.split('@')[0]!) : [], some = names.slice(0, 12).join(', '), more = names.length - 12
  return [`look of the menus, with the elements ${some}${more > 0 ? ` and ${more} more` : ''}`, `หน้าตาของเมนู มี element ${some}${more > 0 ? ` และอีก ${more}` : ''}`]
}

/** What a prompt tells about the pack: everything, or only the menu or form that is open. */
export function factsOf(pack: Pack, library: Library, scenes: readonly Scene[], open: { scenes: Scene[]; form: string | null } | null, code: { findings: readonly Finding[] } | null): Omit<PromptInput, 'request' | 'pack' | 'language'> {
  const shown = (open ? open.scenes : scenes).filter((s) => s.kind !== 'element' && s.kind !== 'loading'), forms = formsOf(pack).filter((f) => !open || f.name === open.form).map(({ name, form }) => ({ name, form, text: writeForm({ ...form, spot: undefined }) }))
  const ui = pack.paths().filter((p) => /^ui\/.*\.json$/.test(p) && p !== 'ui/_ui_defs.json' && isObject(pack.json(p) ?? undefined))
  return {
    menus: shown.map(menuFacts), forms,
    files: [...FOLDERS.slice(0, 1), ...ui.map((path) => [null, path, aboutOf(pack, path)] as const), ...FOLDERS.slice(1)].filter(([is]) => !is || pack.paths().some((p) => is.test(p))).map(([, path, about]) => ({ path, about })),
    pictures: pack.paths().filter((p) => /^textures\/.*\.(png|tga)$/.test(p) && (code || !p.startsWith('textures/ui/menus/'))).map((p) => p.replace(/\.\w+$/, '')).slice(0, 250),
    code: code && codeFacts(pack, library, scenes, open, ui, code.findings),
  }
}

function codeFacts(pack: Pack, library: Library, scenes: readonly Scene[], open: { scenes: Scene[]; form: string | null } | null, ui: string[], findings: readonly Finding[]): NonNullable<PromptInput['code']> {
  const used = new Map<string, Set<string>>()
  if (open) for (const s of open.scenes) for (const [f, keys] of entriesOf(pack, library, s)) used.set(f, new Set([...(used.get(f) ?? []), ...keys]))
  const files = ui.flatMap((path) => {
    if (!open) return [{ path, text: pack.text(path)!, left: [] }]
    const all = pack.json(path) as JsonObject, keys = used.get(path)
    // how the menus come into the screens of the game is of no interest for one of them
    if (!keys?.size || (VANILLA[path.slice(3, -5)] && open.scenes.every((s) => ['form', 'confirm', 'input'].includes(s.kind)))) return []
    return [{ path, text: stringify(Object.fromEntries(Object.entries(all).filter(([k]) => k === 'namespace' || keys.has(k))) as Json), left: Object.keys(all).filter((k) => k !== 'namespace' && !keys.has(k)) }]
  })
  // what the menus that are not shown are made of
  const others = new Set<string>()
  if (open) for (const s of scenes) if (!open.scenes.some((o) => o.name === s.name) && s.kind !== 'element') for (const keys of entriesOf(pack, library, s).values()) for (const k of keys) others.add(k)
  const spaces = new Set(ui.map((p) => String((pack.json(p) as JsonObject).namespace ?? ''))), game = new Set<string>()
  for (const f of files) for (const [, ns, name] of f.text.matchAll(/@([a-z_]\w*)\.(\w+)"/gi)) if (!spaces.has(ns!)) game.add(`${ns}.${name}`)
  const seen = (f: Finding): boolean => !open || (isFormFile(f.file) ? formName(f.file) === open.form : used.has(f.file) && (!f.path.length || used.get(f.file)!.has(String(f.path[0]))))
  return {
    files, game: [...game].sort(),
    shared: files.flatMap((f) => [...(used.get(f.path) ?? [])]).filter((k) => others.has(k) && !/_root$|\//.test(k)).map((k) => k.split('@')[0]!),
    mistakes: findings.filter((f) => f.level !== 'info' && seen(f)).slice(0, 40).map((f) => `${f.file}${f.path.length ? `, ${f.path.join(' / ')}` : ''}: ${f.message}${f.hint ? `. ${f.hint}` : ''}`),
  }
}
