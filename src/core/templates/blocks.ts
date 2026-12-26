import type { Json, JsonObject } from '../json.ts'
import type { Skin } from './skins.ts'

/** Small parts that all templates are built from. */
export const place = (at: string, x = 0, y = 0): JsonObject => ({ anchor_from: at, anchor_to: at, ...(x || y ? { offset: [x, y] } : {}) })
/** Calculates with the values of the element itself. */
export const view = (source: string, target: string): JsonObject => ({ binding_type: 'view', source_property_name: source, target_property_name: target })

// ---- the buttons that a server sends ----

export const OF_BUTTONS: JsonObject = { binding_type: 'collection', binding_collection_name: 'form_buttons' }
export const TEXT: JsonObject = { binding_name: '#form_button_text', ...OF_BUTTONS }
/** An element without text belongs to a button the server does not use. */
export const HIDE_EMPTY: JsonObject[] = [TEXT, view("(not (#form_button_text = ''))", '#visible'), view('(#visible)', '#enabled')]

// ---- things that work without the server ----

const PRESS: Json = [
  { from_button_id: 'button.menu_select', to_button_id: 'button.menu_select', mapping_type: 'pressed' },
  { from_button_id: 'button.menu_ok', to_button_id: 'button.menu_ok', mapping_type: 'focused' },
]
/** All eight looks of a toggle. The game shows nothing for one that is missing. */
const LOOKS: JsonObject = {
  checked_control: 'on', checked_hover_control: 'on_over', checked_locked_control: 'on', checked_locked_hover_control: 'on',
  unchecked_control: 'off', unchecked_hover_control: 'off_over', unchecked_locked_control: 'off', unchecked_locked_hover_control: 'off',
}
export const toggle = (name: string, more: JsonObject): JsonObject => ({ type: 'toggle', toggle_name: name, sound_name: 'random.click', button_mappings: PRESS, ...LOOKS, ...more })
/** The same whether it is on or off. */
export const alike = (plain: JsonObject, over: JsonObject): JsonObject[] => [{ on: plain }, { off: plain }, { on_over: over }, { off_over: over }]
/** One of several switches of which one is always on: 0 closes a window and is in it, 1 opens it. */
export const choice = (group: string, index: number, more: JsonObject): JsonObject => toggle(group, { radio_toggle_group: true, toggle_group_forced_index: index, toggle_group_default_selected: 0, ...more })
/**
 * A window over everything that a switch opens. Nothing behind it can be clicked. The back key does what it does without the window,
 * so {@link back} says what that is.
 */
export const overlay = (opener: string, back: string): JsonObject => ({
  type: 'input_panel', modal: true,
  button_mappings: [{ from_button_id: 'button.menu_cancel', to_button_id: back, mapping_type: 'global' }],
  bindings: [{ binding_type: 'view', source_control_name: opener, source_property_name: '#toggle_state', target_property_name: '#visible' }],
})
/** The frame of a window that is not see-through, or what lies behind would shine through. */
export const solid = (window: JsonObject[]): JsonObject[] => window.map((p) => (p.inside ? { inside: { ...(p.inside as JsonObject), alpha: 1 } } : p))
export const cross = (skin: Skin, state: 'default' | 'hover'): JsonObject => ({ type: 'panel', controls: [{ cross: { type: 'image', texture: `textures/ui/close_button_${state}${skin.id === 'sponge' ? '_light' : ''}`, size: [15, 15] } }] })
/** The X of such a window. */
export const closer = (group: string, skin: Skin): JsonObject => choice(group, 0, { size: [21, 21], ...place('top_right', -3, 3), layer: 6, controls: alike(cross(skin, 'default'), cross(skin, 'hover')) })
