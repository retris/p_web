/**
 * Writes public/data/pharmacies.json from OpenStreetMap.
 * `npm run data` downloads; `npm run data -- file.json` reads a saved Overpass response.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parsePharmacyData, type PharmacyData } from '../src/lib/pharmacies.ts'
import { assertPlausible, toPharmacies, type OsmElement } from './transform.ts'

const OUTPUT = new URL('../public/data/pharmacies.json', import.meta.url)
const QUERY = `[out:json][timeout:80];
area["ISO3166-1"="FI"][admin_level=2]->.fi;
nwr["amenity"="pharmacy"](area.fi);
out tags center;`

interface OverpassResponse {
  osm3s: { timestamp_osm_base: string }
  remark?: string
  elements: OsmElement[]
}

async function download(): Promise<OverpassResponse> {
  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'User-Agent': 'pharmacy-web-data-refresh' },
    body: new URLSearchParams({ data: QUERY }),
    signal: AbortSignal.timeout(90_000),
  })
  if (!response.ok) throw new Error(`Overpass: HTTP ${response.status}`)
  return (await response.json()) as OverpassResponse
}

const input = process.argv[2]
const raw = input ? (JSON.parse(readFileSync(input, 'utf8')) as OverpassResponse) : await download()
// Overpass reports a timeout as a remark on a partial, successful response.
if (raw.remark) throw new Error(`Overpass: ${raw.remark}`)

const pharmacies = toPharmacies(raw.elements)
const previous = existsSync(OUTPUT)
  ? parsePharmacyData(JSON.parse(readFileSync(OUTPUT, 'utf8'))).pharmacies.length
  : null
assertPlausible(pharmacies, previous)

const data: PharmacyData = {
  source: '© OpenStreetMap contributors, https://www.openstreetmap.org/copyright',
  licence: 'ODbL-1.0',
  updatedAt: raw.osm3s.timestamp_osm_base,
  pharmacies,
}
// One pharmacy per line, so refresh pull requests are easy to review.
const lines = pharmacies.map((p) => JSON.stringify(p)).join(',\n')
writeFileSync(OUTPUT, JSON.stringify({ ...data, pharmacies: [] }).replace('[]}', `[\n${lines}\n]}`) + '\n')
console.log(`Wrote ${pharmacies.length} pharmacies (${raw.elements.length} in OpenStreetMap, ${previous ?? 'none'} before).`)
