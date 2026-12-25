import { expect, test } from '@playwright/test'
import { LESSONS } from '../../src/learn/lessons.ts'

type Any = Record<string, any>
declare global { interface Window { ws: Any; stage: Any } }

for (const { slug, title } of LESSONS.flatMap((g) => g.lessons)) test(`the lesson "${title[0]}" can be followed to its end`, async ({ page }) => {
  const wrong: string[] = []
  page.on('pageerror', (e) => wrong.push(e.message))
  await page.goto(`/app/?lesson=${slug}`)
  const tip = page.locator('.tip'), seen = new Set<string>()
  await expect(tip).toBeVisible()
  expect(new URL(page.url()).search).toBe('')
  for (let i = 0; i < 8; i++) {
    // it points at something that is there
    await expect(page.locator('.spot'), await tip.locator('h3').textContent() ?? '').toBeVisible()
    const at = await tip.getByText(/^\d+ of \d+$/).textContent()
    seen.add(at!)
    const last = await tip.getByRole('button', { name: 'Finish' }).isVisible()
    await tip.getByRole('button', { name: last ? 'Finish' : 'Next' }).click()
    if (last) break
    await expect(tip.getByText(at!, { exact: true })).toHaveCount(0)
  }
  // back to the list, where it is ticked off
  await expect(page).toHaveURL(/\/learn\/#lessons$/)
  await expect(page.locator(`a[data-lesson=${slug}]`)).toHaveAttribute('data-done', '')
  expect(seen.size).toBeGreaterThan(2)
  expect(wrong).toEqual([])
})

test('a lesson goes on by itself, uses a pack of its own, and gets a check mark in the list', async ({ page }) => {
  await page.goto('/learn/#lessons')
  await page.getByRole('link', { name: /^Your first menu/ }).click()
  const tip = page.locator('.tip')
  await expect(tip.locator('h3')).toHaveText('Click a button')
  const at = () => page.evaluate(() => { const s = window.stage, b = s.items.find((i: Any) => i.kind === 'label' && s.boxOf(i.el).text === 'Shop').box, r = document.querySelector('.stage')!.getBoundingClientRect(); return [r.x + s.pan.x + (b.x + 8) * s.zoom, r.y + s.pan.y + (b.y + 5) * s.zoom] as [number, number] })
  await page.mouse.click(...(await at()))
  await expect(tip.locator('h3')).toHaveText('Write your own words')
  await page.locator('.right textarea').first().fill('Kiosk')
  await expect(tip.locator('h3')).toHaveText('Drag it')
  // nothing of it is written down, also not by "Save" or after waiting for the drafts
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('This is only practice')).toBeVisible()
  await page.waitForTimeout(700)
  const left = () => page.evaluate(async () => {
    const open = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('sponge'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) }), names = [...open.objectStoreNames]
    const counts = await Promise.all(names.map((n) => new Promise<number>((ok) => { const r = open.transaction(n).objectStore(n).count(); r.onsuccess = () => ok(r.result) })))
    open.close()
    return [counts.reduce((a, b) => a + b, 0), Object.keys(localStorage).filter((k) => /scenes|place/.test(k))]
  })
  expect(await left()).toEqual([0, []])
  await tip.getByRole('button', { name: 'End lesson' }).click()
  await expect(page).toHaveURL(/\/learn\/#lessons$/)
  await expect(page.locator('a[data-lesson=first-menu]')).not.toHaveAttribute('data-done', '')
  await page.goto('/app/')
  await expect(page.locator('.kits .card').first()).toBeVisible()
  await expect(page.locator('.recent')).toHaveCount(0)
})
