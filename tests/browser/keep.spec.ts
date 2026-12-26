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
  const b = (await page.locator('.stage').boundingBox())!, [w, h] = await page.evaluate(() => [window.ws.drawing.width, window.ws.drawing.height] as [number, number]), z = Math.floor(Math.min((b.width - 48) / w, (b.height - 48) / h))
  const x = b.x + (b.width - w * z) / 2, y = b.y + (b.height - h * z) / 2 + 1.5 * z
  await page.mouse.move(x + 2.5 * z, y)
  await page.mouse.down()
  await page.mouse.move(x + 8.5 * z, y, { steps: 4 })
  await page.mouse.up()
}
const drafts = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((ok) => { const r = indexedDB.open('sponge'); r.onsuccess = () => ok(r.result) })
  const keys = await new Promise<string[][]>((ok) => { const r = db.transaction('drafts').objectStore('drafts').getAllKeys(); r.onsuccess = () => ok(r.result as string[][]) })
  db.close()
  return keys.map((k) => k[1])
})
const crown = 'textures/ui/icons/crown.png'

test('what was drawn a moment before leaving the pack is kept', async ({ page }) => {
  await pack(page)
  await page.evaluate((p) => window.ws.open(p), crown)
  await expect(page.getByRole('toolbar', { name: 'Tools' })).toBeVisible()
  await stroke(page)
  expect(await page.evaluate((p) => window.ws.pack.unsaved.has(p), crown)).toBe(true)
  // at once, without waiting for the timers
  await page.evaluate(() => window.ws.close())
  await expect.poll(() => drafts(page)).toContain(crown)
})

test('what was drawn a moment before the tab closes is kept', async ({ page }) => {
  await pack(page)
  await page.evaluate((p) => window.ws.open(p), crown)
  await expect(page.getByRole('toolbar', { name: 'Tools' })).toBeVisible()
  await stroke(page)
  await page.goto('/learn/')
  await page.waitForTimeout(300)
  expect(await drafts(page)).toContain(crown)
})

test('two pictures drawn one right after the other are both kept', async ({ page }) => {
  await pack(page)
  for (const p of [crown, 'textures/ui/icons/duels.png']) {
    await page.evaluate((x) => window.ws.open(x), p)
    await stroke(page)
  }
  await expect.poll(async () => (await drafts(page)).filter((p) => p!.includes('icons'))).toHaveLength(2)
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

test('a changed text is kept when the tab closes right after it', async ({ page }) => {
  await pack(page)
  await page.evaluate(() => window.ws.pack.editText('ui/menus.json', 'x', `${window.ws.pack.text('ui/menus.json')}\n`))
  await page.goto('/learn/')
  await page.waitForTimeout(300)
  expect(await drafts(page)).toContain('ui/menus.json')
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
  await page.evaluate((p) => { const { ws } = window; ws.flush(p); ws.pack.rename(p, 'textures/ui/icons/king.png'); ws.renamed(p, 'textures/ui/icons/king.png') }, crown)
  expect(await layers('textures/ui/icons/king.png')).toBe(2)
})
