import {
  addDays,
  getDayInTimeZone,
  startOfDayInTimeZone,
  STORE_TIME_ZONE,
} from '@/core/time/time-zone'
import { DEMO_RESET_HOUR } from './demo'

const HOUR = 60 * 60 * 1000

function resetTimeOn(day: string) {
  return new Date(
    startOfDayInTimeZone(day, STORE_TIME_ZONE).getTime() +
      DEMO_RESET_HOUR * HOUR,
  )
}

// The latest reset time at or before now: today's, or yesterday's before it.
// A demo store created before this is a day old and gets recreated
export function lastDemoResetAt(now: Date) {
  const today = getDayInTimeZone(now, STORE_TIME_ZONE)
  const todays = resetTimeOn(today)

  return todays <= now ? todays : resetTimeOn(addDays(today, -1))
}

// The first reset time after now
export function nextDemoResetAt(now: Date) {
  const last = lastDemoResetAt(now)

  return resetTimeOn(addDays(getDayInTimeZone(last, STORE_TIME_ZONE), 1))
}
