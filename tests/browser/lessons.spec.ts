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
  await expect(tip).toHaveCount(0)
  await expect(page.getByText('Lesson done')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('sponge:lessons'))).toContain(slug)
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
  await tip.getByRole('button', { name: 'End lesson' }).click()
  // the next lesson takes the place of the one before, so nothing piles up
  await page.goto('/app/?lesson=buttons')
  await expect(tip).toBeVisible()
  await page.evaluate(() => { localStorage.setItem('sponge:lessons', '["buttons"]'); window.ws.close() })
  await expect(page.locator('.recent > div')).toHaveCount(1)
  await page.goto('/learn/#lessons')
  await expect(page.locator('a[data-lesson=buttons]')).toHaveAttribute('data-done', '')
  await expect(page.locator('a[data-lesson=flow]')).not.toHaveAttribute('data-done', '')
})
