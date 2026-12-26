import type { SourceFile } from '../library.ts'

/**
 * Stand-ins for the few elements of the game that packs build on most. Written for this editor: they behave alike, but they are not
 * Mojang's files, which must not be shipped. With the real files loaded, these are not used.
 */
const common = {
  namespace: 'common',
  empty_panel: { type: 'panel', size: [0, 0] },
  root_panel: { type: 'input_panel', size: [176, 166], layer: 1 },
  inventory_take_progress_icon_button: { type: 'panel', size: [0, 0] },
  flying_item_renderer: { type: 'panel', size: [0, 0] },
  inventory_selected_icon_button: { type: 'panel', size: [0, 0] },
  gamepad_cursor_button: { type: 'panel', size: [0, 0] },
  cell_image_panel: { type: 'image', texture: 'textures/ui/cell_image', size: [18, 18] },
  container_item: {
    type: 'input_panel',
    size: [18, 18],
    layer: 1,
    '$background_images|default': 'common.cell_image_panel',
    controls: [
      { 'bg@$background_images': { layer: 1 } },
      { item: { type: 'custom', renderer: 'inventory_item_renderer', size: [16, 16], layer: 7, bindings: [{ binding_name: '#item_renderer_data', binding_type: 'collection', binding_collection_name: '$item_collection_name' }] } },
      { count: { type: 'label', text: '#inventory_stack_count', color: [1, 1, 1], shadow: true, layer: 27, anchor_from: 'bottom_right', anchor_to: 'bottom_right', offset: [0, 1], bindings: [{ binding_name: '#inventory_stack_count', binding_type: 'collection', binding_collection_name: '$item_collection_name' }] } },
    ],
  },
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
                      // fingers need none. Seen on an iPad
                      ignored: '$touch',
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

const buttonFace = (texture: string, color: number[], edge = [0.075, 0.075, 0.075]) => ({ type: 'panel', size: ['100%', '100%'], controls: [{ border: { type: 'image', texture: 'textures/ui/focus_border_white', color: edge } }, { face: { type: 'image', texture, size: ['100% - 2px', '100% - 2px'], layer: 1 } }, { text: { type: 'label', text: '$button_text', color, layer: 2, shadow: false, text_alignment: 'center', size: ['default', 'default'], max_size: '$button_text_max_size' } }] })
const commonButtons = {
  namespace: 'common_buttons',
  'light_text_button@common.button': {
    '$button_text|default': '',
    '$button_text_binding_type|default': 'global',
    '$button_text_max_size|default': ['100% - 6px', 10],
    '$button_text_grid_collection_name|default': '',
    bindings: [{ binding_type: 'collection_details', binding_collection_name: '$button_text_grid_collection_name' }],
    controls: [
      { default: buttonFace('textures/ui/button_borderless_light', [0.3, 0.3, 0.3]) },
      { hover: buttonFace('textures/ui/button_borderless_lighthover', [1, 1, 1]) },
      { pressed: buttonFace('textures/ui/button_borderless_lightpressed', [1, 1, 1]) },
    ],
  },
}

const ofForm = (name: string) => ({ binding_name: name, binding_type: 'collection', binding_collection_name: 'custom_form' })
const left = { anchor_from: 'left_middle', anchor_to: 'left_middle' }, corner = { anchor_from: 'top_left', anchor_to: 'top_left' }
const rowText = (name: string) => ({ type: 'label', text: name, color: [1, 1, 1], layer: 1, size: ['100%', 'default'], bindings: [ofForm(name)] })
/** All numbers of these rows were read out of the game: how high they are, and how far below their top the text begins. */
const textRow = (more: object, room: number, down: number) => ({ type: 'panel', size: ['100%', `100%c + ${room}px`], controls: [{ text: { ...rowText('#custom_text'), ...more, ...corner, offset: [0, down] } }] })
/** A text with something below it that is as wide as the row. */
const field = (name: string, control: object) => ({ type: 'stack_panel', size: ['100%', '100%c'], controls: [{ text: rowText(name) }, { gap: { type: 'panel', size: ['100%', 2] } }, { control: { size: ['100%', 30], ...control } }, { end: { type: 'panel', size: ['100%', 4] } }] })
const flat = (texture: string, more: object = {}) => ({ type: 'image', texture: `textures/ui/${texture}`, keep_ratio: false, ...more })
const slider = (name: string) => field(name, { type: 'panel', size: ['100%', 16], controls: [{ slider: {
  type: 'slider', size: ['100% - 10px', 10], offset: [0, 0], slider_box_control: 'knob', progress_control: 'progress', bindings: [{ ...ofForm('#custom_slider_value'), binding_name_override: '#slider_value' }],
  controls: [
    { knob: { type: 'slider_box', size: [10, 16], layer: 4, default_control: 'default', controls: [{ default: flat('slider_button_default') }] } },
    { track: flat('Black', { controls: [{ inside: { type: 'panel', size: ['100% - 2px', '100% - 2px'], layer: 1, controls: [{ background: flat('slider_background', { layer: 1 }) }, { progress: flat('slider_progress', { layer: 2 }) }] } }] }) },
  ],
} }] })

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
      { title: { type: 'label', ...popupText('#modal_title_text'), color: [0.3, 0.3, 0.3], layer: 3, anchor_from: 'top_left', anchor_to: 'top_left', offset: [9, 9], size: ['90%', 'default'] } },
      { text: { type: 'label', ...popupText('#modal_label_text'), layer: 3, size: ['100% - 21px', 'default'], max_size: ['100%', '100% - 100px'], anchor_from: 'top_left', anchor_to: 'top_left', offset: [12, 25] } },
      popupButton('left', -40),
      popupButton('rightcancel', -7),
    ],
  },
}

const top = { anchor_from: 'top_middle', anchor_to: 'top_middle' }
/** The window that both forms stand in, with something in it that scrolls. */
const formFrame = (inside: string) => [
  { inside: { type: 'image', texture: 'textures/ui/control', size: ['100% - 8px', '100% - 8px'], alpha: 0.8 } },
  { back: { type: 'image', texture: 'textures/ui/dialog_background_hollow_3', size: ['100%', '100%'], layer: 1 } },
  { title: { type: 'label', text: '#title_text', color: [0.3, 0.3, 0.3], layer: 2, ...top, offset: [0, 9], size: ['default', 10], max_size: ['100% - 15px', 10], bindings: [{ binding_name: '#title_text' }] } },
  { 'close@common.close_button': {} },
  { 'content@common.scrolling_panel': {
    size: ['100% - 16px', '100% - 31px'], offset: [0, 23], ...top, layer: 2, $show_background: false, $scrolling_content: inside,
    $scroll_size: [5, '100% - 4px'], $scrolling_pane_size: ['100% - 4px', '100% - 2px'], $scrolling_pane_offset: [2, 0], $scroll_bar_right_padding_size: [0, 0],
  } },
]

/** The rows of forms with fields are only as good as the preview needs them; the game has its own. */
const serverForm = {
  namespace: 'server_form',
  main_screen_content: { type: 'panel', size: [0, 0], controls: [{ server_form_factory: { type: 'factory', control_ids: { long_form: '@server_form.long_form', custom_form: '@server_form.custom_form' } } }] },
  long_form: { type: 'panel', size: [225, 200], layer: 2, controls: formFrame('server_form.long_form_content') },
  long_form_content: {
    type: 'stack_panel',
    size: ['100% - 4px', '100%c'],
    controls: [
      { words: { type: 'panel', size: ['100%', '100%c'], controls: [{ text: { type: 'label', text: '#form_text', size: ['100%', 'default'], color: [1, 1, 1], ...corner, offset: [2, 2], bindings: [{ binding_name: '#form_text' }] } }] } },
      { gap: { type: 'panel', size: ['100%', 4] } },
      { wide: { type: 'panel', size: ['100%', '100%c'], controls: [{ list: {
        type: 'stack_panel',
        size: ['100% - 4px', '100%c'],
        offset: [2, 0],
        ...top,
        factory: { name: 'buttons', control_ids: { button: 'server_form.dynamic_button', label: '@server_form.dynamic_label', header: '@server_form.dynamic_header', divider: '@settings_common.option_group_section_divider' } },
        collection_name: 'form_buttons',
        bindings: [{ binding_name: '#form_button_contents', binding_name_override: '#collection_length' }],
      } }] } },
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
          $button_text_max_size: ['100% - 6px', 20], // two lines, only here
          bindings: [
            { binding_type: 'collection_details', binding_collection_name: 'form_buttons' },
            { binding_name: '#form_button_text', binding_type: 'collection', binding_collection_name: 'form_buttons' },
          ],
        },
      },
    ],
  },
  custom_form: { type: 'panel', size: [225, 200], layer: 2, controls: formFrame('server_form.custom_form_content') },
  custom_form_content: { type: 'stack_panel', size: ['100% - 4px', '100%c'], offset: [2, 0], controls: [
    { fields: {
      type: 'stack_panel', size: ['100%', '100%c'], collection_name: 'custom_form', bindings: [{ binding_name: '#custom_form_length', binding_name_override: '#collection_length' }],
      factory: { name: 'buttons', control_ids: { ...Object.fromEntries(['label', 'toggle', 'slider', 'step_slider', 'dropdown', 'input', 'header', 'multiselect'].map((n) => [n, `@server_form.custom_${n}`])), divider: '@settings_common.option_group_section_divider' } },
    } },
    { 'send@common_buttons.light_text_button': { size: ['100%', 32], $pressed_button_name: 'button.submit_custom_form', $button_text: '#submit_text' } },
  ] },
  dynamic_label: textRow({ text: '#form_button_text', bindings: [{ binding_name: '#form_button_text', binding_type: 'collection', binding_collection_name: 'form_buttons' }] }, 11, 5),
  dynamic_header: textRow({ text: '#form_button_text', font_size: 'large', bindings: [{ binding_name: '#form_button_text', binding_type: 'collection', binding_collection_name: 'form_buttons' }] }, 9, 4),
  custom_label: textRow({}, 9, 4),
  custom_header: textRow({ font_size: 'large' }, 5, 2),
  // in one line, and on phones the switch is below its text
  custom_toggle: {
    type: 'panel', '$control_name|default': 'settings_common.option_toggle_control', '$high|default': 20, '$down|default': 0, '$aside|default': '100% - 34px', '$text_at|default': [34, 3], size: ['100%', '$high'],
    variables: [{ requires: '(not $desktop_screen)', $high: 32, $down: 12, $aside: '100%', $text_at: [0, 0] }],
    controls: [{ 'control@$control_name': { ...corner, offset: [0, '$down'] } }, { text: { ...rowText('#custom_text'), ...corner, size: ['$aside', 'default'], offset: '$text_at' } }],
  },
  custom_slider: slider('#custom_slider_text'),
  custom_step_slider: slider('#custom_slider_step_text'),
  custom_dropdown: field('#custom_text', { type: 'panel', controls: [{ border: { type: 'image', texture: 'textures/ui/focus_border_white', color: [0.075, 0.075, 0.075] } }, { face: { type: 'image', texture: 'textures/ui/button_borderless_light', size: ['100% - 2px', '100% - 2px'] } }, { arrow: { type: 'image', texture: 'textures/ui/dropdown_chevron', size: [8, 8], layer: 1, anchor_from: 'right_middle', anchor_to: 'right_middle', offset: [-11, 0] } }, { text: { ...rowText('#dropdown_option_text'), ...left, size: ['100% - 30px', 'default'], offset: [11, 0], color: [0.3, 0.3, 0.3] } }] }),
  custom_multiselect: field('#custom_text', { type: 'image', texture: 'textures/ui/button_borderless_light', controls: [] }),
  custom_input: field('#custom_text', { type: 'image', texture: 'textures/ui/edit_box_indent', controls: [{ text: { ...rowText('#custom_placeholder_text'), ...left, size: ['100% - 6px', 'default'], offset: [3, 0], color: [0.851, 0.851, 0.851] } }] }),
}

const switchSide = (name: string) => ({ type: 'image', texture: `textures/ui/${name}`, size: [30, 16], ...corner })
const settingsCommon = {
  namespace: 'settings_common',
  option_group_section_divider: { type: 'panel', size: ['100%', 9], controls: [{ line: flat('list_item_divider_line_light', { size: ['100%', 1] }) }] },
  toggle_on: switchSide('toggle_on'),
  toggle_off: switchSide('toggle_off'),
  toggle_on_hover: switchSide('toggle_on_hover'),
  toggle_off_hover: switchSide('toggle_off_hover'),
  option_toggle_control: {
    type: 'toggle',
    size: [30, 15],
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
const ofBoss = (name: string, to?: string) => ({ binding_name: name, ...(to ? { binding_name_override: to } : {}), binding_type: 'collection', binding_collection_name: 'boss_bars' })
const toast = {
  namespace: 'toast_screen',
  toast_screen_content: { type: 'panel', size: ['100%', '100%'], factory: { name: 'toast_factory', control_ids: { popup: 'popup@toast_screen.popup' } } },
  popup: {
    type: 'panel',
    size: '$popup_size',
    anchor_from: 'top_middle',
    anchor_to: 'top_middle',
    controls: [{ background: { type: 'image', texture: 'textures/ui/greyBorder' } }, { 'text@toast_screen.text_stack_panel': { layer: 1, offset: [6, 1] } }],
  },
  text_stack_panel: { type: 'stack_panel', size: ['100%', 20], controls: [{ title: label('#toast_title', { size: ['100%-10px', 10], bindings: [{ binding_name: '#toast_title' }] }) }, { subtitle: label('#toast_subtitle', { size: ['100%-10px', 10], bindings: [{ binding_name: '#toast_subtitle' }] }) }] },
}
const hud = {
  namespace: 'hud',
  root_panel: {
    type: 'panel',
    size: ['100%', '100%'],
    controls: [
      { title: { type: 'factory', name: 'title', size: ['100%', '100%'], factory: { name: 'hud_title_text_factory', control_ids: { hud_title_text: '@hud.hud_title_text' } } } },
      { actionbar: { type: 'factory', size: ['100%', '100%'], factory: { name: 'hud_actionbar_text_factory', control_ids: { hud_actionbar_text: '@hud.hud_actionbar_text' } } } },
      { 'sidebar@scoreboard.scoreboard_sidebar': { anchor_from: 'right_middle', anchor_to: 'right_middle' } },
      { chat_stack: { type: 'stack_panel', size: ['40%', '100%'], anchor_from: 'top_left', anchor_to: 'top_left', controls: [{ padding: { type: 'panel', size: ['100%', 32], bindings: [{ binding_name: '#hud_visible_not_centered', binding_name_override: '#visible' }] } }, { 'chat_panel@hud.chat_panel': {} }] } },
      { boss_health_panel: { type: 'stack_panel', size: ['100%', '100%'], controls: [{ boss_hud_touch_padding: { type: 'panel', size: ['100%', '15%'], bindings: [{ binding_name: '#boss_hud_touch_padding', binding_name_override: '#visible' }] } }, { boss_hud_panel: { type: 'panel', controls: [{ 'boss_health_grid@hud.boss_health_grid': { offset: [0, 2] } }] } }] } },
      {
        hotbar: {
          type: 'grid',
          grid_dimensions: [9, 1],
          size: [180, 22],
          anchor_from: 'bottom_middle',
          anchor_to: 'bottom_middle',
          collection_name: 'hotbar_items',
          grid_item_template: 'hud.hotbar_slot',
          // on phones the game places it by itself, see safeOf
          bindings: [{ binding_name: '#hud_visible_centered', binding_name_override: '#visible' }],
        },
      },
    ],
  },
  chat_panel: { type: 'panel', size: ['100%', '100%c'], controls: [{ stack_panel: { type: 'stack_panel', factory: { name: 'chat_item_factory', control_ids: { chat_item: 'chat_item@hud.chat_grid_item' } } } }] },
  chat_grid_item: {
    type: 'panel',
    size: ['100%-2px', '100%c'],
    anchor_from: 'top_left',
    anchor_to: 'top_left',
    controls: [{ chat_background: { type: 'image', texture: 'textures/ui/Black', alpha: '$chat_background_opacity', size: ['100%', '100%c'], keep_ratio: false, controls: [{ chat_text: label('#text', { size: ['100% - 5px', 'default'], offset: [2, 0], anchor_from: 'top_left', anchor_to: 'top_left', layer: 31, bindings: [{ binding_name: '#chat_text', binding_name_override: '#text', binding_type: 'collection', binding_collection_name: 'chat_text_grid' }] }) }] } }],
  },
  boss_health_grid: { type: 'grid', size: [182, '30%'], anchor_from: 'top_middle', anchor_to: 'top_middle', grid_dimension_binding: '#boss_grid_dimension', grid_item_template: 'hud.boss_health_panel', collection_name: 'boss_bars' },
  boss_health_panel: {
    type: 'panel',
    size: [182, 20],
    anchor_from: 'top_middle',
    anchor_to: 'top_middle',
    controls: [
      { boss_name: label('#bossName', { anchor_from: 'top_middle', anchor_to: 'top_middle', bindings: [ofBoss('#bossName')] }) },
      { bar: { type: 'image', texture: 'textures/ui/White', color: [0.2, 0.2, 0.2], keep_ratio: false, size: [182, 5], offset: [0, 10], anchor_from: 'top_middle', anchor_to: 'top_middle', controls: [{ fill: { type: 'image', texture: 'textures/ui/White', layer: 1, keep_ratio: false, size: ['100%', '100%'], clip_direction: 'left', clip_pixelperfect: false, bindings: [ofBoss('#progress_percentage', '#clip_ratio'), ofBoss('#bar_color', '#color')] } }] } },
    ],
    bindings: [ofBoss('#bar_visible', '#visible')],
  },
  hotbar_slot: { type: 'image', texture: 'textures/ui/hotbar_1', size: [20, 22], keep_ratio: false },
  hud_title_text: {
    type: 'stack_panel',
    size: ['100%', '100%c'],
    offset: [0, -19],
    controls: [
      // the heights are those of the boxes behind the texts, which players only see with a setting for it
      { title_frame: { type: 'panel', size: ['100%', '100%c + 6px'], controls: [{ title: label('#hud_title_text_string', { ...top, offset: [0, 6], font_size: 'extra_large', text_alignment: 'center', bindings: [{ binding_name: '#hud_title_text_string' }] }) }] } },
      { subtitle_frame: { type: 'panel', size: ['100%', '100%c + 5px'], controls: [{ subtitle: label('#hud_subtitle_text_string', { ...top, offset: [1, 19], font_size: 'large', text_alignment: 'center', bindings: [{ binding_name: '#hud_subtitle_text_string' }] }) }] } },
    ],
  },
  hud_actionbar_text: {
    type: 'image',
    texture: 'textures/ui/hud_tip_text_background',
    size: ['100%c + 12px', '100%c + 5px'],
    offset: [0, '50% - 68px'],
    alpha: 0.6,
    controls: [{ actionbar_message: label('$actionbar_text', { text_alignment: 'center' }) }],
  },
}
const lines = (collection: string, text: string, factory: string, more = {}) => ({ type: 'stack_panel', size: ['100%cm', '100%c'], collection_name: collection, factory: { name: factory, control_name: `scoreboard.${text}` }, bindings: [{ binding_name: '#scoreboard_sidebar_size', binding_name_override: '#collection_length' }], ...more })
const lineOf = (collection: string, name: string, more = {}) => label(name, { size: ['default', 10], bindings: [{ binding_name: name, binding_type: 'collection', binding_collection_name: collection }], ...more })
const scoreboard = {
  namespace: 'scoreboard',
  scoreboard_sidebar: {
    type: 'panel',
    size: ['100%cm', '100%c'],
    visible: '(not (#objective_sidebar_name = \'\'))',
    bindings: [{ binding_name: '#objective_sidebar_name' }],
    controls: [
      {
        main: {
          type: 'image',
          texture: 'textures/ui/Black',
          alpha: '#alpha',
          size: ['100%cm + 4px', '100%c'],
          keep_ratio: false,
          ...top,
          bindings: [{ binding_name: '#objective_background_opacity', binding_name_override: '#alpha' }],
          controls: [
            { displayed_objective: label('#objective_sidebar_name', { ...top, size: ['default', 10], layer: 2, bindings: [{ binding_name: '#objective_sidebar_name' }] }) },
            {
              lists: {
                type: 'panel',
                ...top,
                offset: [0, 10],
                size: ['100%c', '100%cm'],
                layer: 2,
                inherit_max_sibling_width: true,
                controls: [
                  { players: lines('scoreboard_players', 'scoreboard_sidebar_player', 'player_list_factory', { anchor_from: 'top_left', anchor_to: 'top_left' }) },
                  { horizontal_padding: { type: 'panel', size: [10, '100%c'] } },
                  { scores: lines('scoreboard_scores', 'scoreboard_sidebar_score', 'player_score_factory', { anchor_from: 'top_right', anchor_to: 'top_right' }) },
                ],
              },
            },
          ],
        },
      },
      { displayed_objective_background: { type: 'image', texture: 'textures/ui/Black', alpha: '#alpha', size: ['100%sm', 9], keep_ratio: false, ...top, layer: 1, bindings: [{ binding_name: '#scoreboard_objective_background_opacity', binding_name_override: '#alpha' }] } },
    ],
  },
  scoreboard_sidebar_player: lineOf('scoreboard_players', '#player_name_sidebar'),
  scoreboard_sidebar_score: lineOf('scoreboard_scores', '#player_score_sidebar', { color: [1, 0.33, 0.33] }),
}

const file = (name: string, content: object): SourceFile => ({ path: `ui/${name}.json`, text: JSON.stringify(content), origin: 'builtin' })

const cells = (list: string, rows: number, y: number) => ({ [list]: { type: 'grid', size: [162, rows * 18], grid_dimensions: [9, rows], grid_item_template: `chest.${list}_slot`, collection_name: list, layer: 2, anchor_from: 'top_middle', anchor_to: 'top_middle', offset: [0, y] } })
const chest = {
  namespace: 'chest',
  ...Object.fromEntries(['container_items', 'inventory_items', 'hotbar_items'].map((l) => [`${l}_slot@common.container_item`, { $item_collection_name: l }])),
  small_chest_panel: { type: 'panel', size: ['100%', '100%'], controls: [{ 'root_panel@common.root_panel': { controls: [
    { back: { type: 'image', texture: 'textures/ui/dialog_background_opaque' } }, { name: { type: 'label', text: '$container_title', color: [0.3, 0.3, 0.3], layer: 2, anchor_from: 'top_left', anchor_to: 'top_left', offset: [7, 11], size: ['90%', 'default'] } },
    { below: { type: 'label', text: 'Inventory', color: [0.3, 0.3, 0.3], layer: 2, anchor_from: 'top_left', anchor_to: 'top_left', offset: [7, 76] } },
    cells('container_items', 3, 21), cells('inventory_items', 3, 86), cells('hotbar_items', 1, 143),
  ] } }] },
}
/** On phones: what the player has on the left, the chest on the right. */
const pocket = {
  namespace: 'pocket_containers',
  item: { type: 'panel', size: [28, 28], controls: [{ field: { type: 'image', texture: 'textures/ui/cell_image' } }, { item: { type: 'custom', renderer: 'inventory_item_renderer', size: [24, 24], layer: 5, bindings: [{ binding_name: '#item_renderer_data', binding_type: 'collection', binding_collection_name: 'container_items' }] } }] },
  title: { type: 'panel', size: ['50%', 27], controls: [{ back: { type: 'image', texture: 'textures/ui/header_bar' } }, { name: { type: 'label', text: '$words', color: [0.3, 0.3, 0.3], layer: 2, size: ['default', 10] } }] },
  // each side is a little smaller than its half and scrolls
  side: { type: 'panel', size: ['50%', '100% - 27px'], controls: [{ inner: { type: 'panel', size: ['80%', '95%'], controls: [{ view: { type: 'panel', size: ['100%', '100% - 2px'], ...corner, clips_children: true, controls: '$inside' } }] } }] },
  panel: { type: 'panel', size: ['100%', '100%'], controls: [
    { bg: { type: 'image', texture: 'textures/ui/background_panel' } },
    { header: { type: 'panel', layer: 3, controls: [{ 'mine@pocket_containers.title': { ...corner, $words: 'Inventory' } }, { 'theirs@pocket_containers.title': { anchor_from: 'top_right', anchor_to: 'top_right', $words: '$container_title' } }] } },
    { 'inventory@pocket_containers.side': { anchor_from: 'bottom_left', anchor_to: 'bottom_left', layer: 4, $inside: [{ rail: { type: 'image', texture: 'textures/ui/ScrollRail' } }] } },
    { 'container@pocket_containers.side': { anchor_from: 'bottom_right', anchor_to: 'bottom_right', layer: 4, $inside: [{ items: { type: 'grid', size: ['100%', 140], grid_dimensions: [6, 5], maximum_grid_items: 27, grid_item_template: 'pocket_containers.item', collection_name: 'container_items', ...corner } }] } },
  ] },
  'small_chest_panel@pocket_containers.panel': {},
}
/** Only what a pack takes hold of. The dialog itself is built anew. */
const npcInteract = { namespace: 'npc_interact', npc_screen_contents: { type: 'panel', controls: [{ student: { type: 'panel', size: [320, 180] } }] } }

/** The pause menu as far as a pack changes it: the logo, four big buttons and the figure of the player. Places measured in the game's own. */
const pauseButton = (words: string, id: string): object => ({ $pressed_button_name: `button.menu_${id}`, $button_text: words })
const pauseFace = (picture: string, color: string, border: number[]): object => ({ type: 'panel', controls: [
  { picture: { type: 'image', texture: picture, size: '$button_image_size' } },
  { words: { type: 'label', text: '$button_text', color, font_type: '$default_font', layer: 2, max_size: ['100%', 10] } },
  { border: { type: 'image', texture: 'textures/ui/focus_border_white', color: border, visible: '$border_visible' } },
] })
const pause = {
  namespace: 'pause',
  pause_screen_content: { type: 'panel', size: ['100%', '100%'], controls: [
    { dark: { type: 'image', texture: 'textures/ui/White', color: [0, 0, 0], alpha: 0.55, size: ['55%', '100%'], anchor_from: 'top_left', anchor_to: 'top_left', keep_ratio: false } },
    { left: { type: 'panel', size: ['55%', '100%'], anchor_from: 'top_left', anchor_to: 'top_left', offset: ['6%', 0], controls: [{ 'menu_background@pause.menu_background': {} }] } },
    { skin_panel: { type: 'panel', size: ['40%', '100%'], anchor_from: 'top_right', anchor_to: 'top_right', controls: [{ paper_doll: { type: 'custom', renderer: 'paper_doll_renderer', size: [220, 160], offset: [0, -14] } }] } },
  ] },
  menu_background: { type: 'panel', size: [218, '100%c + 8px'], controls: [{ button_panel: { type: 'stack_panel', size: ['100% - 8px', '100%c'], controls: [
    { title_image: { type: 'panel', size: ['100%', '20%x'], controls: [{ image: { type: 'image', texture: 'textures/ui/title' } }] } },
    { fill_1: { type: 'panel', size: ['100%', 4] } },
    { 'return_to_game_button@pause.return_to_game_button': {} }, { return: { type: 'panel', size: [0, 3] } },
    { 'settings_button@pause.settings_button': {} }, { settings: { type: 'panel', size: [0, 3] } },
    { store_button_panel: { type: 'panel', size: ['100%', 28], controls: [{ 'store_button@pause.store_button': {} }] } }, { store: { type: 'panel', size: [0, 3] } },
    { 'quit_button@pause.quit_button': {} }, { room: { type: 'panel', size: [0, 32] } },
  ] } }] },
  pause_button_template: {
    type: 'button', size: ['100%', 28], default_control: 'default', hover_control: 'hover', pressed_control: 'pressed',
    '$default_button_texture|default': 'textures/ui/button_borderless_light', '$hover_button_texture|default': 'textures/ui/button_borderless_lighthover', '$pressed_button_texture|default': 'textures/ui/button_borderless_lightpressed',
    '$default_text_color|default': [0.3, 0.3, 0.3], '$hover_text_color|default': [1, 1, 1], '$pressed_text_color|default': [1, 1, 1], '$default_font|default': 'default', '$button_image_size|default': ['100% - 2px', '100% - 2px'], '$border_visible|default': true, '$button_text|default': '',
    controls: [{ default: pauseFace('$default_button_texture', '$default_text_color', [0.075, 0.075, 0.075]) }, { hover: pauseFace('$hover_button_texture', '$hover_text_color', [1, 1, 1]) }, { pressed: pauseFace('$pressed_button_texture', '$pressed_text_color', [1, 1, 1]) }],
  },
  'return_to_game_button@pause.pause_button_template': pauseButton('Resume Game', 'continue'),
  'settings_button@pause.pause_button_template': pauseButton('Settings', 'settings'),
  'store_button@pause.pause_button_template': pauseButton('Store', 'store'),
  'quit_button@pause.pause_button_template': pauseButton('Save & Quit', 'quit'),
}

export const BUILTIN: SourceFile[] = [
  file('ui_common', common),
  file('ui_template_buttons', commonButtons),
  file('settings_sections/settings_common', settingsCommon),
  file('server_form', serverForm),
  file('popup_dialog', popupDialog),
  file('hud_screen', hud),
  file('scoreboards', scoreboard),
  file('toast_screen', toast),
  file('npc_interact_screen', npcInteract),
  file('pause_screen', pause),
  file('chest_screen', chest),
  file('pocket_containers', pocket),
]
