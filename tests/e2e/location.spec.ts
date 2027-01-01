import { expect, failLocation, KAMPPI, locate, test } from './fixtures.ts'

test.describe('with location allowed', () => {
  test.use({ geolocation: KAMPPI, permissions: ['geolocation'] })

  test('lists the ten nearest pharmacies in order', async ({ page }) => {
    await page.goto('/')
    await locate(page)
    await expect(page.getByRole('heading', { name: 'Nearest pharmacies' })).toBeVisible()
    await expect(page.getByRole('article')).toHaveCount(10)
    await expect(page.getByRole('article').first()).toContainText('Nearest')
    const distances = await page.getByText(/^\d+ m$/).allTextContents()
    const metres = distances.map((d) => parseInt(d))
    expect(metres.length).toBeGreaterThan(5)
    expect(metres).toEqual(metres.toSorted((a, b) => a - b))
  })

  test('filters to open pharmacies', async ({ page }) => {
    await page.goto('/')
    await locate(page)
    await page.getByLabel('Open now only').check()
    await expect(page.getByRole('article').first()).toContainText('Nearest open')
    await expect(page.getByRole('article').filter({ hasText: /^(?!.*Open · Today)/s })).toHaveCount(0)
  })

  test('explains when nothing is open', async ({ page, context }) => {
    // Lapland at night: Helsinki has a pharmacy that never closes.
    await context.setGeolocation({ latitude: 68.9, longitude: 27.03 })
    await page.clock.setFixedTime(new Date('2027-01-04T01:00:00Z'))
    await page.goto('/')
    await locate(page)
    await page.getByLabel('Open now only').check()
    await expect(page.getByText('No pharmacy can be confirmed as open')).toBeVisible()
    await page.getByRole('button', { name: 'Show all' }).click()
    await expect(page.getByRole('article').first()).toContainText('Nearest')
  })

  test('sends the location nowhere and stores it nowhere', async ({ page, context }) => {
    const requests: string[] = []
    context.on('request', (r) => requests.push(`${r.url()} ${r.postData() ?? ''} ${JSON.stringify(r.headers())}`))
    await page.goto('/')
    await locate(page)
    await expect(page.getByRole('article')).toHaveCount(10)
    await page.getByRole('button', { name: 'Show on map' }).first().click()
    await expect(page.locator('.pin').first()).toBeVisible()

    const stored = await page.evaluate(async () =>
      JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, await indexedDB.databases()]),
    )
    const hrefs = await page.getByRole('link').evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).href))
    expect(requests.length).toBeGreaterThan(3)
    for (const text of [...requests, ...hrefs, page.url(), stored]) {
      expect(text).not.toContain(String(KAMPPI.latitude))
      expect(text).not.toContain(String(KAMPPI.longitude))
    }
  })
})

test('does not ask for location until the button is pressed', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = () => document.documentElement.setAttribute('data-asked', '')
  })
  await page.goto('/')
  await expect(page.getByText('worked out on your device')).toBeVisible()
  await expect(page.locator('html[data-asked]')).toHaveCount(0)
  await locate(page)
  await expect(page.locator('html[data-asked]')).toHaveCount(1)
})

test('denied: explains and moves focus to address search', async ({ page }) => {
  await failLocation(page, 1)
  await page.goto('/')
  await locate(page)
  await expect(page.getByRole('alert')).toContainText('Location access is blocked')
  await expect(page.getByRole('combobox')).toBeFocused()
})

for (const [code, message] of [
  [2, 'could not be found'],
  [3, 'took too long'],
] as const) {
  test(`error ${code}: offers a retry`, async ({ page }) => {
    await failLocation(page, code)
    await page.goto('/')
    await locate(page)
    await expect(page.getByRole('alert')).toContainText(message)
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  })
}

test.describe('unusual positions', () => {
  test.use({ permissions: ['geolocation'] })

  test('warns when the location is rough', async ({ page, context }) => {
    await context.setGeolocation({ ...KAMPPI, accuracy: 5000 })
    await page.goto('/')
    await locate(page)
    await expect(page.getByText('Your location is approximate (within about 5.0 km)')).toBeVisible()
  })

  test('says when the user is outside Finland', async ({ page, context }) => {
    await context.setGeolocation({ latitude: 52.52, longitude: 13.4 })
    await page.goto('/')
    await locate(page)
    await expect(page.getByText('covers Finland only')).toBeVisible()
  })
})
