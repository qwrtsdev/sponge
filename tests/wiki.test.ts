import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { markOf, PLACES, type LayoutId } from '../src/core/templates/menus.ts'
import { ENGINES } from '../src/core/templates/servers.ts'
import { PROPERTIES } from '../src/core/ui/data/schema.ts'
import { EXAMPLES, sampleCode } from '../src/wiki/code.ts'
import { WALKS } from '../src/wiki/explain.ts'
import { wikiPage } from '../src/wiki/render.ts'
import { SUPPORT } from '../src/wiki/support.ts'
import { LESSONS } from '../src/wiki/lessons.ts'
import { TOPICS } from '../src/wiki/topics.ts'

const slugs = TOPICS.flatMap((g) => g.topics.map((t) => t.slug)), read = (language: string, slug: string): string => readFileSync(`docs/wiki/${language}/${slug}.md`, 'utf8')
const count = (s: string, what: RegExp): number => (s.match(what) ?? []).length

describe('the wiki', () => {
  it('has every page in both languages, and no page that nothing leads to', () => {
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const l of ['en', 'th']) expect(readdirSync(`docs/wiki/${l}`).sort()).toEqual(slugs.map((s) => `${s}.md`).sort())
  })
  it.each(slugs)('%s says the same in both languages', (slug) => {
    const [en, th] = [read('en', slug), read('th', slug)], parts = (s: string) => ({ headings: count(s, /^## /gm), rows: count(s, /^\|/gm), items: count(s, /^(- |\d\. )/gm), code: count(s, /^```/gm), links: [...s.matchAll(/\]\(([^)]*)\)/g)].map((m) => m[1]), tables: s.match(/\{\{.*?\}\}/g) ?? [] })
    expect(parts(th)).toEqual(parts(en))
    expect(th).toMatch(/[\u0e00-\u0e7f]/)
    // the title comes from the list, so a page has none of its own
    expect(en).not.toMatch(/^# /m)
    // links go to pages that exist, or to safe addresses
    for (const to of parts(en).links) expect(to!.startsWith('#') ? slugs.includes(to!.slice(1).split('/')[0]!) : to!.startsWith('https://'), to).toBe(true)
    // outside sources stand at the end, except for words
    if (slug !== 'words') expect(en.slice(en.lastIndexOf('\n## '))).toMatch(/^\n## References\n/)
  })
  it.each(['en', 'th'] as const)('becomes pages with full tables: %s', (language) => {
    const { nav, articles } = wikiPage(language, read)
    for (const s of slugs) expect([nav.includes(`href="#${s}"`), articles.includes(`<article id="${s}"`)], s).toEqual([true, true])
    expect(articles).not.toMatch(/\{\{|undefined/)
    // every part of a page has an address of its own, and every link to one leads somewhere
    const ids = [...articles.matchAll(/ id="([^"]*)"/g)].map((m) => m[1]!)
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
    expect([...articles.matchAll(/href="#([^"]*)"/g)].map((m) => m[1]!).filter((to) => !ids.includes(to))).toEqual([])
    for (const p of PROPERTIES) expect(articles).toContain(`<code>${p.name}</code>`)
    expect(count(articles, /class="can /g)).toBeGreaterThan(Object.keys(SUPPORT).length * ENGINES.length)
  })
  it('keeps what is made in Sponge apart from the rest', () => {
    // the parts follow each other, and pages about things without tools here say so
    const parts = TOPICS.map((g) => g.part)
    expect(parts).toEqual([...parts].sort())
    for (const l of ['en', 'th'] as const) {
      const { articles } = wikiPage(l, read), says = (slug: string): boolean => articles.slice(articles.indexOf(`<article id="${slug}"`)).split('</article>')[0]!.includes('class="outside')
      expect(TOPICS.flatMap((g) => g.topics.map((t) => [t.slug, says(t.slug)])).filter(([, out]) => out).map(([slug]) => slug)).toEqual(TOPICS.filter((g) => g.part === 2).flatMap((g) => g.topics.map((t) => t.slug)).filter((slug) => slug !== 'tools'))
    }
  })
  it.each(EXAMPLES)('explains every step of the example "%s" in every language', (name) => {
    // a step that points at no line would light up nothing
    const text = (line: string): boolean => !/^\s*(import|use|from|\/\/ (?!Round)|#)/.test(line)
    for (const [e] of ENGINES) for (const s of WALKS[name]!) expect(sampleCode(name, e).split('\n').some((l) => text(l) && s.find.test(l)), `${name} ${e} ${s.find}`).toBe(true)
  })
  it('has a page for every lesson', () => {
    for (const l of LESSONS.flatMap((g) => g.lessons)) expect(slugs, l.slug).toContain(l.page)
  })
  it('knows every menu, with the right number of buttons', () => {
    for (const l of ['en', 'th']) for (const [id, places] of Object.entries(PLACES)) {
      const row = read(l, 'menus').split('\n').find((r) => r.includes(`\`${markOf(id as LayoutId)}\``))
      expect(row, id).toBeDefined()
      if (places && id !== 'confirm') expect(row, id).toContain(`| ${places} |`)
    }
  })
})
