import type { Json, JsonObject } from '../json.ts'
import { js, q, serverCode, type Engine } from './servers.ts'
import type { Skin } from './skins.ts'

const NS = 'pieces', LIST = 'student_buttons_collection'
const place = (at: string, x = 0, y = 0): JsonObject => ({ anchor_from: at, anchor_to: at, ...(x || y ? { offset: [x, y] } : {}) })
const told = (name: string): JsonObject => ({ text: name, bindings: [{ binding_name: name }] })
const text = (skin: Skin, more: JsonObject): JsonObject => ({ type: 'label', color: [1, 1, 1], ...skin.onWindow, layer: 5, ...more })

/**
 * The dialog of an NPC in our look: a figure, what it says, and up to six buttons. The names behind "#" and the buttons are those of the
 * game's own screen, "student" because it comes from the version for schools.
 */
export const npcParts = (skin: Skin): Record<string, Json> => ({
  npc: { type: 'panel', size: [280, 196], $grouped: true, controls: [
    ...skin.window(told('#title_text')),
    Object.fromEntries(Object.entries(skin.close).map(([k, v]) => [k, { ...(v as JsonObject), $close_button_to_button_id: 'button.exit_student' }])),
    { figure: skin.box({ size: [70, 78], ...place('top_left', 10, 28), layer: 3, controls: [{ window: { type: 'panel', size: ['100% - 2px', '100% - 2px'], clips_children: true, controls: [
      // half as high again, so that head and shoulders fill the window
      { model: { type: 'custom', renderer: 'actor_portrait_renderer', layer: 5, size: ['100%', '150%'], ...place('top_middle'), enable_scissor_test: true, bindings: [{ binding_name: '#student_model_update' }] } },
    ] } }] }) },
    { words: skin.box({ size: ['100% - 96px', 78], ...place('top_right', -10, 28), layer: 3, controls: [{ text: text(skin, { ...told('#dialogtext'), size: ['100% - 12px', '100% - 10px'], ...place('top_left', 6, 5) }) }] }) },
    { answers: { type: 'panel', size: ['100% - 20px', 74], ...place('bottom_middle', 0, -10), layer: 3, collection_name: LIST, controls: [0, 1, 2, 3, 4, 5].map((i) => ({ [`answer${i}@${NS}.npc_answer`]: { collection_index: i, ...place(i % 2 ? 'top_right' : 'top_left', 0, Math.floor(i / 2) * 25) } })) } },
  ] },
  npc_answer: { type: 'panel', size: ['50% - 2px', 24], bindings: [{ binding_name: '#student_button_visible', binding_name_override: '#visible', binding_type: 'collection', binding_collection_name: LIST }], controls: [{ 'press@common.button': {
    size: ['100%', '100%'], $pressed_button_name: 'button.student_button', bindings: [{ binding_type: 'collection_details', binding_collection_name: LIST, binding_collection_prefix: 'student_buttons' }],
    controls: skin.press((ink) => ({ face: { type: 'label', text: '#student_button_text', color: ink, ...skin.onButton, layer: 1, max_size: ['100% - 8px', 10], bindings: [{ binding_name: '#student_button_text', binding_type: 'collection', binding_collection_name: LIST }] } })),
  } }] },
})

/** What players see while a world or another dimension loads: a logo, two texts and a bar. */
export const loadingParts = (skin: Skin): Record<string, Json> => ({
  loading: { type: 'panel', size: ['100%', '100%'], $grouped: true, controls: [
    { back: { type: 'image', texture: 'textures/ui/White', color: [0.09, 0.085, 0.07], size: ['100%', '100%'], keep_ratio: false } },
    { logo: { ...skin.star, size: skin.id === 'sponge' ? [72, 72] : [64, 64], offset: [0, -44], layer: 2 } },
    { title: { type: 'label', ...told('#title_text'), color: [1, 1, 1], shadow: true, layer: 2, offset: [0, 12], size: ['90%', 'default'], text_alignment: 'center' } },
    { progress: { type: 'label', ...told('#progress_text'), color: [0.7, 0.7, 0.7], shadow: true, layer: 2, offset: [0, 28], size: ['90%', 'default'], text_alignment: 'center' } },
    { bar: { ...skin.bar.empty, size: [160, 8], offset: [0, 46], layer: 2, bindings: [{ binding_name: '#loading_bar_visible', binding_name_override: '#visible' }], controls: [
      { fill: { ...skin.bar.full, layer: 1, clip_direction: 'left', bindings: [{ binding_name: '#loading_bar_percentage', binding_name_override: '#clip_ratio' }] } },
    ] } },
    { 'cancel@common.button': { size: [80, 24], ...place('bottom_middle', 0, -24), layer: 3, $pressed_button_name: 'button.menu_exit', bindings: [{ binding_name: '#cancel_visible', binding_name_override: '#visible' }], controls: skin.press((ink) => ({ face: { type: 'label', ...told('#cancel_button_text'), color: ink, ...skin.onButton, layer: 1 } })) } },
  ] },
})

/** The code that opens the dialog. A dialog always belongs to a being in the world that players see. */
export function npcCode(s: { title: string; text: string; buttons: readonly { text: string; picture: string }[] }, engine: Engine): string {
  const all = s.buttons.filter((b) => b.text).slice(0, 6), plain = (t: string): string => t.replace(/§./g, '')
  const java = (base: string): string => [
    `import ${base}.Player;`, `import ${base}.entity.Entity;`, `import ${base === 'cn.nukkit' ? `${base}.form` : `${base}.dialog`}.window.FormWindowDialog;`, '',
    'public final class Dialogs {', '    /** npc is the being that speaks, such as one you spawned with a name. */', '    public static void open(Player player, Entity npc) {',
    `        FormWindowDialog dialog = new FormWindowDialog(${q(s.title)}, ${q(s.text)}, npc);`, ...all.map((b) => `        dialog.addButton(${q(b.text)});`),
    '        dialog.addHandler((who, answer) -> {', '            if (answer.getClickedButton() != null) who.sendMessage("You chose " + answer.getClickedButton().getName());', '        });', '        player.showDialogWindow(dialog);', '    }', '}', '',
  ].join('\n')
  if (engine === 'java') return `// PowerNukkitX\n${java('org.powernukkitx')}`
  if (engine === 'nukkit') return `// Nukkit-MOT. The first Nukkit has no such dialog\n${java('cn.nukkit')}`
  if (engine === 'js') return [
    '// Script API: only an entity of the type minecraft:npc can speak, and its words stand in the behavior pack.', '//', '// 1. behavior pack, dialogue/hello.json',
    ...JSON.stringify({ format_version: '1.17', 'minecraft:npc_dialogue': { scenes: [{ scene_tag: 'hello', npc_name: s.title, text: s.text, buttons: all.map((b, i) => ({ name: b.text, commands: [`/scriptevent my:hello ${i}`] })) }] } }, null, 2).split('\n').map((l) => `// ${l}`),
    '', '// 2. script', "import { system } from '@minecraft/server'", '', 'export function openHello(player) {', "  player.runCommand('dialogue open @e[type=npc,c=1] @s hello')", '}', '',
    'system.afterEvents.scriptEventReceive.subscribe(({ id, message, initiator }) => {', `  const names = [${all.map((b) => js(plain(b.text))).join(', ')}]`, "  if (id === 'my:hello') initiator?.sendMessage(`You chose ${names[Number(message)]}`)", '})', '',
  ].join('\n')
  if (engine === 'go') return [
    '// Dragonfly', 'package menus', '', 'import (', '\t"github.com/df-mc/dragonfly/server/player"', '\t"github.com/df-mc/dragonfly/server/player/dialogue"', '\t"github.com/df-mc/dragonfly/server/world"', ')', '', 'type hello struct{}', '',
    'func (hello) Submit(s dialogue.Submitter, b dialogue.Button, tx *world.Tx) {', '\tif p, ok := s.(*player.Player); ok {', '\t\tp.Message("You chose " + b.Text)', '\t}', '\ts.CloseDialogue()', '}', '',
    '// OpenHello lets npc speak to the player.', 'func OpenHello(p *player.Player, npc world.Entity) {', `\td := dialogue.New(hello{}, ${q(s.title)}).WithBody(${q(s.text)}).WithButtons(`, ...all.map((b) => `\t\tdialogue.Button{Text: ${q(b.text)}},`), '\t)', '\tp.SendDialogue(d, npc)', '}', '',
  ].join('\n')
  const note = engine === 'python' ? '#' : '//'
  return `${note} This server software has no call for the dialog of an NPC. A normal menu does nearly the same:\n${serverCode({ title: s.title, text: s.text, buttons: all.map((b) => ({ ...b })) }, engine)}`
}
