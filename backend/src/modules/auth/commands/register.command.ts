import { HttpError } from '../../../shared/errors';
import { logger } from '../../../shared/logger';
import { checkEmailDomain } from '../../email-domains/queries/check-email-domain.query';
import { insertUser } from '../../users/data/users.writes';
import type { RegisterInput } from '../auth.schemas';
import { notifyNewMember } from './notify-new-member.command';
import { sendLoginCode } from './send-login-code.command';
import { sendWelcomeEmail } from './send-welcome-email.command';

/**
 * Creates an account and emails a login code, then the welcome letter. The club inbox is told about the new member. Refused unless the BBRC Rules of Engagement were accepted, and for
 * disposable or blocked email domains.
 */
export async function register(input: RegisterInput): Promise<void> {
  if (input.acceptedRules !== true) {
    logger.warn('Register refused: rules of engagement not accepted', { email: input.email });
    // No field on purpose: older app versions show a bare 400 under the email field, so these members still see it
    throw new HttpError(
      400,
      'Please update the BBRC app to the latest version and accept the Rules of Engagement to create an account',
    );
  }

  const domainCheck = await checkEmailDomain(input.email);
  if (domainCheck.blocked) {
    // The domain only, not the address
    logger.warn('Register refused: email domain not allowed', {
      domain: domainCheck.domain,
      source: domainCheck.source,
      matched: domainCheck.matched,
    });
    const message = "Sign-ups from this email provider aren't allowed. Please use a different email address";
    throw new HttpError(400, message, [{ field: 'email', message }]);
  }

  const user = await insertUser(input);
  if (!user) {
    logger.warn('Register refused: email already registered', { email: input.email });
    throw new HttpError(409, 'This email is already registered. Please sign in instead');
  }

  logger.info('User registered', { newUserId: user.id, email: user.email });
  await sendLoginCode(user);
  // After the code, so the email they need right now arrives first. Neither ever fails the sign-up
  await Promise.all([sendWelcomeEmail(user), notifyNewMember(user)]);
}
