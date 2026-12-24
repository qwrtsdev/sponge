import { expect, test } from '@playwright/test'

test.use({ baseURL: 'http://localhost:5176' })

test('the finished page works without a network and blocks nothing of its own', async ({ page, context }) => {
  const blocked: string[] = []
  page.on('console', (m) => /Content Security|Refused/.test(m.text()) && blocked.push(m.text()))
  await page.goto('/app/')
  await page.evaluate(async () => {
    const w = await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller && w.active?.state !== 'activated') await new Promise((done) => w.active!.addEventListener('statechange', done, { once: true }))
  })
  await context.setOffline(true)
  await page.reload()
  await page.getByText('Server menus').click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  // both editors are loaded only when they are needed, and the icons of the kit too
  await page.locator('.node', { hasText: 'crown.png' }).first().click()
  await expect(page.getByRole('toolbar', { name: 'Tools' })).toBeVisible()
  await page.locator('.node', { hasText: 'manifest.json' }).first().click()
  await expect(page.locator('.cm-content')).toContainText('format_version')
  expect(blocked).toEqual([])
})
