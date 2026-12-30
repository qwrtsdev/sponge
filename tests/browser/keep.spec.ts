import { expect, test, type Page } from '@playwright/test'

type Any = Record<string, any>
declare global { interface Window { ws: Any; stage: Any } }

const pack = async (page: Page): Promise<void> => {
  await page.goto('/app/')
  await page.locator('.kits').getByText('Server menus', { exact: true }).click()
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  await page.waitForFunction(() => window.ws.pack?.has('textures/ui/icons/crown.png') && window.ws.scenes.length > 5)
}
/** Draws a line near the upper edge of the open picture, where it is empty. */
const stroke = async (page: Page): Promise<void> => {
  await page.waitForFunction(() => window.ws.drawing && document.querySelector('[role=toolbar][aria-label=Tools]'))
  await page.waitForTimeout(250) // the canvas of the new picture comes a moment after it
  const b = (await page.locator('.stage').boundingBox())!, [w, h] = await page.evaluate(() => [window.ws.drawing.width, window.ws.drawing.height] as [number, number]), z = Math.floor(Math.min((b.width - 48) / w, (b.height - 48) / h))
  const x = b.x + (b.width - w * z) / 2, y = b.y + (b.height - h * z) / 2 + 1.5 * z
  await page.mouse.move(x + 2.5 * z, y)
  await page.mouse.down()
  await page.mouse.move(x + 8.5 * z, y, { steps: 4 })
  await page.mouse.up()
}
const drafts = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((ok) => { const r = indexedDB.open('sponge'); r.onsuccess = () => ok(r.result) })
  const all = <T,>(what: 'getAll' | 'getAllKeys') => new Promise<T[]>((ok) => { const r = db.transaction('drafts').objectStore('drafts')[what](); r.onsuccess = () => ok(r.result as T[]) })
  const keys = await all<string[]>('getAllKeys'), values = await all<{ bytes: Uint8Array }>('getAll')
  db.close()
  return keys.map((k, i) => ({ path: k[1]!, content: [...values[i]!.bytes].join() }))
})
/** The draft of a file has something else in it than the file had. */
const changed = async (page: Page, path: string, was: string): Promise<boolean> => (await drafts(page)).some((d) => d.path === path && d.content !== was)
const content = (page: Page, path: string): Promise<string> => page.evaluate((p) => [...window.ws.pack.bytes(p)].join(), path)
const crown = 'textures/ui/icons/crown.png'

test('what was drawn a moment before leaving the pack is kept', async ({ page }) => {
  await pack(page)
  await page.evaluate((p) => window.ws.open(p), crown)
  await expect(page.getByRole('toolbar', { name: 'Tools' })).toBeVisible()
  const was = await content(page, crown)
  await stroke(page)
  expect(await page.evaluate((p) => window.ws.pack.unsaved.has(p), crown)).toBe(true)
  // at once, without waiting for the timers
  await page.evaluate(() => window.ws.close())
  await expect.poll(() => changed(page, crown, was)).toBe(true)
})

test('what was drawn a moment before the tab closes is kept', async ({ page }) => {
  await pack(page)
  await page.evaluate((p) => window.ws.open(p), crown)
  await expect(page.getByRole('toolbar', { name: 'Tools' })).toBeVisible()
  const was = await content(page, crown)
  await stroke(page)
  await page.waitForTimeout(300)
  await page.goto('/learn/')
  await page.waitForTimeout(300)
  expect(await changed(page, crown, was)).toBe(true)
})

test('two pictures drawn one right after the other are both kept', async ({ page }) => {
  await pack(page)
  const two = [crown, 'textures/ui/icons/duels.png'], was = await Promise.all(two.map((p) => content(page, p)))
  for (const p of two) {
    await page.evaluate((x) => window.ws.open(x), p)
    await stroke(page)
  }
  await page.waitForTimeout(300)
  await page.goto('/learn/')
  await page.waitForTimeout(300)
  for (const [i, p] of two.entries()) expect(await changed(page, p, was[i]!), p).toBe(true)
})

test('says so when the browser cannot keep the changes', async ({ page }) => {
  await pack(page)
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...a: [unknown, IDBValidKey?]) { if (this.name === 'drafts') { this.transaction.abort(); throw new DOMException('full', 'QuotaExceededError') } return put.apply(this, a) }
    window.ws.pack.editText('ui/menus.json', 'x', `${window.ws.pack.text('ui/menus.json')}\n`)
  })
  await expect(page.getByRole('dialog', { name: 'Your changes are not kept' })).toBeVisible()
})

test('a drawn TGA picture is changed itself, because the game takes it before a PNG', async ({ page }) => {
  await pack(page)
  await page.evaluate(() => { const { ws } = window, b = ws.pack.bitmap('textures/ui/icons/crown.png'); ws.pack.writeBitmap('textures/ui/icons/old.tga', b); ws.open('textures/ui/icons/old.tga') })
  await expect(page.getByRole('toolbar', { name: 'Tools' })).toBeVisible()
  const before = await page.evaluate(() => [...window.ws.pack.bytes('textures/ui/icons/old.tga')].join())
  await stroke(page)
  await expect.poll(() => page.evaluate(() => [...window.ws.pack.bytes('textures/ui/icons/old.tga')].join())).not.toBe(before)
  expect(await page.evaluate(() => window.ws.pack.has('textures/ui/icons/old.png'))).toBe(false)
})

test('a change in the middle of saving is either saved too or still counts as unsaved', async ({ page }) => {
  await pack(page)
  await page.waitForFunction(() => !window.ws.saving)
  const lost = await page.evaluate(async () => {
    const { ws } = window, path = 'ui/menus.json', wait = (ms: number) => new Promise((r) => setTimeout(r, ms)), out: number[] = []
    const stored = async (): Promise<number> => { const db = await new Promise<IDBDatabase>((ok) => { const r = indexedDB.open('sponge'); r.onsuccess = () => ok(r.result) }), n = await new Promise<number>((ok) => { const r = db.transaction('files').objectStore('files').openCursor(); r.onsuccess = () => { const c = r.result!; (c.key as string[])[1] === path && (c.key as string[])[0] === ws.project.id ? ok((c.value.bytes ?? c.value).length) : c.continue() } }); db.close(); return n }
    // a change at every moment of a save that has many files
    for (let ms = 0; ms < 90; ms += 6) {
      for (const p of ws.pack.paths()) ws.pack.unsaved.add(p)
      const save = ws.save()
      await wait(ms)
      ws.pack.editText(path, 'x', `${ws.pack.text(path)}\n`)
      await save
      if (!ws.pack.unsaved.has(path) && (await stored()) !== ws.pack.bytes(path).length) out.push(ms)
    }
    return out
  })
  expect(lost).toEqual([])
})

test('a changed text is kept when the tab closes right after it', async ({ page }) => {
  await pack(page)
  const was = await content(page, 'ui/menus.json')
  await page.evaluate(() => window.ws.pack.editText('ui/menus.json', 'x', `${window.ws.pack.text('ui/menus.json')}\n`))
  await page.waitForTimeout(150)
  await page.goto('/learn/')
  await page.waitForTimeout(300)
  expect(await changed(page, 'ui/menus.json', was)).toBe(true)
})

test('a picture keeps its layers under a new name', async ({ page }) => {
  await pack(page)
  await page.evaluate((p) => window.ws.open(p), crown)
  await expect(page.getByRole('toolbar', { name: 'Tools' })).toBeVisible()
  await page.getByRole('button', { name: 'New layer' }).click()
  await stroke(page)
  await page.waitForTimeout(900)
  const layers = (p: string) => page.evaluate(async (x) => (await window.ws.doc(x)).layers.length, p)
  expect(await layers(crown)).toBe(2)
  await page.evaluate((p) => { window.ws.moveFiles([[p, 'textures/ui/icons/king.png']], 'x') }, crown)
  expect(await layers('textures/ui/icons/king.png')).toBe(2)
  await page.evaluate(() => window.ws.undo())
  expect(await layers(crown)).toBe(2)
})

test('an error while drawing leaves the pack and a way out, and no empty page', async ({ page }) => {
  await pack(page)
  await page.evaluate(() => { Object.defineProperty(window.ws, 'findings', { configurable: true, get() { throw new Error('for the test') } }); window.ws.changed() })
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Export .mcpack' })).toBeVisible()
  await page.evaluate(() => { delete window.ws.findings })
  await page.getByRole('button', { name: 'All packs' }).click()
  await expect(page.locator('.kits .card').first()).toBeVisible()
})

test('a text with an object where a number belongs breaks nothing', async ({ page }) => {
  const wrong: string[] = []
  page.on('pageerror', (e) => wrong.push(e.message))
  await pack(page)
  await page.evaluate(() => { const { ws } = window; ws.pack.editText('ui/menus.json', 'x', ws.pack.text('ui/menus.json').replace(/"size": \[/, '"size": [{}, ')) })
  await expect(page.locator('footer')).not.toContainText('No mistakes found')
  expect(wrong).toEqual([])
})

test('tells when the same pack is open in two tabs, and not after a reload', async ({ page, context }) => {
  await pack(page)
  const id = await page.evaluate(() => window.ws.project.id)
  await page.goto('/app/')
  await page.locator('.recent button, .recent a').first().click()
  await page.waitForFunction((x) => window.ws.project?.id === x, id)
  await page.waitForTimeout(2_000)
  await expect(page.getByRole('dialog', { name: 'Open in another tab' })).toHaveCount(0)
  const other = await context.newPage()
  await other.goto('/app/')
  await other.locator('.recent button, .recent a').first().click()
  await expect(other.getByRole('dialog', { name: 'Open in another tab' })).toBeVisible()
  await other.getByRole('button', { name: 'Continue here' }).click()
  await expect(other.getByRole('dialog')).toHaveCount(0)
})

test('what was undone is not unsaved any more, and does not come back after a reload', async ({ page }) => {
  await pack(page)
  const undo = page.getByRole('button', { name: 'Undo', exact: true }), redo = page.getByRole('button', { name: 'Redo', exact: true }), saved = page.getByRole('button', { name: 'Saved', exact: true })
  await expect(undo).toBeDisabled()
  await expect(saved).toBeVisible()
  const kept = () => drafts(page).then((d) => d.map((x) => x.path))
  // a text
  await page.evaluate(() => window.ws.pack.editText('ui/menus.json', 'x', `${window.ws.pack.text('ui/menus.json')} `))
  await expect.poll(kept).toEqual(['ui/menus.json'])
  await expect(page.locator('.tab', { hasText: 'menus.json' }).locator('.dot')).toHaveCount(1)
  await undo.click()
  await expect(saved).toBeVisible()
  await expect(page.locator('.tab .dot')).toHaveCount(0)
  await expect.poll(kept).toEqual([])
  await expect(undo).toBeDisabled()
  await expect(redo).toBeEnabled()
  // a drawing
  await page.evaluate((p) => window.ws.open(p), crown)
  await expect(page.getByRole('toolbar', { name: 'Tools' })).toBeVisible()
  await stroke(page)
  await expect(undo).toBeEnabled()
  await expect.poll(kept).toEqual([crown])
  await undo.click()
  await expect(saved).toBeVisible()
  await expect.poll(kept).toEqual([])
  await page.reload()
  await page.waitForFunction(() => window.ws?.pack)
  expect(await page.evaluate(() => window.ws.pack.unsaved.size)).toBe(0)
  await expect(undo).toBeDisabled()
})
