import { expect, test } from '@playwright/test'
import { DOING } from '../../src/core/doing.ts'

test('the landing page shows a live menu and leads to the editor', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bring your server to life, menu by menu')
  // first what the server sends, then by itself what the pack makes of it
  const pack = page.getByRole('radio', { name: 'Yours' }), picture = () => page.locator('#menu').evaluate((c: HTMLCanvasElement) => c.toDataURL().length)
  await expect(pack).not.toBeChecked()
  const plain = await picture()
  await expect(pack).toBeChecked()
  await expect.poll(picture).not.toBe(plain)

  // the switch goes to the other side wherever it is pressed, the words choose their own side
  const flick = page.locator('.track')
  await flick.click()
  await expect.poll(picture).toBe(plain)
  await flick.click()
  await expect(pack).toBeChecked()
  await page.getByRole('radio', { name: 'Vanilla' }).click()
  await expect.poll(picture).toBe(plain)
  await page.keyboard.press('ArrowRight')
  await expect(pack).toBeChecked()

  await page.getByRole('button', { name: 'Shop' }).click()
  await expect(page.locator('#mark')).toHaveText('ui:shop:')
  await expect(page.locator('#code')).toContainText('new SimpleForm("ui:shop:Item shop"')
  await expect(page.locator('#code mark')).toHaveText(['ui:shop:', 'ui:shop:'])
  const b = (await page.locator('#menu').boundingBox())!, press = (x: number, y: number) => page.mouse.click(b.x + b.width * x, b.y + b.height * y)
  await press(0.2, 0.42)
  await expect(page.locator('#heard')).toHaveText('Your server receives: button 5')
  await press(0.955, 0.075)
  await expect(page.locator('#heard')).toHaveText('Your server receives: closed')

  await page.getByRole('link', { name: 'Open editor' }).first().click()
  await expect(page).toHaveURL(/\/app\/$/)
  await page.getByRole('link', { name: 'Sponge' }).click()
  await expect(page).toHaveURL(/:\d+\/$/)
})

test('the page begins with two ways: in the browser, or as a program', async ({ page }) => {
  for (const [at, names] of [['/', ['Online Editor', 'Download']], ['/th/', ['ใช้งานออนไลน์', 'ดาวน์โหลด']]] as const) {
    await page.goto(at)
    await expect(page.locator('.hero .go a')).toHaveText([...names])
  }
  await page.locator('.hero .go a').last().click()
  await expect(page.locator('#download')).toBeInViewport()
})

test('the address works without the last slash, and nothing sticks out on a phone', async ({ page }) => {
  await page.goto('/app')
  await expect(page).toHaveURL(/\/app\/$/)
  await expect(page.getByRole('button', { name: 'New pack' })).toBeVisible()
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  await page.setViewportSize({ width: 1280, height: 720 })
  // the depth counts down to the bedrock
  const depth = () => page.locator('.depth').evaluate((e) => getComputedStyle(e).getPropertyValue('--y'))
  expect(await depth()).toBe('64')
  await page.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' }))
  await expect.poll(depth).toBe('-59')
  // the bar stays in reach and shows the part one is in
  await page.getByRole('navigation').getByRole('link', { name: 'Features' }).click()
  await expect(page.locator('nav [aria-current]')).toHaveText('Features')
  // parts without a name in it belong to the one before
  await page.locator('#textures').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }))
  await expect(page.locator('nav [aria-current]')).toHaveText('Features')
  await expect(page.getByRole('link', { name: 'ไทย' })).toBeInViewport()
})

test('time passes in the landscape and the text follows it, but not with reduced motion', async ({ page }) => {
  const time = () => page.locator('html').evaluate((e) => [e.dataset.sky, getComputedStyle(document.querySelector('h1')!).color].join()), there = () => expect(page.locator('#world')).toHaveClass('there')
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('/')
  await there()
  const night = await time()
  expect(night).toContain('night')
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await expect.poll(time).toContain('day')
  expect(await time()).not.toBe(night)
  // nothing moves: two pictures of the landscape are the same
  const picture = () => page.locator('#world').screenshot().then((b) => b.toString('base64'))
  await page.waitForTimeout(300)
  expect(await picture()).toBe(await picture())
  expect(await page.locator('.torch').first().evaluate((e) => getComputedStyle(e).animationName)).toBe('none')
  // torches and text do not cover each other, once the rock is drawn again for the new width
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect.poll(() => page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.ground :is(h2, h3, p, li, dt, dd)')].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() })
    return [...document.querySelectorAll('.torch')].filter((t) => { const a = t.getBoundingClientRect(); return boxes.some((b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) }).length
  })).toBe(0)
})

test('the page is complete without WebGL', async ({ page }) => {
  await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith('webgl') ? null : get.call(this, kind as '2d', ...(rest as [])) } as typeof get })
  const wrong: string[] = []
  page.on('pageerror', (e) => wrong.push(e.message))
  await page.goto('/')
  await expect(page.locator('#menu')).toBeVisible()
  await page.waitForTimeout(800)
  await expect(page.locator('#world')).not.toHaveClass('there')
  expect(wrong).toEqual([])
})

test('the Thai page works the same and hands its language on to the editor', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'ไทย' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'th')
  await expect(page.locator('#menu')).toBeVisible()
  await page.getByRole('button', { name: 'ร้านค้า' }).click()
  const b = (await page.locator('#menu').boundingBox())!
  await page.mouse.click(b.x + b.width * 0.2, b.y + b.height * 0.42)
  await expect(page.locator('#heard')).toHaveText('เซิร์ฟเวอร์จะได้รับ: ปุ่ม 5')
  await page.getByRole('link', { name: 'เปิดตัวแก้ไข' }).first().click()
  await expect(page.getByRole('button', { name: 'สร้างแพ็กใหม่' })).toBeVisible()
})

test('the videos run only while they are seen, and stay paused when asked to', async ({ page }) => {
  await page.goto('/')
  const film = page.locator('.film').first(), video = film.locator('video'), paused = () => video.evaluate((v: HTMLVideoElement) => v.paused)
  test.skip(!(await video.evaluate((v: HTMLVideoElement) => v.canPlayType('video/mp4; codecs="avc1.42E01E"'))), 'this browser has no H.264')
  expect(await paused()).toBe(true)
  await video.scrollIntoViewIfNeeded()
  await expect.poll(paused).toBe(false)
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.2)
  await film.getByRole('button', { name: 'Pause' }).click()
  await expect.poll(paused).toBe(true)
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await video.scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  expect(await paused()).toBe(true)
  // with reduced motion nothing starts by itself
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await video.scrollIntoViewIfNeeded()
  await page.waitForTimeout(700)
  expect(await paused()).toBe(true)
  await film.getByRole('button', { name: 'Play video' }).click()
  await expect.poll(paused).toBe(false)
})

test('a link to the page has a title, a text and a picture', async ({ page }) => {
  for (const [path, lang, title] of [['/', 'en', 'Minecraft Bedrock menu and texture editor'], ['/th/', 'th', 'ตัวแก้ไขเมนู'], ['/app/', 'en', 'Sponge']] as const) {
    await page.goto(path)
    const of = (name: string) => page.locator(`meta[property="og:${name}"]`).getAttribute('content')
    expect(await of('title')).toContain(title)
    expect(await of('title')).toBe(await page.title())
    expect(await of('description')).toBe(await page.locator('meta[name=description]').getAttribute('content'))
    expect(await of('image')).toMatch(new RegExp(`/landing/og-${lang}\\.png$`))
    const picture = await page.request.get(new URL((await of('image'))!, page.url()).pathname)
    expect([picture.ok(), picture.headers()['content-type']]).toEqual([true, 'image/png'])
    await expect(page.locator('.beta').first()).toHaveText('Beta')
  }
})

test('the wiki shows one page at a time, finds words and keeps the page in the other language', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('navigation').getByRole('link', { name: 'Learn' }).click()
  const one = () => expect(page.locator('article:visible')).toHaveCount(1) // all are there until the styles have arrived
  await one()
  await expect(page.locator('h1:visible')).toHaveText('Learn')
  await page.getByLabel('Find in all pages').fill('toast boss')
  await expect(page.locator('#found').getByRole('link', { name: /^HUD elements/ }).first()).toBeVisible()
  await expect(page.locator('#topics a', { hasText: 'Sounds' })).toBeHidden()
  // a part of a page can be found and opened
  await page.getByLabel('Find in all pages').fill('chest real items')
  await page.locator('#found').getByRole('link', { name: /^A chest with real items/ }).click()
  await expect(page).toHaveURL(/#menus\/a-chest-with-real-items$/)
  await one()
  await expect(page.locator('h1:visible')).toHaveText('The ready menus')
  await page.getByLabel('Find in all pages').fill('xyzzy')
  await expect(page.getByText('No page has this word.')).toBeVisible()
  await page.getByLabel('Find in all pages').fill('')
  await page.locator('#topics').getByText('Resource packs').click()
  await page.locator('#topics').getByRole('link', { name: 'Colors' }).click()
  await expect(page.locator('h1:visible')).toHaveText('Colors')
  await expect(page).toHaveTitle('Colors - Sponge')
  await page.getByRole('link', { name: 'ไทย' }).click()
  await expect(page).toHaveURL(/\/th\/wiki\/#colors$/)
  await one()
  await expect(page.locator('h1:visible')).toHaveText('สี')
  // every page fits on a phone
  await page.setViewportSize({ width: 360, height: 740 })
  for (const l of ['/wiki/', '/th/wiki/']) {
    await page.goto(l)
    const wide = await page.evaluate(async () => {
      const out: string[] = []
      for (const a of document.querySelectorAll('article')) { location.hash = a.id; await new Promise((ok) => setTimeout(ok, 30)); if (document.documentElement.scrollWidth > innerWidth) out.push(a.id) }
      return out
    })
    expect(wide).toEqual([])
  }
  await page.getByRole('button', { name: 'หัวข้อ' }).click()
  await page.locator('#topics').getByText('JSON UI', { exact: true }).click()
  await page.locator('#topics').getByRole('link', { name: 'การคำนวณ' }).click()
  await expect(page.locator('#topics')).toBeHidden()
  await expect(page.locator('h1:visible')).toHaveText('การคำนวณ')
})

test('the wiki finds with the keyboard, links to its parts, and knows where somebody stopped', async ({ page }) => {
  await page.setViewportSize({ width: 1300, height: 900 })
  await page.goto('/wiki/#cards')
  await page.keyboard.press('/')
  await page.keyboard.type('boss bar')
  const found = page.locator('#found a')
  await expect(found.first().locator('mark').first()).toHaveText(/boss|bar/i)
  // the table of servers only says yes and no
  await expect(page.locator('#found')).not.toContainText('YesYes')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(found.nth(1)).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(page.getByLabel('Find in all pages')).toBeFocused()
  // what stands only in code comes after what stands in texts
  await page.getByLabel('Find in all pages').fill('ActionFormData')
  await expect(found.first()).toBeVisible()
  await page.locator('article:visible h2 a', { hasText: 'Fill a card' }).click()
  await expect(page).toHaveURL(/#cards\/fill-a-card$/)
  await expect(page.locator('article:visible .parts')).toBeHidden()
  // at the end of the page the last part is marked, although it never reaches the top
  await page.locator('article:visible .toc').getByRole('link', { name: 'References' }).click()
  await expect(page.locator('article:visible .toc a[data-on]')).toHaveText('References')
  await page.goto('/wiki/')
  await expect(page.locator('#again a')).toHaveText('Cards with many values')
  // on a phone the parts of the page stand below its first lines
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/wiki/#cards')
  await page.locator('article:visible .parts summary').click()
  await page.locator('article:visible .parts').getByRole('link', { name: 'Good to know' }).click()
  await expect(page).toHaveURL(/#cards\/good-to-know$/)
  await expect(page.locator('article:visible h2', { hasText: 'Good to know' })).toBeInViewport()
})

test('the wiki scrolls also with the pointer over a table or code, and code follows the server that was chosen', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.setViewportSize({ width: 1300, height: 700 })
  for (const [slug, what] of [['menus', '.wideTable'], ['servers', '.support'], ['sounds', 'pre']] as const) {
    await page.goto(`/wiki/#${slug}`)
    await page.locator(`article:visible ${what}`).first().hover()
    const before = await page.evaluate(() => scrollY)
    await page.mouse.wheel(0, 300)
    await expect.poll(() => page.evaluate(() => scrollY), what).toBeGreaterThan(before + 200)
  }
  await page.goto('/wiki/#forms')
  const box = page.locator('article:visible .many').first()
  await expect(box.locator('pre:visible')).toContainText('ActionFormData')
  await box.getByLabel('Server software').selectOption('PocketMine')
  await expect(box.locator('pre:visible')).toContainText('implements Form')
  await box.getByRole('button', { name: 'Copy' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('implements Form')
  await page.reload()
  await expect(box.locator('pre:visible')).toContainText('implements Form')
  // the editor knows it too
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('sponge:general')!) as { language: string }).language)).toBe('php')
})

test('code in the wiki explains itself, and a step shows its lines', async ({ page }) => {
  await page.setViewportSize({ width: 1300, height: 900 })
  await page.goto('/wiki/#powernukkitx/the-menu')
  const box = page.locator('article:visible .walked').first(), note = page.getByRole('tooltip')
  await box.locator('.walk li').nth(1).hover()
  await expect(box.locator('.l[data-hot]')).toHaveCount(3)
  await expect(box.locator('.l[data-hot]').first()).toContainText('addButton("Solo"')
  // the other way round
  await box.locator('.l', { hasText: 'form.send(player)' }).hover()
  await expect(box.locator('.walk li[data-hot]')).toContainText('This sends the form')
  await box.locator('.ex', { hasText: 'ui:list:' }).focus()
  await expect(note).toBeVisible()
  await expect(note).toContainText('Your pack looks for it to choose the menu')
  await page.keyboard.press('Escape')
  await expect(note).toBeHidden()
  // a hard word in the text
  await page.goto('/wiki/#bds')
  await page.locator('article:visible p .ex', { hasText: 'behavior pack' }).first().focus()
  await expect(note).toContainText('Changes what happens in a world')
  // pages that were read are ticked off in the overview
  await page.goto('/wiki/#forms')
  await expect(page).toHaveTitle('How a server menu works - Sponge')
  await page.goto('/wiki/#home')
  await expect(page.locator('.routes li[data-read]').filter({ hasText: 'How a server menu works' }).first()).toBeVisible()
})

test('the wiki has menus to play with, drawn by the engine of the editor', async ({ page }) => {
  const wrong: string[] = []
  page.on('pageerror', (e) => wrong.push(e.message))
  await page.setViewportSize({ width: 1300, height: 900 })
  await page.goto('/wiki/#forms')
  const live = page.locator('article:visible .live')
  await live.scrollIntoViewIfNeeded()
  await expect(live.getByRole('status')).toContainText('The pack knows this mark')
  // the first button of the nine
  const c = (await live.locator('canvas').boundingBox())!
  await page.mouse.click(c.x + c.width * 0.25, c.y + c.height * 0.35)
  await expect(live.getByRole('status')).toHaveText('The server hears: button 0')
  await live.getByLabel('Title that the server sends').fill('Games')
  await expect(live.getByRole('status')).toContainText('No mark')
  for (const [slug, some] of [['form-kinds', 6], ['menus', 26], ['layout', 1], ['colors', 1], ['pictures', 1], ['screen', 1]] as const) {
    await page.goto(`/wiki/#${slug}`)
    const l = page.locator('article:visible .live')
    await l.scrollIntoViewIfNeeded()
    await expect(l).toHaveClass(/ready/)
    await expect(l.locator('canvas')).toHaveCount(some)
  }
  await page.goto('/wiki/#layout')
  await page.locator('article:visible .live').getByRole('button', { name: 'bottom_right' }).click()
  await expect(page.locator('article:visible .live pre')).toContainText('"anchor_from": "bottom_right"')
  // a film runs while it is seen, and stops at a click
  await page.goto('/wiki/#flow')
  const film = page.locator('article:visible .film')
  await film.scrollIntoViewIfNeeded()
  await expect(film).toHaveAttribute('data-on', '')
  await film.locator('video').click()
  await expect(film).not.toHaveAttribute('data-on', '')
  expect(wrong).toEqual([])
})

test('the download button names this computer, has the newest release, and a list of all systems', async ({ browser }) => {
  const at = 'https://github.com/qwrtsdev/sponge/releases/download/v9.8.7/', names = ['Sponge-9.8.7-1.x86_64.rpm', 'Sponge_9.8.7_amd64.AppImage', 'Sponge_9.8.7_amd64.deb', 'Sponge_9.8.7_universal.dmg', 'Sponge_9.8.7_x64-setup.exe']
  const open = async (userAgent: string, works = true) => {
    const context = await browser.newContext({ userAgent, viewport: { width: 1300, height: 900 } }), page = await context.newPage()
    await page.route('https://api.github.com/**', (r) => (works ? r.fulfill({ json: { tag_name: 'v9.8.7', assets: names.map((name, i) => ({ name, size: (i + 10) * 1e6, browser_download_url: at + name })) }, headers: { 'access-control-allow-origin': '*' } }) : r.abort()))
    await page.goto('/')
    await page.locator('#download').scrollIntoViewIfNeeded()
    return { page, box: page.locator('#download .download'), done: () => context.close() }
  }
  const windows = await open('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36')
  await expect(windows.box.getByRole('link', { name: 'Download for Windows' })).toHaveAttribute('href', `${at}Sponge_9.8.7_x64-setup.exe`)
  await expect(windows.box.getByRole('status')).toHaveText('Version 9.8.7, 14 MB')
  await windows.box.locator('summary').click()
  for (const [name, file] of [['Windows', names[4]], ['Mac', names[3]], ['Debian, Ubuntu', names[2]], ['Fedora', names[0]], ['Other Linux', names[1]]] as const) await expect(windows.box.getByRole('listitem').filter({ hasText: name }).getByRole('link')).toHaveAttribute('href', at + file)
  await windows.page.keyboard.press('Escape')
  await expect(windows.box.getByRole('listitem').first()).toBeHidden()
  await windows.done()
  // Linux has three, and the one that the browser names stands out. Without GitHub they lead to the page of the release
  const fedora = await open('Mozilla/5.0 (X11; Fedora; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0', false), three = fedora.box.locator('.three a')
  await expect(three).toHaveCount(3)
  await expect(fedora.box.locator('.three .main')).toHaveText(/Fedora/)
  await expect(three.first()).toHaveAttribute('href', 'https://github.com/qwrtsdev/sponge/releases/latest')
  await fedora.box.getByText('All systems').click()
  await expect(fedora.box.getByRole('listitem').filter({ hasText: 'Mac' })).toBeVisible()
  await fedora.done()
  const linux = await open('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36')
  await expect(linux.box.locator('.three .main')).toHaveCount(3)
  await expect(linux.box.locator('.three a').nth(2)).toHaveAttribute('href', `${at}Sponge_9.8.7_amd64.AppImage`)
  await linux.done()
  // there is nothing for a phone, and it says so
  const phone = await open('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1')
  await expect(phone.box.getByRole('button', { name: 'Only for computers' })).toBeDisabled()
  await expect(phone.box.getByRole('link')).toHaveText(['What’s new'])
  await expect(phone.box.getByRole('status')).toHaveText('Version 9.8.7')
  await phone.done()
})

test('two servers can be compared: their code stays still, and the divider uncovers the one or the other', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  const box = page.locator('.both'), sides = page.locator('#code pre'), cut = page.getByRole('slider', { name: 'Divider between the two servers' }), copied = () => page.evaluate(() => navigator.clipboard.readText())
  const one = page.getByRole('combobox', { name: 'Server software', exact: true }), other = page.getByRole('combobox', { name: 'Server software to compare with' })
  /** Whether the left or the right code is at this place of the box, from 0 to 1. */
  const at = (x: number) => box.evaluate((b, x) => { const r = b.getBoundingClientRect(), pre = document.elementsFromPoint(r.x + r.width * x, r.y + 60).find((e) => e.closest('#code pre'))?.closest('pre'); return pre ? (pre.previousElementSibling ? 'right' : 'left') : '' }, x)

  const servers = ['PowerNukkitX', 'Script API', 'PocketMine', 'Nukkit', 'Endstone', 'LeviLamina', 'Dragonfly', 'Geyser']
  await expect(one.locator('option')).toHaveText(servers)
  for (const [menu, first] of [['Shop', '§eFavorites'], ['Teams', 'Solo'], ['Question', '§aStay'], ['Games', '§lDuels']] as const) {
    await page.locator('#layouts').getByRole('button', { name: menu }).click()
    for (const name of servers.slice(1)) {
      await other.selectOption(name)
      await expect(sides.nth(1), `${menu} ${name}`).toContainText(first)
      await expect(sides.nth(1).locator('mark'), `${menu} ${name}`).toHaveCount(1)
      // no gaps. Python has two empty lines between functions
      expect(await sides.nth(1).evaluate((s) => [...s.children].map((l) => (l.textContent!.trim() ? '#' : '_')).join('')), `${menu} ${name}`).not.toContain('___')
    }
  }
  // the same one twice would be no comparison: they change places
  await other.selectOption('PowerNukkitX')
  await expect(one).toHaveValue('geyser')
  await one.selectOption('PowerNukkitX')
  await other.selectOption('Script API')

  await box.scrollIntoViewIfNeeded()
  expect([await at(0.1), await at(0.45), await at(0.7)]).toEqual(['left', 'left', 'right'])
  const places = () => sides.locator('mark').evaluateAll((all) => all.map((m) => m.getBoundingClientRect().x)), was = await places(), b = (await box.boundingBox())!
  await page.mouse.move(b.x + b.width * 0.56, b.y + 60)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width * 0.2, b.y + 60, { steps: 5 })
  await page.mouse.up()
  expect([await at(0.1), await at(0.45), await at(0.7)]).toEqual(['left', 'right', 'right'])
  expect(await places()).toEqual(was)
  // the bigger side is the one that gets copied
  const copy = page.getByRole('button', { name: 'Copy code' })
  await copy.click()
  await expect.poll(copied).toContain('ActionFormData')
  await cut.focus()
  await page.keyboard.press('End')
  expect([await at(0.1), await at(0.9)]).toEqual(['left', 'left'])
  await copy.click()
  await expect.poll(copied).toContain('new SimpleForm(')
  await page.keyboard.press('Tab')
  await cut.focus()
  await page.keyboard.press('Home')
  // moved sideways, both go along
  await page.locator('#layouts').getByRole('button', { name: 'Teams' }).click()
  await sides.nth(1).evaluate((s) => { s.scrollLeft = 120 })
  await expect.poll(() => sides.nth(0).evaluate((s) => s.scrollLeft)).toBe(120)

  // a phone shows one server, with its list and without a divider
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(cut).toBeHidden()
  await expect(other).toBeHidden()
  await expect(sides.nth(1)).toBeHidden()
  await one.selectOption('PocketMine')
  await expect(sides.nth(0)).toContainText('sendForm')
  await copy.click()
  await expect.poll(copied).toContain('use pocketmine')
})

test('the picture of the program shows the status as friends see it on Discord', async ({ browser }) => {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    const context = await browser.newContext({ reducedMotion }), page = await context.newPage()
    await page.goto('/')
    const card = page.getByRole('img', { name: 'The status that friends see on Discord' }), time = card.locator('.time')
    await card.scrollIntoViewIfNeeded()
    await expect(card).toContainText('Visit Sponge')
    expect(Object.values(DOING)).toContain(await card.locator('.doing').textContent())
    await expect(card.locator('i svg')).toHaveCount(1)
    const was = await time.textContent()
    if (reducedMotion === 'reduce') { await page.waitForTimeout(2200); await expect(time).toHaveText(was!) } else await expect(time).not.toHaveText(was!)
    await context.close()
  }
})

test('the end of the page uses the width of a computer, and stands in one column on a phone', async ({ page }) => {
  const at = async (width: number) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    const links = page.locator('footer .maker a'), [code, learn] = [(await links.nth(1).boundingBox())!, (await links.nth(2).boundingBox())!]
    return { row: Math.abs(code.y - learn.y) < 1, align: await page.locator('footer p').evaluate((p) => getComputedStyle(p).textAlign) }
  }
  expect(await at(1300)).toEqual({ row: true, align: 'end' })
  expect(await at(390)).toEqual({ row: false, align: 'start' })
})

test('the way to the Discord server is on the landing page, on the start page and in the menu of the editor', async ({ page, context }) => {
  await context.route('https://discord.gg/**', (r) => r.fulfill({ body: 'ok' }))
  // the welcome window would lie over the start page
  await page.addInitScript(() => localStorage.setItem('sponge:general', JSON.stringify({ welcome: false, lang: 'en' })))
  const address = 'https://discord.gg/ggskG8PrMc'
  for (const path of ['/', '/th/']) {
    await page.goto(path)
    await expect(page.locator('#community a')).toHaveAttribute('href', address)
  }
  await page.goto('/app/')
  let [there] = await Promise.all([context.waitForEvent('page'), page.getByRole('button', { name: 'Discord' }).click()])
  await there!.waitForURL(address)
  await page.getByText('Server menus').first().click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  ;[there] = await Promise.all([context.waitForEvent('page'), page.getByRole('menuitem', { name: 'Discord' }).click()])
  await there!.waitForURL(address)
})

test('the page about privacy is there in both languages, one click from the landing page', async ({ page }) => {
  for (const [path, title, other] of [['/', 'Privacy', 'ไทย'], ['/th/', 'ความเป็นส่วนตัว', 'English']] as const) {
    await page.goto(path)
    await page.locator('footer').getByRole('link', { name: title }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
    await expect(page.getByRole('link', { name: /Discord/ }).first()).toBeVisible()
    await page.getByRole('link', { name: other }).click()
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(title)
  }
  // the page of the downloads leads to who signs them
  await page.goto('/')
  await page.locator('#download').getByRole('link', { name: 'Code signing policy' }).click()
  await expect(page.getByRole('main')).toContainText('certificate by SignPath Foundation')
  await page.goto('/privacy')
  await expect(page).toHaveURL(/\/privacy\/$/)
})

test('old links to the wiki still lead to the same page of it', async ({ page }) => {
  await page.goto('/learn/#colors')
  await expect(page).toHaveURL(/\/wiki\/#colors$/)
  await expect(page.locator('#colors h1')).toBeVisible()
  await page.goto('/th/learn/')
  await expect(page).toHaveURL(/\/th\/wiki\/$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'th')
})
