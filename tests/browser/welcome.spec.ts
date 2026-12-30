import { expect, test } from '@playwright/test'

test.use({ storageState: { cookies: [], origins: [] } })

test('greets, shows around by doing, and stays away when asked to', async ({ page }) => {
  await page.goto('/app/')
  const hello = page.getByRole('dialog', { name: 'Welcome to Sponge!' }), tip = (name: string) => page.getByRole('dialog', { name })
  await hello.getByRole('button', { name: 'Show me around' }).click()

  await expect(tip('Click the window')).toBeVisible()
  const b = (await page.locator('.stage').boundingBox())!, bar = [b.x + b.width / 2, b.y + b.height / 2 - 145] as const
  await page.mouse.click(...bar)
  await expect(tip('Drag it')).toBeVisible()
  await page.mouse.move(...bar)
  await page.mouse.down()
  await page.mouse.move(bar[0], bar[1] + 40, { steps: 5 })
  await page.mouse.up()
  await expect(tip('Set exact values')).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(tip('Test as a player')).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()
  // whoever does nothing is helped along
  await expect(tip('Open a picture')).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.locator('.tabs')).toContainText('crown.png')
  await expect(tip('Edit the texture')).toBeVisible()
  const s = (await page.locator('.stage').boundingBox())!
  await page.mouse.click(s.x + s.width / 2, s.y + s.height / 2)
  // it waits, because nobody is done after one dot
  await expect(tip('Edit the texture')).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(tip('Export to Minecraft')).toBeVisible()
  await page.getByRole('button', { name: 'Finish' }).click()
  await expect(page.locator('.tour')).toHaveCount(0)
  // the example was only practice: it is gone, and not in the list of packs
  await expect(page.getByRole('button', { name: 'New pack' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Your packs' })).toHaveCount(0)

  // comes back, now with the tour in second place, until it is told not to
  await page.reload()
  await hello.getByText('Don’t show this again').click()
  await hello.getByRole('button', { name: 'Start', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'New pack' })).toBeVisible()
  await expect(hello).toHaveCount(0)
})

test('the tour gives the pack back that was open before, with its unsaved work', async ({ page }) => {
  await page.goto('/app/')
  await page.getByRole('button', { name: 'Not now' }).click()
  await page.getByText('Server menus').click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await expect(page.locator('.tabs')).toContainText('menus.json')
  await page.evaluate(() => window.ws.pack.editText('texts/en_US.lang', 'Typing', 'mine=yes'))
  await page.keyboard.press('Control+,')
  await page.getByRole('button', { name: 'Help' }).click()
  await page.getByRole('button', { name: 'Start the tour' }).click()
  await expect(page.getByText('Practice, not saved')).toBeVisible()
  await page.getByRole('button', { name: 'End tour' }).click()
  await expect.poll(() => page.evaluate(() => window.ws.pack?.text('texts/en_US.lang'))).toBe('mine=yes')
})

test('three pictures explain the way to a server until they are understood', async ({ page }) => {
  await page.goto('/app/')
  await page.getByRole('dialog').getByRole('button', { name: /Not now|Close/ }).first().click().catch(() => {})
  const steps = page.locator('.intro li')
  await expect(steps).toHaveCount(3)
  await expect.poll(() => steps.locator('img').evaluateAll((all) => all.every((i) => (i as HTMLImageElement).naturalWidth === 800))).toBe(true)
  await page.getByRole('button', { name: 'I understand' }).click()
  await expect(steps).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: 'New pack' })).toBeVisible()
  await expect(steps).toHaveCount(0)
})

test('the licenses of everything inside can be read one by one', async ({ page }) => {
  await page.route('**/licenses.md', (r) => r.fulfill({ body: '# Licenses\n\n## react - 19 (MIT)\n\nMIT License\n\n## Rust: tauri\n\n- tauri 2\n\nApache' }))
  await page.goto('/app/')
  await page.getByRole('dialog').getByRole('button', { name: /Not now|Close/ }).first().click().catch(() => {})
  await page.getByRole('button', { name: 'Licenses of fonts and libraries' }).click()
  const box = page.getByRole('dialog', { name: 'Licenses of fonts and libraries' })
  await expect(box.locator('summary')).toHaveText(['react - 19 (MIT)', 'Tauri and its libraries'])
  await box.getByText('react - 19 (MIT)').click()
  await expect(box.locator('pre')).toHaveText('MIT License')
  // the many of the desktop app are one line, and open inside of it
  await box.getByText('Tauri and its libraries').click()
  await box.getByText('tauri', { exact: true }).click()
  await expect(box.locator('.inner pre')).toHaveText(/- tauri 2\s+Apache/)
  await page.keyboard.press('Escape')
  await expect(box).toHaveCount(0)
})
