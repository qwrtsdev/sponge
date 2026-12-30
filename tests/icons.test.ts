import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { ICONS } from '../src/editor/icons.ts'

it('every icon that the editor names is there', () => {
  const missing = new Set<string>()
  for (const f of readdirSync('src/editor', { recursive: true, encoding: 'utf8' }).filter((p) => /\.tsx?$/.test(p))) {
    const text = readFileSync(`src/editor/${f}`, 'utf8')
    // icon="x", icon: 'x', <Icon name="x", and both sides of a choice such as icon={on ? 'eye' : 'eye-off'}
    for (const [, one, choice] of text.matchAll(/(?:\bicon(?:=|: )|<Icon name=)(?:["']([\w-]+)["']|\{([^}]*)\}|)/g)) for (const name of one ? [one] : [...(choice ?? '').matchAll(/[?:] '([\w-]+)'/g)].map((m) => m[1]!)) if (!ICONS[name]) missing.add(`${f}: ${name}`)
  }
  expect([...missing]).toEqual([])
})
