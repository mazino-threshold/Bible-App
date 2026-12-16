import { HttpError } from '../../../shared/errors';
import { logger } from '../../../shared/logger';
import { todayInNigeria } from '../../../shared/time';
import { checkInWindow } from '../checkins.logic';
import type { TodayCheckInDto } from '../checkins.types';
import { deleteCheckIn, insertCheckIn } from '../data/checkins.writes';
import { getStreak } from '../queries/get-streak.query';
import { ensureReadingOn } from './ensure-reading-today';

/**
 * Ticks or unticks a given day. Made for the app's offline queue: the phone sends the date the user ticked on,
 * so a tick made at 11:50 PM that only reaches us the next morning still counts for the right day.
 * Only today, and yesterday until midnight tonight, can be changed. Sets a state rather than toggling,
 * so sending the same request twice is harmless.
 */
export async function setCheckIn(userId: string, date: string, checkedIn: boolean): Promise<TodayCheckInDto> {
  const today = todayInNigeria();

  const window = checkInWindow(date, today);
  if (window === 'future') {
    logger.warn('Check-in refused: future day', { date, today });
    throw new HttpError(400, "You can't tick a day that hasn't come yet");
  }
  if (window === 'locked') {
    logger.warn('Check-in refused: day locked', { date, today });
    throw new HttpError(409, 'That day is locked. A day can only be ticked or unticked until midnight the next day');
  }
  await ensureReadingOn(date, today);

  const changed = checkedIn ? await insertCheckIn(userId, date) : await deleteCheckIn(userId, date);
  const streak = await getStreak(userId, today);

  logger.info(checkedIn ? 'Check-in set' : 'Check-in cleared', { date, late: date !== today, changed, streak });
  return { date, checkedIn, streak };
}
