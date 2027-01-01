export interface Env {
  DIGITRANSIT_KEY: string
  RATE_LIMITER: RateLimit
  ASSETS: Fetcher
}

interface Feature {
  geometry?: { coordinates?: [number, number] }
  properties?: { label?: string }
}

const UPSTREAM = 'https://api.digitransit.fi/geocoding/v1/autocomplete'
const TIMEOUT_MS = 5_000
const MAX_MATCHES = 5

const reply = (status: number, body: object) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

async function readQuery(request: Request): Promise<{ text: string; language: 'fi' | 'en' } | null> {
  const body: unknown = await request.json().catch(() => null)
  if (typeof body !== 'object' || body === null) return null
  const { text, language } = body as Record<string, unknown>
  if (typeof text !== 'string') return null
  const trimmed = text.trim()
  if (trimmed.length < 3 || trimmed.length > 100) return null
  return { text: trimmed, language: language === 'en' ? 'en' : 'fi' }
}

/**
 * Forwards an address search to Digitransit. It exists to hide the API key and
 * the visitor's IP address. Nothing here may log or echo the query.
 */
export async function geocode(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return reply(405, { error: 'method' })

  const visitor = request.headers.get('CF-Connecting-IP') ?? 'unknown'
  const { success } = await env.RATE_LIMITER.limit({ key: visitor })
  if (!success) return reply(429, { error: 'rate_limited' })

  const query = await readQuery(request)
  if (!query) return reply(400, { error: 'invalid_query' })

  const url = new URL(UPSTREAM)
  url.search = new URLSearchParams({
    text: query.text,
    lang: query.language,
    // Ask for extra, since duplicates are dropped below.
    size: String(MAX_MATCHES * 2),
    layers: 'address,street,neighbourhood,localadmin',
  }).toString()

  try {
    const response = await fetch(url, {
      headers: { 'digitransit-subscription-key': env.DIGITRANSIT_KEY },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) return reply(502, { error: 'upstream' })
    const { features = [] } = (await response.json()) as { features?: Feature[] }
    const matches = features.flatMap(({ geometry, properties }) => {
      const [lon, lat] = geometry?.coordinates ?? []
      const label = properties?.label
      return label && lat !== undefined && lon !== undefined ? [{ label, lat, lon }] : []
    })
    // The same address can come from several sources, a few metres apart. Keep the best-ranked.
    const unique = matches.filter((match, i) => matches.findIndex((m) => m.label === match.label) === i)
    return reply(200, { matches: unique.slice(0, MAX_MATCHES) })
  } catch {
    return reply(502, { error: 'upstream' })
  }
}
