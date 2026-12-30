/**
 * Adds the licenses of the Rust libraries to the pages of the desktop app, whose program contains them: node tools/crates.ts
 * Runs before each build of the program. Cargo downloads what is not there yet.
 */
import { execFileSync } from 'node:child_process'
import { appendFileSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

interface Crate { name: string; version: string; license: string | null; repository: string | null; manifest_path: string; source: string | null }
const host = /host: (.*)/.exec(execFileSync('rustc', ['-vV'], { encoding: 'utf8' }))![1]!
const { packages } = JSON.parse(execFileSync('cargo', ['metadata', '--format-version', '1', '--locked', '--filter-platform', host, '--manifest-path', 'desktop/Cargo.toml'], { encoding: 'utf8', maxBuffer: 1 << 28 })) as { packages: Crate[] }

// many of them share the same text, which is written once
const texts = new Map<string, string[]>()
for (const c of packages.filter((p) => p.source)) {
  const dir = dirname(c.manifest_path), files = readdirSync(dir).filter((f) => /^(licen[cs]e|copying|copyright|notice|unlicense)/i.test(f) && !/\.(rs|toml)$/.test(f))
  const name = `${c.name} ${c.version} (${c.license ?? 'see its text'}), source: https://crates.io/crates/${c.name}/${c.version}`
  let any = false
  for (const f of files) {
    let text = ''
    try { text = readFileSync(join(dir, f), 'utf8').replace(/\r/g, '').trim() } catch { continue } // a folder
    any = true
    texts.set(text, [...(texts.get(text) ?? []), name])
  }
  if (!any) texts.set('', [...(texts.get('') ?? []), name])
}
const out = [...texts].sort(([a], [b]) => (a ? 1 : 0) - (b ? 1 : 0)).map(([text, names]) => `\n## Rust: ${names.slice(0, 3).map((n) => n.split(' ')[0]).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}\n\n${[...new Set(names)].map((n) => `- ${n}`).join('\n')}\n\n${text || 'These come without a text of their own. The name of the license is behind each of them.'}\n`)
appendFileSync('desktop/web/licenses.md', out.join(''))
console.log(packages.length, 'Rust libraries,', texts.size, 'texts')
