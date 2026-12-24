import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('the version is written down, with what changed', () => {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }, lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as { version: string }
  expect(version).toMatch(/^\d+\.\d+\.\d+$/)
  expect(lock.version).toBe(version)
  expect(/^## (\S+) \(\d{4}-\d{2}-\d{2}\)$/m.exec(readFileSync('CHANGELOG.md', 'utf8'))?.[1]).toBe(version)
})
