export interface Pharmacy {
  /** OpenStreetMap id, such as "node/123". */
  id: string
  name?: string
  lat: number
  lon: number
  street?: string
  postcode?: string
  city?: string
  phone?: string
  website?: string
  /** Raw OpenStreetMap opening_hours value. */
  hours?: string
}

export interface PharmacyData {
  source: string
  licence: string
  /** ISO timestamp of the OpenStreetMap data, not of the download. */
  updatedAt: string
  pharmacies: Pharmacy[]
}

function isPharmacy(value: unknown): value is Pharmacy {
  if (typeof value !== 'object' || value === null) return false
  const p = value as Record<string, unknown>
  return typeof p.id === 'string' && Number.isFinite(p.lat) && Number.isFinite(p.lon)
}

export function parsePharmacyData(value: unknown): PharmacyData {
  const data = value as Partial<PharmacyData> | null
  if (
    !data ||
    typeof data.updatedAt !== 'string' ||
    !Array.isArray(data.pharmacies) ||
    data.pharmacies.length === 0 ||
    !data.pharmacies.every(isPharmacy)
  ) {
    throw new Error('Invalid pharmacy data')
  }
  return data as PharmacyData
}

export async function loadPharmacies(): Promise<PharmacyData> {
  const response = await fetch('/data/pharmacies.json')
  if (!response.ok) throw new Error(`Pharmacy data: HTTP ${response.status}`)
  return parsePharmacyData(await response.json())
}
