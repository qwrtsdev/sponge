import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { markOf, PLACES, type LayoutId } from '../src/core/templates/menus.ts'
import { ENGINES } from '../src/core/templates/servers.ts'
import { PROPERTIES } from '../src/core/ui/data/schema.ts'
import { learnPage } from '../src/learn/render.ts'
import { SUPPORT } from '../src/learn/support.ts'
import { TOPICS } from '../src/learn/topics.ts'

const slugs = TOPICS.flatMap((g) => g.topics.map((t) => t.slug)), read = (language: string, slug: string): string => readFileSync(`docs/learn/${language}/${slug}.md`, 'utf8')
const count = (s: string, what: RegExp): number => (s.match(what) ?? []).length

describe('the wiki', () => {
  it('has every page in both languages, and no page that nothing leads to', () => {
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const l of ['en', 'th']) expect(readdirSync(`docs/learn/${l}`).sort()).toEqual(slugs.map((s) => `${s}.md`).sort())
  })
  it.each(slugs)('%s says the same in both languages', (slug) => {
    const [en, th] = [read('en', slug), read('th', slug)], parts = (s: string) => ({ headings: count(s, /^## /gm), rows: count(s, /^\|/gm), items: count(s, /^(- |\d\. )/gm), code: count(s, /^```/gm), links: [...s.matchAll(/\]\(([^)]*)\)/g)].map((m) => m[1]), tables: s.match(/\{\{.*?\}\}/g) ?? [] })
    expect(parts(th)).toEqual(parts(en))
    expect(th).toMatch(/[\u0e00-\u0e7f]/)
    // the title comes from the list, so a page has none of its own
    expect(en).not.toMatch(/^# /m)
    // links go to pages that exist, or to safe addresses
    for (const to of parts(en).links) expect(to!.startsWith('#') ? slugs.includes(to!.slice(1)) : to!.startsWith('https://'), to).toBe(true)
    // outside sources stand at the end, except for words
    if (slug !== 'words') expect(en.slice(en.lastIndexOf('\n## '))).toMatch(/^\n## References\n/)
  })
  it.each(['en', 'th'] as const)('becomes pages with full tables: %s', (language) => {
    const { nav, articles } = learnPage(language, (slug) => read(language, slug))
    for (const s of slugs) expect([nav.includes(`href="#${s}"`), articles.includes(`<article id="${s}">`)], s).toEqual([true, true])
    expect(articles).not.toMatch(/\{\{|undefined/)
    for (const p of PROPERTIES) expect(articles).toContain(`<code>${p.name}</code>`)
    expect(count(articles, /class="can /g)).toBeGreaterThan(Object.keys(SUPPORT).length * ENGINES.length)
  })
  it('knows every menu, with the right number of buttons', () => {
    for (const l of ['en', 'th']) for (const [id, places] of Object.entries(PLACES)) {
      const row = read(l, 'menus').split('\n').find((r) => r.includes(`\`${markOf(id as LayoutId)}\``))
      expect(row, id).toBeDefined()
      if (places && id !== 'confirm') expect(row, id).toContain(`| ${places} |`)
    }
  })
})
