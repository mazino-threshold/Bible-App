import { z } from 'zod';
import { dateField } from '../../shared/validation';

export const checkInDateParams = z.object({ date: dateField });

/** PUT /check-ins/:date. The state the day should end up in, not a toggle. */
export const setCheckInSchema = z.object(
  { checkedIn: z.boolean({ error: 'checkedIn must be true or false' }) },
  { error: 'Send { "checkedIn": true } or { "checkedIn": false }' },
);
