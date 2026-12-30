import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { readNotes } from '../src/core/notes.ts'

it('reads the text of a release, without what is of no interest in the program', () => {
  const body = "## Downloads\r\n\r\n| System | File |\r\n| --- | --- |\r\n**Install this**\r\n\r\n## What's new\r\n\r\n- **Zoom:** press `Ctrl +`\r\n  or two fingers\r\n- See [the wiki](https://spge.qwrts.dev/learn/)\r\n\r\n## Empty\r\n\r\n## Fixed\r\n\r\nTwo things.\r\n1. One\r\n"
  expect(readNotes(body)).toEqual([
    { kind: 'list', items: [[{ text: 'Zoom:', bold: true }, { text: ' press ' }, { text: 'Ctrl +', code: true }, { text: ' or two fingers' }], [{ text: 'See ' }, { text: 'the wiki', link: 'https://spge.qwrts.dev/learn/' }]] },
    { kind: 'head', bits: [{ text: 'Fixed' }] },
    { kind: 'text', bits: [{ text: 'Two things.' }] },
    { kind: 'list', items: [[{ text: 'One' }]] },
  ])
})
it('takes nothing but text and links to the web', () => {
  expect(readNotes('<img src=x onerror=alert(1)>\n[a](javascript:alert(1)) <b>b</b>')).toEqual([{ kind: 'text', bits: [{ text: 'a' }, { text: ') <b>b</b>' }] }])
  expect(readNotes('')).toEqual([])
})
it('the program may ask where the text is', () => {
  const [, host] = /fetch\(`(https:\/\/[^/]+)/.exec(readFileSync('src/editor/News.tsx', 'utf8'))!
  expect(/const DESKTOP = '(.*)'/.exec(readFileSync('vite.config.ts', 'utf8'))![1]!.split(' ')).toContain(host)
})
