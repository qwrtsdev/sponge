/**
 * Makes src/core/ui/data/thaiLetters.ts from Makham 8, a Thai pixel font by Salahuddin Benno (SIL Open Font License 1.1, see
 * public/licenses/makham-OFL.txt): node tools/thai-letters.ts easyfont/samples/fonts/makham-8.easyfont
 */
import { readFileSync, writeFileSync } from 'node:fs'

const out: string[] = []
for (const part of readFileSync(process.argv[2]!, 'utf8').split(/^g /m).slice(1)) {
  const [head, ...rows] = part.trim().split(/\r?\n/), [name, top] = head!.split(' '), char = name!.startsWith('U+') ? String.fromCodePoint(parseInt(name!.slice(2), 16)) : name!
  // the letters without a tail, for a vowel below them
  const key = { '\uf70f': 'ญ-', '\uf700': 'ฐ-' }[char] ?? char
  if (/^[\u0e01-\u0e5b]/.test(key)) out.push(`  '${key}': '${top} ${rows.join('/')}',`)
}
writeFileSync('src/core/ui/data/thaiLetters.ts', `/** Thai pixel letters: Makham 8 by Salahuddin Benno, SIL Open Font License 1.1. The first row, then all rows. Made by tools/thai-letters.ts. */\nexport const THAI: Readonly<Record<string, string>> = {\n${out.join('\n')}\n}\n`)
console.log(out.length, 'letters')
