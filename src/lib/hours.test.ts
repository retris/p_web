import { describe, expect, it } from 'vitest'
import { getHours } from './hours.ts'

// CI also runs this file with TZ=America/Los_Angeles and TZ=Asia/Tokyo.
const weekdays = 'Mo-Fr 09:00-17:00; Sa 09:00-14:00'

describe('getHours', () => {
  it('uses Helsinki time, not device time', () => {
    // Monday 4 Jan 2027; Helsinki is UTC+2.
    expect(getHours(weekdays, new Date('2027-01-04T06:59:00Z')).status).toBe('closed')
    expect(getHours(weekdays, new Date('2027-01-04T07:00:00Z'))).toEqual({
      status: 'open',
      today: [{ from: '09:00', to: '17:00' }],
      holidayUncertain: false,
    })
    expect(getHours(weekdays, new Date('2027-01-04T15:00:00Z')).status).toBe('closed')
  })

  it('follows daylight saving time', () => {
    // Monday 29 March 2027, the day after clocks change; Helsinki is UTC+3.
    // Easter Monday, so use hours that cover holidays.
    const daily = 'Mo-Su,PH 09:00-17:00'
    expect(getHours(daily, new Date('2027-03-29T06:00:00Z')).status).toBe('open')
    expect(getHours(daily, new Date('2027-03-27T06:30:00Z')).status).toBe('closed')
  })

  it('handles hours that pass midnight', () => {
    const late = 'Mo-Su,PH 08:00-02:00'
    expect(getHours(late, new Date('2027-01-04T23:30:00Z')).status).toBe('open')
    expect(getHours(late, new Date('2027-01-05T00:30:00Z')).status).toBe('closed')
  })

  it('reports an empty day as closed', () => {
    expect(getHours(weekdays, new Date('2027-01-10T10:00:00Z'))).toMatchObject({ status: 'closed', today: [] })
  })

  it('does not claim open or closed on a holiday the data ignores', () => {
    const newYear = new Date('2027-01-01T10:00:00Z')
    expect(getHours(weekdays, newYear)).toMatchObject({ status: 'unknown', holidayUncertain: true })
    expect(getHours('Mo-Fr 09:00-17:00; PH off', newYear)).toMatchObject({
      status: 'closed',
      holidayUncertain: false,
    })
    expect(getHours('Mo-Su,PH 09:00-17:00', newYear).status).toBe('open')
  })

  it('trusts 24/7 on holidays and eves', () => {
    for (const day of ['2027-01-01', '2027-12-24']) {
      expect(getHours('24/7', new Date(`${day}T01:00:00Z`))).toEqual({
        status: 'open',
        today: [{ from: '00:00', to: '24:00' }],
        holidayUncertain: false,
      })
    }
  })

  it('treats Christmas Eve and Midsummer Eve as uncertain', () => {
    expect(getHours('Mo-Su,PH 09:00-17:00', new Date('2027-12-24T10:00:00Z')).status).toBe('unknown')
    expect(getHours('Mo-Su,PH 09:00-17:00', new Date('2027-06-25T10:00:00Z')).status).toBe('unknown')
    expect(getHours('Mo-Su 09:00-17:00; Dec 24 09:00-12:00', new Date('2027-12-24T11:00:00Z')).status).toBe('closed')
  })

  it.each([undefined, '', 'ask at the counter ((('])('reports %j as unknown, never closed', (value) => {
    expect(getHours(value, new Date('2027-01-04T10:00:00Z'))).toMatchObject({ status: 'unknown', today: null })
  })

  it('reports conditional hours as unknown', () => {
    expect(getHours('Mo-Fr 09:00-17:00 "by appointment"', new Date('2027-01-04T10:00:00Z')).status).toBe('unknown')
  })

  const evenWeekHolidays =
    'week 01-53/2 Mo-Fr 09:00-19:00; week 01-53/2 Sa 09:00-14:00; week 02-52/2 Mo-Fr 09:00-21:00; week 02-52/2 Sa 09:00-17:00; week 02-52/2 Su,PH 11:00-15:00'

  it.each([
    ['another June date', 'Mo-Th 09:00-17:00; Fr 09:00-18:00; Sa 09:00-15:00; Su,PH off; Jun 21,Dec 24 09:00-12:00', '2027-06-25', '18:00'],
    ['a month range', 'Mo-Fr 09:00-18:00; Jun-Aug 09:00-17:00', '2027-06-25', '17:00'],
    ['a month range across new year', 'Aug-Jun Mo-Fr 09:30-17:00; Jul Mo-Th 09:00-12:30', '2027-06-25', '17:00'],
    ['PH hours for other weeks', evenWeekHolidays, '2027-01-06', '19:00'],
  ])('does not let %s cover a holiday', (_, value, day, to) => {
    const hours = getHours(value, new Date(`${day}T10:00:00Z`))
    expect(hours).toMatchObject({ status: 'unknown', holidayUncertain: true })
    // The card still shows the usual hours.
    expect(hours.today?.at(-1)?.to).toBe(to)
  })

  it('trusts PH hours in the weeks they apply to', () => {
    // Ascension Day, week 18.
    expect(getHours(evenWeekHolidays, new Date('2027-05-06T09:00:00Z'))).toMatchObject({
      status: 'open',
      holidayUncertain: false,
    })
    expect(getHours(evenWeekHolidays, new Date('2027-05-06T13:00:00Z')).status).toBe('closed')
  })

  it.each([
    ['Mo-Fr 09:00-17:00; Jan 6 off', '2027-01-06', false],
    ['Mo-Fr 09:00-17:00; Jan 1,6 off', '2027-01-06', false],
    ['Mo-Fr 09:00-17:00; Jan 1-10 off', '2027-01-06', true],
    ['Mo-Fr 09:00-17:00; Dec 20-24 09:00-12:00', '2027-12-24', true],
    ['Mo-Fr 09:00-17:00; Jun 1-Dec 24 09:00-12:00', '2027-12-24', true],
    ['Mo-Fr 09:00-17:00 open "not Dec 24"', '2027-12-24', true],
    ['Mo-Fr 09:00-17:00; PH -1 day 09:00-12:00', '2027-12-25', true],
    // A later rule replaces the one that covered the day.
    ['PH off; Mo-Fr 09:00-17:00', '2027-01-06', true],
    ['Dec 24 off; Mo-Fr 09:00-17:00', '2027-12-24', true],
    ['24/7; Jun-Aug 09:00-17:00', '2027-06-25', true],
    // Easter Sunday's hours run past midnight, but Monday's own rule is Mo-Fr.
    ['Su,PH 20:00-02:00; Mo-Fr 09:00-17:00', '2027-03-29', true],
    // Both rules hold, although nothing changes at 17:00.
    ['Mo-Fr 09:00-17:00, PH 17:00-19:00', '2027-01-06', false],
  ])('%s on %s: holiday uncertain is %s', (value, day, uncertain) => {
    expect(getHours(value, new Date(`${day}T10:00:00Z`)).holidayUncertain).toBe(uncertain)
  })

  it.each([
    ['Mo-Fr 09:00-19:00; Sa 09:00-17:00; Su 11:00-16:00 || "parittomina viikkoina"', '2027-01-17'],
    ['Mo-Fr 08:00-18:00; Sa 09:00-15:00; Su 11:00-16:00 || "parillisina viikkoina"', '2027-01-10'],
    ['Mo-Fr 08:00-18:00; Sa 09:00-15:00; Su 11:00-16:00 || "parillisina viikkoina"', '2027-01-06'],
  ])('knows nothing when a comment stands alone: %s on %s', (value, day) => {
    expect(getHours(value, new Date(`${day}T10:00:00Z`))).toEqual({
      status: 'unknown',
      today: null,
      holidayUncertain: false,
    })
  })

  it('limits a comment on specific hours to those hours', () => {
    const value = 'Mo-Fr 08:30-17:00 || Sa 10:00-16:00 "Between the 1st and 16th of every month"'
    expect(getHours(value, new Date('2027-01-04T10:00:00Z')).status).toBe('open')
    expect(getHours(value, new Date('2027-01-09T10:00:00Z')).status).toBe('unknown')
    expect(getHours(value, new Date('2027-01-09T16:00:00Z')).status).toBe('closed')
  })
})
