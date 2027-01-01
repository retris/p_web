import { expect, test as base, type Page } from '@playwright/test'

export const KAMPPI = { latitude: 60.1688, longitude: 24.9316 }
/** Monday 4 January 2027, 12:00 in Helsinki: an ordinary working day. */
export const MONDAY_NOON = new Date('2027-01-04T10:00:00Z')

const EMPTY_STYLE = { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#e8efec' } }] }

export const geocodeMatches = [
  { label: 'Hämeenkatu 10, Tampere', lat: 61.4981, lon: 23.7664 },
  { label: 'Hämeenkatu 10, Turku', lat: 60.4501, lon: 22.2789 },
]

/** No test may reach Digitransit or OpenFreeMap. */
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.route('https://tiles.openfreemap.org/**', (route) => route.fulfill({ json: EMPTY_STYLE }))
    await page.route('**/api/geocode', (route) => route.fulfill({ json: { matches: geocodeMatches } }))
    await page.clock.setFixedTime(MONDAY_NOON)
    const crashes: string[] = []
    page.on('pageerror', (error) => crashes.push(error.message))
    await provide(page)
    expect(crashes).toEqual([])
  },
})

/** Replaces geolocation with one that fails: 1 denied, 2 unavailable, 3 timed out. */
export const failLocation = (page: Page, code: 1 | 2 | 3) =>
  page.addInitScript((code) => {
    navigator.geolocation.getCurrentPosition = (_ok, fail) => fail?.({ code } as GeolocationPositionError)
  }, code)

export const locate = (page: Page) => page.getByRole('button', { name: 'Use my location' }).click()
export { expect }
