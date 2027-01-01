import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { getHours } from '../src/lib/hours.ts'
import { parsePharmacyData } from '../src/lib/pharmacies.ts'
import { assertPlausible, toPharmacies } from './transform.ts'

const tags = { name: 'Testiapteekki', 'addr:street': 'Katu', 'addr:housenumber': '1' }

describe('toPharmacies', () => {
  it('keeps the more detailed of two same-name entries within 50 m', () => {
    const result = toPharmacies([
      { type: 'node', id: 1, lat: 60, lon: 25, tags: { name: 'Testiapteekki' } },
      { type: 'way', id: 2, center: { lat: 60.0001, lon: 25 }, tags },
      { type: 'node', id: 3, lat: 60.01, lon: 25, tags },
    ])
    expect(result.map((p) => p.id)).toEqual(['node/3', 'way/2'])
    expect(result[0]?.street).toBe('Katu 1')
  })

  it('never lets a non-web link through', () => {
    const website = (value: string) =>
      toPharmacies([{ type: 'node', id: 1, lat: 60, lon: 25, tags: { website: value } }])[0]?.website
    expect(website('javascript:alert(1)')).toBeUndefined()
    expect(website('www.example.fi')).toBe('https://www.example.fi/')
  })
})

it('rejects a sudden drop in pharmacies', () => {
  const list = (n: number) => toPharmacies(Array.from({ length: n }, (_, id) => ({ type: 'node', id, lat: 60 + id / 100, lon: 25 })))
  expect(() => assertPlausible(list(94), 100)).toThrow()
  expect(() => assertPlausible(list(95), 100)).not.toThrow()
})

describe('shipped data', () => {
  const data = parsePharmacyData(JSON.parse(readFileSync('public/data/pharmacies.json', 'utf8')))

  it('covers the country, including Åland and Lapland', () => {
    const within = (south: number, north: number, west: number, east: number) =>
      data.pharmacies.some((p) => p.lat > south && p.lat < north && p.lon > west && p.lon < east)
    expect(data.pharmacies.length).toBeGreaterThan(700)
    expect(within(60, 60.5, 19.5, 20.5)).toBe(true)
    expect(within(68, 70.1, 20, 30)).toBe(true)
  })

  it('has readable hours for most pharmacies', () => {
    const monday = new Date('2027-01-04T10:00:00Z')
    const known = data.pharmacies.filter((p) => getHours(p.hours, monday).status !== 'unknown')
    expect(known.length / data.pharmacies.length).toBeGreaterThan(0.7)
  })

  it('rejects malformed data', () => {
    expect(() => parsePharmacyData({ updatedAt: 'x', pharmacies: [{ id: 'a' }] })).toThrow()
    expect(() => parsePharmacyData(null)).toThrow()
  })
})
