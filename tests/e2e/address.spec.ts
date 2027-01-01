import { expect, test } from './fixtures.ts'

test('finds pharmacies by address with the keyboard only', async ({ page }) => {
  await page.goto('/')
  const input = page.getByRole('combobox', { name: 'Search by address' })
  await input.focus()
  await page.keyboard.type('Hämeenkatu 10')
  await expect(page.getByRole('option')).toHaveCount(2)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('option', { name: 'Hämeenkatu 10, Turku' })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Near Hämeenkatu 10, Tampere')).toBeVisible()
  await expect(page.getByRole('article').first()).toContainText('Tampere')
  await expect(page.getByRole('listbox')).toBeHidden()
})

test('keeps the address out of every URL', async ({ page }) => {
  const urls: string[] = []
  page.on('request', (request) => urls.push(decodeURIComponent(request.url())))
  await page.goto('/')
  await page.getByRole('combobox').fill('Hämeenkatu')
  await page.getByRole('option').first().click()
  await expect(page.getByRole('article')).toHaveCount(10)
  expect(urls.some((url) => url.endsWith('/api/geocode'))).toBe(true)
  expect(urls.filter((url) => url.includes('Hämeenkatu'))).toEqual([])
})

test('says when no address matches', async ({ page }) => {
  await page.route('**/api/geocode', (route) => route.fulfill({ json: { matches: [] } }))
  await page.goto('/')
  await page.getByRole('combobox').fill('Xyzzy')
  await expect(page.getByText('No address found')).toBeVisible()
})

test('recovers from a failed search', async ({ page }) => {
  await page.route('**/api/geocode', (route) => route.fulfill({ status: 502, json: {} }), { times: 1 })
  await page.goto('/')
  await page.getByRole('combobox').fill('Hämeenkatu')
  await expect(page.getByRole('alert')).toContainText('isn’t working')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('option')).toHaveCount(2)
})

test('explains rate limiting', async ({ page }) => {
  await page.route('**/api/geocode', (route) => route.fulfill({ status: 429, json: {} }))
  await page.goto('/')
  await page.getByRole('combobox').fill('Hämeenkatu')
  await expect(page.getByRole('alert')).toContainText('Too many searches')
})
