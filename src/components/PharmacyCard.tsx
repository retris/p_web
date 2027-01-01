import { useLanguage } from '../i18n/index.ts'
import { formatDistance } from '../lib/distance.ts'
import type { HoursInfo } from '../lib/hours.ts'
import type { Result } from '../lib/results.ts'

interface Props {
  result: Result
  /** Position in the list, matching the number on the map. */
  number: number
  badge?: string
  selected: boolean
  onShowOnMap?: () => void
}

/** Only the destination is passed on; Google Maps works out the start itself. */
const directionsUrl = (lat: number, lon: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking`

function Hours({ hours, prominent }: { hours: HoursInfo; prominent: boolean }) {
  const { t } = useLanguage()
  const status = { open: t.open, closed: t.closed, unknown: t.hoursUnknown }[hours.status]
  const colour = { open: 'text-open', closed: 'text-closed', unknown: 'text-soft' }[hours.status]
  const times = hours.today?.map(({ from, to }) => `${from}–${to}`).join(', ')
  return (
    <div className="mt-2">
      <p>
        <strong className={prominent ? '' : colour}>{status}</strong>
        {times && ` · ${hours.holidayUncertain ? t.usualHours : t.hoursToday} ${times}`}
        {times === '' && !hours.holidayUncertain && ` · ${t.closedToday}`}
      </p>
      {hours.holidayUncertain && <p className="text-sm">{t.holiday}</p>}
    </div>
  )
}

export function PharmacyCard({ result, number, badge, selected, onShowOnMap }: Props) {
  const { t, language } = useLanguage()
  const { pharmacy, metres, hours } = result
  const name = pharmacy.name ?? t.unnamed
  const address = [pharmacy.street, [pharmacy.postcode, pharmacy.city].filter(Boolean).join(' ')].filter(Boolean).join(', ')
  const prominent = badge !== undefined
  const secondary = prominent ? 'btn-on-dark btn-compact' : 'btn-secondary btn-compact'

  return (
    <article
      className={`rounded-xl p-4 sm:p-5 ${prominent ? 'on-dark bg-pine text-white' : 'border border-line bg-white'} ${
        selected ? 'ring-3 ring-[#1463d8] ring-offset-2' : ''
      }`}
    >
      {badge && <p className="mb-1 font-semibold text-mint">{badge}</p>}
      <div className="flex items-baseline justify-between gap-4">
        <h3 className={`min-w-0 font-bold wrap-anywhere ${prominent ? 'text-2xl' : 'text-lg'}`}>
          <span aria-hidden="true">{number}. </span>
          {name}
        </h3>
        <p className={`shrink-0 font-bold tabular-nums ${prominent ? 'text-2xl' : 'text-lg'}`}>
          {formatDistance(metres, language)}
        </p>
      </div>
      {address && <p className={prominent ? 'text-mint' : 'text-soft'}>{address}</p>}
      <Hours hours={hours} prominent={prominent} />
      <div className="mt-3 flex flex-wrap gap-2">
        <a
          className={prominent ? 'btn btn-compact bg-white text-pine hover:bg-mint' : 'btn-primary btn-compact'}
          href={directionsUrl(pharmacy.lat, pharmacy.lon)}
          target="_blank"
          rel="noreferrer"
          aria-label={`${t.forPharmacy(t.directions, name)} ${t.newTab}`}
        >
          {t.directions}
        </a>
        {pharmacy.phone && (
          <a
            className={secondary}
            href={`tel:${pharmacy.phone.replace(/[^\d+]/g, '')}`}
            aria-label={t.forPharmacy(t.call, `${name}, ${pharmacy.phone}`)}
          >
            {t.call}
          </a>
        )}
        {pharmacy.website && (
          <a
            className={secondary}
            href={pharmacy.website}
            target="_blank"
            rel="noreferrer"
            aria-label={`${t.forPharmacy(t.website, name)} ${t.newTab}`}
          >
            {t.website}
          </a>
        )}
        {onShowOnMap && (
          <button type="button" className={secondary} onClick={onShowOnMap} aria-label={t.forPharmacy(t.showOnMap, name)}>
            {t.onMap}
          </button>
        )}
      </div>
    </article>
  )
}
