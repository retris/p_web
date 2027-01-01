import { describe, expect, it } from 'vitest'
import { distanceBetween, formatDistance, sortByDistance } from './distance.ts'

const helsinki = { lat: 60.1699, lon: 24.9384 }
const tampere = { lat: 61.4978, lon: 23.761 }
const rovaniemi = { lat: 66.5039, lon: 25.7294 }

describe('distanceBetween', () => {
  it('matches known city distances within 1%', () => {
    expect(Math.abs(distanceBetween(helsinki, tampere) / 1000 - 161)).toBeLessThan(1.6)
    expect(Math.abs(distanceBetween(helsinki, rovaniemi) / 1000 - 705)).toBeLessThan(7)
  })
  it('is zero for the same point', () => {
    expect(distanceBetween(helsinki, helsinki)).toBe(0)
  })
})

it('sorts nearest first without changing the input', () => {
  const places = [rovaniemi, helsinki, tampere]
  expect(sortByDistance(helsinki, places).map((r) => r.place)).toEqual([helsinki, tampere, rovaniemi])
  expect(places[0]).toBe(rovaniemi)
})

it('formats distances for each language', () => {
  expect(formatDistance(347, 'fi')).toBe('350 m')
  expect(formatDistance(997, 'en')).toBe('1.0 km')
  expect(formatDistance(1234, 'fi')).toBe('1,2 km')
  expect(formatDistance(48_600, 'en')).toBe('49 km')
})
