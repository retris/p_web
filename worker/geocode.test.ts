import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { geocode, type Env } from './geocode.ts'

const limit = vi.fn()
const upstream = vi.fn<typeof fetch>()
const env = { DIGITRANSIT_KEY: 'secret-key', RATE_LIMITER: { limit } } as unknown as Env
const VISITOR = '203.0.113.7'

const ask = (body: unknown, method = 'POST') =>
  geocode(
    new Request('https://app.test/api/geocode', {
      method,
      headers: { 'CF-Connecting-IP': VISITOR },
      body: method === 'POST' ? JSON.stringify(body) : undefined,
    }),
    env,
  )

beforeEach(() => {
  limit.mockResolvedValue({ success: true })
  vi.stubGlobal('fetch', upstream)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('returns only labels and coordinates', async () => {
  upstream.mockResolvedValue(
    Response.json({
      features: [
        { geometry: { coordinates: [23.76, 61.49] }, properties: { label: 'Hämeenkatu 10, Tampere', id: 'x' } },
        { properties: { label: 'No coordinates' } },
      ],
    }),
  )
  const response = await ask({ text: '  Hämeenkatu 10 ', language: 'en' })
  expect(await response.json()).toEqual({ matches: [{ label: 'Hämeenkatu 10, Tampere', lat: 61.49, lon: 23.76 }] })
  expect(response.headers.get('Cache-Control')).toBe('no-store')
  const url = upstream.mock.calls[0]?.[0] as URL
  expect(url.searchParams.get('text')).toBe('Hämeenkatu 10')
  expect(url.searchParams.get('lang')).toBe('en')
})

it('shows each address once, best match first, five at most', async () => {
  const labels = ['A 1', 'A 1', 'B 2', 'A 1', 'C 3', 'D 4', 'E 5', 'F 6']
  upstream.mockResolvedValue(
    Response.json({
      features: labels.map((label, i) => ({ geometry: { coordinates: [25, 60 + i] }, properties: { label } })),
    }),
  )
  const { matches } = (await (await ask({ text: 'Katu' })).json()) as { matches: { label: string; lat: number }[] }
  expect(matches.map((m) => m.label)).toEqual(['A 1', 'B 2', 'C 3', 'D 4', 'E 5'])
  expect(matches[0]?.lat).toBe(60)
})

it('does not pass the visitor IP to Digitransit', async () => {
  upstream.mockResolvedValue(Response.json({ features: [] }))
  await ask({ text: 'Hämeenkatu' })
  expect(JSON.stringify(upstream.mock.calls)).not.toContain(VISITOR)
})

it.each([{}, null, { text: 'ab' }, { text: 'a'.repeat(101) }, { text: 42 }])('rejects %j', async (body) => {
  expect((await ask(body)).status).toBe(400)
  expect(upstream).not.toHaveBeenCalled()
})

it('rejects other methods and rate-limited visitors', async () => {
  expect((await ask(null, 'GET')).status).toBe(405)
  limit.mockResolvedValue({ success: false })
  expect((await ask({ text: 'Hämeenkatu' })).status).toBe(429)
  expect(upstream).not.toHaveBeenCalled()
})

it('hides upstream failures without echoing the query or key', async () => {
  for (const failure of [
    () => Promise.resolve(new Response('denied', { status: 401 })),
    () => Promise.resolve(new Response('not json')),
    () => Promise.reject(new DOMException('Hämeenkatu secret-key', 'TimeoutError')),
  ]) {
    upstream.mockImplementationOnce(failure)
    const response = await ask({ text: 'Hämeenkatu' })
    expect(response.status).toBe(502)
    expect(await response.text()).toBe('{"error":"upstream"}')
  }
})
