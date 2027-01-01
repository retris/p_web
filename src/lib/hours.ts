import OpeningHours from 'opening_hours'

// Loaded lazily (see App): the library and its holiday tables are ~150 kB gzipped.

export interface HoursInfo {
  /** "unknown" whenever the data cannot support a claim. Never guess "closed". */
  status: 'open' | 'closed' | 'unknown'
  /** Today's usual hours as "HH:mm" pairs; null when not known. */
  today: { from: string; to: string }[] | null
  /** Today is a holiday that the pharmacy's hours say nothing about. */
  holidayUncertain: boolean
}

const UNKNOWN: HoursInfo = { status: 'unknown', today: null, holidayUncertain: false }
const FINLAND = { address: { country_code: 'fi', state: '' } }

const helsinkiClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Helsinki',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
  hourCycle: 'h23',
})

/**
 * The library reads a Date's local fields. This returns a Date whose *local*
 * fields show Helsinki wall-clock time, whatever the device's time zone.
 */
export function helsinkiWallClock(instant: Date): Date {
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, number>> = {}
  for (const { type, value } of helsinkiClock.formatToParts(instant)) parts[type] = Number(value)
  const { year = 0, month = 1, day = 1, hour = 0, minute = 0, second = 0 } = parts
  return new Date(year, month - 1, day, hour, minute, second)
}

const cache = new Map<string, OpeningHours | null>()

function parse(value: string): OpeningHours | null {
  let parsed = cache.get(value)
  if (parsed === undefined) {
    try {
      parsed = new OpeningHours(value, FINLAND)
    } catch {
      parsed = null
    }
    cache.set(value, parsed)
  }
  return parsed
}

const publicHoliday = new OpeningHours('PH 00:00-24:00', FINLAND)

/** Christmas Eve and Midsummer Eve: not public holidays, but most places close early. */
function eveMonth(date: Date): 'Dec' | 'Jun' | null {
  const day = date.getDate()
  if (date.getMonth() === 11 && day === 24) return 'Dec'
  if (date.getMonth() === 5 && date.getDay() === 5 && day >= 19 && day <= 25) return 'Jun'
  return null
}

function isHolidayUncovered(value: string, date: Date): boolean {
  if (value.trim() === '24/7') return false
  const eve = eveMonth(date)
  if (eve) return !value.includes(eve)
  return publicHoliday.getState(date) && !/\bPH\b/.test(value)
}

const pad = (n: number) => String(n).padStart(2, '0')

export function getHours(value: string | undefined, now: Date): HoursInfo {
  if (!value) return UNKNOWN
  const hours = parse(value)
  if (!hours) return UNKNOWN

  const local = helsinkiWallClock(now)
  const dayStart = new Date(local.getFullYear(), local.getMonth(), local.getDate())
  const dayEnd = new Date(local.getFullYear(), local.getMonth(), local.getDate() + 1)
  const time = (date: Date) =>
    date.getTime() === dayEnd.getTime() ? '24:00' : `${pad(date.getHours())}:${pad(date.getMinutes())}`

  const intervals = hours.getOpenIntervals(dayStart, dayEnd)
  const vague = hours.getUnknown(local) || intervals.some(([, , unknown]) => unknown)
  const holidayUncertain = isHolidayUncovered(value, local)

  return {
    status:
      holidayUncertain || hours.getUnknown(local) ? 'unknown' : hours.getState(local) ? 'open' : 'closed',
    today: vague ? null : intervals.map(([from, to]) => ({ from: time(from), to: time(to) })),
    holidayUncertain,
  }
}
