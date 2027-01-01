import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Origin } from '../hooks/useLocation.ts'
import type { DataState } from '../hooks/usePharmacyData.ts'
import { useNow, useWideScreen } from '../hooks/useBrowser.ts'
import { useLanguage } from '../i18n/index.ts'
import { formatDistance } from '../lib/distance.ts'
import { findNearest } from '../lib/results.ts'
import { MapBoundary } from './MapBoundary.tsx'
import { PharmacyCard } from './PharmacyCard.tsx'
import { StatusMessage } from './StatusMessage.tsx'

const PharmacyMap = lazy(() => import('./PharmacyMap.tsx'))
const LOW_ACCURACY_M = 1_000

interface Props {
  origin: Origin
  source: Extract<DataState, { status: 'ready' }>
}

export function Results({ origin, source }: Props) {
  const { t, language } = useLanguage()
  const now = useNow()
  const wide = useWideScreen()
  const [openOnly, setOpenOnly] = useState(false)
  const [view, setView] = useState<'list' | 'map'>('list')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  // On a phone the results start low on the screen; bring them up for each new search.
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    // Braces matter: newer browsers return a Promise here, which React would call as a cleanup.
    void heading.current?.scrollIntoView({ block: wide ? 'nearest' : 'start' })
  }, [origin, wide])

  const results = useMemo(
    () => findNearest(origin, source.data.pharmacies, source.getHours, { now, openOnly }),
    [origin, source, now, openOnly],
  )

  const selectFromMap = useCallback((id: string) => {
    setSelectedId(id)
    document.getElementById(`pharmacy-${id}`)?.scrollIntoView({ block: 'nearest' })
  }, [])

  if (!results) return <StatusMessage>{t.outsideFinland}</StatusMessage>

  const nearest = results[0]
  const showMap = results.length > 0 && (wide || view === 'map')
  const showList = wide || view === 'list'
  const selectedIndex = results.findIndex((r) => r.pharmacy.id === selectedId)
  const selected = results[selectedIndex]
  const badge = openOnly ? t.nearestOpen : t.nearest

  return (
    <section aria-labelledby="results-title" className="space-y-4">
      <div>
        <h2 ref={heading} id="results-title" className="scroll-mt-4 text-2xl font-bold">
          {t.resultsTitle}
        </h2>
        <p className="text-soft">{origin.source === 'device' ? t.nearMe : t.nearAddress(origin.label)}</p>
        <p role="status" className="sr-only">
          {nearest && t.announceNearest(nearest.pharmacy.name ?? t.unnamed, formatDistance(nearest.metres, language))}
        </p>
      </div>

      {origin.source === 'device' && origin.accuracy > LOW_ACCURACY_M && (
        <StatusMessage>{t.approximate(formatDistance(origin.accuracy, language))}</StatusMessage>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
          <input
            type="checkbox"
            className="size-5 accent-pine"
            checked={openOnly}
            onChange={(event) => setOpenOnly(event.target.checked)}
          />
          {t.openNow}
        </label>
        {!wide && (
          <div role="group" aria-label={t.view} className="flex rounded-lg border border-line bg-white p-1">
            {(['list', 'map'] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => setView(option)}
                className="min-h-11 rounded-md px-4 font-semibold text-pine aria-pressed:bg-pine aria-pressed:text-white"
              >
                {t[option]}
              </button>
            ))}
          </div>
        )}
      </div>

      {results.length === 0 && (
        <div role="status">
          <StatusMessage action={{ label: t.showAll, onClick: () => setOpenOnly(false) }}>{t.noneOpen}</StatusMessage>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {showList && results.length > 0 && (
          <div>
            <p className="mb-3 text-sm text-soft">{t.straightLine}</p>
            <ol className="space-y-3">
              {results.map((result, i) => (
                <li key={result.pharmacy.id} id={`pharmacy-${result.pharmacy.id}`} className="scroll-my-4">
                  <PharmacyCard
                    result={result}
                    number={i + 1}
                    badge={i === 0 ? badge : undefined}
                    selected={result.pharmacy.id === selectedId}
                    onShowOnMap={() => {
                      setSelectedId(result.pharmacy.id)
                      setView('map')
                    }}
                  />
                </li>
              ))}
            </ol>
          </div>
        )}
        {showMap && (
          <div className="space-y-3">
            <div className="h-[60vh] lg:sticky lg:top-4 lg:h-[calc(100vh-2rem)]">
              <MapBoundary fallback={<StatusMessage>{t.mapFailed}</StatusMessage>}>
                <Suspense fallback={<p role="status">{t.mapLoading}</p>}>
                  <PharmacyMap origin={origin} results={results} selectedId={selectedId} onSelect={selectFromMap} />
                </Suspense>
              </MapBoundary>
            </div>
            {!wide && selected && (
              <div aria-live="polite">
                <PharmacyCard result={selected} number={selectedIndex + 1} selected={false} />
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
