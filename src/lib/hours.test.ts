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
})
