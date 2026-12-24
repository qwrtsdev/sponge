import type { Json } from '../../json.ts'

/** How the inspector lets you edit a property. */
export type Editor =
  | { kind: 'flag' }
  | { kind: 'number'; min?: number; max?: number; step?: number }
  | { kind: 'choice'; of: readonly string[] }
  | { kind: 'text' }
  | { kind: 'size' | 'offset' | 'anchor' | 'color' | 'texture' | 'pair' | 'slices' | 'child' | 'animation' }
  /** Anything else is written as JSON. */
  | { kind: 'json' }

export interface Property {
  name: string
  group: 'Layout' | 'Look' | 'Text' | 'Picture' | 'List' | 'Behavior' | 'Input' | 'Advanced'
  editor: Editor
  /** What the game takes when it is not written. */
  standard?: Json
  help: string
  /** Element types it belongs to. Missing: all. */
  on?: readonly string[]
}

export const TYPES: Record<string, string> = {
  panel: 'Invisible box that holds others',
  stack_panel: 'Puts its children in a row or a column',
  image: 'Shows a picture',
  label: 'Shows text',
  button: 'Can be pressed, with a look for each state',
  grid: 'Repeats one element in rows and columns',
  collection_panel: 'Box that belongs to a list from the server',
  factory: 'The game creates elements here',
  input_panel: 'Box that takes clicks and keys',
  scroll_view: 'Content that can be scrolled',
  scroll_track: 'Track of a scroll bar',
  scrollbar_box: 'Handle of a scroll bar',
  toggle: 'Switch with two positions',
  dropdown: 'List that opens on a click',
  slider: 'Value between two ends',
  slider_box: 'Handle of a slider',
  edit_box: 'Field for typing',
  custom: 'Drawn by the game itself, such as the player',
  screen: 'A whole screen',
  selection_wheel: 'Wheel for emotes',
  tooltip_trigger: 'Shows a note while hovered',
  image_cycler: 'Pictures one after another',
  label_cycler: 'Texts one after another',
  grid_page_indicator: 'Dots that show the page',
}
/** Names people try that the game refuses, and what they mean. */
export const WRONG_TYPES: Record<string, string> = { text: 'label', scrollbar_track: 'scroll_track', scrollbar: 'scrollbar_box', tab: 'toggle', grid_item: 'panel', carousel_label: 'label_cycler', scroll_box: 'scrollbar_box', stackpanel: 'stack_panel', img: 'image', picture: 'image' }

export const ANCHORS = ['top_left', 'top_middle', 'top_right', 'left_middle', 'center', 'right_middle', 'bottom_left', 'bottom_middle', 'bottom_right'] as const
export const COLORS = ['white', 'black', 'red', 'green', 'blue', 'yellow', 'orange', 'purple', 'cyan', 'grey', 'gray', 'nil'] as const
const flag: Editor = { kind: 'flag' }, json: Editor = { kind: 'json' }, text: Editor = { kind: 'text' }, child: Editor = { kind: 'child' }
const number = (min?: number, max?: number, step?: number): Editor => ({ kind: 'number', ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }), ...(step === undefined ? {} : { step }) })
const LISTS = ['stack_panel', 'grid', 'collection_panel', 'panel', 'factory'], IMAGE = ['image'], LABEL = ['label'], BUTTONS = ['button', 'edit_box', 'slider_box']
const FOCUS = ['button', 'toggle', 'dropdown', 'slider', 'edit_box', 'input_panel', 'scroll_track', 'scroll_view']

type Row = [name: string, group: Property['group'], editor: Editor, standard: Json | undefined, help: string, on?: readonly string[]]
const rows: Row[] = [
  ['size', 'Layout', { kind: 'size' }, ['default', 'default'], '100%: the parent, 100%c: its children, fill: the rest of a stack'],
  ['offset', 'Layout', { kind: 'offset' }, [0, 0], 'Moves it right and down from its anchor'],
  ['anchor_from', 'Layout', { kind: 'anchor' }, 'center', 'The point of the parent it is attached to'],
  ['anchor_to', 'Layout', { kind: 'anchor' }, 'center', 'Its own point that is attached there'],
  ['min_size', 'Layout', { kind: 'size' }, undefined, 'Never smaller than this'],
  ['max_size', 'Layout', { kind: 'size' }, undefined, 'Never bigger than this'],
  ['layer', 'Layout', number(undefined, undefined, 1), 0, 'Higher is in front'],
  ['orientation', 'Layout', { kind: 'choice', of: ['vertical', 'horizontal'] }, 'vertical', 'Column or row', ['stack_panel']],
  ['use_child_anchors', 'Layout', flag, false, 'Children keep their own anchors and offsets', ['stack_panel', 'grid']],
  ['inherit_max_sibling_width', 'Layout', flag, false, 'As wide as the widest element beside it'],
  ['inherit_max_sibling_height', 'Layout', flag, false, 'As high as the highest element beside it'],
  ['use_anchored_offset', 'Layout', flag, false, 'Moved by #anchored_offset_value_x and _y'],
  ['visible', 'Look', flag, true, 'Hidden ones take no room, but still cost time'],
  ['ignored', 'Look', flag, false, 'The game does not create it at all'],
  ['alpha', 'Look', number(0, 1, 0.05), 1, '0 is invisible, 1 is solid. Not for its children'],
  ['propagate_alpha', 'Look', flag, false, 'Children become as transparent as this'],
  ['clips_children', 'Look', flag, false, 'Cuts off what sticks out'],
  ['allow_clipping', 'Look', flag, true, 'Off: parents cannot cut it off'],
  ['clip_offset', 'Look', { kind: 'pair' }, [0, 0], 'Makes the area that is not cut off smaller'],
  ['color', 'Look', { kind: 'color' }, [1, 1, 1], 'Color of the text, or tint of the picture', ['image', 'label']],
  ['text', 'Text', text, '', 'A text, or a name such as #form_text from the server', LABEL],
  ['text_alignment', 'Text', { kind: 'choice', of: ['left', 'center', 'right'] }, 'left', 'Where lines stand in the box', LABEL],
  ['font_type', 'Text', { kind: 'choice', of: ['default', 'smooth', 'MinecraftTen', 'rune', 'unicode'] }, 'default', 'Kind of letters', LABEL],
  ['font_size', 'Text', { kind: 'choice', of: ['small', 'normal', 'large', 'extra_large'] }, 'normal', 'Half, normal, double or four times', LABEL],
  ['font_scale_factor', 'Text', number(0.1, 8, 0.1), 1, 'Exact size. 1 is normal', LABEL],
  ['shadow', 'Text', flag, false, 'Dark copy behind the letters', LABEL],
  ['line_padding', 'Text', number(-10, 40, 1), 0, 'More room between lines', LABEL],
  ['localize', 'Text', flag, true, 'Looks the text up in the language files first', LABEL],
  ['hide_hyphen', 'Text', flag, false, 'No hyphen when a long word is cut', LABEL],
  ['backup_font_type', 'Text', { kind: 'choice', of: ['default', 'smooth', 'rune', 'unicode'] }, 'default', 'Used when a letter is missing', LABEL],
  ['locked_color', 'Text', { kind: 'color' }, [1, 1, 1], 'Color while it is disabled', LABEL],
  ['locked_alpha', 'Text', number(0, 1, 0.05), 1, 'How solid it is while disabled', LABEL],
  ['enable_profanity_filter', 'Text', flag, false, 'Hides bad words', LABEL],
  ['texture', 'Picture', { kind: 'texture' }, '', 'Path in the pack, without the ending', IMAGE],
  ['keep_ratio', 'Picture', flag, true, 'Off: stretches it to the box', IMAGE],
  ['fill', 'Picture', flag, false, 'Covers the whole box and cuts off the rest', IMAGE],
  ['nineslice_size', 'Picture', { kind: 'slices' }, undefined, 'Borders that do not stretch', IMAGE],
  ['base_size', 'Picture', { kind: 'pair' }, undefined, 'The size the borders are measured in', IMAGE],
  ['uv', 'Picture', { kind: 'pair' }, [0, 0], 'Where the shown part of the picture begins', IMAGE],
  ['uv_size', 'Picture', { kind: 'pair' }, undefined, 'Size of the shown part', IMAGE],
  ['tiled', 'Picture', { kind: 'choice', of: ['true', 'x', 'y', 'xy'] }, false, 'Repeats the picture', IMAGE],
  ['tiled_scale', 'Picture', { kind: 'pair' }, [1, 1], 'Size of one repetition', IMAGE],
  ['grayscale', 'Picture', flag, false, 'Takes out the colors', IMAGE],
  ['bilinear', 'Picture', flag, false, 'Smooth instead of sharp pixels', IMAGE],
  ['clip_direction', 'Picture', { kind: 'choice', of: ['left', 'right', 'up', 'down', 'center'] }, undefined, 'The side that stays, for bars', IMAGE],
  ['clip_ratio', 'Picture', number(0, 1, 0.05), 0, 'How much is cut away. Needs a direction', IMAGE],
  ['clip_pixelperfect', 'Picture', flag, true, 'Cuts only between whole pixels', IMAGE],
  ['collection_name', 'List', text, undefined, 'List of its children, such as form_buttons', LISTS],
  ['collection_index', 'List', number(0, 999, 1), undefined, 'Which entry of the list this is. The first is 0'],
  ['factory', 'List', json, undefined, 'Lets the game create one child per entry', LISTS],
  ['control_ids', 'List', json, undefined, 'Which element to create for which kind of entry', ['factory']],
  ['grid_dimensions', 'List', { kind: 'pair' }, undefined, 'Columns and rows', ['grid']],
  ['grid_item_template', 'List', text, undefined, 'The element that is repeated', ['grid']],
  ['grid_dimension_binding', 'List', text, undefined, 'Name that holds columns and rows', ['grid']],
  ['grid_rescaling_type', 'List', { kind: 'choice', of: ['none', 'horizontal'] }, 'none', 'horizontal: as many columns as fit', ['grid']],
  ['grid_fill_direction', 'List', { kind: 'choice', of: ['none', 'horizontal', 'vertical'] }, 'none', 'One row or one column', ['grid']],
  ['maximum_grid_items', 'List', number(0, 9999, 1), undefined, 'Never more than this', ['grid']],
  ['grid_position', 'List', { kind: 'pair' }, undefined, 'Column and row in a grid'],
  ['enabled', 'Behavior', flag, true, 'Off: it cannot be used and shows its locked look'],
  ['default_control', 'Behavior', child, undefined, 'Child that is shown normally', BUTTONS],
  ['hover_control', 'Behavior', child, undefined, 'Child that is shown under the mouse', BUTTONS],
  ['pressed_control', 'Behavior', child, undefined, 'Child that is shown while pressed', BUTTONS],
  ['locked_control', 'Behavior', child, undefined, 'Child that is shown while disabled', BUTTONS],
  ['checked_control', 'Behavior', child, undefined, 'Child that is shown when it is on', ['toggle', 'dropdown']],
  ['unchecked_control', 'Behavior', child, undefined, 'Child that is shown when it is off', ['toggle', 'dropdown']],
  ['checked_hover_control', 'Behavior', child, undefined, 'On and under the mouse', ['toggle', 'dropdown']],
  ['unchecked_hover_control', 'Behavior', child, undefined, 'Off and under the mouse', ['toggle', 'dropdown']],
  ['toggle_name', 'Behavior', text, '', 'Name the game reports', ['toggle', 'dropdown']],
  ['toggle_default_state', 'Behavior', flag, false, 'On at the start', ['toggle', 'dropdown']],
  ['radio_toggle_group', 'Behavior', flag, false, 'Only one of the group can be on', ['toggle', 'dropdown']],
  ['sound_name', 'Behavior', text, undefined, 'Sound when it is pressed, such as random.click', FOCUS],
  ['sound_volume', 'Behavior', number(0, 4, 0.1), 1, 'How loud', FOCUS],
  ['sound_pitch', 'Behavior', number(0.1, 4, 0.1), 1, 'How high', FOCUS],
  ['color1', 'Look', { kind: 'color' }, undefined, 'Where the gradient begins', ['custom']],
  ['color2', 'Look', { kind: 'color' }, undefined, 'Where the gradient ends', ['custom']],
  ['gradient_direction', 'Look', { kind: 'choice', of: ['vertical', 'horizontal'] }, 'vertical', 'From top to bottom, or from left to right', ['custom']],
  ['renderer', 'Behavior', text, undefined, 'Which part of the game draws here', ['custom']],
  ['scroll_speed', 'Behavior', number(0, 200, 1), 15, 'How far one step of the wheel goes', ['scroll_view']],
  ['scrollbar_always_visible', 'Behavior', flag, false, 'Shows the bar even when all fits', ['scroll_view']],
  ['max_length', 'Behavior', number(0, 9999, 1), 0, 'Most letters. Without it nothing can be typed', ['edit_box']],
  ['button_mappings', 'Input', json, [], 'Which key does what', FOCUS],
  ['focus_enabled', 'Input', flag, false, 'Can be chosen with a controller', FOCUS],
  ['focus_identifier', 'Input', text, undefined, 'Name for focus_change_…', FOCUS],
  ['default_focus_precedence', 'Input', number(-100, 1000, 1), 0, 'The highest is chosen first', FOCUS],
  ['focus_change_up', 'Input', text, undefined, 'Where the controller goes', FOCUS],
  ['focus_change_down', 'Input', text, undefined, 'Where the controller goes', FOCUS],
  ['focus_change_left', 'Input', text, undefined, 'Where the controller goes', FOCUS],
  ['focus_change_right', 'Input', text, undefined, 'Where the controller goes', FOCUS],
  ['draggable', 'Input', { kind: 'choice', of: ['not_draggable', 'vertical', 'horizontal', 'both'] }, 'not_draggable', 'Can be moved with the mouse'],
  ['modal', 'Input', flag, false, 'Nothing behind it can be clicked', ['input_panel']],
  ['anims', 'Advanced', json, undefined, 'Animations, such as ["@menu.fade_in"]'],
  ['bindings', 'Advanced', json, undefined, 'Values from the server or from other elements'],
  ['property_bag', 'Advanced', json, undefined, 'Starting values for # names'],
  ['variables', 'Advanced', json, undefined, 'Values that depend on the device'],
  ['modifications', 'Advanced', json, undefined, 'Changes to an element of the game'],
  ['debug', 'Advanced', { kind: 'choice', of: ['red', 'green', 'blue', 'yellow', 'purple', 'white', 'black', 'gray'] }, undefined, 'Fills the box with a color, for testing'],
]

export const PROPERTIES: readonly Property[] = rows.map(([name, group, editor, standard, help, on]) => ({ name, group, editor, help, ...(standard === undefined ? {} : { standard }), ...(on ? { on } : {}) }))
export const propertyOf = new Map(PROPERTIES.map((p) => [p.name, p]))
export const propertiesFor = (type: string): Property[] => PROPERTIES.filter((p) => !p.on || p.on.includes(type))

/** Further names the game reads. Only used to tell typing mistakes from rare properties. */
const RARE = `type controls texture_file_system clip_state_change_event property_bag_for_children animation_reset_name disable_anim_fast_forward ignoreCollectionItem priority priority_rule selected use_priority
contained follows_cursor follows_cursor_inside_parent enable_scissor_test notify_on_ellipses notify_ellipses_sibling text_tts allow_debug_missing_texture force_texture_reload zip_folder default_size_scales_to_ratio color_corrected pixel_perfect
checked_locked_control unchecked_locked_control checked_locked_hover_control unchecked_locked_hover_control toggle_group_forced_index toggle_group_default_selected toggle_grid_collection_name toggle_on_button toggle_off_button enable_directional_toggling reset_on_focus_lost toggle_on_hover
dropdown_name dropdown_content_control dropdown_area slider_name slider_steps slider_direction slider_collection_name slider_timeout slider_speed slider_inverted slider_select_on_hover slider_track_button slider_small_decrease_button slider_small_increase_button slider_selected_button slider_deselected_button slider_box_control background_control background_hover_control progress_control progress_hover_control indent_control
text_box_name text_control place_holder_control text_type enabled_newline constrain_to_rect always_listening can_be_deselected text_edit_box_grid_collection_name virtual_keyboard_buffer_control place_holder_text_hover_color
scrollbar_box scrollbar_track scroll_view_port scroll_content scroll_box_and_track_panel scrollbar_track_button scrollbar_touch_button jump_to_bottom_on_update touch_mode always_handle_scrolling gesture_control_enabled allow_scroll_even_when_content_fits control_name
inline_modal always_listen_to_input always_handle_pointer always_handle_controller_direction hover_enabled consume_event consume_hover_events prevent_touch_input gesture_tracking_button gamepad_deflection_mode focus_wrap_enabled focus_magnet_enabled focus_mapping focus_container use_last_focus
focus_navigation_mode_left focus_navigation_mode_right focus_navigation_mode_up focus_navigation_mode_down focus_container_custom_left focus_container_custom_right focus_container_custom_up focus_container_custom_down sounds
tts_name tts_control_header tts_section_header tts_override_control_value tts_value_changed tts_toggle_on tts_toggle_off tts_control_type_order_priority tts_index_priority tts_value_order_priority tts_inherit_siblings tts_ignore_count tts_skip_message tts_skip_children tts_skip_enumeration tts_ignore_subsections tts_play_on_unchanged_focus_control ttsSectionContainer ttsIgnoreChildrenEnumeration
render_only_when_topmost render_game_behind absorbs_input is_showing_menu send_telemetry always_accepts_input should_steal_mouse is_modal force_render_below screen_draws_last screen_not_flushable low_frequency_rendering close_on_player_hurt cache_screen load_screen_immediately gamepad_cursor gamepad_cursor_deflection_mode use_custom_pocket_toast should_be_skipped_during_automation vertical_scroll_delta
gradient_direction color1 color2 primary_color secondary_color full_storage_color text_color background_color hover_text_max_width camera_tilt_degrees starting_rotation use_selected_skin rotation rotation_x rotation_y use_uuid use_skin_gui_scale use_player_paperdoll inner_radius outer_radius slice_count initial_button_slice state_controls select_button_name hover_button_name analog_button_name iterate_left_button_name iterate_right_button_name
tooltip_name tooltip_top_content_control tooltip_bottom_content_control tooltip_area tooltip_tts_value images text_labels next_sub_page_button_name prev_sub_page_button_name target_cycler_to_compare grid_item_when_current grid_item_when_not_current cycler_manager_size_control_target`

const all = new Set([...PROPERTIES.map((p) => p.name), ...RARE.split(/\s+/)])
export const isKnown = (name: string): boolean => all.has(name)

export const ANIMATIONS: Record<string, string> = { alpha: 'Fades', offset: 'Moves', size: 'Grows and shrinks', color: 'Changes the color', uv: 'Moves the shown part of a picture', clip: 'Fills or empties a bar', wait: 'Waits before the next one', flip_book: 'Pictures from a strip', aseprite_flip_book: 'Pictures from an Aseprite file' }
export const EASINGS = ['linear', 'spring', ...['quad', 'cubic', 'quart', 'quint', 'sine', 'expo', 'circ', 'bounce', 'back', 'elastic'].flatMap((e) => [`in_${e}`, `out_${e}`, `in_out_${e}`])]
export const BINDING_TYPES = ['global', 'view', 'collection', 'collection_details', 'none']
export const BINDING_CONDITIONS = ['none', 'once', 'always', 'visible', 'always_when_visible', 'visibility_changed']
export const OPERATIONS = ['insert_front', 'insert_back', 'insert_before', 'insert_after', 'move_front', 'move_back', 'move_before', 'move_after', 'swap', 'replace', 'remove']

/** Names from the server and the game that a text can show, by where they work. */
export const BINDINGS: Record<string, string> = {
  '#title_text': 'Title of the form', '#form_text': 'Text of the form', '#form_button_text': 'Text of a button (list form_buttons)', '#form_button_texture': 'Picture of a button (list form_buttons)', '#form_button_contents': 'How many buttons there are',
  '#hud_title_text_string': 'Title on the screen', '#hud_subtitle_text_string': 'Subtitle on the screen', '#objective_sidebar_name': 'Title of the scoreboard', '#player_name_sidebar': 'Line of the scoreboard', '#player_score_sidebar': 'Number of the scoreboard',
  '#visible': 'Shows or hides it', '#enabled': 'Can be used or not', '#texture': 'Path of the picture', '#color': 'Color', '#alpha': 'How solid', '#clip_ratio': 'How much of a bar is cut away', '#collection_length': 'How many entries a list has', '#collection_index': 'Number of the entry',
  '#custom_text': 'Text in a form with inputs (list custom_form)', '#submit_text': 'Text of the send button', '#gamertag': 'Name of the player',
}
