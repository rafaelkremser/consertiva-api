import { lastDemoResetAt, nextDemoResetAt } from './demo-schedule'

// 4h in Brazil is 7h UTC: the country has no daylight saving time
describe('Demo reset schedule', () => {
  it('should take today at 4h once it has passed', () => {
    const now = new Date('2026-12-14T15:00:00Z')

    expect(lastDemoResetAt(now)).toEqual(new Date('2026-12-14T07:00:00Z'))
    expect(nextDemoResetAt(now)).toEqual(new Date('2026-12-15T07:00:00Z'))
  })

  it('should take yesterday at 4h before today at 4h', () => {
    const now = new Date('2026-12-14T06:59:59Z')

    expect(lastDemoResetAt(now)).toEqual(new Date('2026-12-13T07:00:00Z'))
    expect(nextDemoResetAt(now)).toEqual(new Date('2026-12-14T07:00:00Z'))
  })

  it('should count 4h itself as the reset time', () => {
    const now = new Date('2026-12-14T07:00:00Z')

    expect(lastDemoResetAt(now)).toEqual(now)
    expect(nextDemoResetAt(now)).toEqual(new Date('2026-12-15T07:00:00Z'))
  })

  it('should use the day in Brazil, which turns three hours after UTC', () => {
    // Still December 31 in Brazil
    const now = new Date('2027-01-01T02:00:00Z')

    expect(lastDemoResetAt(now)).toEqual(new Date('2026-12-31T07:00:00Z'))
    expect(nextDemoResetAt(now)).toEqual(new Date('2027-01-01T07:00:00Z'))
  })
})
