import { expect, test } from 'vitest'
import { latest } from '../tools/latest.ts'

const files = ['Sponge_2.0.0_x64-setup.exe', 'Sponge.app.tar.gz', 'Sponge_2.0.0_amd64.AppImage', 'Sponge_2.0.0_amd64.deb', 'Sponge-2.0.0-1.x86_64.rpm'], all = [...files, ...files.map((f) => `${f}.sig`), 'Sponge_2.0.0_universal.dmg']

test('every system finds its own file of the release, with its signature', () => {
  const { version, platforms } = latest('2.0.0', all, (n) => `signed ${n}\n`)
  expect(version).toBe('2.0.0')
  expect(platforms['linux-x86_64-rpm']).toEqual({ signature: 'signed Sponge-2.0.0-1.x86_64.rpm.sig', url: 'https://github.com/qwrtsdev/sponge/releases/download/v2.0.0/Sponge-2.0.0-1.x86_64.rpm' })
  expect(platforms['darwin-aarch64']!.url).toMatch(/Sponge\.app\.tar\.gz$/)
  expect(Object.keys(platforms)).toHaveLength(9)
})

test('nothing is made of a release that is not complete', () => {
  expect(() => latest('2.0.0', all.filter((f) => !f.endsWith('.deb')), String)).toThrow('one .deb')
  expect(() => latest('2.0.0', all.filter((f) => f !== 'Sponge.app.tar.gz.sig'), String)).toThrow('not signed')
  expect(() => latest('2.0.1', all, String)).toThrow('not version 2.0.1')
})
