import { marked } from 'marked'
import { ANIMATION, BINDING, FIELDS } from '../core/suggest.ts'
import { TH } from '../core/th.ts'
import { ANIMATIONS, BINDINGS, EASINGS, PROPERTIES, TYPES } from '../core/ui/data/schema.ts'
import { CODES } from '../core/ui/text.ts'
import { ENGINES } from '../core/templates/servers.ts'
import { LESSONS } from './lessons.ts'
import { SUPPORT, type Feature } from './support.ts'
import { TOPICS } from './topics.ts'

/** Turns the wiki into HTML while the page is built. Long tables come from the data of the editor, so both always say the same. */
const escaped = (s: string): string => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
const code = (s: string): string => `<code>${escaped(s)}</code>`
const table = (head: string[], rows: string[][]): string => `<div class="scroll wideTable"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`

export function tables(language: 'en' | 'th'): Record<string, string> {
  const tr = (text: string): string => escaped(language === 'th' ? (TH[text] ?? text) : text), th = language === 'th'
  const does = th ? 'ทำอะไร' : 'What it does', name = th ? 'ชื่อ' : 'Name', fields = (file: RegExp, titles: [string, string][]): string => FIELDS.filter((f) => f.file.source === file.source).map((f, i) => `<h3>${titles[i]?.[th ? 1 : 0] ?? ''}</h3>${table([name, does], f.fields.map(([n, help]) => [code(n), tr(help)]))}`).join('')
  return {
    lessons: LESSONS.map((g) => `<h2>${g.title[th ? 1 : 0]}</h2><ul class="lessons">${g.lessons.map((l) => `<li><a href="${th ? '../' : ''}../app/?lesson=${l.slug}" data-lesson="${l.slug}"><strong>${l.title[th ? 1 : 0]}</strong><span class="muted">${l.about[th ? 1 : 0]}</span></a></li>`).join('')}</ul>`).join(''),
    types: table([name, does], Object.entries(TYPES).map(([n, help]) => [code(n), tr(help)])),
    properties: [...new Set(PROPERTIES.map((p) => p.group))].map((g) => `<h2>${tr(g)}</h2>${table([name, does, th ? 'ถ้าไม่เขียน' : 'Without it', th ? 'ใช้กับ' : 'For'], PROPERTIES.filter((p) => p.group === g).map((p) => [code(p.name), tr(p.help), p.standard === undefined ? '' : code(JSON.stringify(p.standard)), (p.on ?? []).map(code).join(' ')]))}`).join(''),
    bindings: table([name, does], BINDING.map(([n, help]) => [code(n), tr(help)])),
    names: table([name, does], Object.entries(BINDINGS).map(([n, help]) => [code(n), tr(help)])),
    animations: table([code('anim_type'), does], Object.entries(ANIMATIONS).map(([n, help]) => [code(n), tr(help)])) + table([name, does], ANIMATION.filter(([n]) => n !== 'anim_type').map(([n, help]) => [code(n), tr(help)])),
    easings: `<p class="names">${EASINGS.map(code).join(' ')}</p>`,
    colors: `<div class="codes">${Object.entries(CODES).map(([c, hex]) => `<div><i style="background:${hex}"></i>${code(`§${c}`)}<span class="muted">${hex}</span></div>`).join('')}</div>`,
    sounds: fields(/^sounds\/sound_definitions\.json$/, [['One sound', 'เสียงหนึ่งเสียง'], ['One file of it', 'ไฟล์หนึ่งไฟล์ของเสียงนั้น']]),
    manifest: fields(/^manifest\.json$/, [['The file', 'ตัวไฟล์'], ['header', 'header'], ['modules', 'modules'], ['metadata', 'metadata']]),
  }
}

/** Which servers can do something, as in the big wikis for browsers: one row for each thing, one column for each server. */
function support(language: 'en' | 'th', which: string[]): string {
  const at = language === 'th' ? 1 : 0, title = `<h2>${at ? 'เซิร์ฟเวอร์ที่รองรับ' : 'Server support'}</h2>`
  if (which[0] === 'pack') return `${title}<p class="every"><i class="can yes"></i>${at ? 'ใช้ได้กับทุกเซิร์ฟเวอร์ และในโลกที่เล่นคนเดียว เพราะเป็นหน้าที่ของแพ็กเท่านั้น' : 'Works on every server, and in your own worlds. Only the pack does this.'}</p>`
  const says = [['No', 'ไม่ได้'], ['Yes', 'ได้'], ['Partly', 'ได้บางส่วน']], notes: string[] = []
  const rows = (which.length ? which : Object.keys(SUPPORT)).map((id) => {
    const f = (SUPPORT as Record<string, Feature>)[id]
    if (!f) throw new Error(`There is no feature "${id}"`)
    return `<tr><th scope="row">${f.name[at]}</th>${ENGINES.map(([e, name]) => {
      const can = f.but?.[e] ?? true, kind = can === true ? 1 : can === false ? 0 : 2
      if (typeof can === 'object') notes.push(`<li>${name.replace(/ \(.*/, '')}, ${f.name[at]}: ${escaped(can[at])}</li>`)
      return `<td><i class="can ${['no', 'yes', 'partly'][kind]}"></i><span class="sr">${says[kind]![at]}</span>${kind === 2 ? `<sup>${notes.length}</sup>` : ''}</td>`
    }).join('')}</tr>`
  }).join('')
  return `${title}<div class="scroll wideTable support"><table><thead><tr><td></td>${ENGINES.map(([, name]) => `<th scope="col"><span>${name.replace(/ \(.*/, '')}</span></th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>${notes.length ? `<ol class="notes">${notes.join('')}</ol>` : ''}`
}

/** {@link read} gets the text of a page. */
export function learnPage(language: 'en' | 'th', read: (slug: string) => string): { nav: string; articles: string } {
  const at = language === 'th' ? 1 : 0, all = TOPICS.flatMap((g) => g.topics), ready = tables(language)
  const nav = TOPICS.map((g) => `<section><h2>${g.title[at]}</h2>${g.topics.map((t) => `<a href="#${t.slug}">${t.title[at]}</a>`).join('')}</section>`).join('')
  const articles = all.map((t, i) => {
    const body = (marked.parse(read(t.slug), { async: false }) as string)
      .replace(/<table>/g, '<div class="scroll wideTable"><table>').replace(/<\/table>/g, '</table></div>')
      .replace(/<p>\{\{support ?([\w ]*)\}\}<\/p>/g, (_, list: string) => support(language, list.split(' ').filter(Boolean)))
      .replace(/<p>\{\{(\w+)\}\}<\/p>/g, (_, n: string) => { if (!ready[n]) throw new Error(`${t.slug}: there is no table "${n}"`); return ready[n] })
      .replace(/<a href="https:/g, '<a class="out" rel="noreferrer" href="https:')
    const step = (to: (typeof all)[number] | undefined, kind: string, word: string): string => (to ? `<a class="${kind}" href="#${to.slug}"><span class="muted">${word}</span>${to.title[at]}</a>` : '')
    return `<article id="${t.slug}"><h1>${t.title[at]}</h1>${body}<nav class="steps" aria-label="${at ? 'หน้าถัดไปและก่อนหน้า' : 'Next and previous page'}">${step(all[i - 1], 'before', at ? 'ก่อนหน้า' : 'Before')}${step(all[i + 1], 'after', at ? 'ถัดไป' : 'Next')}</nav></article>`
  }).join('\n')
  return { nav, articles }
}
