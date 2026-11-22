import { env } from '../../../config/env';
import { sendEmail } from '../../../shared/email';
import { HttpError } from '../../../shared/errors';
import { logger } from '../../../shared/logger';
import { generateLoginCode, sha256 } from '../../../shared/tokens';
import type { UserRow } from '../../users/users.types';
import { CODE_TTL_MINUTES, MAX_CODES_PER_HOUR } from '../auth.constants';
import { countRecentLoginCodes } from '../data/auth.reads';
import { deleteLoginCode, insertLoginCode, retireLoginCodes } from '../data/auth.writes';
import { loginCodeEmail } from '../templates/login-code.email';

/** Emails the user a fresh login code. Used by register and request-code. */
export async function sendLoginCode(user: UserRow): Promise<void> {
  const recent = await countRecentLoginCodes(user.id);
  if (recent.lastMinute > 0) {
    logger.warn('Login code refused: requested again within a minute', { email: user.email });
    throw new HttpError(429, 'Please wait a minute before requesting another code');
  }
  if (recent.lastHour >= MAX_CODES_PER_HOUR) {
    logger.warn('Login code refused: hourly limit reached', { email: user.email, lastHour: recent.lastHour });
    throw new HttpError(429, 'Too many codes requested. Please try again in an hour');
  }

  const isReviewAccount = env.REVIEW_LOGIN_EMAIL !== undefined && user.email === env.REVIEW_LOGIN_EMAIL;
  const code = isReviewAccount ? env.REVIEW_LOGIN_CODE! : generateLoginCode();

  // Only the newest code works
  await retireLoginCodes(user.id);
  const codeId = await insertLoginCode(user.id, hashLoginCode(user.id, code), CODE_TTL_MINUTES);

  if (isReviewAccount) {
    // App-store reviewers can't read this inbox; they are given the fixed code instead
    logger.info('Login code set for the app review account (no email sent)', { email: user.email, codeId });
    return;
  }

  try {
    await sendEmail({ to: user.email, ...loginCodeEmail(user.name, code, CODE_TTL_MINUTES) });
  } catch (err) {
    logger.error('Failed to send login code', { email: user.email, error: err });
    // Remove the unsent code so it doesn't count against the user's limits
    await deleteLoginCode(codeId);
    throw new HttpError(502, "We couldn't send the email. Please try again shortly");
  }

  logger.info('Login code sent', { email: user.email, codeId });
}

export function hashLoginCode(userId: string, code: string): string {
  return sha256(`${userId}:${code}`);
}
