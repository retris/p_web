import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, failLocation, KAMPPI, locate, test } from './fixtures.ts'

test.use({ geolocation: KAMPPI, permissions: ['geolocation'] })

const isMobile = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024
const openMap = async (page: Page) => {
  if (isMobile(page)) await page.getByRole('button', { name: 'Map', exact: true }).click()
}

test('links the map and the list', async ({ page }) => {
  await page.goto('/')
  await locate(page)
  await openMap(page)
  const pin = page.locator('.pin').nth(1)
  await expect(page.locator('.pin')).toHaveCount(10)
  const name = (await pin.getAttribute('aria-label')) ?? ''
  // Pins can overlap in the city centre, so activate it as a keyboard user would.
  await pin.press('Enter')
  await expect(pin).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: name.replace(/^\d+\. /, '') })).toBeVisible()
})

test('can search again from a new place', async ({ page }) => {
  await page.goto('/')
  await locate(page)
  await expect(page.getByRole('article').first()).toContainText('Helsinki')
  await page.getByRole('combobox').fill('Hämeenkatu')
  await page.getByRole('option').first().click()
  await expect(page.getByRole('article').first()).toContainText('Tampere')
  await locate(page)
  await expect(page.getByRole('article').first()).toContainText('Helsinki')
})

test('loads nothing from the map provider until the map is shown', async ({ page }) => {
  test.skip(!isMobile(page), 'The map is always shown on wide screens')
  const tiles: string[] = []
  page.on('request', (r) => r.url().includes('openfreemap') && tiles.push(r.url()))
  await page.goto('/')
  await locate(page)
  await expect(page.getByRole('article')).toHaveCount(10)
  expect(tiles).toEqual([])
  await openMap(page)
  await expect.poll(() => tiles.length).toBeGreaterThan(0)
})

test('keeps the list working when the map fails, and can retry', async ({ page }) => {
  await page.route('https://tiles.openfreemap.org/**', (route) => route.abort())
  await page.goto('/')
  await locate(page)
  await openMap(page)
  await expect(page.getByRole('alert')).toContainText('The map could not be loaded')
  await page.unroute('https://tiles.openfreemap.org/**')
  await page.route('https://tiles.openfreemap.org/**', (route) =>
    route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  )
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.pin')).toHaveCount(10)
  if (isMobile(page)) await page.getByRole('button', { name: 'List', exact: true }).click()
  await expect(page.getByRole('article')).toHaveCount(10)
})

test('recovers when pharmacy data fails to load', async ({ page }) => {
  await page.route('**/data/pharmacies.json', (route) => route.abort(), { times: 1 })
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('could not be loaded')
  await page.getByRole('button', { name: 'Try again' }).click()
  await locate(page)
  await expect(page.getByRole('article')).toHaveCount(10)
})

test('switches language and remembers it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Suomeksi' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lähin apteekki')
  await expect(page.locator('html')).toHaveAttribute('lang', 'fi')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Käytä sijaintiani' })).toBeVisible()
  await expect(page).toHaveTitle('Lähin apteekki')
})

test('does not claim a pharmacy is open on a holiday its hours ignore', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-06T10:00:00Z'))
  await page.goto('/')
  await locate(page)
  await expect(page.getByText('Public holiday or eve: hours may differ.').first()).toBeVisible()
})

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' })

  test('works after the first visit', async ({ page, context }) => {
    await page.goto('/')
    await page.evaluate(() => navigator.serviceWorker.ready)
    await expect.poll(() => page.evaluate(async () => (await caches.keys()).length)).toBeGreaterThan(0)
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByText('You’re offline')).toBeVisible()
    await expect(page.getByRole('combobox')).toBeDisabled()
    await locate(page)
    await expect(page.getByRole('article')).toHaveCount(10)
  })
})

test.describe('accessibility', () => {
  const check = async (page: Page) => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze()
    // WCAG 2.5.8 allows overlapping targets when an equivalent control exists:
    // every pin has a "Show on map" button in the list.
    const problems = violations.flatMap((v) =>
      v.nodes.filter((n) => !(v.id === 'target-size' && n.html.includes('class="pin'))).map((n) => `${v.id}: ${n.html}`),
    )
    expect(problems).toEqual([])
  }

  test('start and denied', async ({ page }) => {
    await failLocation(page, 1)
    await page.goto('/')
    await check(page)
    await locate(page)
    await expect(page.getByRole('alert')).toBeVisible()
    await check(page)
  })

  test('address suggestions', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('combobox').fill('Hämeenkatu')
    await expect(page.getByRole('option')).toHaveCount(2)
    await check(page)
  })

  test('results and map', async ({ page }) => {
    await page.goto('/')
    await locate(page)
    await expect(page.getByRole('article')).toHaveCount(10)
    await check(page)
    await openMap(page)
    await expect(page.locator('.pin').first()).toBeVisible()
    await check(page)
  })

  test('no sideways scrolling at 320 px, equal to 400% zoom', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('/')
    await locate(page)
    await expect(page.getByRole('article')).toHaveCount(10)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  })
})
