import { expect, it } from 'vitest'
import type { HoursInfo } from './hours.ts'
import type { Pharmacy } from './pharmacies.ts'
import { findNearest } from './results.ts'

const origin = { lat: 60, lon: 25 }
// Roughly 1.1 km apart, heading north. Every third one is open, the rest alternate closed and unknown.
const statuses = ['closed', 'unknown', 'open'] as const
const pharmacies: Pharmacy[] = Array.from({ length: 40 }, (_, i) => ({
  id: `node/${i}`,
  lat: 60 + (i + 1) / 100,
  lon: 25,
  hours: statuses[i % 3],
}))
const getHours = (value: string | undefined): HoursInfo => ({
  status: value as HoursInfo['status'],
  today: null,
  holidayUncertain: false,
})
const now = new Date()

it('returns the ten nearest in order', () => {
  const results = findNearest(origin, pharmacies.toReversed(), getHours, { now, openOnly: false })
  expect(results?.map((r) => r.pharmacy.id)).toEqual(Array.from({ length: 10 }, (_, i) => `node/${i}`))
})

it('looks past the first ten for open pharmacies and leaves out unknown hours', () => {
  const results = findNearest(origin, pharmacies, getHours, { now, openOnly: true })
  expect(results).toHaveLength(10)
  expect(results?.every((r) => r.hours.status === 'open')).toBe(true)
})

it('tells "outside Finland" apart from "nothing open"', () => {
  expect(findNearest({ lat: 52.5, lon: 13.4 }, pharmacies, getHours, { now, openOnly: false })).toBeNull()
  expect(findNearest(origin, pharmacies.slice(0, 2), getHours, { now, openOnly: true })).toEqual([])
})
