import { env } from '../../../config/env';
import { sendEmail } from '../../../shared/email';
import { sendPushMessages } from '../../../shared/expo-push';
import { logger } from '../../../shared/logger';
import { findAdminContacts } from '../../users/data/users.reads';
import type { UserRow } from '../../users/users.types';
import { newMemberAlertEmail } from '../templates/new-member-alert.email';

/**
 * Tells the admins who has just signed up: an email to the club inbox (NEW_MEMBER_ALERT_EMAIL, else
 * EMAIL_FROM_ADDRESS) and a push to every active admin's phone.
 * Never throws: the account is already created, so a failure here is only logged.
 */
export async function notifyNewMember(user: UserRow): Promise<void> {
  const [email, push] = await Promise.allSettled([emailClubInbox(user), pushAdmins(user)]);
  if (email.status === 'rejected') {
    logger.error('Failed to send new member alert email', { newUserId: user.id, error: email.reason });
  }
  if (push.status === 'rejected') {
    logger.error('Failed to push new member alert to admins', { newUserId: user.id, error: push.reason });
  }
}

async function emailClubInbox(user: UserRow): Promise<void> {
  const to = env.NEW_MEMBER_ALERT_EMAIL;
  if (!to) return;
  await sendEmail({ to, ...newMemberAlertEmail(user) });
  logger.info('New member alert email sent', { newUserId: user.id });
}

async function pushAdmins(user: UserRow): Promise<void> {
  const { pushTokens } = await findAdminContacts();
  if (pushTokens.length === 0) return;

  const results = await sendPushMessages(
    pushTokens.map((to) => ({
      to,
      title: 'New member signed up',
      body: `${user.name} just created an account.`,
      // The app opens Members when this is tapped
      data: { type: 'new_member', userId: user.id },
    })),
  );
  logger.info('New member alert pushed to admins', {
    newUserId: user.id,
    devices: results.length,
    failed: results.filter((r) => !r.ok).length,
  });
}
