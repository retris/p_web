import { useCallback, useRef, useState } from 'react'
import type { Coordinates } from '../lib/distance.ts'

export type Origin =
  | (Coordinates & { source: 'device'; accuracy: number })
  | (Coordinates & { source: 'address'; label: string })

export type FailureReason = 'denied' | 'unavailable' | 'timeout' | 'unsupported'

export type LocationState =
  | { status: 'idle' }
  | { status: 'locating' }
  | { status: 'ready'; origin: Origin }
  | { status: 'failed'; reason: FailureReason }

/** Where to search from. Held in memory only: never stored, logged or put in a URL. */
export function useLocation() {
  const [state, setState] = useState<LocationState>({ status: 'idle' })
  // Lets an address chosen while locating win over a late device position.
  const request = useRef(0)

  const locate = useCallback(() => {
    const id = ++request.current
    const finish = (next: LocationState) => {
      if (id === request.current) setState(next)
    }
    if (!('geolocation' in navigator) || !window.isSecureContext) {
      finish({ status: 'failed', reason: 'unsupported' })
      return
    }
    setState({ status: 'locating' })
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        finish({
          status: 'ready',
          origin: { source: 'device', lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy },
        }),
      (error) =>
        finish({
          status: 'failed',
          reason: error.code === 1 ? 'denied' : error.code === 3 ? 'timeout' : 'unavailable',
        }),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    )
  }, [])

  const setAddress = useCallback((place: Coordinates & { label: string }) => {
    request.current++
    setState({ status: 'ready', origin: { source: 'address', ...place } })
  }, [])

  return { state, locate, setAddress }
}
