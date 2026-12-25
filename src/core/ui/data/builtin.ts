import type { SourceFile } from '../library.ts'

/**
 * Stand-ins for the few elements of the game that packs build on most. Written for this editor: they behave alike, but they are not
 * Mojang's files, which must not be shipped. With the real files loaded, these are not used.
 */
const common = {
  namespace: 'common',
  empty_panel: { type: 'panel', size: [0, 0] },
  button: {
    type: 'button',
    '$pressed_button_name|default': 'button.menu_select',
    '$button_bindings|default': [],
    layer: 1,
    default_control: 'default',
    hover_control: 'hover',
    pressed_control: 'pressed',
    locked_control: '',
    sound_name: 'random.click',
    button_mappings: [
      { from_button_id: 'button.menu_select', to_button_id: '$pressed_button_name', mapping_type: 'pressed' },
      { from_button_id: 'button.menu_ok', to_button_id: '$pressed_button_name', mapping_type: 'focused' },
    ],
    bindings: '$button_bindings',
  },
  close_picture: { type: 'image', texture: '$close_picture', size: [15, 15] },
  close_button: {
    type: 'button',
    size: [21, 21],
    layer: 10,
    anchor_from: 'top_right',
    anchor_to: 'top_right',
    '$close_button_offset|default': [-2, 2],
    offset: '$close_button_offset',
    default_control: 'default',
    hover_control: 'hover',
    pressed_control: 'pressed',
    controls: [
      { 'default@common.close_picture': { $close_picture: 'textures/ui/close_button_default' } },
      { 'hover@common.close_picture': { $close_picture: 'textures/ui/close_button_hover' } },
      { 'pressed@common.close_picture': { $close_picture: 'textures/ui/close_button_pressed' } },
    ],
  },
  'light_close_button@common.close_button': {
    controls: [
      { 'default@common.close_picture': { $close_picture: 'textures/ui/close_button_default_light' } },
      { 'hover@common.close_picture': { $close_picture: 'textures/ui/close_button_hover_light' } },
      { 'pressed@common.close_picture': { $close_picture: 'textures/ui/close_button_pressed_light' } },
    ],
  },
  minecraftTenLabel: { type: 'label', font_type: 'MinecraftTen', color: [1, 1, 1], font_scale_factor: 1.39, offset: [0, -2] },
  scrolling_panel: {
    type: 'panel',
    '$scrolling_pane_size|default': ['100%', '100%'],
    '$scrolling_pane_offset|default': [0, 0],
    '$scroll_size|default': [4, '100%'],
    '$scroll_bar_left_padding_size|default': [2, 0],
    '$scroll_bar_right_padding_size|default': [2, 0],
    '$show_background|default': true,
    controls: [
      {
        scroll_view: {
          type: 'scroll_view',
          size: '$scrolling_pane_size',
          offset: '$scrolling_pane_offset',
          anchor_from: 'top_left',
          anchor_to: 'top_left',
          scroll_view_port: 'view_port',
          scroll_content: 'scrolling_content',
          scrollbar_box: 'box',
          scrollbar_track: 'track',
          scroll_box_and_track_panel: 'bar',
          controls: [
            {
              row: {
                type: 'stack_panel',
                orientation: 'horizontal',
                size: ['100%', '100%'],
                controls: [
                  {
                    window: {
                      type: 'panel',
                      size: ['fill', '100%'],
                      controls: [
                        { back: { type: 'image', texture: 'textures/ui/ScrollRail', visible: '$show_background', layer: 1 } },
                        { view_port: { type: 'panel', layer: 2, clips_children: true, controls: [{ 'scrolling_content@$scrolling_content': { anchor_from: 'top_left', anchor_to: 'top_left' } }] } },
                      ],
                    },
                  },
                  {
                    bar: {
                      type: 'stack_panel',
                      orientation: 'horizontal',
                      size: ['100%c', '100%'],
                      controls: [
                        { left: { type: 'panel', size: '$scroll_bar_left_padding_size' } },
                        {
                          track: {
                            type: 'panel',
                            size: '$scroll_size',
                            controls: [
                              { rail: { type: 'image', texture: 'textures/ui/ScrollRail', size: [3, '100%'], layer: 1 } },
                              { box: { type: 'scrollbar_box', anchor_from: 'top_left', anchor_to: 'top_left', layer: 2, controls: [{ handle: { type: 'image', texture: 'textures/ui/ScrollHandle', size: ['100%', '100%'] } }] } },
                            ],
                          },
                        },
                        { right: { type: 'panel', size: '$scroll_bar_right_padding_size' } },
                      ],
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    ],
  },
}

const buttonFace = (texture: string, color: number[]) => ({ type: 'image', texture, size: ['100%', '100%'], controls: [{ text: { type: 'label', text: '$button_text', color, layer: 2, shadow: false, text_alignment: 'center', size: ['100% - 6px', 'default'] } }] })
const commonButtons = {
  namespace: 'common_buttons',
  'light_text_button@common.button': {
    '$button_text|default': '',
    '$button_text_binding_type|default': 'global',
    '$button_text_grid_collection_name|default': '',
    bindings: [{ binding_type: 'collection_details', binding_collection_name: '$button_text_grid_collection_name' }],
    controls: [
      { default: buttonFace('textures/ui/button_borderless_light', [0.2, 0.2, 0.2]) },
      { hover: buttonFace('textures/ui/button_borderless_lighthover', [1, 1, 1]) },
      { pressed: buttonFace('textures/ui/button_borderless_lightpressed', [1, 1, 1]) },
    ],
  },
}

const ofForm = (name: string) => ({ binding_name: name, binding_type: 'collection', binding_collection_name: 'custom_form' })
const left = { anchor_from: 'left_middle', anchor_to: 'left_middle' }
const rowText = (name: string) => ({ type: 'label', text: name, color: [1, 1, 1], shadow: true, layer: 1, size: ['100%', 'default'], bindings: [ofForm(name)] })
const textRow = (more = {}) => ({ type: 'stack_panel', size: ['100%', '100%c'], controls: [{ text: { ...rowText('#custom_text'), ...more } }, { end: { type: 'panel', size: ['100%', 6] } }] })
/** A text with something below it that is as wide as the row. */
const field = (name: string, control: object) => ({ type: 'stack_panel', size: ['100%', '100%c'], controls: [{ text: rowText(name) }, { gap: { type: 'panel', size: ['100%', 2] } }, { control: { size: ['100%', 22], ...control } }, { end: { type: 'panel', size: ['100%', 8] } }] })
const slider = (name: string) => field(name, { type: 'image', texture: 'textures/ui/Black', keep_ratio: false, size: ['100%', 6], controls: [{ full: { type: 'image', texture: 'textures/ui/White', layer: 1, size: ['100%', 4], keep_ratio: false, clip_direction: 'left', bindings: [ofForm('#custom_slider_value'), { binding_type: 'view', source_property_name: '(1 - #custom_slider_value)', target_property_name: '#clip_ratio' }] } }] })

const popupText = (name: string) => ({ text: '#text', bindings: [{ binding_type: 'view', source_control_name: 'modal_bg_buttons', source_property_name: name, target_property_name: '#text' }] })
const popupButton = (side: string, y: number) => ({ [`${side}@common_buttons.light_text_button`]: { size: ['100% - 14px', 31], anchor_from: 'bottom_middle', anchor_to: 'bottom_middle', offset: [0, y], layer: 3, $pressed_button_name: `popup_dialog.${side}_button`, $button_text: `#modal_${side}_button_text` } })
/** The question with two buttons. */
const popupDialog = {
  namespace: 'popup_dialog',
  modal_dialog_popup: { type: 'panel', controls: [{ modal_input: { type: 'input_panel', modal: true, layer: 100, controls: [{ 'modal_bg_buttons@popup_dialog.modal_dialog_with_buttons': { layer: 2 } }] } }] },
  modal_dialog_with_buttons: {
    type: 'panel',
    size: [214, 175],
    controls: [
      { inside: { type: 'image', texture: 'textures/ui/control', size: ['100% - 8px', '100% - 8px'], layer: 1 } },
      { back: { type: 'image', texture: 'textures/ui/dialog_background_hollow_1', layer: 2 } },
      { title: { type: 'label', ...popupText('#modal_title_text'), color: [0.3, 0.3, 0.3], layer: 3, anchor_from: 'top_left', anchor_to: 'top_left', offset: [9, 9], max_size: ['90%', 10] } },
      { text: { type: 'label', ...popupText('#modal_label_text'), layer: 3, size: ['100% - 22px', 'default'], max_size: ['100%', '100% - 100px'], anchor_from: 'top_middle', anchor_to: 'top_middle', offset: [0, 25] } },
      popupButton('left', -40),
      popupButton('rightcancel', -7),
    ],
  },
}

/** The rows of forms with fields are only as good as the preview needs them; the game has its own. */
const serverForm = {
  namespace: 'server_form',
  main_screen_content: { type: 'panel', size: [0, 0], controls: [{ server_form_factory: { type: 'factory', control_ids: { long_form: '@server_form.long_form', custom_form: '@server_form.custom_form' } } }] },
  long_form: {
    type: 'panel',
    size: [225, 200],
    layer: 2,
    controls: [
      { back: { type: 'image', texture: 'textures/ui/dialog_background_hollow_3', size: ['100%', '100%'] } },
      { title: { type: 'label', text: '#title_text', color: [0.3, 0.3, 0.3], layer: 2, anchor_from: 'top_middle', anchor_to: 'top_middle', offset: [0, 7], size: ['100% - 30px', 10], text_alignment: 'center', bindings: [{ binding_name: '#title_text' }] } },
      { 'close@common.close_button': {} },
      {
        'content@common.scrolling_panel': { size: ['100% - 16px', '100% - 31px'], offset: [0, 23], anchor_from: 'top_middle', anchor_to: 'top_middle', layer: 2, $show_background: false, $scrolling_content: 'server_form.long_form_content' },
      },
    ],
  },
  long_form_content: {
    type: 'stack_panel',
    size: ['100%', '100%c'],
    controls: [
      { text: { type: 'label', text: '#form_text', size: ['100%', 'default'], color: [0.3, 0.3, 0.3], bindings: [{ binding_name: '#form_text' }] } },
      { gap: { type: 'panel', size: ['100%', 4] } },
      {
        list: {
          type: 'stack_panel',
          size: ['100%', '100%c'],
          factory: { name: 'buttons', control_ids: { button: 'server_form.dynamic_button', label: '@server_form.dynamic_label', header: '@server_form.dynamic_header', divider: '@settings_common.option_group_section_divider' } },
          collection_name: 'form_buttons',
          bindings: [{ binding_name: '#form_button_contents', binding_name_override: '#collection_length' }],
        },
      },
    ],
  },
  dynamic_button: {
    type: 'stack_panel',
    orientation: 'horizontal',
    size: ['100%', 32],
    controls: [
      {
        picture: {
          type: 'panel',
          size: [34, 32],
          bindings: [
            { binding_name: '#form_button_texture', binding_name_override: '#picture', binding_type: 'collection', binding_collection_name: 'form_buttons' },
            { binding_type: 'view', source_property_name: "(not (#picture = ''))", target_property_name: '#visible' },
          ],
          controls: [{ image: { type: 'image', size: [32, 32], bindings: [{ binding_name: '#form_button_texture', binding_name_override: '#texture', binding_type: 'collection', binding_collection_name: 'form_buttons' }] } }],
        },
      },
      {
        'button@common_buttons.light_text_button': {
          size: ['fill', 32],
          $pressed_button_name: 'button.form_button_click',
          $button_text: '#form_button_text',
          $button_text_grid_collection_name: 'form_buttons',
          bindings: [
            { binding_type: 'collection_details', binding_collection_name: 'form_buttons' },
            { binding_name: '#form_button_text', binding_type: 'collection', binding_collection_name: 'form_buttons' },
          ],
        },
      },
    ],
  },
  custom_form: { type: 'panel', size: [225, 200], controls: [{ back: { type: 'image', texture: 'textures/ui/dialog_background_hollow_3', size: ['100%', '100%'] } }] },
  dynamic_label: textRow({ text: '#form_button_text', bindings: [{ binding_name: '#form_button_text', binding_type: 'collection', binding_collection_name: 'form_buttons' }] }),
  dynamic_header: textRow({ text: '#form_button_text', font_size: 'large', bindings: [{ binding_name: '#form_button_text', binding_type: 'collection', binding_collection_name: 'form_buttons' }] }),
  custom_label: textRow(),
  custom_header: textRow({ font_size: 'large' }),
  custom_toggle: { type: 'panel', size: ['100%', 24], '$control_name|default': 'settings_common.option_toggle_control', controls: [{ 'control@$control_name': left }, { text: { ...rowText('#custom_text'), ...left, size: ['100% - 40px', 'default'], offset: [38, 0] } }] },
  custom_slider: slider('#custom_slider_text'),
  custom_step_slider: slider('#custom_slider_step_text'),
  custom_dropdown: field('#custom_text', { type: 'image', texture: 'textures/ui/button_borderless_light', controls: [{ text: { ...rowText('#dropdown_option_text'), ...left, size: ['100% - 16px', 'default'], offset: [8, 0], color: [0.2, 0.2, 0.2], shadow: false } }] }),
  custom_multiselect: field('#custom_text', { type: 'image', texture: 'textures/ui/button_borderless_light', controls: [] }),
  custom_input: field('#custom_text', { type: 'image', texture: 'textures/ui/Black', keep_ratio: false, controls: [{ text: { ...rowText('#custom_placeholder_text'), ...left, size: ['100% - 12px', 'default'], offset: [6, 0], color: [0.6, 0.6, 0.6] } }] }),
}

const switchSide = (name: string) => ({ type: 'image', texture: `textures/ui/${name}`, size: [30, 15], ...left })
const settingsCommon = {
  namespace: 'settings_common',
  option_group_section_divider: { type: 'panel', size: ['100%', 10], controls: [{ line: { type: 'image', texture: 'textures/ui/White', keep_ratio: false, alpha: 0.4, size: ['100%', 1] } }] },
  toggle_on: switchSide('toggle_on'),
  toggle_off: switchSide('toggle_off'),
  toggle_on_hover: switchSide('toggle_on_hover'),
  toggle_off_hover: switchSide('toggle_off_hover'),
  option_toggle_control: {
    type: 'toggle',
    size: [30, 20],
    toggle_name: 'custom_toggle',
    '$checked_control|default': 'settings_common.toggle_on',
    '$unchecked_control|default': 'settings_common.toggle_off',
    '$checked_hover_control|default': 'settings_common.toggle_on_hover',
    '$unchecked_hover_control|default': 'settings_common.toggle_off_hover',
    checked_control: 'checked',
    unchecked_control: 'unchecked',
    checked_hover_control: 'checked_hover',
    unchecked_hover_control: 'unchecked_hover',
    bindings: [{ ...ofForm('#custom_toggle_state'), binding_name_override: '#toggle_state' }],
    controls: [{ 'checked@$checked_control': {} }, { 'unchecked@$unchecked_control': {} }, { 'checked_hover@$checked_hover_control': {} }, { 'unchecked_hover@$unchecked_hover_control': {} }],
  },
}

const label = (text: string, more = {}) => ({ type: 'label', text, color: [1, 1, 1], shadow: true, layer: 2, ...more })
const hud = {
  namespace: 'hud',
  root_panel: {
    type: 'panel',
    size: ['100%', '100%'],
    controls: [
      { title: { type: 'factory', name: 'title', size: ['100%', '100%'], factory: { name: 'hud_title_text_factory', control_ids: { hud_title_text: '@hud.hud_title_text' } } } },
      { actionbar: { type: 'factory', size: ['100%', '100%'], factory: { name: 'hud_actionbar_text_factory', control_ids: { hud_actionbar_text: '@hud.hud_actionbar_text' } } } },
      { 'sidebar@scoreboard.scoreboard_sidebar': { anchor_from: 'right_middle', anchor_to: 'right_middle' } },
      {
        hotbar: {
          type: 'grid',
          grid_dimensions: [9, 1],
          size: [180, 22],
          anchor_from: 'bottom_middle',
          anchor_to: 'bottom_middle',
          collection_name: 'hotbar_items',
          grid_item_template: 'hud.hotbar_slot',
        },
      },
    ],
  },
  hotbar_slot: { type: 'image', texture: 'textures/ui/hotbar_1', size: [20, 22], keep_ratio: false },
  hud_title_text: {
    type: 'stack_panel',
    size: ['100%', '100%c'],
    offset: [0, -19],
    controls: [
      { title: label('#hud_title_text_string', { size: ['100%', 'default'], font_size: 'extra_large', text_alignment: 'center', bindings: [{ binding_name: '#hud_title_text_string' }] }) },
      { subtitle: label('#hud_subtitle_text_string', { size: ['100%', 'default'], font_size: 'large', text_alignment: 'center', bindings: [{ binding_name: '#hud_subtitle_text_string' }] }) },
    ],
  },
  hud_actionbar_text: {
    type: 'image',
    texture: 'textures/ui/hud_tip_text_background',
    size: ['100%c + 12px', '100%c + 5px'],
    offset: [0, -68],
    alpha: 0.6,
    anchor_from: 'bottom_middle',
    anchor_to: 'bottom_middle',
    controls: [{ actionbar_message: label('$actionbar_text', { text_alignment: 'center' }) }],
  },
}
const scoreboard = {
  namespace: 'scoreboard',
  scoreboard_sidebar: {
    type: 'panel',
    size: ['100%cm', '100%c'],
    visible: '(not (#objective_sidebar_name = \'\'))',
    bindings: [{ binding_name: '#objective_sidebar_name' }],
    controls: [
      { back: { type: 'image', texture: 'textures/ui/White', color: [0, 0, 0], alpha: 0.4, size: ['100%sm + 6px', '100%sm'], keep_ratio: false } },
      {
        content: {
          type: 'stack_panel',
          size: ['100%cm + 4px', '100%c'],
          layer: 1,
          controls: [
            { displayed_objective: label('#objective_sidebar_name', { text_alignment: 'center', bindings: [{ binding_name: '#objective_sidebar_name' }] }) },
            { lists: { type: 'stack_panel', size: ['100%cm', '100%c'], factory: { name: 'scoreboard_players', control_ids: { player: 'scoreboard.scoreboard_sidebar_player' } }, collection_name: 'scoreboard_scores' } },
          ],
        },
      },
    ],
  },
  scoreboard_sidebar_player: {
    type: 'stack_panel',
    orientation: 'horizontal',
    size: ['100%c', 10],
    controls: [
      { name: label('#player_name_sidebar', { bindings: [{ binding_name: '#player_name_sidebar', binding_type: 'collection', binding_collection_name: 'scoreboard_scores' }] }) },
      { gap: { type: 'panel', size: [8, 10] } },
      { score: label('#player_score_sidebar', { color: [1, 0.33, 0.33], bindings: [{ binding_name: '#player_score_sidebar', binding_type: 'collection', binding_collection_name: 'scoreboard_scores' }] }) },
    ],
  },
}

const file = (name: string, content: object): SourceFile => ({ path: `ui/${name}.json`, text: JSON.stringify(content), origin: 'builtin' })

export const BUILTIN: SourceFile[] = [
  file('ui_common', common),
  file('ui_template_buttons', commonButtons),
  file('settings_sections/settings_common', settingsCommon),
  file('server_form', serverForm),
  file('popup_dialog', popupDialog),
  file('hud_screen', hud),
  file('scoreboards', scoreboard),
]
