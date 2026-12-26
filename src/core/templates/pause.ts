import type { Json, JsonObject } from '../json.ts'
import { createBitmap, parseHex } from '../pixel/image.ts'
import { encodePng } from '../pixel/png.ts'
import { qrCode } from '../pixel/qr.ts'
import { ART, brand, type Skin } from './skins.ts'

/**
 * The menu that comes with Esc: a logo, buttons in our look, and a button for the Discord of the server. A pack cannot open a web
 * address, because the game only follows links of its own list. So the button opens a small window with the address and a QR code.
 */
const place = (at: string, x = 0, y = 0): JsonObject => ({ anchor_from: at, anchor_to: at, ...(x || y ? { offset: [x, y] } : {}) })
const label = (text: string, more: JsonObject = {}): JsonObject => ({ type: 'label', text, color: [1, 1, 1], shadow: true, localize: false, layer: 3, ...more })
const QR = `${ART}qr`

/** Without "https://", which nobody needs to type. */
export const shortAddress = (address: string): string => address.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '')
export const canBeQr = (address: string): boolean => shortAddress(address) !== '' && qrCode(`https://${shortAddress(address)}`) !== null

/** The code as a picture, with the white border that readers need. */
export function qrFile(address: string): [string, Uint8Array] {
  const rows = qrCode(`https://${shortAddress(address)}`)!, size = rows.length + 8, b = createBitmap(size, size)
  b.px.fill(parseHex('ffffff')!)
  rows.forEach((r, y) => r.forEach((on, x) => { if (on) b.px[(y + 4) * size + x + 4] = parseHex('000000')! }))
  return [`${QR}.png`, encodePng(b)]
}

export const pauseChanges = (skin: Skin): Record<string, JsonObject> => {
  const art = (name: string): string => ART + name, whole: JsonObject = { $border_visible: false, $button_image_size: ['100%', '100%'] }
  return {
    // only these buttons, because the usual ones are also those of many other screens
    ...(skin.id === 'sponge' ? { pause_button_template: { $default_button_texture: art('button'), $hover_button_texture: art('button_hover'), $pressed_button_texture: art('button_pressed'), $default_text_color: [1, 1, 1], $hover_text_color: [1, 1, 1], $pressed_text_color: [1, 1, 1], ...whole } } : {}),
    store_button: { $default_button_texture: art('bar'), $hover_button_texture: art('button_hover'), $pressed_button_texture: art('button_pressed'), $default_text_color: [1, 1, 1], $hover_text_color: [1, 1, 1], $pressed_text_color: [1, 1, 1], ...whole },
    'menu_background/button_panel/title_image': { size: ['100%', 48] },
    'menu_background/button_panel/title_image/image': { ...brand(skin, [200, 44], 44), ...place('center') },
    pause_screen_content: { modifications: [{ array_name: 'controls', operation: 'insert_back', value: [{ 'server_links@pieces.pause_links': {} }] }] },
  }
}

export function pauseParts(skin: Skin, address: string): Record<string, Json> {
  const PRESS: Json = [{ from_button_id: 'button.menu_select', to_button_id: 'button.menu_select', mapping_type: 'pressed' }, { from_button_id: 'button.menu_ok', to_button_id: 'button.menu_ok', mapping_type: 'focused' }]
  // two switches of which one is always on: one opens the window, the other in the window closes it
  const choice = (index: number, more: JsonObject): JsonObject => ({
    type: 'toggle', toggle_name: 'pause_links', radio_toggle_group: true, toggle_group_forced_index: index, toggle_group_default_selected: 0, sound_name: 'random.click', button_mappings: PRESS,
    checked_control: 'on', checked_hover_control: 'on_over', checked_locked_control: 'on', checked_locked_hover_control: 'on', unchecked_control: 'off', unchecked_hover_control: 'off_over', unchecked_locked_control: 'off', unchecked_locked_hover_control: 'off', ...more,
  })
  const four = (plain: JsonObject, over: JsonObject): JsonObject[] => [{ on: plain }, { off: plain }, { on_over: over }, { off_over: over }]
  const face = (picture: string): JsonObject => ({ type: 'image', texture: ART + picture, controls: [
    { bubble: { type: 'image', texture: `${ART}bubble`, size: [14, 12], ...place('left_middle', 6), layer: 1 } },
    { words: label('Join our Discord', { ...place('left_middle', 26), max_size: ['100% - 30px', 10] }) },
  ] })
  const cross = (name: string): JsonObject => ({ type: 'image', texture: `textures/ui/close_button_${name}${skin.id === 'sponge' ? '_light' : ''}`, size: [15, 15] })
  return {
    pause_links: { type: 'panel', size: ['100%', '100%'], layer: 30, controls: [
      { links_open: choice(1, { size: [118, 24], ...place('top_left', 6, 6), controls: four(face('button'), face('button_hover')) }) },
      { links_window: {
        type: 'input_panel', modal: true, size: [214, 126], layer: 20,
        button_mappings: [{ from_button_id: 'button.menu_cancel', to_button_id: 'button.menu_continue', mapping_type: 'global' }],
        bindings: [{ binding_type: 'view', source_control_name: 'links_open', source_property_name: '#toggle_state', target_property_name: '#visible' }],
        controls: [
          ...skin.window({ text: 'Discord' }).map((p): JsonObject => (p.inside ? { inside: { ...(p.inside as JsonObject), alpha: 1 } } : p)),
          { links_close: choice(0, { size: [21, 21], ...place('top_right', -3, 3), layer: 6, controls: four(cross('default'), cross('hover')) }) },
          { code: { type: 'image', texture: QR, size: [82, 82], ...place('bottom_left', 12, -12), layer: 3 } },
          { address: label(shortAddress(address), { size: [100, 'default'], ...place('top_right', -10, 38), color: [1, 0.85, 0.4] }) },
          { how: label('Scan the code, or type this address in your browser.', { size: [100, 'default'], ...place('top_right', -10, 66), color: skin.id === 'sponge' ? [0.86, 0.85, 0.8] : [1, 1, 1] }) },
        ],
      } },
    ] },
  }
}
