import { Marked } from 'marked'
import { ANIMATION, BINDING, FIELDS } from '../core/suggest.ts'
import { TH } from '../core/th.ts'
import { ANIMATIONS, BINDINGS, EASINGS, PROPERTIES, TYPES } from '../core/ui/data/schema.ts'
import { CODES } from '../core/ui/text.ts'
import { ENGINES, type Engine } from '../core/templates/servers.ts'
import { colored, colorStyles, LANGUAGE_OF, SAMPLE_NAMES, sampleCode } from './code.ts'
import { ICON_NAMES, LOGO_OF, LOGOS, type IconName, type Logo } from './icons.ts'
import { LESSONS, type Lesson } from './lessons.ts'
import { SUPPORT, type Feature } from './support.ts'
import { ROUTES, TOPICS } from './topics.ts'

/** Turns the wiki into HTML while the page is built. Long tables come from the data of the editor, so both always say the same. */
const escaped = (s: string): string => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
const code = (s: string): string => `<code>${escaped(s)}</code>`
const table = (head: string[], rows: string[][]): string => `<div class="scroll wideTable"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`

export function tables(language: 'en' | 'th'): Record<string, string> {
  const tr = (text: string): string => escaped(language === 'th' ? (TH[text] ?? text) : text), th = language === 'th'
  const does = th ? 'ทำอะไร' : 'What it does', name = th ? 'ชื่อ' : 'Name', fields = (file: RegExp, titles: [string, string][]): string => FIELDS.filter((f) => f.file.source === file.source).map((f, i) => `<h3>${titles[i]?.[th ? 1 : 0] ?? ''}</h3>${table([name, does], f.fields.map(([n, help]) => [code(n), tr(help)]))}`).join('')
  return {
    lessons: LESSONS.map((g) => `<section class="course"><h2>${g.title[th ? 1 : 0]}</h2><p class="muted">${g.about[th ? 1 : 0]}</p><ol class="lessons">${g.lessons.map((l) => `<li>${lessonLink(l, th ? 1 : 0).replace('>', ` data-award="${escaped(l.award[th ? 1 : 0])}">`)}<i class="badge">${icon(l.slug as IconName)}</i><strong>${l.title[th ? 1 : 0]}</strong><span class="muted">${l.about[th ? 1 : 0]}</span></a></li>`).join('')}</ol></section>`).join(''),
    types: table([name, does], Object.entries(TYPES).map(([n, help]) => [code(n), tr(help)])),
    properties: [...new Set(PROPERTIES.map((p) => p.group))].map((g) => `<h2 id="@/${g.toLowerCase().replace(/\W+/g, '-')}">${tr(g)}</h2>${table([name, does, th ? 'ถ้าไม่เขียน' : 'Without it', th ? 'ใช้กับ' : 'For'], PROPERTIES.filter((p) => p.group === g).map((p) => [code(p.name), tr(p.help), p.standard === undefined ? '' : code(JSON.stringify(p.standard)), (p.on ?? []).map(code).join(' ')]))}`).join(''),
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
  const at = language === 'th' ? 1 : 0, title = `<h2 id="@/support">${at ? 'เซิร์ฟเวอร์ที่รองรับ' : 'Server support'}</h2>`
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
  return `${title}<div class="scroll wideTable support"><table><thead><tr><td></td>${ENGINES.map(([e, name]) => `<th scope="col">${logo(LOGO_OF[e])}<span>${name.replace(/ \(.*/, '')}</span></th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>${notes.length ? `<ol class="notes">${notes.join('')}</ol>` : ''}`
}

const keyed = (s: string): boolean => /^(Ctrl|Shift|Alt|Cmd|Del|Esc|Enter|Space|F\d{1,2}|[A-Z])( (Shift|Alt|Space|[A-Z]|F\d{1,2}))*$/.test(s)
const COPY = ['Copy', 'คัดลอก'] as const
/** A box with code: what it is above it, and a button that copies it. */
const box = (text: string, language: string, title: string, at: 0 | 1): string => `<figure class="code"><figcaption><span>${escaped(title)}</span><button type="button" class="copy">${COPY[at]}</button></figcaption><pre><code>${colored(text, language)}</code></pre></figure>`
const FILES: Record<string, string> = { js: 'JavaScript', java: 'Java', php: 'PHP', python: 'Python', go: 'Go', json: 'JSON', yaml: 'YAML', sh: 'Terminal', mcfunction: 'mcfunction' }

/** The same code for one server, or for all of them behind tabs. The choice counts for every box on every page, and in the editor. */
function samples(what: string, engine: string | undefined, at: 0 | 1): string {
  const known = SAMPLE_NAMES.find((n) => n === what)
  if (!known) throw new Error(`There is no code "${what}"`)
  if (engine) return box(sampleCode(known, engine as Engine), LANGUAGE_OF[engine as Engine], FILES[LANGUAGE_OF[engine as Engine]]!, at)
  return `<figure class="code many"><figcaption><div role="tablist" aria-label="${at ? 'ซอฟต์แวร์เซิร์ฟเวอร์' : 'Server software'}">${ENGINES.map(([e, name], i) => `<button type="button" role="tab" data-engine="${e}" aria-selected="${i === 1}">${logo(LOGO_OF[e])}${name.replace(/ \(.*/, '')}</button>`).join('')}</div><button type="button" class="copy">${COPY[at]}</button></figcaption>${ENGINES.map(([e], i) => `<pre role="tabpanel" data-engine="${e}"${i === 1 ? '' : ' hidden'}><code>${colored(sampleCode(known, e), LANGUAGE_OF[e])}</code></pre>`).join('')}</figure>`
}

const logo = (name: Logo): string => (name === 'script' ? icon('script') : `<img class="mark" src="/logos/servers/${name}.webp" width="64" height="64" alt="" loading="lazy" />`)
const icon = (name: IconName): string => `<i class="ic" style="--i:${ICON_NAMES.indexOf(name)}"></i>`
const lessonLink = (l: Lesson, at: 0 | 1): string => `<a href="${at ? '../' : ''}../app/?lesson=${l.slug}" data-lesson="${l.slug}">`

/** The first page: ways for a goal, the lessons, and everything there is. */
function home(at: 0 | 1): string {
  const titleOf = (slug: string): string => { const t = ALL.find((x) => x.slug === slug); if (!t) throw new Error(`There is no page "${slug}"`); return t.title[at] }, lessons = LESSONS.flatMap((g) => g.lessons)
  return `<h2>${at ? 'เริ่มจากสิ่งที่อยากทำ' : 'Begin with what you want to do'}</h2>
<div class="routes">${ROUTES.map((r) => `<section>${icon(r.icon)}<h3>${r.title[at]}</h3><p class="muted">${r.about[at]}</p><ol>${r.steps.map((s) => `<li><a href="#${s}">${titleOf(s)}</a></li>`).join('')}</ol></section>`).join('')}</div>
<h2>${at ? 'หรือเรียนในตัวแก้ไข' : 'Or learn inside the editor'}</h2>
<div class="learned"><p>${at ? `${lessons.length} บทเรียนสั้น ๆ พาทำทีละขั้นในแพ็กสำหรับฝึก และบอกว่าทำไม Minecraft ถึงเป็นแบบนั้น` : `${lessons.length} short lessons lead you step by step through a pack for practice, and tell you why Minecraft works that way.`}</p><progress max="${lessons.length}" value="0" aria-label="${at ? 'บทเรียนที่ทำแล้ว' : 'Lessons done'}"></progress><p class="muted small" id="count" data-of="${at ? 'ทำแล้ว {0} จาก {1}' : '{0} of {1} done'}"></p><p class="ends"><a class="btn main" data-next href="${at ? '../' : ''}../app/?lesson=${lessons[0]!.slug}"><span>${at ? 'บทต่อไป:' : 'Next lesson:'}</span> <b>${lessons[0]!.title[at]}</b></a><a class="btn" href="#lessons">${at ? 'บทเรียนทั้งหมด' : 'All lessons'}</a></p></div>
<h2>${at ? 'ทุกหน้า' : 'All pages'}</h2>
<div class="index">${TOPICS.map((g) => `<section><h3>${icon(g.icon)}${g.title[at]}</h3><p class="muted">${g.about[at]}</p><ul>${g.topics.filter((t) => t.slug !== 'home').map((t) => `<li><a href="#${t.slug}">${t.logo ? logo(t.logo) : ''}${t.title[at]}</a></li>`).join('')}</ul></section>`).join('')}</div>`
}

const ALL = TOPICS.flatMap((g) => g.topics)
/** {@link read} gets the text of a page. */
export function learnPage(language: 'en' | 'th', read: (language: 'en' | 'th', slug: string) => string): { nav: string; articles: string } {
  const at = language === 'th' ? 1 : 0, ready = { ...tables(language), home: home(at) }, lessons = LESSONS.flatMap((g) => g.lessons)
  const nav = TOPICS.map((g) => `<details open><summary>${icon(g.icon)}${g.title[at]}</summary>${g.topics.map((t) => `<a href="#${t.slug}">${t.logo ? logo(t.logo) : ''}${t.title[at]}</a>`).join('')}</details>`).join('')
  const marked = new Marked({ renderer: {
    code: ({ text, lang = '' }) => { const [kind = '', ...title] = lang.split(' '); return box(text, kind, title.join(' ') || (FILES[kind] ?? ''), at) },
    codespan: ({ text }) => (keyed(text) ? `<kbd>${text.split(' ').map(escaped).join('</kbd> <kbd>')}</kbd>` : code(text)),
    link({ href, tokens }) { return `<a href="${escaped(href)}"${href.startsWith('https:') ? ' class="out" rel="noreferrer"' : ''}>${this.parser.parseInline(tokens)}</a>` },
  } })
  const articles = ALL.map((t, i) => {
    // the same address for a part of a page in both languages: from its English heading
    const ids = [...read('en', t.slug).matchAll(/^## (.*)$/gm)].map((m) => `${t.slug}/${m[1]!.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`), titles = ids.values()
    let body = (marked.parse(read(language, t.slug), { async: false }) as string)
      .replace(/<h2>/g, () => `<h2 id="${titles.next().value}">`)
      .replace(/<table>/g, '<div class="scroll wideTable"><table>').replace(/<\/table>/g, '</table></div>')
      .replace(/<p>\{\{support ?([\w ]*)\}\}<\/p>/g, (_, list: string) => support(language, list.split(' ').filter(Boolean)))
      .replace(/<p>\{\{code (\w+) ?(\w*)\}\}<\/p>/g, (_, what: string, engine: string) => samples(what, engine, at))
      .replace(/<p>\{\{(\w+)\}\}<\/p>/g, (_, n: string) => { if (!ready[n as keyof typeof ready]) throw new Error(`${t.slug}: there is no table "${n}"`); return ready[n as keyof typeof ready] })
      .replace(/:(\w+):(?= )/g, (all, name: Logo) => (LOGOS.includes(name) ? logo(name) : all))
      .replaceAll('id="@/', `id="${t.slug}/`)
    const parts = [...body.matchAll(/<h2 id="([^"]*)">(.*?)<\/h2>/g)].map(([, id, title]) => `<a href="#${id}">${title}</a>`)
    const own = lessons.filter((l) => l.page === t.slug)
    if (own.length) body = `<p class="handson">${own.map((l) => `${lessonLink(l, at).replace('<a ', '<a class="btn" ')}${at ? 'บทเรียน:' : 'Lesson:'} <b>${l.title[at]}</b></a>`).join('')}</p>${body}`
    const step = (to: (typeof ALL)[number] | undefined, kind: string, word: string): string => (to ? `<a class="${kind}" href="#${to.slug}"><span class="muted">${word}</span>${to.title[at]}</a>` : '')
    const toc = parts.length > 1 ? `<nav class="toc" aria-label="${at ? 'ในหน้านี้' : 'On this page'}"><p>${at ? 'ในหน้านี้' : 'On this page'}</p>${parts.join('')}</nav>` : ''
    return `<article id="${t.slug}"${t.slug === 'home' ? ' class="overview"' : ''}><div class="text"><h1>${t.slug === 'home' ? (at ? 'เรียนรู้' : 'Learn') : `${t.logo ? logo(t.logo) : ''}${t.title[at]}`}</h1>${body}<nav class="steps" aria-label="${at ? 'หน้าถัดไปและก่อนหน้า' : 'Next and previous page'}">${step(ALL[i - 1], 'before', at ? 'ก่อนหน้า' : 'Before')}${step(ALL[i + 1], 'after', at ? 'ถัดไป' : 'Next')}</nav></div>${toc}</article>`
  }).join('\n')
  return { nav, articles: `<style>${colorStyles()}</style>\n${articles}` }
}
