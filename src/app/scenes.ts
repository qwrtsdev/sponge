import { tr } from '../core/i18n.ts'
import type { Pack } from '../core/pack/pack.ts'
import type { Sample } from '../core/ui/build.ts'
import type { Library } from '../core/ui/library.ts'

/** A row of a form with fields. The value is the state of a switch ("true"), a number, the option that is chosen or the example text of a field. A slider has its two ends as options. */
export interface Input {
  kind: 'label' | 'header' | 'divider' | 'toggle' | 'slider' | 'step_slider' | 'dropdown' | 'input'
  text: string
  value?: string
  options?: string[]
}

/** What the preview pretends the server has sent. */
export interface Scene {
  name: string
  kind: 'form' | 'hud' | 'element'
  /** Only for "element": which one, such as "menu.tile". Empty: the one that is selected. */
  element?: string
  title: string
  text: string
  /** {@link to} is the name of the example that a press opens in "Try it", or "<" for the one before. */
  buttons: { text: string; picture: string; to?: string }[]
  /** With this it is a form with fields, and the buttons do not count. */
  inputs?: Input[]
  subtitle: string
  actionbar: string
  sidebar: { title: string; lines: string[] }
  /** Further "#" names and their values. */
  extra: Record<string, string>
}

const EMPTY: Scene = { name: tr('Menu'), kind: 'form', title: tr('Menu'), text: '', buttons: [], subtitle: '', actionbar: '', sidebar: { title: '', lines: [] }, extra: {} }
export const newScene = (more: Partial<Scene>): Scene => ({ ...EMPTY, ...more })

export const DEFAULT_SCENES: Scene[] = [
  newScene({ name: tr('Menu'), text: 'Pick a game.', buttons: ['§lBed Wars\n§r§712 playing', '§lDuels\n§r§74 playing', '§lLobby\n§r§72 online', '', '', '', '', '', ''].map((text) => ({ text, picture: '' })) }),
  newScene({ name: tr('Screen texts'), kind: 'hud', title: '§aVICTORY', subtitle: '§7You were the last one standing', actionbar: '§ePress jump twice to fly', sidebar: { title: '§l§eSPONGE', lines: ['§7Lobby 1', '', 'Players: §a12', 'Coins: §6340'] } }),
  newScene({ name: tr('One element'), kind: 'element', title: tr('Title'), text: 'Some text', buttons: [{ text: tr('Button'), picture: '' }] }),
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
    if (!text.includes('#title_text')) continue
    for (const m of text.matchAll(/#title_text\s*-\s*'([^']+)'/g)) found.add(m[1]!)
    // … or in a variable that is taken away from the title
    for (const v of text.matchAll(/#title_text\s*-\s*(\$[\w]+)/g)) for (const m of text.matchAll(new RegExp(`"\\${v[1]!}(?:\\|default)?"\\s*:\\s*"([^"]+)"`, 'g'))) found.add(m[1]!)
  }
  return [...found]
}

export function loadScenes(project: string, pack: Pack, _library: Library): Scene[] {
  try {
    const kept = JSON.parse(localStorage.getItem(`sponge:scenes:${project}`) ?? 'null') as Scene[] | null
    if (Array.isArray(kept) && kept.length) return kept.map((s) => newScene(s))
  } catch {
    // starts with the default ones
  }
  const marks = titleMarks(pack), scenes = structuredClone(DEFAULT_SCENES)
  if (marks.length) scenes[0]!.title = `${marks[0]!}MENU`
  if (!pack.has('ui/server_form.json') && pack.has('ui/hud_screen.json')) scenes.unshift(...scenes.splice(1, 1))
  return scenes
}

function rowOf({ kind, text, value = '', options = [] }: Input): Record<string, string | number | boolean> {
  const [from, to] = kind === 'slider' ? options.map(Number) : [0, options.length - 1], at = kind === 'slider' ? Number(value) : options.indexOf(value), line = `${text}: ${value}`
  return { '#control': kind, '#custom_text': text, '#custom_toggle_state': value === 'true', '#custom_slider_text': line, '#custom_slider_step_text': line, '#custom_slider_value': (at - from!) / (to! - from! || 1) || 0, '#dropdown_option_text': value, '#custom_placeholder_text': value }
}

/** {@link others} are the examples whose titles were sent before, for pieces on the screen that keep a value. */
export function sampleOf(s: Scene, vars: Sample['vars'], others: readonly Scene[] = []): { sample: Sample; root: string } {
  const texts = { '#title_text': s.title, '#form_text': s.text, '#hud_title_text_string': s.title, '#hud_subtitle_text_string': s.subtitle, '#objective_sidebar_name': s.sidebar.title, '#scoreboard_sidebar_size': s.sidebar.lines.length, '#hud_visible': true, '#hud_visible_centered': true, '#hud_visible_not_centered': true, '#hud_alpha': 1, '#submit_text': 'Submit', '#objective_sidebar_name_visible': true, '#scoreboard_visible': true, '#hotbar_visible': true, '#show_survival_ui': true, '#hotbar_elements_visible': true, '#scoreboard_sidebar_visible': true, '#hud_visible_centered_gui_elements': true, '#hotbar_with_xp_bar': true, '#hotbar_grid_dimensions': '9,1', '#hotbar_grid_resolution': '9,1', '#exp_progress': 0.4, '#actionbar_visible': true }
  const lines = s.sidebar.lines.map((l, i) => ({ '#player_name_sidebar': l, '#player_score_sidebar': String(s.sidebar.lines.length - i) }))
  const sample: Sample = {
    values: { ...texts, '#submit_text': tr('Send'), '#submit_button_visible': true, '#custom_form_length': s.inputs?.length ?? 0, ...Object.fromEntries(Object.entries(s.extra).map(([k, v]) => [k, v === 'true' ? true : v === 'false' ? false : /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v])) },
    collections: {
      form_buttons: s.buttons.map((b) => ({ '#form_button_text': b.text, '#form_button_texture': b.picture, '#form_button_texture_file_system': 'InUserPackage', '#control': 'button' })),
      custom_form: (s.inputs ?? []).map(rowOf),
      scoreboard_players: lines,
      scoreboard_scores: lines,
      hotbar_items: Array.from({ length: 9 }, () => ({})),
    },
    factories: {
      server_form_factory: [{ control: s.inputs ? 'custom_form' : 'long_form' }],
      hud_title_text_factory: s.title ? [{ control: 'hud_title_text', vars: { $title_text: s.title, $subtitle_text: s.subtitle, $title_fade_in_time: 0, $title_stay_time: 9, $title_fade_out_time: 0, $title_alpha: 1, $title_shadow: true, $subtitle_initially_visible: true } }] : [],
      hud_actionbar_text_factory: s.actionbar ? [{ control: 'hud_actionbar_text', vars: { $actionbar_text: s.actionbar, $actionbar_text_background_alpha: 0.6 } }] : [],
    },
    ...(vars ? { vars } : {}),
    hideUnknown: s.kind !== 'form',
    kept: [s, ...others].filter((x) => x.kind === 'hud').map((x) => x.title),
  }
  return { sample, root: s.kind === 'form' ? 'server_form.main_screen_content' : s.kind === 'hud' ? 'hud.root_panel' : (s.element ?? '') }
}
