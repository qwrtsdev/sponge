import type { Json, JsonObject } from '../json.ts'
import { createBitmap, parseHex } from '../pixel/image.ts'
import { encodePng } from '../pixel/png.ts'
import { qrCode } from '../pixel/qr.ts'
import { ART, brand, type Skin } from './skins.ts'
import { alike, choice, closer, overlay, place, solid } from './blocks.ts'

/**
 * The menu that comes with Esc: a logo, buttons in our look, and a button for the Discord of the server. A pack cannot open a web
 * address, because the game only follows links of its own list. So the button opens a small window with the address and a QR code.
 */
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

export const EXAMPLE = 'discord.gg/your-server'
export function pauseParts(skin: Skin, address = EXAMPLE): Record<string, Json> {
  const face = (picture: string): JsonObject => ({ type: 'image', texture: ART + picture, controls: [
    { bubble: { type: 'image', texture: `${ART}bubble`, size: [14, 12], ...place('left_middle', 6), layer: 1 } },
    { words: label('Join our Discord', { ...place('left_middle', 26), max_size: ['100% - 30px', 10] }) },
  ] })
  return {
    pause_links: { type: 'panel', size: ['100%', '100%'], layer: 30, controls: [
      { links_open: choice('pause_links', 1, { size: [118, 24], ...place('top_left', 6, 6), controls: alike(face('button'), face('button_hover')) }) },
      { links_window: { ...overlay('links_open', 'button.menu_continue'), size: [214, 126], layer: 20,
        controls: [
          ...solid(skin.window({ text: 'Discord' })),
          { links_close: closer('pause_links', skin) },
          { code: { type: 'image', texture: QR, size: [82, 82], ...place('bottom_left', 12, -12), layer: 3 } },
          { address: label(shortAddress(address), { size: [100, 'default'], ...place('top_right', -10, 38), color: [1, 0.85, 0.4] }) },
          { how: label('Scan the code, or type this address in your browser.', { size: [100, 'default'], ...place('top_right', -10, 66), color: skin.id === 'sponge' ? [0.86, 0.85, 0.8] : [1, 1, 1] }) },
        ],
      } },
    ] },
  }
}
