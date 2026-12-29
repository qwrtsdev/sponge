import { tr } from '../../core/i18n.ts'
import type { Pack } from '../../core/pack/pack.ts'
import { lying } from '../../core/templates/chests.ts'
import { markOf } from '../../core/templates/menus.ts'
import { expand, fillIn, type FlowButton, type Known } from '../../core/templates/flow.ts'
import type { Input } from '../../core/templates/servers.ts'
import type { Sample } from '../../core/ui/build.ts'
import type { Library } from '../../core/ui/library.ts'
import { openScreen } from '../../core/ui/screen.ts'

/** What the preview pretends the server has sent. */
export interface Scene extends Known {
  name: string
  kind: 'form' | 'confirm' | 'input' | 'chest' | 'hud' | 'toast' | 'npc' | 'loading' | 'pause' | 'element'
  /** Only for "element": which one, such as "menu.tile". Empty: the one that is selected. */
  element?: string
  title: string
  text: string
  /** Their texts may have values such as {votes}, see {@link Known}. */
  buttons: FlowButton[]
  /** The rows of a form with fields. They stay when another kind is looked at, like the buttons. */
  inputs?: Input[]
  subtitle: string
  actionbar: string
  sidebar: { title: string; lines: string[] }
  /** The last messages, the newest one at the end. */
  chat: string[]
  /** Without a text there is none. {@link fill} goes from 0 to 100. */
  boss: { text: string; fill: number; color: string }
  /** Where it lies in the flow of all menus. */
  spot?: [number, number]
  /** Further "#" names and their values. */
  extra: Record<string, string>
}

const EMPTY: Scene = { name: 'Menu', kind: 'form', title: 'Menu', text: '', buttons: [], subtitle: '', actionbar: '', sidebar: { title: '', lines: [] }, chat: [], boss: { text: '', fill: 60, color: '#ec3500' }, extra: {} }
/** The colors that a boss bar can have. */
export const BOSS_COLORS: readonly (readonly [string, string])[] = [['#ec00b8', tr('Pink')], ['#00b7ec', tr('Blue')], ['#ec3500', tr('Red')], ['#1dec00', tr('Green')], ['#e9ec00', tr('Yellow')], ['#7b00ec', tr('Purple')], ['#ececec', tr('White')]]
export const newScene = (more: Partial<Scene>): Scene => ({ ...EMPTY, ...more })

/** Buttons lead to an example by its name, so no two may have the same. */
export function freeSceneName(others: readonly Scene[], wanted: string): string {
  const used = new Set(others.map((s) => s.name))
  let own = wanted
  for (let n = 2; used.has(own); n++) own = `${wanted} ${n}`
  return own
}

export const DEFAULT_SCENES: Scene[] = [
  newScene({ name: 'Menu', text: 'Pick a game.', buttons: ['§lBed Wars\n§r§712 playing', '§lDuels\n§r§74 playing', '§lLobby\n§r§72 online', '', '', '', '', '', ''].map((text) => ({ text, picture: '' })) }),
  newScene({ name: 'Screen texts', kind: 'hud', title: '§aVICTORY', subtitle: '§7You were the last one standing', actionbar: '§ePress jump twice to fly', sidebar: { title: '§l§eSPONGE', lines: ['§7Lobby 1', '', 'Players: §a12', 'Coins: §6340'] }, chat: ['<Alex> Well played', '§7Sam joined the game'], boss: { text: 'Round 2 of 3', fill: 60, color: '#ec3500' } }),
  newScene({ name: 'One element', kind: 'element', title: 'Title', text: 'Some text', buttons: [{ text: 'Button', picture: '' }] }),
]

/** Which example a press on a button leads to. Null: none. */
export function nextScene(scenes: readonly Scene[], at: number, before: readonly number[], button: number): number | null {
  const to = scenes[at]?.buttons[button]?.to, i = to === '<' ? (before.at(-1) ?? -1) : to ? scenes.findIndex((s) => s.name === to) : -1
  return i < 0 || i === at ? null : i
}

/** Texts in a pack that it looks for in the title of a form. Servers send them to choose a layout. */
export function titleMarks(pack: Pack): string[] {
  const found = new Set<string>()
  for (const p of pack.paths()) {
    const text = /^ui\/.*\.json$/.test(p) ? pack.text(p)! : ''
    if (!/#(modal_)?title_text/.test(text)) continue
    for (const m of text.matchAll(/#(?:modal_)?title_text\s*-\s*'([^']+)'/g)) found.add(m[1]!)
    // … or in a variable that is taken away from the title
    for (const v of text.matchAll(/#(?:modal_)?title_text\s*-\s*(\$[\w]+)/g)) for (const m of text.matchAll(new RegExp(`"\\${v[1]!}(?:\\|default)?"\\s*:\\s*"([^"]+)"`, 'g'))) found.add(m[1]!)
  }
  // a real chest has a name instead of a title
  if (pack.text('ui/chests.json')?.includes(markOf('real_chest'))) found.add(markOf('real_chest'))
  return [...found]
}

/** Whether the game draws this form itself: no design of the pack answers to its title, and the pack does not change all forms. */
export function drawnByGame(pack: Pack, s: Scene): boolean {
  if (!/^(form|input|confirm)$/.test(s.kind)) return false
  const marks = titleMarks(pack)
  return marks.length ? !marks.some((m) => s.title.includes(m)) : !/"\w+(@[\w.]+)?"\s*:\s*\{/.test(`${pack.text('ui/server_form.json') ?? ''}${pack.text('ui/popup_dialog.json') ?? ''}`)
}

export function loadScenes(project: string, pack: Pack, _library: Library): Scene[] {
  try {
    const kept = JSON.parse(localStorage.getItem(`sponge:scenes:${project}`) ?? 'null') as Scene[] | null
    if (Array.isArray(kept) && kept.length) return kept.map((s) => newScene(s.inputs && s.title?.startsWith(markOf('input')) ? { ...s, kind: 'input' } : s))
  } catch {
    // starts with the default ones
  }
  const marks = titleMarks(pack), scenes = structuredClone(DEFAULT_SCENES)
  if (marks.length) scenes[0]!.title = `${marks[0]!}MENU`
  if (!pack.has('ui/server_form.json') && pack.has('ui/hud_screen.json')) scenes.unshift(...scenes.splice(1, 1))
  return scenes
}

/** Whether a server has a part in it. An element alone, the loading screen and the pause menu are only in the pack. */
export const isSent = (kind: Scene['kind']): boolean => !/^(element|loading|pause)$/.test(kind)

const POCKET = { $touch: true, $desktop_screen: false, $pocket_screen: true }
/** Whether anything of a file is in the preview of an example, on a computer or on a phone. */
function shows(scene: Scene, file: string, library: Library, all: readonly Scene[]): boolean {
  return [{}, POCKET].some((vars) => {
    const { sample, root } = sampleOf(scene, vars, all)
    return !!root && openScreen(library, root, { width: 480, height: 270, sample }).all.some((e) => e.chain.some((p) => p.file === file && p.origin === 'pack'))
  })
}
/**
 * The example for a file that is opened: {@link at} if it shows the file, otherwise the first one that does. If none does, one of
 * {@link more} as a new example, or one element alone, which follows the file. Without this somebody would see the form of the game beside a file of their own, and change the former.
 */
export function sceneOfFile(file: string, scenes: readonly Scene[], at: number, library: Library, pack: Pack, more: readonly Scene[] = []): number | Scene | null {
  const mine = [...library.defs.values()].filter((d) => d.parts.some((p) => p.file === file))
  if (!mine.length) return null
  // looking through all examples takes a second. No need if the game has none of it and no other file speaks of it
  const known = mine.some((d) => d.parts.some((p) => p.origin !== 'pack')), names = [...new Set(mine.map((d) => `${d.namespace}.`))]
  const used = known || pack.paths().some((p) => p !== file && /^ui\/.*\.json$/.test(p) && !p.endsWith('/_ui_defs.json') && names.some((n) => pack.text(p)!.includes(n)))
  const found = used ? [at, ...scenes.keys()].find((i) => scenes[i] && shows(scenes[i], file, library, scenes)) : undefined
  if (found !== undefined) return found
  const fresh = used ? more.find((s) => !scenes.some((x) => x.kind === s.kind) && shows(s, file, library, scenes)) : undefined
  if (fresh) return structuredClone(fresh)
  const alone = scenes.findIndex((s) => s.kind === 'element' && !s.element)
  return alone < 0 ? ALONE() : alone
}
/** One element of the file that is open, without a screen around it. */
export const ALONE = (): Scene => structuredClone(DEFAULT_SCENES[2]!)

function rowOf({ kind, text, value = '', options = [] }: Input): Record<string, string | number | boolean> {
  const [from, to] = kind === 'slider' ? options.map(Number) : [0, options.length - 1], at = kind === 'slider' ? Number(value) : options.indexOf(value), line = `${text}: ${value}`
  return { '#control': kind, '#custom_text': text, '#custom_toggle_state': value === 'true', '#custom_slider_text': line, '#custom_slider_step_text': line, '#custom_slider_value': (at - from!) / (to! - from! || 1) || 0, '#dropdown_option_text': value, '#custom_placeholder_text': value }
}

/** An example as a player sees it: with its values, without hidden buttons, and with one button for every entry of a list. */
export function played(s: Scene): Scene {
  const put = (t: string): string => fillIn(t, s.values ?? {})
  return { ...s, title: put(s.title), text: put(s.text), subtitle: put(s.subtitle), actionbar: put(s.actionbar), sidebar: { title: put(s.sidebar.title), lines: s.sidebar.lines.map(put) }, chat: s.chat.map(put), boss: { ...s.boss, text: put(s.boss.text) }, buttons: expand(s).map((x) => x.button), ...(s.inputs ? { inputs: s.inputs.map((r) => ({ ...r, text: put(r.text) })) } : {}) }
}

const EMPTY_SLOT = { '#item_renderer_data': '', '#inventory_stack_count': '', '#hover_text': '' }

/** The two answers of a question. Headings are only for menus. */
export const answersOf = (s: Scene): [string, string] => {
  const [a, b] = s.buttons.filter((x) => !x.kind)
  return [a?.text ?? '', b?.text ?? '']
}
const TWO_BUTTONS = Object.fromEntries(['three_buttons', 'two_buttons_checkbox', 'destructive_three_buttons', 'two_buttons', 'destructive_two_buttons', 'single_button', 'single_button_checkbox', 'no_buttons'].map((n) => [`$${n}_visible`, n === 'two_buttons']))

/** {@link others} are the examples whose titles were sent before, for pieces on the screen that keep a value. */
export function sampleOf(raw: Scene, vars: Sample['vars'], others: readonly Scene[] = []): { sample: Sample; root: string } {
  const s = played(raw)
  const texts = { '#title_text': s.title, '#form_text': s.text, '#hud_title_text_string': s.title, '#hud_subtitle_text_string': s.subtitle, '#objective_sidebar_name': s.sidebar.title, '#scoreboard_sidebar_size': s.sidebar.lines.length, '#hud_visible': true, '#editor_chat_visible': true, '#toast_title': s.title, '#toast_subtitle': s.text, '#toast_subtitle_visible': true, '#boss_grid_dimension': '1,1', '#hud_alpha': 1, '#submit_text': 'Submit', '#objective_sidebar_name_visible': true, '#scoreboard_visible': true, '#hotbar_visible': true, '#show_survival_ui': true, '#hotbar_elements_visible': true, '#scoreboard_sidebar_visible': true, '#hotbar_with_xp_bar': true, '#hotbar_grid_dimensions': '9,1', '#hotbar_grid_resolution': '9,1', '#exp_progress': 0.4, '#actionbar_visible': true }
  const lines = s.sidebar.lines.map((l, i) => ({ '#player_name_sidebar': l, '#player_score_sidebar': String(s.sidebar.lines.length - i) }))
  const chest = s.kind === 'chest', things = chest ? lying(s.buttons) : [], pocket = vars?.['$pocket_screen'] === true, asks = s.kind === 'confirm', [left, right] = answersOf(s)
  const sample: Sample = {
    // hearts and hunger are in the corners on phones, and above the hotbar elsewhere
    values: { ...texts, '#dialogtext': s.text, '#student_view_visible': true, '#progress_text': s.text, '#loading_bar_visible': true, '#loading_bar_percentage': 0.35, '#cancel_visible': false, '#cancel_button_text': 'Cancel', '#objective_background_opacity': 0.4, '#scoreboard_objective_background_opacity': 0.4, '#hud_visible_centered': !pocket, '#hud_visible_centered_gui_elements': !pocket, '#hud_visible_not_centered': pocket, '#boss_hud_touch_padding': pocket, ...(asks ? { '#modal_title_text': s.title, '#modal_label_text': s.text, '#modal_left_button_text': left, '#modal_rightcancel_button_text': right, '#close_button_visible': false } : {}), '#submit_text': tr('Send'), '#submit_button_visible': true, '#custom_form_length': s.inputs?.length ?? 0, ...Object.fromEntries(Object.entries(s.extra).map(([k, v]) => [k, v === 'true' ? true : v === 'false' ? false : /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v])) },
    collections: {
      form_buttons: s.buttons.map((b) => ({ '#form_button_text': b.text, '#form_button_texture': b.picture, '#form_button_texture_file_system': 'InUserPackage', '#control': b.kind ?? 'button' })),
      custom_form: (s.inputs ?? []).map(rowOf),
      scoreboard_players: lines,
      scoreboard_scores: lines,
      boss_bars: s.boss.text ? [{ '#bossName': s.boss.text, '#progress_percentage': 1 - s.boss.fill / 100, '#bar_color': s.boss.color, '#bar_visible': true }] : [],
      hotbar_items: Array.from({ length: 9 }, (_, i) => (chest ? EMPTY_SLOT : { '#slot_selected': i === 0 })),
      ...(s.kind === 'npc' ? { student_buttons_collection: s.buttons.slice(0, 6).map((b) => ({ '#student_button_text': b.text, '#student_button_visible': b.text !== '' })) } : {}),
      ...(chest ? { inventory_items: Array.from({ length: 27 }, () => EMPTY_SLOT), container_items: Array.from({ length: 27 }, (_, i) => { const x = things.find((t) => t.slot === i); return x ? { '#item_renderer_data': x.item, '#inventory_stack_count': x.count > 1 ? String(x.count) : '', '#hover_text': x.name } : EMPTY_SLOT }) } : {}),
    },
    factories: {
      server_form_factory: [{ control: s.kind === 'input' ? 'custom_form' : 'long_form' }],
      hud_title_text_factory: s.title ? [{ control: 'hud_title_text', vars: { $title_text: s.title, $subtitle_text: s.subtitle, $title_fade_in_time: 0, $title_stay_time: 9, $title_fade_out_time: 0, $title_alpha: 0, $title_shadow: true, $subtitle_initially_visible: true } }] : [],
      chat_item_factory: s.chat.map((t) => ({ control: 'chat_item', values: { '#text': t, '#chat_text': t }, vars: { $chat_font_type: 'default', $chat_font_scale_factor: 1, $chat_line_spacing: 0, $chat_background_opacity: 0.5, $chat_item_lifetime: 9 } })),
      // the game decides about its size
      toast_factory: [{ control: 'popup', vars: { $popup_size: [160, 32], $popup_distance_from: [0, 0], $popup_distance_to: [0, 32], $transition_time: 0.3 } }],
      hud_actionbar_text_factory: s.actionbar ? [{ control: 'hud_actionbar_text', vars: { $actionbar_text: s.actionbar, $actionbar_text_background_alpha: 0.6 } }] : [],
    },
    ...(vars || asks || chest ? { vars: { ...vars, ...(asks ? TWO_BUTTONS : {}), ...(chest ? { $container_title: s.title, $localize_title: false } : {}) } } : {}),
    hideUnknown: chest || s.kind === 'npc' || s.kind === 'loading' || s.kind === 'pause' || s.kind === 'hud' || s.kind === 'toast' || s.kind === 'element',
    kept: [s, ...others.map(played)].filter((x) => x.kind === 'hud').map((x) => x.title),
  }
  return { sample, root: s.kind === 'npc' ? 'pieces.npc' : s.kind === 'loading' ? 'pieces.loading' : s.kind === 'pause' ? 'pause.pause_screen_content' : chest ? (pocket ? 'pocket_containers.small_chest_panel' : 'chest.small_chest_panel') : asks ? 'popup_dialog.modal_dialog_popup' : s.kind === 'form' || s.kind === 'input' ? 'server_form.main_screen_content' : s.kind === 'hud' ? 'hud.root_panel' : s.kind === 'toast' ? 'toast_screen.toast_screen_content' : (s.element ?? '') }
}
