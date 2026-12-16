// Pure rules for check-ins: no database, no HTTP. Dates are 'YYYY-MM-DD' strings, which compare correctly as text.
import { addDays } from '../../shared/time';
import type { DayStatus, ReadingHistoryRow } from './checkins.types';

export function dayStatus(date: string, today: string, hasReading: boolean, checkedIn: boolean): DayStatus {
  if (checkedIn) return 'read';
  if (date > today) return 'upcoming';
  if (!hasReading) return 'no_reading';
  return date === today ? 'pending' : 'missed';
}

/** Only today's box can be changed, and only if there is a reading today. */
export function canToggle(date: string, today: string, hasReading: boolean): boolean {
  return date === today && hasReading;
}

/**
 * Whether a check-in for this date can still be set or removed.
 * Today is always open. Yesterday stays open until midnight tonight (a 24-hour grace window), so a tick made
 * offline late in the evening still counts for the day it was made once the phone reconnects.
 * Older days are locked; future days aren't open yet.
 */
export function checkInWindow(date: string, today: string): 'open' | 'future' | 'locked' {
  if (date > today) return 'future';
  if (date === today || date === addDays(today, -1)) return 'open';
  return 'locked';
}

/**
 * Consecutive scheduled reading days the user checked in on, counting back from today.
 * - Sundays and days with no reading scheduled are skipped, so they never break a streak.
 * - Today not ticked yet doesn't break it either: the day isn't over.
 *
 * @param history scheduled reading days up to and including today, newest first
 */
export function calculateStreak(history: ReadingHistoryRow[], today: string): number {
  let streak = 0;
  for (const day of history) {
    if (day.checked_in) {
      streak++;
    } else if (day.reading_date !== today) {
      break;
    }
  }
  return streak;
}
