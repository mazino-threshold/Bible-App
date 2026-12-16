import { HttpError } from '../../../shared/errors';
import { logger } from '../../../shared/logger';
import { addDays, isReadingDay, todayInNigeria, weekStart } from '../../../shared/time';
import { findReadingsBetween } from '../../schedule/data/schedule.reads';
import type { WeekPassagesDto } from '../passages.types';
import { loadDayPassage } from './load-today-passage.command';

/**
 * Every scheduled day's Bible text for the reading week, so the app can save it all and work offline.
 * Mon–Sat it is the current week; on Sunday it is the coming week, ready for Monday.
 * A day whose text can't be loaded is listed under `unavailable` instead of failing the whole week.
 */
export async function loadWeekPassages(): Promise<WeekPassagesDto> {
  const today = todayInNigeria();
  const monday = isReadingDay(today) ? weekStart(today) : addDays(today, 1);
  const readings = await findReadingsBetween(monday, addDays(monday, 5));

  const result: WeekPassagesDto = { weekStart: monday, passages: [], unavailable: [] };
  // One day at a time: on the first request of the week this keeps YouVersion from getting every chapter at once
  for (const reading of readings) {
    try {
      result.passages.push(await loadDayPassage(reading, `The reading for ${reading.reading_date}`));
    } catch (err) {
      if (!(err instanceof HttpError)) throw err;
      result.unavailable.push({ date: reading.reading_date, passage: reading.passage, error: err.message });
    }
  }

  logger.debug('Week passages loaded', {
    weekStart: monday,
    loaded: result.passages.length,
    unavailable: result.unavailable.length,
  });
  return result;
}
