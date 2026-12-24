import { expect, test } from '@playwright/test'

test('the landing page shows a live menu and leads to the editor', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Draw the menus of your Bedrock server')
  // first what the server sends, then by itself what the pack makes of it
  const pack = page.getByLabel('With the pack'), picture = () => page.locator('#menu').evaluate((c: HTMLCanvasElement) => c.toDataURL().length)
  await expect(pack).not.toBeChecked()
  const plain = await picture()
  await expect(pack).toBeChecked()
  await expect.poll(picture).not.toBe(plain)

  await page.getByRole('button', { name: 'Shop' }).click()
  await expect(page.locator('#mark')).toHaveText('ui:shop:')
  await expect(page.locator('#code')).toContainText('new SimpleForm("ui:shop:Item shop"')
  const b = (await page.locator('#menu').boundingBox())!, press = (x: number, y: number) => page.mouse.click(b.x + b.width * x, b.y + b.height * y)
  await press(0.2, 0.42)
  await expect(page.locator('#heard')).toHaveText('Your server receives: button 5')
  await press(0.955, 0.075)
  await expect(page.locator('#heard')).toHaveText('Your server receives: closed')
  await page.getByRole('button', { name: 'Script API' }).click()
  await expect(page.locator('#code')).toContainText('ActionFormData')

  await page.getByRole('link', { name: 'Open the editor' }).first().click()
  await expect(page).toHaveURL(/\/app\/$/)
  await page.getByRole('link', { name: 'Sponge' }).click()
  await expect(page).toHaveURL(/:\d+\/$/)
})

test('the address works without the last slash, and nothing sticks out on a phone', async ({ page }) => {
  await page.goto('/app')
  await expect(page).toHaveURL(/\/app\/$/)
  await expect(page.getByRole('button', { name: 'New pack' })).toBeVisible()
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  // the depth counts down to the bedrock
  const depth = () => page.locator('.depth').evaluate((e) => getComputedStyle(e).getPropertyValue('--y'))
  expect(await depth()).toBe('64')
  await page.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' }))
  await expect.poll(depth).toBe('-59')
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
