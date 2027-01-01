import { distanceBetween } from '../src/lib/distance.ts'
import type { Pharmacy } from '../src/lib/pharmacies.ts'

export interface OsmElement {
  type: string
  id: number
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  tags?: Record<string, string>
}

const DUPLICATE_RADIUS_M = 50
const round = (n: number) => Math.round(n * 1e6) / 1e6

function webUrl(value: string | undefined): string | undefined {
  if (!value) return undefined
  const first = value.split(';')[0]?.trim() ?? ''
  const url = URL.parse(/^[a-z]+:/i.test(first) ? first : `https://${first}`)
  return url && /^https?:$/.test(url.protocol) ? url.href : undefined
}

function toPharmacy({ type, id, lat, lon, center, tags = {} }: OsmElement): Pharmacy | null {
  const point = center ?? { lat, lon }
  if (point.lat === undefined || point.lon === undefined) return null
  const street = tags['addr:street']
  return {
    id: `${type}/${id}`,
    name: tags['name:fi'] ?? tags.name,
    lat: round(point.lat),
    lon: round(point.lon),
    street: street && [street, tags['addr:housenumber']].filter(Boolean).join(' '),
    postcode: tags['addr:postcode'],
    city: tags['addr:city'],
    phone: (tags.phone ?? tags['contact:phone'])?.split(';')[0]?.trim(),
    website: webUrl(tags.website ?? tags['contact:website']),
    hours: tags.opening_hours,
  }
}

const detail = (p: Pharmacy) => Object.values(p).filter((v) => v !== undefined).length

/** Converts, drops the less detailed of same-name entries within 50 m, and sorts by id for stable diffs. */
export function toPharmacies(elements: OsmElement[]): Pharmacy[] {
  const kept: Pharmacy[] = []
  const all = elements
    .map(toPharmacy)
    .filter((p) => p !== null)
    .sort((a, b) => detail(b) - detail(a) || a.id.localeCompare(b.id))
  for (const p of all) {
    const duplicate = kept.some(
      (k) => k.name?.toLowerCase() === p.name?.toLowerCase() && distanceBetween(k, p) <= DUPLICATE_RADIUS_M,
    )
    if (!duplicate) kept.push(p)
  }
  return kept.sort((a, b) => a.id.localeCompare(b.id))
}

export function assertPlausible(next: Pharmacy[], previousCount: number | null): void {
  const minimum = previousCount === null ? 700 : Math.ceil(previousCount * 0.95)
  if (next.length < minimum) {
    throw new Error(`Only ${next.length} pharmacies, expected at least ${minimum}. Keeping the old file.`)
  }
}
