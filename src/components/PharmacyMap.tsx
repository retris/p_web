import { LngLatBounds, Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../i18n/index.ts'
import type { Coordinates } from '../lib/distance.ts'
import type { Result } from '../lib/results.ts'
import { StatusMessage } from './StatusMessage.tsx'

setWorkerUrl(workerUrl)

const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'
/** Frame the closest few; zooming out to all ten hides them in rural areas. */
const FRAMED_RESULTS = 5

interface Props {
  origin: Coordinates
  results: Result[]
  selectedId: string | null
  onSelect: (id: string) => void
}

export default function PharmacyMap({ origin, results, selectedId, onSelect }: Props) {
  const { t } = useLanguage()
  const container = useRef<HTMLDivElement>(null)
  const pins = useRef(new Map<string, HTMLButtonElement>())
  const [map, setMap] = useState<MapLibreMap | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!container.current) return
    let instance: MapLibreMap | undefined
    let loaded = false
    try {
      instance = new MapLibreMap({ container: container.current, style: STYLE_URL, attributionControl: { compact: false } })
      instance.addControl(new NavigationControl({ showCompass: false }), 'top-right')
      instance.on('load', () => {
        loaded = true
        setFailed(false)
      })
      // A single missing tile later on is not worth replacing the map for.
      instance.on('error', () => !loaded && setFailed(true))
      setMap(instance)
    } catch {
      // No WebGL.
      setFailed(true)
    }
    return () => {
      instance?.remove()
      setMap(null)
    }
  }, [attempt])

  useEffect(() => {
    if (!map) return
    const dot = document.createElement('div')
    dot.className = 'origin-dot'
    dot.setAttribute('role', 'img')
    const marker = new Marker({ element: dot }).setLngLat([origin.lon, origin.lat]).addTo(map)
    dot.setAttribute('aria-label', t.youAreHere)
    return () => {
      marker.remove()
    }
  }, [map, origin, t])

  useEffect(() => {
    if (!map) return
    const current = pins.current
    const markers = results.map(({ pharmacy }, i) => {
      const pin = document.createElement('button')
      pin.type = 'button'
      pin.className = 'pin'
      const number = document.createElement('span')
      number.textContent = String(i + 1)
      pin.append(number)
      pin.addEventListener('click', () => onSelect(pharmacy.id))
      const marker = new Marker({ element: pin }).setLngLat([pharmacy.lon, pharmacy.lat]).addTo(map)
      // Where pins overlap, the nearer pharmacy stays on top.
      pin.style.zIndex = String(results.length - i)
      // MapLibre sets its own generic label when the marker is added.
      pin.setAttribute('aria-label', `${i + 1}. ${pharmacy.name ?? t.unnamed}`)
      current.set(pharmacy.id, pin)
      return marker
    })
    return () => {
      for (const marker of markers) marker.remove()
      current.clear()
    }
  }, [map, results, onSelect, t])

  useEffect(() => {
    for (const [id, pin] of pins.current) pin.setAttribute('aria-pressed', String(id === selectedId))
  }, [map, results, selectedId, t])

  // Results get a new identity every minute; only re-frame when the places change.
  const framed = JSON.stringify(results.slice(0, FRAMED_RESULTS).map(({ pharmacy }) => [pharmacy.lon, pharmacy.lat]))
  useEffect(() => {
    if (!map) return
    const bounds = new LngLatBounds([origin.lon, origin.lat], [origin.lon, origin.lat])
    for (const point of JSON.parse(framed) as [number, number][]) bounds.extend(point)
    map.fitBounds(bounds, { padding: 56, maxZoom: 15, animate: false })
  }, [map, origin, framed])

  useEffect(() => {
    const selected = results.find(({ pharmacy }) => pharmacy.id === selectedId)
    if (map && selected) map.easeTo({ center: [selected.pharmacy.lon, selected.pharmacy.lat] })
    // Only when the selection changes, not on the minute refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, selectedId])

  return (
    <div className="relative h-full min-h-80 overflow-hidden rounded-xl border border-line bg-white">
      <div ref={container} role="region" aria-label={t.mapLabel} className="absolute! inset-0" />
      {failed && (
        <div role="alert" className="absolute inset-x-3 top-3">
          <StatusMessage
            action={{
              label: t.retry,
              onClick: () => {
                setFailed(false)
                setAttempt((n) => n + 1)
              },
            }}
          >
            {t.mapFailed}
          </StatusMessage>
        </div>
      )}
    </div>
  )
}
