// Turns away app installs that are too old, so members update (and see anything new they must accept).
// The app sends its version in X-App-Version. Installs from before that header existed send nothing.
import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { logger } from './logger';
import { todayInNigeria } from './time';

export const APP_VERSION_HEADER = 'x-app-version';

/** Sent with 426 so the app knows to show its "Update required" screen instead of an error. */
export const UPDATE_REQUIRED_CODE = 'app_update_required';

// Old installs show this text as it is, so it must make sense on its own on any screen
const UPDATE_MESSAGE =
  'This version of the BBRC app is no longer supported. Please update the app from the Play Store to continue.';

// Not used by the app, so they never need a version: health checks, cron jobs, API docs, email images
const EXEMPT_PREFIXES = ['/health', '/internal', '/docs', '/public'];

/** "1.2.0" -> [1, 2, 0]. Anything else -> null. */
export function parseVersion(value: string | undefined): [number, number, number] | null {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(value?.trim() ?? '');
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** True if version a comes before version b. */
export function isOlderVersion(a: [number, number, number], b: [number, number, number]): boolean {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i]! < b[i]!;
  }
  return false;
}

/** Why this app install must update first, or null if it may carry on. */
export function updateRequiredReason(versionHeader: string | undefined, today = todayInNigeria()): string | null {
  const version = parseVersion(versionHeader);
  if (!version) {
    // No version: an install from before the header existed (or not the app at all, e.g. Postman)
    return env.BLOCK_OLD_APPS_FROM !== undefined && today >= env.BLOCK_OLD_APPS_FROM ? 'no version' : null;
  }
  const minimum = parseVersion(env.MIN_APP_VERSION);
  return minimum && isOlderVersion(version, minimum) ? `below ${env.MIN_APP_VERSION}` : null;
}

export const requireSupportedApp: RequestHandler = (req, res, next) => {
  if (EXEMPT_PREFIXES.some((prefix) => req.path === prefix || req.path.startsWith(`${prefix}/`))) return next();

  const version = req.get(APP_VERSION_HEADER);
  const reason = updateRequiredReason(version);
  if (!reason) return next();

  logger.warn('Request refused: app must be updated', { version: version ?? null, reason });
  res.status(426).json({ error: UPDATE_MESSAGE, code: UPDATE_REQUIRED_CODE });
};
