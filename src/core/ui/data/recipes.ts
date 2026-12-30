import { tr } from '../../../i18n/tr.ts'
import type { JsonObject } from '../../json.ts'

/** Bindings that are needed again and again, ready to use. */
export const BINDING_RECIPES: { name: string; note: string; bindings: JsonObject[] }[] = [
  { name: tr('Show only when the title contains a word'), note: tr('For choosing a layout from the server'), bindings: [{ binding_name: '#title_text' }, { binding_type: 'view', source_property_name: "(not ((#title_text - 'shop') = #title_text))", target_property_name: '#visible' }] },
  { name: tr('Text of a form button'), note: tr('Needs a list form_buttons above it'), bindings: [{ binding_name: '#form_button_text', binding_type: 'collection', binding_collection_name: 'form_buttons' }] },
  { name: tr('Picture of a form button'), note: tr('Hidden while there is none'), bindings: [{ binding_name: '#form_button_texture', binding_name_override: '#texture', binding_type: 'collection', binding_collection_name: 'form_buttons' }, { binding_name: '#form_button_texture_file_system', binding_name_override: '#texture_file_system', binding_type: 'collection', binding_collection_name: 'form_buttons' }, { binding_type: 'view', source_property_name: "(not ((#texture = '') or (#texture = 'loading')))", target_property_name: '#visible' }] },
  { name: tr('Hide a button without text'), note: tr('For layouts with a fixed number of places'), bindings: [{ binding_name: '#form_button_text', binding_type: 'collection', binding_collection_name: 'form_buttons' }, { binding_type: 'view', source_property_name: "(not (#form_button_text = ''))", target_property_name: '#visible' }] },
  { name: tr('Tell the server which button was pressed'), note: tr('Every form button needs this'), bindings: [{ binding_type: 'collection_details', binding_collection_name: 'form_buttons' }] },
  { name: tr('Hide it when another element is hidden'), note: tr('Write the name of that element'), bindings: [{ binding_type: 'view', source_control_name: 'name', source_property_name: '(#visible)', target_property_name: '#visible' }] },
]
