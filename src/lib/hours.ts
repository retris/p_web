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

/** Each rule as text, in the library's normal form and indexed as in getMatchingRule. */
function ruleTexts(hours: OpeningHours): string[] {
  const texts: string[] = []
  for (let text; (text = hours.prettifyValue({ rule_index: texts.length })); ) texts.push(text)
  return texts
}

const cache = new Map<string, OpeningHours | null>()

function parse(value: string): OpeningHours | null {
  let parsed = cache.get(value)
  if (parsed === undefined) {
    try {
      parsed = new OpeningHours(value, FINLAND)
      // A comment on its own may limit any of the hours, and we can't tell which.
      // The library would only apply it to the times nothing else covers.
      if (ruleTexts(parsed).some((rule) => /^"[^"]*"$/.test(rule))) parsed = null
    } catch {
      parsed = null
    }
    cache.set(value, parsed)
  }
  return parsed
}

const publicHoliday = new OpeningHours('PH 00:00-24:00', FINLAND)

/** Christmas Eve and Midsummer Eve: not public holidays, but most places close early. */
function isEve(date: Date): boolean {
  const day = date.getDate()
  if (date.getMonth() === 11) return day === 24
  return date.getMonth() === 5 && date.getDay() === 5 && day >= 19 && day <= 25
}

/** The rules that decide the state at some point on the day, leaving out replaced ones. */
function rulesInForce(hours: OpeningHours, dayStart: Date, dayEnd: Date): string[] {
  const texts = ruleTexts(hours)
  const eveningBefore = hours.getMatchingRule(new Date(dayStart.getTime() - 1))
  const inForce = new Set<string>()
  for (let at = dayStart; at < dayEnd; ) {
    const rule = hours.getMatchingRule(at)
    const next = hours.getStatePair(at)[1] ?? dayEnd
    // Hours that run past midnight belong to the day before.
    const carriedOver = at === dayStart && rule === eveningBefore && next < dayEnd
    if (rule !== undefined && !carriedOver) inForce.add(texts[rule] ?? '')
    at = next
  }
  return [...inForce]
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Whether a rule names this very date, as in "Dec 24" or "Dec 6,24". Ranges don't count. */
function namesDate(rule: string, date: Date): boolean {
  const day = pad(date.getDate())
  return new RegExp(`(?<!-(\\d{4} )?)\\b${MONTHS[date.getMonth()]} ([\\d-]+,)*${day}(?![-+\\d:])`).test(rule)
}

function isHolidayUncovered(hours: OpeningHours, dayStart: Date, dayEnd: Date): boolean {
  const eve = isEve(dayStart)
  if (!eve && !publicHoliday.getState(dayStart)) return false
  return !rulesInForce(hours, dayStart, dayEnd).some((text) => {
    const rule = text.replace(/"[^"]*"/g, '')
    // "PH -1 day" is about the day before a holiday, not the holiday.
    return rule === '24/7' || namesDate(rule, dayStart) || (!eve && /\bPH\b(?! [-+])/.test(rule))
  })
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
  const holidayUncertain = isHolidayUncovered(hours, dayStart, dayEnd)

  return {
    status:
      holidayUncertain || hours.getUnknown(local) ? 'unknown' : hours.getState(local) ? 'open' : 'closed',
    today: vague ? null : intervals.map(([from, to]) => ({ from: time(from), to: time(to) })),
    holidayUncertain,
  }
}
