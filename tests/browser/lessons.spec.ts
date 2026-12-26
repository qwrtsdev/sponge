import { expect, test } from '@playwright/test'
import { LESSONS } from '../../src/learn/lessons.ts'

type Any = Record<string, any>
declare global { interface Window { ws: Any; stage: Any } }

/** What lies open when a lesson begins. */
const OPENS: Record<string, string> = { phones: 'Game selector', flow: 'List with a text', values: 'List with a text', forms: 'Question', chest: 'Chest with real items', screen: 'Screen texts', npc: 'Screen texts', code: 'Game selector', ai: 'Game selector' }

for (const { slug, title } of LESSONS.flatMap((g) => g.lessons)) test(`the lesson "${title[0]}" can be followed to its end`, async ({ page }) => {
  const wrong: string[] = []
  page.on('pageerror', (e) => wrong.push(e.message))
  await page.goto(`/app/?lesson=${slug}`)
  const tip = page.locator('.tip'), next = tip.getByRole('button', { name: /^(Next|Finish)$/ }), seen = new Set<string>(), reasons = new Set<string>()
  await expect(tip).toBeVisible()
  expect(new URL(page.url()).search).toBe('')
  if (OPENS[slug]) expect(await page.evaluate(() => window.ws.currentScene.name)).toBe(OPENS[slug])
  for (let clicks = 0; clicks < 20; clicks++) {
    // it points at something that is there
    await expect(page.locator('.spot'), await tip.locator('h3').textContent() ?? '').toBeVisible()
    const at = (await tip.getByText(/^\d+ of \d+$/).textContent())!, before = await tip.textContent(), last = (await next.textContent()) === 'Finish'
    seen.add(at)
    if (await tip.locator('.why').isVisible()) reasons.add(at)
    await next.click()
    if (last) break
    // the reason for this step, or the next step
    await expect.poll(() => tip.textContent()).not.toBe(before)
  }
  // nearly every step says why Minecraft is like that
  expect(reasons.size).toBeGreaterThanOrEqual(2)
  // back to the list, where it is ticked off and gets its achievement
  await expect(page).toHaveURL(/\/learn\/#lessons$/)
  await expect(page.locator('.award')).toContainText(`Lesson done!${LESSONS.flatMap((g) => g.lessons).find((l) => l.slug === slug)!.award[0]}`)
  await expect(page.locator(`.lessons a[data-lesson=${slug}]`)).toHaveAttribute('data-done', '')
  expect(seen.size).toBeGreaterThan(2)
  expect(wrong).toEqual([])
})

test('a lesson goes on by itself, uses a pack of its own, and gets a check mark in the list', async ({ page }) => {
  await page.goto('/learn/#lessons')
  await page.getByRole('link', { name: /^Your first menu/ }).click()
  const tip = page.locator('.tip')
  await expect(tip.locator('h3')).toHaveText('Click a button')
  const at = () => page.evaluate(() => { const s = window.stage, b = s.items.find((i: Any) => i.kind === 'label' && s.boxOf(i.el).text === 'Shop').box, r = document.querySelector('.stage')!.getBoundingClientRect(); return [r.x + s.pan.x + (b.x + 8) * s.zoom, r.y + s.pan.y + (b.y + 5) * s.zoom] as [number, number] })
  await expect(tip.locator('.why')).toHaveCount(0)
  await page.mouse.click(...(await at()))
  // done, so it tells the reason and waits until it was read
  await expect(tip.locator('.why')).toContainText('A menu is a tree of elements')
  await tip.getByRole('button', { name: 'Next' }).click()
  await expect(tip.locator('h3')).toHaveText('Edit the text')
  await page.locator('.right textarea').first().fill('Kiosk')
  await expect(tip.locator('.why')).toContainText('not in the pack')
  await tip.getByRole('button', { name: 'Next' }).click()
  await expect(tip.locator('h3')).toHaveText('Drag it')
  // when "Next" does the step, the reason also stays until it was read
  await page.goto('/app/?lesson=buttons')
  await expect(tip.locator('h3')).toHaveText('Copy a button')
  await tip.getByRole('button', { name: 'Next' }).click()
  await page.waitForTimeout(1600)
  await expect(tip.locator('h3')).toHaveText('Copy a button')
  await expect(tip.locator('.why')).toContainText('a list that begins with 0')
  // nobody has painted yet
  await page.goto('/app/?lesson=pictures')
  await expect(tip).toBeVisible()
  expect(await page.evaluate(() => window.ws.pack.unsaved.size)).toBe(0)
  await page.goto('/app/?lesson=first-menu')
  await expect(tip).toBeVisible()
  // nothing of it is written down, also not by "Save" or after waiting for the drafts
  await page.evaluate(() => window.ws.pack.editText('ui/menus.json', 'Typing', `${window.ws.pack.text('ui/menus.json')} `))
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
  await expect(page.locator('.lessons a[data-lesson=first-menu]')).not.toHaveAttribute('data-done', '')
  await page.goto('/app/')
  await expect(page.locator('.kits .card').first()).toBeVisible()
  await expect(page.locator('.recent')).toHaveCount(0)
})
