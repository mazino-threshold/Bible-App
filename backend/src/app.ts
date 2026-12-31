import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { docsRouter } from './docs/docs.routes';
import { authRouter } from './modules/auth/auth.routes';
import { checkInsRouter } from './modules/checkins/checkins.routes';
import { communityRouter } from './modules/community/community.routes';
import { adminEmailDomainsRouter } from './modules/email-domains/email-domains.routes';
import { healthRouter } from './modules/health/health.routes';
import { passageCacheRouter, passagesRouter } from './modules/passages/passages.routes';
import { pushTokensRouter } from './modules/push/push.routes';
import { remindersRouter } from './modules/reminders/reminders.routes';
import { adminReportsRouter } from './modules/reports/reports.routes';
import { adminScheduleRouter, scheduleRouter } from './modules/schedule/schedule.routes';
import { adminDeletedUsersRouter, adminUsersRouter, meRouter } from './modules/users/users.routes';
import { requireSupportedApp } from './shared/app-version';
import { errorHandler, notFound } from './shared/errors';
import { requestLogger } from './shared/request-logger';

export const app = express();

// Render sits in front of the app as a proxy; this lets rate limiting see the real client IP
app.set('trust proxy', 1);

// Docs go before helmet: its strict security headers stop Swagger UI's "Try it out" working on http://localhost.
// They also go before the request logger, so loading Swagger's files doesn't flood the logs.
app.use('/docs', docsRouter);

// Images for emails (the logo). Before helmet, whose Cross-Origin-Resource-Policy would stop webmail showing them
app.use('/public', express.static(path.join(__dirname, '..', 'public'), { maxAge: '30d', index: false }));

app.use(requestLogger);
app.use(helmet());
app.use(cors());
// Gzip responses: Bible chapters are mostly HTML and shrink a lot, which matters on slow mobile data
app.use(compression());
app.use(express.json());
// Old app installs are told to update (see MIN_APP_VERSION and BLOCK_OLD_APPS_FROM)
app.use(requireSupportedApp);

app.use('/health', healthRouter);
app.use('/auth', authRouter);
// Before /me, so /me's sign-in check doesn't run twice for these requests
app.use('/me/push-tokens', pushTokensRouter);
app.use('/me', meRouter);
app.use('/schedule', scheduleRouter);
app.use('/admin/schedule', adminScheduleRouter);
app.use('/passages', passagesRouter);
app.use('/check-ins', checkInsRouter);
app.use('/community', communityRouter);
app.use('/admin/reports', adminReportsRouter);
app.use('/admin/users', adminUsersRouter);
app.use('/admin/deleted-users', adminDeletedUsersRouter);
app.use('/admin/email-domains', adminEmailDomainsRouter);
app.use('/internal/reminders', remindersRouter);
app.use('/internal/passage-cache', passageCacheRouter);

app.use(notFound);
app.use(errorHandler);
