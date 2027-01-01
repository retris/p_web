export interface Coordinates {
  lat: number
  lon: number
}

const EARTH_RADIUS_M = 6_371_008.8
const radians = (degrees: number) => (degrees * Math.PI) / 180

/** Straight-line (great-circle) distance in metres. */
export function distanceBetween(a: Coordinates, b: Coordinates): number {
  const dLat = radians(b.lat - a.lat)
  const dLon = radians(b.lon - a.lon)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function sortByDistance<T extends Coordinates>(
  origin: Coordinates,
  places: readonly T[],
): { place: T; metres: number }[] {
  return places
    .map((place) => ({ place, metres: distanceBetween(origin, place) }))
    .sort((a, b) => a.metres - b.metres)
}

export function formatDistance(metres: number, locale: string): string {
  const rounded = Math.round(metres / 10) * 10
  if (rounded < 1000) return `${rounded} m`
  const km = metres / 1000
  const digits = km < 10 ? 1 : 0
  return `${new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(km)} km`
}
