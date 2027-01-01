import { sortByDistance, type Coordinates } from './distance.ts'
import type { HoursInfo } from './hours.ts'
import type { Pharmacy } from './pharmacies.ts'

export interface Result {
  pharmacy: Pharmacy
  metres: number
  hours: HoursInfo
}

export const RESULT_COUNT = 10
export const COVERAGE_LIMIT_M = 100_000

/** The nearest pharmacies, or null when the origin is outside the area covered. */
export function findNearest(
  origin: Coordinates,
  pharmacies: readonly Pharmacy[],
  getHours: (value: string | undefined, now: Date) => HoursInfo,
  { now, openOnly }: { now: Date; openOnly: boolean },
): Result[] | null {
  const sorted = sortByDistance(origin, pharmacies)
  if (!sorted[0] || sorted[0].metres > COVERAGE_LIMIT_M) return null

  const results: Result[] = []
  for (const { place, metres } of sorted) {
    if (results.length === RESULT_COUNT || metres > COVERAGE_LIMIT_M) break
    const hours = getHours(place.hours, now)
    if (!openOnly || hours.status === 'open') results.push({ pharmacy: place, metres, hours })
  }
  return results
}
