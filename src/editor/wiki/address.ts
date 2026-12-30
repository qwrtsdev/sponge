import { language } from '../../i18n/tr.ts'
import { wikiAt, TOPICS } from '../../wiki/topics.ts'
import type { MenuItem } from '../kit.tsx'
import { SITE } from '../site.ts'

export const wikiUrl = (slug = ''): string => SITE + wikiAt(language, slug)
/** The topics of the wiki, grouped as in its own list, with a line between its parts. */
export const wikiItems = (read: (slug: string) => void): (MenuItem | null)[] => TOPICS.flatMap((g, i) => [...(i && g.part !== TOPICS[i - 1]!.part ? [null] : []), { label: g.title[language === 'th' ? 1 : 0], items: g.topics.map((t) => ({ label: t.title[language === 'th' ? 1 : 0], run: () => read(t.slug) })) }])
