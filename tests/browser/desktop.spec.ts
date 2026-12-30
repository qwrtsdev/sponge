import { expect, test } from '@playwright/test'

type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
declare const window: Any

/** The other half of the program (desktop/src/folders.rs), over a disk that is only a map. */
const program = (): void => {
  const text = (s: string): Uint8Array => new TextEncoder().encode(s), disk = new Map<string, { bytes: Uint8Array; modified: number }>()
  const put = (path: string, bytes: Uint8Array): number => (disk.set(path, { bytes: bytes.slice(), modified: (window.clock = (window.clock ?? 1000) + 1) }), window.clock)
  put('/home/me/My pack/manifest.json', text(JSON.stringify({ format_version: 2, header: { name: 'From the disk', description: '', uuid: 'a5a8a1f2-9c37-4b0c-8a4e-0b5f1f0a7d11', version: [1, 0, 0], min_engine_version: [1, 21, 0] }, modules: [{ type: 'resources', uuid: 'b5a8a1f2-9c37-4b0c-8a4e-0b5f1f0a7d12', version: [1, 0, 0] }] })))
  put('/home/me/My pack/texts/en_US.lang', text('a=One\n'))
  Object.assign(window, { disk, saved: [], told: [], ends: [], put: (p: string, s: string) => put(p, text(s)), at: (p: string) => { const f = disk.get(p); return f ? new TextDecoder().decode(f.bytes) : null } })
  window.__TAURI_INTERNALS__ = {
    invoke: async (command: string, args: Any, more: Any) => {
      const head = (n: string): string => decodeURIComponent(more.headers[n])
      if (command === 'pick') return '/home/me/My pack'
      if (command === 'allowed') return args.path === '/home/me/My pack'
      if (command === 'read') return disk.get(args.path)!.bytes.slice().buffer
      if (command === 'write') return put(head('path'), args)
      if (command === 'remove') return void disk.delete(args.path)
      if (command === 'here' || command === 'leave') return void window.ends.push(command)
      if (command === 'newest') return window.newest?.() ?? null
      if (command === 'update') return window.update()
      if (command === 'discord') return window.told.push(args.doing), true
      if (command === 'save') return window.saved.push([head('name'), args.length]), `/home/me/Downloads/${head('name')}`
      if (command !== 'list') throw new Error(command)
      const inside = [...disk].filter(([p]) => p.startsWith(`${args.path}/`)).map(([p, f]) => [p.slice(args.path.length + 1), f] as const)
      return [...new Map(inside.map(([p, f]) => [p.split('/')[0], { name: p.split('/')[0], dir: p.includes('/'), modified: f.modified }])).values()]
    },
  }
}

test('as a program, Sponge works in a folder of the disk, finds it again, and asks where an export goes', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.length || (sessionStorage.setItem('begun', '1'), localStorage.setItem('sponge:general', JSON.stringify({ welcome: false, discordKnown: true, lang: 'en' }))))
  await page.addInitScript(program)
  await page.goto('/app/')
  await page.getByRole('button', { name: 'Open pack folder' }).click()
  await expect.poll(() => page.evaluate(() => window.ws.pack?.text('texts/en_US.lang'))).toBe('a=One\n')
  // a change goes back into its file, and a new file makes its folders
  await page.evaluate(async () => { const { ws } = window; ws.pack.editText('texts/en_US.lang', 'x', 'a=Two\n'); ws.pack.editText('ui/new/a.json', 'x', '{}'); await ws.save() })
  expect(await page.evaluate(() => [window.at('/home/me/My pack/texts/en_US.lang'), window.at('/home/me/My pack/ui/new/a.json')])).toEqual(['a=Two\n', '{}'])
  // what another program changes comes in when the window is looked at again
  await page.evaluate(() => { window.put('/home/me/My pack/texts/en_US.lang', 'a=Three\n'); window.dispatchEvent(new Event('focus')) })
  await expect.poll(() => page.evaluate(() => window.ws.pack.text('texts/en_US.lang'))).toBe('a=Three\n')
  await page.evaluate(() => window.ws.close())
  await page.getByRole('button', { name: /From the disk|My pack/ }).first().click()
  await expect.poll(() => page.evaluate(() => window.ws.pack?.text('texts/en_US.lang'))).toBeTruthy()
  await page.keyboard.press('Escape')
  await page.locator('[data-tour=menu]').click()
  await page.getByRole('menuitem', { name: 'Export .mcpack' }).first().click()
  await expect.poll(() => page.evaluate(() => window.saved.length)).toBe(1)
  expect(await page.evaluate(() => [/\.mcpack$/.test(window.saved[0][0]), window.saved[0][1] > 200])).toEqual([true, true])
})

test('the program tells of a newer version, installs it, and can be told to wait or not to look', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.length || (sessionStorage.setItem('begun', '1'), localStorage.setItem('sponge:general', JSON.stringify({ welcome: false, discordKnown: true, lang: 'en' }))))
  await page.addInitScript(program)
  await page.addInitScript(() => Object.assign(window, { looked: 0, installed: 0, newest: () => (window.looked++, '9.9.9'), update: () => { window.installed++; for (const detail of [40, 73]) document.dispatchEvent(new CustomEvent('sponge:update', { detail })); return new Promise((_, no) => (window.fail = no)) } }))
  await page.goto('/app/')
  const note = page.locator('.newer'), settings = async () => { await page.getByRole('button', { name: 'Settings' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Help' }).click() }
  await expect(note).toHaveText(/^Sponge 9\.9\.9New version available/)
  // what is new comes from GitHub, and only now. The first time it does not answer
  let asked = 0
  await page.route('https://api.github.com/**', (r) => (asked++ ? r.fulfill({ json: { body: "## Downloads\n\n| a |\n\n## What's new\n\n- **Zoom:** two fingers\n" } }) : r.abort()))
  await note.getByRole('button', { name: 'What’s new' }).click()
  const news = page.getByRole('dialog', { name: 'What’s new in 9.9.9' })
  await expect(news).toContainText('GitHub did not answer')
  await news.getByRole('button', { name: 'Close' }).click()
  await note.getByRole('button', { name: 'What’s new' }).click()
  await expect(news.locator('li')).toHaveText(['Zoom: two fingers'])
  await expect(news).not.toContainText('Downloads')
  await news.getByRole('button', { name: 'Close' }).click()
  await note.getByRole('button', { name: 'Update' }).click()
  await expect(note).toContainText('73%')
  await expect(note.getByRole('progressbar', { name: 'Downloading' })).toHaveAttribute('value', '73')
  await expect(note.getByRole('button')).toHaveCount(0)
  await page.evaluate(() => window.fail('no network'))
  await expect(note).toContainText('The update did not work')
  // later: not in the way, but the settings still have it
  await note.getByRole('button', { name: 'Later' }).click()
  await expect(note).toHaveCount(0)
  await settings()
  await page.getByRole('dialog').getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('dialog').getByRole('progressbar')).toHaveAttribute('value', '73')
  expect(await page.evaluate(() => [window.looked, window.installed])).toEqual([1, 2])
  // turned off, nobody is asked before the button is pressed
  await page.getByLabel('Look for updates').uncheck()
  await page.reload()
  await expect(page.getByRole('button', { name: 'New pack' })).toBeVisible()
  await settings()
  expect(await page.evaluate(() => window.looked)).toBe(0)
  await page.evaluate(() => { window.newest = () => null })
  await page.getByRole('button', { name: 'Check for updates' }).click()
  await expect(page.getByRole('dialog')).toContainText('You have the newest version')
  await page.evaluate(() => { window.newest = () => { throw new Error('offline') } })
  await page.getByRole('button', { name: 'Check for updates' }).click()
  await expect(page.getByRole('dialog')).toContainText('GitHub did not answer')
})

test('Discord hears what is being done, the name of the pack only after a yes, and nothing when it is turned off', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.length || (sessionStorage.setItem('begun', '1'), localStorage.setItem('sponge:general', JSON.stringify({ welcome: false, discordKnown: true, lang: 'en' }))))
  await page.addInitScript(program)
  await page.goto('/app/')
  const last = () => page.evaluate(() => { const d = window.told.at(-1); return d && [d.sign, d.details, d.pack] }), choose = async (name: string) => { await page.keyboard.press('Control+,'); await page.getByRole('dialog').getByRole('button', { name: 'Discord' }).click(); await page.getByLabel(name).click(); await page.getByRole('button', { name: 'Done' }).click() }
  await expect.poll(last, { timeout: 9_000 }).toEqual(['start', 'Choosing a pack', ''])
  await page.getByRole('button', { name: 'Open pack folder' }).click()
  await page.waitForFunction(() => window.ws.pack)
  await page.evaluate(() => { window.ws.open('texts/en_US.lang') })
  await expect.poll(last, { timeout: 9_000 }).toEqual(['code', 'Writing some code', ''])
  await choose('Show the name of the pack')
  await expect.poll(last, { timeout: 9_000 }).toEqual(['code', 'Writing some code', 'From the disk'])
  await choose('Show what I am doing')
  await expect.poll(last, { timeout: 9_000 }).toBe(null)
})

test('a lesson from the wiki window begins in the editor, and the pack from before comes back', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.length || (sessionStorage.setItem('begun', '1'), localStorage.setItem('sponge:general', JSON.stringify({ welcome: false, discordKnown: true, lang: 'en', discord: false }))))
  await page.addInitScript(program)
  await page.goto('/app/')
  await page.getByText('Server menus').first().click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await expect(page).toHaveTitle('My pack - Sponge')
  await page.evaluate(() => document.dispatchEvent(new CustomEvent('sponge:lesson', { detail: 'flow' })))
  await expect(page).toHaveTitle('Practice - Sponge')
  await page.getByRole('button', { name: 'End lesson' }).click()
  await expect(page).toHaveTitle('My pack - Sponge')
})

test('the program asks before it closes with changes that are not in the folder, and has no menu of a web page', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.length || (sessionStorage.setItem('begun', '1'), localStorage.setItem('sponge:general', JSON.stringify({ welcome: false, discordKnown: true, lang: 'en', discord: false }))))
  await page.addInitScript(program)
  await page.goto('/app/')
  const menu = (css: string) => page.locator(css).first().evaluate((el) => { const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); el.dispatchEvent(e); return !e.defaultPrevented })
  expect(await menu('h2')).toBe(false)
  const leave = () => page.evaluate(() => document.dispatchEvent(new Event('sponge:leave'))), closed = () => page.evaluate(() => window.ends)
  await page.getByRole('button', { name: 'Open pack folder' }).click()
  await page.waitForFunction(() => window.ws.pack)
  await page.evaluate(() => window.ws.pack.editText('texts/en_US.lang', 'x', 'a=Two\n'))
  await leave()
  // it says at once that it is there, and waits for the answer of the person
  await expect(page.getByRole('dialog', { name: 'Close Sponge?' })).toBeVisible()
  expect(await closed()).toEqual(['here'])
  await page.getByRole('button', { name: 'Cancel' }).click()
  await leave()
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click()
  await expect.poll(closed).toEqual(['here', 'here', 'leave'])
  // fields keep their menu, for copy and paste
  expect(await menu('input[type=search]')).toBe(true)
})

test('a pack in Sponge closes without a question, and says that the work is kept', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.length || (sessionStorage.setItem('begun', '1'), localStorage.setItem('sponge:general', JSON.stringify({ welcome: false, discordKnown: true, lang: 'en', discord: false }))))
  await page.addInitScript(program)
  await page.goto('/app/')
  await page.getByRole('button', { name: 'New pack' }).click()
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  await page.waitForFunction(() => window.ws.pack)
  await page.evaluate(() => { window.ws.pack.editText('texts/en_US.lang', 'x', 'a=Two\n'); document.dispatchEvent(new Event('sponge:leave')) })
  await expect(page.getByText('Your work is kept for next time')).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.ends)).toEqual(['here', 'leave'])
})

test('nothing goes to Discord before the first window has told about it', async ({ page }) => {
  // also for somebody who has turned the welcome off in an older version
  await page.addInitScript(() => sessionStorage.length || (sessionStorage.setItem('begun', '1'), localStorage.setItem('sponge:general', JSON.stringify({ welcome: false, lang: 'en' }))))
  await page.addInitScript(program)
  await page.goto('/app/')
  const box = page.getByRole('dialog', { name: 'Welcome to Sponge!' }), sent = () => page.evaluate(() => window.told.filter(Boolean).length)
  await expect(box.getByLabel('Show on Discord what I am doing')).toBeChecked()
  await expect(box.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', 'https://spge.qwrts.dev/privacy/')
  await page.waitForTimeout(5_000)
  expect(await sent()).toBe(0)
  await box.getByRole('button', { name: 'Not now' }).click()
  await expect.poll(sent, { timeout: 9_000 }).toBe(1)
  // and it does not come again
  await page.reload()
  await expect(page.getByRole('button', { name: 'New pack' })).toBeVisible()
  await expect(box).toHaveCount(0)
})

test('in the program for Linux a list has the look of Sponge, and the keyboard works in it', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.length || (sessionStorage.setItem('begun', '1'), localStorage.setItem('sponge:general', JSON.stringify({ welcome: false, discordKnown: true, lang: 'en', discord: false }))))
  await page.addInitScript(program)
  await page.goto('/app/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Editors', exact: true }).click()
  const box = page.getByRole('combobox', { name: 'Screen size' }), list = page.getByRole('listbox'), now = page.locator('.choices [data-at]')
  await expect(page.locator('select')).toHaveCount(0)
  const was = await box.textContent()
  await box.click()
  await expect(list).toBeFocused()
  await expect(list.getByRole('option', { selected: true })).toHaveText(was!)
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowDown')
  const second = await list.getByRole('option').nth(1).textContent()
  await expect(now).toHaveText(second!)
  await page.keyboard.press('Enter')
  await expect(list).toHaveCount(0)
  await expect(box).toHaveText(second!)
  await expect(box).toBeFocused()
  // Escape changes nothing and leaves the window open
  await box.press('ArrowDown')
  await page.keyboard.press('End')
  await page.keyboard.press('Escape')
  await expect(list).toHaveCount(0)
  await expect(box).toHaveText(second!)
})
