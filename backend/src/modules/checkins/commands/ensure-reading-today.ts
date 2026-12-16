import { HttpError } from '../../../shared/errors';
import { logger } from '../../../shared/logger';
import { isReadingDay } from '../../../shared/time';
import { findReadingsBetween } from '../../schedule/data/schedule.reads';

/** Throws unless there is a reading scheduled for the given day. */
export async function ensureReadingOn(date: string, today: string): Promise<void> {
  const isToday = date === today;
  if (!isReadingDay(date)) {
    logger.warn('Check-in refused: Sunday', { date });
    throw new HttpError(400, "There's no reading on Sundays");
  }
  const readings = await findReadingsBetween(date, date);
  if (readings.length === 0) {
    // Worth noticing: the admin may have forgotten to schedule this week
    logger.warn('Check-in refused: no reading scheduled', { date });
    throw new HttpError(400, isToday ? 'No reading has been scheduled for today' : 'No reading was scheduled for that day');
  }
}

/** Throws unless there is a reading scheduled for today. */
export function ensureReadingToday(today: string): Promise<void> {
  return ensureReadingOn(today, today);
}
