// node tools/latest.ts <folder with everything the builds made> <folder for the release>
// Puts the files of a release together, with latest.json: that is what the program reads to find a newer version of itself.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Which file each system updates itself with. Without the kind of package at the end: for a program that does not know its own. */
const UPDATES: [ending: string, systems: string[]][] = [
  ['.exe', ['windows-x86_64', 'windows-x86_64-nsis']],
  ['.app.tar.gz', ['darwin-x86_64', 'darwin-aarch64', 'darwin-x86_64-app', 'darwin-aarch64-app']],
  ['.AppImage', ['linux-x86_64-appimage']],
  ['.deb', ['linux-x86_64-deb']],
  ['.rpm', ['linux-x86_64-rpm']],
]

/** {@link read} gives the text of a file. Everything has to be there: a system that is missing would never hear of the version. */
export function latest(version: string, names: string[], read: (name: string) => string): { version: string; platforms: Record<string, { signature: string; url: string }> } {
  const platforms: Record<string, { signature: string; url: string }> = {}
  for (const [ending, systems] of UPDATES) {
    const [name, second] = names.filter((n) => n.endsWith(ending))
    if (!name || second) throw new Error(`There should be one ${ending}, not ${second ? 'several' : 'none'}`)
    if (!names.includes(`${name}.sig`)) throw new Error(`${name} is not signed`)
    // the name of the program for Macs has no version in it
    if (!name.includes(version) && ending !== '.app.tar.gz') throw new Error(`${name} is not version ${version}`)
    for (const s of systems) platforms[s] = { signature: read(`${name}.sig`).trim(), url: `https://github.com/qwrtsdev/sponge/releases/download/v${version}/${name}` }
  }
  return { version, platforms }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [from, to] = process.argv.slice(2) as [string, string], { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
  const files = new Map(readdirSync(from, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => [basename(f.name), join(f.parentPath, f.name)]))
  const text = JSON.stringify(latest(version, [...files.keys()], (n) => readFileSync(files.get(n)!, 'utf8')), null, 2)
  mkdirSync(to, { recursive: true })
  for (const [name, path] of files) if (!name.endsWith('.sig')) copyFileSync(path, join(to, name))
  writeFileSync(join(to, 'latest.json'), `${text}\n`)
  console.log(readdirSync(to).join('\n'))
}
