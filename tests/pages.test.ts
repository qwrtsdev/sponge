import { describe, expect, it } from 'vitest'
import { PAGES_TH } from '../src/i18n/pages.th.ts'
import { ADDRESSES, page, translated } from '../tools/pages.ts'

const PAGES = ['', 'privacy/', 'code-signing/', 'wiki/']
/** The same in both languages. */
const NAMES = /^(Sponge|Visit Sponge|Beta|Drawing pixels|Windows|Mac|Fedora|Debian, Ubuntu|\.\w+|AGPL-3\.0|qwrtsdev|PowerNukkitX|Script API|ui:grid:|\"offset\": .*|width=device-width.*|light dark|[^A-Za-z]*)$/

describe('the pages of the website', () => {
  it('have Thai for every text, and nothing left over', () => {
    const used = new Set<string>(), missing = new Set<string>()
    for (const p of PAGES) translated(page(p), (t) => { if (t in PAGES_TH) used.add(t); else if (!NAMES.test(t) && !/[\u0e00-\u0e7f]/.test(t)) missing.add(t); return t })
    expect([...missing]).toEqual([])
    expect(Object.keys(PAGES_TH).filter((k) => !used.has(k))).toEqual([])
  })
  it('lead to each other in their own language, and to the one editor', () => {
    const links = (address: string) => [...page(address).matchAll(/<a [^>]*href="(\.[^"]*)"/g)].map((m) => new URL(m[1]!, `https://x/${address}`).pathname.slice(1))
    for (const p of PAGES) {
      expect(links(p)).toContain(`th/${p}`)
      expect(links(`th/${p}`)).toContain(p)
      for (const l of [...links(p), ...links(`th/${p}`)]) expect([...ADDRESSES, '']).toContain(l)
      for (const l of links(`th/${p}`)) if (l !== p) expect(l === 'app/' || l.startsWith('th/'), `${l} on th/${p}`).toBe(true)
    }
  })
  it('send whoever comes to the old address of the wiki on', () => {
    for (const p of ['learn/', 'th/learn/']) expect(page(p)).toContain('/src/wiki/moved.ts')
  })
})
