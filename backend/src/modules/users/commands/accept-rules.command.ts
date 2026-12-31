import { HttpError } from '../../../shared/errors';
import { logger } from '../../../shared/logger';
import { markRulesAccepted } from '../data/users.writes';
import { toUserDto } from '../users.mapper';
import type { UserDto } from '../users.types';

/** For members who joined before the Rules of Engagement: the app asks them to accept before carrying on. */
export async function acceptRules(userId: string): Promise<UserDto> {
  const user = await markRulesAccepted(userId);
  if (!user) {
    logger.warn('Accept rules failed: user not found');
    throw new HttpError(404, 'User not found');
  }
  logger.info('Rules of engagement accepted', { rulesAcceptedAt: user.rules_accepted_at });
  return toUserDto(user);
}
