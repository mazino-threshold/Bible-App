import { env } from '../../../config/env';
import { sendEmail } from '../../../shared/email';
import { logger } from '../../../shared/logger';
import { findActiveCommunityLinks } from '../../community/data/community.reads';
import type { UserRow } from '../../users/users.types';
import { welcomeEmail } from '../templates/welcome.email';

/** Served by app.ts from backend/public */
const LOGO_PATH = '/public/email/emblem.png';

/**
 * Emails a new member the welcome letter and reading guidelines, with the WhatsApp group link if one is set up.
 * Never throws: the account is already created, so a failure here is only logged.
 */
export async function sendWelcomeEmail(user: UserRow): Promise<void> {
  // App-store reviewers can't read this inbox
  if (env.REVIEW_LOGIN_EMAIL !== undefined && user.email === env.REVIEW_LOGIN_EMAIL) return;

  try {
    // The same link the app shows, so changing it there changes it here too
    const links = await findActiveCommunityLinks();
    const whatsapp = links.find((link) => link.platform.toLowerCase() === 'whatsapp');

    const email = welcomeEmail({ name: user.name, logoUrl: env.PUBLIC_URL + LOGO_PATH, whatsappUrl: whatsapp?.url });
    await sendEmail({ to: user.email, ...email });
    logger.info('Welcome email sent', { userId: user.id, withWhatsappLink: Boolean(whatsapp) });
  } catch (err) {
    logger.error('Failed to send welcome email', { userId: user.id, error: err });
  }
}
