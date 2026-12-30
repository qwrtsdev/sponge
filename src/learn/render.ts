import { readFileSync } from 'node:fs'
import { Marked } from 'marked'
import { ANIMATION, BINDING, FIELDS } from '../core/suggest.ts'
import { KEYS } from '../core/keys.ts'
import { TH } from '../core/th.ts'
import { ANIMATIONS, BINDINGS, EASINGS, PROPERTIES, TYPES } from '../core/ui/data/schema.ts'
import { CODES } from '../core/ui/text.ts'
import { ENGINES, type Engine } from '../core/templates/servers.ts'
import { allWhys, colored, colorStyles, LANGUAGE_OF, SAMPLE_NAMES, sampleCode, whyOf } from './code.ts'
import { explained, WALKS } from './explain.ts'
import { ICON_NAMES, LOGO_OF, LOGOS, type IconName, type Logo } from './icons.ts'
import { LESSONS, type Lesson } from './lessons.ts'
import { SUPPORT, type Feature } from './support.ts'
import { PARTS, ROUTES, TOPICS } from './topics.ts'

/** A page that is only a text, such as the one about privacy. */
export const plainPage = (text: string): string => quotes(new Marked().parse(text, { async: false }) as string)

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
    shortcuts: KEYS.map(([group, keys], i) => { const title = i ? tr(group) : th ? 'ทุกที่' : 'Everywhere'; return `<h2 id="@/keys-${i + 1}">${title}</h2>${table([th ? 'ปุ่ม' : 'Keys', does], keys.map(([what, key]) => [tr(key).split(', ').map((k) => (keyed(k) || /^[^a-zก-๙]+$/.test(k) ? `<kbd>${k.split(' ').join('</kbd> <kbd>')}</kbd>` : k)).join(th ? ' หรือ ' : ', '), tr(what)]))}` }).join(''),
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
const COPY = ['Copy', 'คัดลอก'] as const, SIGNS = ['copy', 'check'].map((n) => readFileSync(`node_modules/pixelarticons/svg/${n}.svg`, 'utf8').trim()).join('')
const copier = (at: 0 | 1): string => `<button type="button" class="copy" aria-label="${COPY[at]}" title="${COPY[at]}">${SIGNS}</button>`
/** A box with code: what it is above it, and a button that copies it. Its parts explain themselves. */
const box = (text: string, language: string, title: string, at: 0 | 1): string => `<figure class="code"><figcaption><span>${escaped(title)}</span>${copier(at)}</figcaption><pre><code>${colored(text, language, explained(text, language === 'json', at, (t) => (at ? (TH[t] ?? t) : t)))}</code></pre></figure>`
const ENDINGS: Record<string, string> = { js: 'js', java: 'java', php: 'php', py: 'python', go: 'go', json: 'json', yml: 'yaml', toml: 'properties', md: 'text', mcfunction: 'text' }
const FILES: Record<string, string> = { js: 'JavaScript', java: 'Java', php: 'PHP', python: 'Python', go: 'Go', json: 'JSON', yaml: 'YAML', sh: 'Terminal', mcfunction: 'mcfunction' }

/** The same code for one server, or for all of them behind tabs. The choice counts for every box on every page, and in the editor. */
function samples(what: string, engine: string | undefined, at: 0 | 1): string {
  const known = SAMPLE_NAMES.find((n) => n === what)
  if (!known) throw new Error(`There is no code "${what}"`)
  const walk = WALKS[known] ?? [], stepsOf = (line: string): string => walk.flatMap((w, i) => (w.find.test(line) && !/^\s*(import|use|from|\/\/ (?!Round)|#)/.test(line) ? [i + 1] : [])).join(' ')
  const show = (e: Engine): string => { const text = sampleCode(known, e); return `<code>${colored(text, LANGUAGE_OF[e], explained(text, false, at, (t) => t), stepsOf)}</code>` }
  const steps = walk.length ? `<ol class="walk">${walk.map((w, i) => `<li data-s="${i + 1}" tabindex="0">${w.says[at].replace(/`([^`]*)`/g, '<code>$1</code>')}</li>`).join('')}</ol>` : ''
  if (engine) return `<div class="walked"><figure class="code"><figcaption><span>${FILES[LANGUAGE_OF[engine as Engine]]}</span>${copier(at)}</figcaption><pre>${show(engine as Engine)}</pre></figure>${steps}</div>`
  return `<div class="walked"><figure class="code many"><figcaption><label class="engine">${ENGINES.map(([e], i) => `<span data-engine="${e}"${i === 1 ? '' : ' hidden'}>${logo(LOGO_OF[e])}</span>`).join('')}<select aria-label="${at ? 'ซอฟต์แวร์เซิร์ฟเวอร์' : 'Server software'}">${ENGINES.map(([e, name], i) => `<option value="${e}"${i === 1 ? ' selected' : ''}>${name.replace(/ \(.*/, '')}</option>`).join('')}</select></label>${copier(at)}</figcaption>${ENGINES.map(([e], i) => `<pre data-engine="${e}"${i === 1 ? '' : ' hidden'}>${show(e)}</pre>`).join('')}</figure>${steps}</div>`
}

/** Folders and files as a tree. In the text: two spaces for each level, "/" at the end of a folder, and behind two spaces what it is for. */
function tree(text: string): string {
  let html = '', depth = -1
  for (const line of text.trimEnd().split('\n')) {
    const [, pad, name, note] = /^( *)(\S+(?: \S+)*)(?: {2,}(.*))?$/.exec(line)!, level = pad!.length / 2
    html += level > depth ? '<ul>'.repeat(level - depth) : `</li>${'</ul></li>'.repeat(depth - level)}`
    html += `<li class="${name!.endsWith('/') ? 'folder' : 'file'}"><span class="row">${icon(name!.endsWith('/') ? 'folder' : 'file')}<code>${escaped(name!)}</code>${note ? `<span class="muted">${escaped(note)}</span>` : ''}</span>`
    depth = level
  }
  return `<div class="tree">${html}</li>${'</ul></li>'.repeat(depth)}</ul></div>`
}

/** Hard words explain themselves where they stand first on a page. Their meaning comes from the page "Words". */
function wordsIn(html: string, words: readonly (readonly [string, string])[]): string {
  const left = new Map(words.map(([w, m]) => [w.toLowerCase(), m])), skip = /^<\/?(a|code|h1|h2|h3|figure|button|nav|kbd|thead|ol class="walk"|summary)\b/
  let inside = 0
  return html.split(/(<[^>]*>)/).map((part) => {
    if (part.startsWith('<')) { if (skip.test(part)) inside += part.startsWith('</') ? -1 : 1; return part }
    if (inside > 0 || !left.size) return part
    return part.replace(new RegExp(`(?<![\\w-])(${[...left.keys()].map((w) => w.replace(/[-/]/g, '\\$&')).join('|')})(s?)(?![\\w-])`, 'gi'), (all, w: string) => { const m = left.get(w.toLowerCase()); if (!m) return all; left.delete(w.toLowerCase()); return `<span class="ex" tabindex="0" data-w="${whyOf(m)}">${all}</span>` })
  }).join('')
}
/** Quotes and apostrophes as in a book. Not in code, where they mean something. */
function quotes(html: string): string {
  let inside = 0
  return html.split(/(<[^>]*>)/).map((part) => {
    if (/^<\/?(code|pre|kbd|figure|script)\b/.test(part)) { inside += part.startsWith('</') ? -1 : 1; return part }
    return part.startsWith('<') || inside ? part : part.replace(/(?<=^|[\s(])(?:&quot;|")/g, '“').replace(/&quot;|"/g, '”').replace(/(?<=[\p{L}\d])(&#39;|')/gu, '’')
  }).join('')
}
const HARD = ['actionbar', 'binding', 'collection', 'factory', 'glyph', 'hud', 'manifest', 'namespace', 'nine-slice', 'ore ui', 'behavior pack', 'toast', 'sidebar', 'bds', 'tick', 'uuid', 'packet', 'event', 'plugin', 'add-on', 'component', 'molang', 'geometry', 'realms', 'nethernet', 'library']

const logo = (name: Logo): string => (name === 'script' ? icon('script') : `<img class="mark" src="/logos/servers/${name}.webp" width="64" height="64" alt="" loading="lazy" />`)
const icon = (name: IconName): string => `<i class="ic" style="--i:${ICON_NAMES.indexOf(name)}"></i>`
const lessonLink = (l: Lesson, at: 0 | 1): string => `<a href="${at ? '../' : ''}../app/?lesson=${l.slug}" data-lesson="${l.slug}">`

const SEEN: Record<string, readonly [string, string]> = {
  workspace: ['The editor with an open menu. Five numbers mark its parts', 'ตัวแก้ไขที่เปิดเมนูอยู่ มีตัวเลขห้าตัวบอกส่วนต่าง ๆ'], library: ['The library with ready elements', 'คลังชิ้นสำเร็จรูป'], flow: ['Three menus, connected with arrows', 'สามเมนูที่เชื่อมกันด้วยลูกศร'], forms: ['The editor for data-driven forms', 'ตัวแก้ไขฟอร์มแบบ data-driven'], pixels: ['The pixel editor with a crown', 'ตัวแก้ไขพิกเซลกับรูปมงกุฎ'], code: ['Preview and code beside each other', 'พรีวิวและโค้ดเคียงข้างกัน'], mistakes: ['The list of mistakes, with a button that repairs each', 'รายการข้อผิดพลาด แต่ละข้อมีปุ่มซ่อม'], screens: ['One menu on seven screens', 'เมนูเดียวบนเจ็ดจอ'], servercode: ['The window with the code for the server', 'หน้าต่างโค้ดสำหรับเซิร์ฟเวอร์'], assistant: ['The window with the prompt for an AI', 'หน้าต่างพรอมป์ต์สำหรับ AI'], languages: ['A language file as a table', 'ไฟล์ภาษาในรูปตาราง'],
  autolayout: ['Two buttons become an auto layout and move together', 'สองปุ่มกลายเป็นชุดจัดเรียงอัตโนมัติและขยับไปด้วยกัน'], connect: ['An arrow is dragged from a button to a menu', 'ลากลูกศรจากปุ่มไปยังเมนู'], tryit: ['The menu is used as in the game', 'ใช้เมนูเหมือนในเกม'], menus: ['A menu is changed in the preview, then used', 'แก้เมนูในพรีวิวแล้วลองใช้'], textures: ['An icon is painted, and the menu shows it', 'ระบายไอคอนแล้วเมนูแสดงผล'],
}
const seen = (name: string, at: 0 | 1): string => { const s = SEEN[name]; if (!s) throw new Error(`There is no picture "${name}"`); return s[at] }
/** A picture of the editor, in the language and theme of the page. Made by tools/learn-media.ts. */
const shot = (name: string, at: 0 | 1): string => { const src = (theme: string): string => `/learn/${name}-${at ? 'th' : 'en'}-${theme}.webp`; return `<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="${src('dark')}" /><img src="${src('light')}" width="1280" height="${name === 'screens' ? 809 : 800}" alt="${escaped(seen(name, at))}" loading="lazy" /></picture></figure>` }
/** A short film without sound. It runs while it is seen, and stops at a click. */
const clip = (name: string, at: 0 | 1): string => { const big = name === 'menus' || name === 'textures', src = `/${big ? 'landing' : 'learn'}/${name}-${at ? 'th' : 'en'}`; return `<figure class="shot film"><video poster="${src}.webp" width="${big ? 1440 : 1120}" height="${big ? 900 : 700}" muted loop playsinline preload="none" aria-label="${escaped(seen(name, at))}"><source src="${src}.webm" type="video/webm"><source src="${src}.mp4" type="video/mp4"></video><button type="button" class="hold" aria-label="${at ? 'หยุดหรือเล่น' : 'Pause or play'}"></button></figure>` }

/** The first page: ways for a goal, the lessons, and everything there is. */
function home(at: 0 | 1): string {
  const titleOf = (slug: string): string => { const t = ALL.find((x) => x.slug === slug); if (!t) throw new Error(`There is no page "${slug}"`); return t.title[at] }, lessons = LESSONS.flatMap((g) => g.lessons)
  return `<p id="again" hidden>${at ? 'อ่านต่อจากเดิม:' : 'You stopped at'} <a href="#home"></a></p>
<h2>${at ? 'เริ่มจากสิ่งที่อยากทำ' : 'Begin with what you want to do'}</h2>
<div class="routes">${ROUTES.map((r) => `<section>${icon(r.icon)}<h3>${r.title[at]}</h3><p class="muted">${r.about[at]}</p><ol>${r.steps.map((s) => `<li><a href="#${s}">${titleOf(s)}</a></li>`).join('')}</ol></section>`).join('')}</div>
<h2>${at ? 'หรือเรียนในตัวแก้ไข' : 'Or learn inside the editor'}</h2>
<div class="learned"><p>${at ? `${lessons.length} บทเรียนสั้น ๆ พาทำทีละขั้นในแพ็กสำหรับฝึก และบอกว่าทำไม Minecraft ถึงเป็นแบบนั้น` : `${lessons.length} short lessons lead you step by step through a pack for practice, and tell you why Minecraft works that way.`}</p><progress max="${lessons.length}" value="0" aria-label="${at ? 'บทเรียนที่ทำแล้ว' : 'Lessons done'}"></progress><p class="muted small" id="count" data-of="${at ? 'ทำแล้ว {0} จาก {1}' : '{0} of {1} done'}"></p><p class="ends"><a class="btn main" data-next href="${at ? '../' : ''}../app/?lesson=${lessons[0]!.slug}"><span>${at ? 'บทต่อไป:' : 'Next lesson:'}</span> <b>${lessons[0]!.title[at]}</b></a><a class="btn" href="#lessons">${at ? 'บทเรียนทั้งหมด' : 'All lessons'}</a></p></div>
<h2 id="home/all">${at ? 'ทุกหน้า' : 'All pages'}</h2>
${PARTS.map((part, i) => `<h3 class="part">${part.title[at]}</h3><p class="muted about">${part.about[at]}</p><div class="index">${TOPICS.filter((g) => g.part === i).map((g) => `<section><h4>${icon(g.icon)}${g.title[at]}</h4><p class="muted">${g.about[at]}</p><ul>${g.topics.filter((t) => t.slug !== 'home').map((t) => `<li><a href="#${t.slug}">${t.logo ? logo(t.logo) : ''}${t.title[at]}</a></li>`).join('')}</ul></section>`).join('')}</div>`).join('')}`
}

const ALL = TOPICS.flatMap((g) => g.topics)
/** {@link read} gets the text of a page. */
export function learnPage(language: 'en' | 'th', read: (language: 'en' | 'th', slug: string) => string): { nav: string; articles: string } {
  const at = language === 'th' ? 1 : 0, ready = { ...tables(language), home: home(at) }, lessons = LESSONS.flatMap((g) => g.lessons)
  const words = [...read('en', 'words').matchAll(/^\| ([^|]+) \| ([^|]+) \|$/gm)].flatMap(([, en, says], i) => (HARD.includes(en!.toLowerCase()) ? [[en!, (at ? ([...read('th', 'words').matchAll(/^\| ([^|]+) \| ([^|]+) \|$/gm)][i]![2]!) : says!).replaceAll('`', '')] as const] : []))
  const nav = TOPICS.map((g, i) => `${g.part === TOPICS[i - 1]?.part ? '' : `<p class="part">${PARTS[g.part]!.title[at]}</p>`}<details open><summary>${icon(g.icon)}${g.title[at]}</summary>${g.topics.map((t) => `<a href="#${t.slug}">${t.logo ? logo(t.logo) : ''}${t.title[at]}</a>`).join('')}</details>`).join('')
  const marked = new Marked({ renderer: {
    code: ({ text, lang = '' }) => { if (lang === 'tree') return tree(text); const [kind = '', ...title] = lang.split(' '); return box(text, kind, title.join(' ') || (FILES[kind] ?? ''), at) },
    codespan: ({ text }) => (keyed(text) ? `<kbd>${text.split(' ').map(escaped).join('</kbd> <kbd>')}</kbd>` : code(text)),
    link({ href, tokens }) { return `<a href="${escaped(href)}"${href.startsWith('https:') ? ' class="out" rel="noreferrer"' : ''}>${this.parser.parseInline(tokens)}</a>` },
  } })
  const articles = ALL.map((t, i) => {
    // the same address for a part of a page in both languages: from its English heading
    const ids = [...read('en', t.slug).matchAll(/^## (.*)$/gm)].map((m) => `${t.slug}/${m[1]!.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`), titles = ids.values()
    let body = (marked.parse(read(language, t.slug).replace(/^\{\{.*\}\}$/gm, '<!--$&-->'), { async: false }) as string)
      .replace(/<h2>/g, () => `<h2 id="${titles.next().value}">`)
      .replace(/<table>/g, '<div class="scroll wideTable"><table>').replace(/<\/table>/g, '</table></div>')
      .replace(/<!--\{\{support ?([\w ]*)\}\}-->/g, (_, list: string) => support(language, list.split(' ').filter(Boolean)))
      .replace(/<!--\{\{code (\w+) ?(\w*)\}\}-->/g, (_, what: string, engine: string) => samples(what, engine, at))
      .replace(/<!--\{\{file ([\w./-]+)\}\}-->/g, (_, path: string) => box(readFileSync(`docs/learn/code/${path}`, 'utf8').trimEnd(), ENDINGS[path.split('.').pop()!] ?? '', path.slice(path.indexOf('/') + 1), at))
      .replace(/<!--\{\{shot ([\w-]+)\}\}-->/g, (_, name: string) => shot(name, at))
      .replace(/<!--\{\{clip ([\w/-]+)\}\}-->/g, (_, name: string) => clip(name, at))
      .replace(/<!--\{\{live (\w+)\}\}-->/g, (_, name: string) => `<div class="live" data-live="${name}"></div>`)
      .replace(/<!--\{\{(\w+)\}\}-->/g, (_, n: string) => { if (!ready[n as keyof typeof ready]) throw new Error(`${t.slug}: there is no table "${n}"`); return ready[n as keyof typeof ready] })
      .replace(/:(\w+): /g, (all, name: Logo) => (LOGOS.includes(name) ? `${logo(name)}&nbsp;` : all)) // never alone at the end of a line
      .replaceAll('id="@/', `id="${t.slug}/`)
    const parts = [...body.matchAll(/<h2 id="([^"]*)">(.*?)<\/h2>/g)].map(([, id, title]) => `<a href="#${id}">${title}</a>`)
    if (t.slug !== 'words') body = wordsIn(body, words)
    body = quotes(body)
    // a heading leads to itself, so that its address can be sent to somebody
    if (t.slug !== 'home') body = body.replace(/(<h2 id="([^"]*)">)(.*?)<\/h2>/g, '$1<a class="here" href="#$2">$3</a></h2>')
    // small screens have no room for the list at the side
    if (parts.length > 2) body = body.replace(/<p>[\s\S]*?<\/p>/, (first) => `${first}<details class="parts"><summary>${at ? 'ในหน้านี้' : 'On this page'}</summary>${parts.join('')}</details>`)
    const own = lessons.filter((l) => l.page === t.slug)
    if (own.length) body = `<p class="handson">${own.map((l) => `${lessonLink(l, at).replace('<a ', '<a class="btn" ')}${at ? 'บทเรียน:' : 'Lesson:'} <b>${l.title[at]}</b></a>`).join('')}</p>${body}`
    // whoever comes from a search sees at once that this is not made in the editor
    if (t.slug !== 'tools' && TOPICS.find((g) => g.topics.includes(t))!.part === 2) body = `<p class="outside muted">${at ? 'Sponge ไม่มีเครื่องมือเฉพาะสำหรับสิ่งนี้ แต่เปิดไฟล์เป็นข้อความได้' : 'Sponge has no tools of its own for this, but it opens the files as text.'} <a href="#tools">${at ? 'โปรแกรมที่ใช้ทำ' : 'Programs for it'}</a></p>${body}`
    const step = (to: (typeof ALL)[number] | undefined, kind: string, word: string): string => (to ? `<a class="${kind}" href="#${to.slug}"><span class="muted">${word}</span>${to.title[at]}</a>` : '')
    const toc = parts.length > 1 ? `<nav class="toc" aria-label="${at ? 'ในหน้านี้' : 'On this page'}"><p>${at ? 'ในหน้านี้' : 'On this page'}</p>${parts.join('')}</nav>` : ''
    return `<article id="${t.slug}"${t.slug === 'home' ? ' class="overview"' : ''}><div class="text"><h1>${t.slug === 'home' ? (at ? 'เรียนรู้' : 'Learn') : `${t.logo ? logo(t.logo) : ''}${t.title[at]}`}</h1>${body}${['home', 'lessons'].includes(t.slug) ? '' : `<p class="fix"><a class="out" href="https://github.com/qwrtsdev/sponge/edit/main/docs/learn/${language}/${t.slug}.md" rel="noreferrer">${at ? 'เสนอแก้ไขหน้านี้' : 'Suggest a change'}</a></p>`}<nav class="steps" aria-label="${at ? 'หน้าถัดไปและก่อนหน้า' : 'Next and previous page'}">${step(ALL[i - 1], 'before', at ? 'ก่อนหน้า' : 'Before')}${step(ALL[i + 1], 'after', at ? 'ถัดไป' : 'Next')}</nav></div>${toc}</article>`
  }).join('\n')
  return { nav, articles: `<style>${colorStyles()}</style>\n${articles}\n<script type="application/json" id="whys">${JSON.stringify(allWhys()).replaceAll('<', '\\u003c')}</script>` }
}
