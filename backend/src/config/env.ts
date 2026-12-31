import { config } from 'dotenv';
import { z } from 'zod';

config({ quiet: true });

// Treats an empty value (e.g. 'BREVO_API_KEY=') the same as not set
const optionalString = z
  .string()
  .optional()
  .transform((v) => v || undefined);

const schema = z
  .object({
    PORT: z.coerce.number().int().positive().default(4000),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    DATABASE_URL: z.url({ message: 'DATABASE_URL must be set to your Neon connection string' }),

    // Defaults to debug in development, info in production
    LOG_LEVEL: z.preprocess((v) => v || undefined, z.enum(['error', 'warn', 'info', 'debug']).optional()),

    // console = print emails to the terminal (development only)
    EMAIL_PROVIDER: z.enum(['console', 'brevo', 'resend']).default('console'),
    EMAIL_FROM_NAME: z.string().min(1).default('Brethren Bible Reading Club'),
    EMAIL_FROM_ADDRESS: optionalString,
    BREVO_API_KEY: optionalString,
    RESEND_API_KEY: optionalString,
    // Where to send a note about each new sign-up (name, email, phone, time). Defaults to EMAIL_FROM_ADDRESS
    NEW_MEMBER_ALERT_EMAIL: optionalString.pipe(z.email().optional()),
    // The API's public address, for links and the logo in emails. Render sets RENDER_EXTERNAL_URL itself,
    // so this is only needed elsewhere. Defaults to http://localhost:PORT
    PUBLIC_URL: optionalString.pipe(z.url().optional()),

    // Shared secret the cron job sends in the X-Cron-Secret header to trigger reminders
    CRON_SECRET: optionalString.refine((v) => v === undefined || v.length >= 16, 'must be at least 16 characters'),
    // Only needed if "Enhanced push security" is turned on in your Expo account
    EXPO_ACCESS_TOKEN: optionalString,

    // YouVersion Platform app key (platform.youversion.com), used to fetch the day's Bible text
    YOUVERSION_APP_KEY: optionalString,
    // Which Bible version to show. 111 = NIV 2011 (needs the Biblica Fast-track licence accepted in the Platform portal)
    YOUVERSION_BIBLE_ID: z.coerce.number().int().positive().default(111),

    // Apps report their version in the X-App-Version header. Versions below this must update before they can be used
    // (the app shows an "Update required" screen). Leave empty to allow every version that reports one
    MIN_APP_VERSION: optionalString.refine((v) => v === undefined || /^\d+\.\d+\.\d+$/.test(v), 'must look like 1.2.0'),
    // From this date (Nigeria time, YYYY-MM-DD), apps too old to report a version are refused with a message telling
    // the member to update. Leave empty to keep allowing them
    BLOCK_OLD_APPS_FROM: optionalString.refine((v) => v === undefined || /^\d{4}-\d{2}-\d{2}$/.test(v), 'must look like 2027-01-07'),

    // Account for app-store reviewers, who can't read our emails: signing in with this email sends no email,
    // and the fixed code below always works. Set both or neither.
    REVIEW_LOGIN_EMAIL: optionalString.transform((v) => v?.trim().toLowerCase()),
    REVIEW_LOGIN_CODE: optionalString.refine((v) => v === undefined || /^\d{6}$/.test(v), 'must be 6 digits'),
  })
  .superRefine((env, ctx) => {
    const require = (key: keyof typeof env, why: string) => {
      if (!env[key]) ctx.addIssue({ code: 'custom', path: [key], message: why });
    };

    if (env.EMAIL_PROVIDER === 'console' && env.NODE_ENV === 'production') {
      ctx.addIssue({ code: 'custom', path: ['EMAIL_PROVIDER'], message: 'must be brevo or resend in production' });
    }
    if (env.NODE_ENV === 'production') {
      require('CRON_SECRET', 'required in production, so only your cron job can trigger reminders');
      require('YOUVERSION_APP_KEY', "required in production, to load the day's Bible text");
    }
    if (Boolean(env.REVIEW_LOGIN_EMAIL) !== Boolean(env.REVIEW_LOGIN_CODE)) {
      ctx.addIssue({ code: 'custom', path: ['REVIEW_LOGIN_CODE'], message: 'set REVIEW_LOGIN_EMAIL and REVIEW_LOGIN_CODE together' });
    }
    if (env.EMAIL_PROVIDER === 'brevo') {
      require('BREVO_API_KEY', 'required when EMAIL_PROVIDER=brevo');
      require('EMAIL_FROM_ADDRESS', 'required when EMAIL_PROVIDER=brevo (the sender you verified in Brevo)');
    }
    if (env.EMAIL_PROVIDER === 'resend') {
      require('RESEND_API_KEY', 'required when EMAIL_PROVIDER=resend');
      require('EMAIL_FROM_ADDRESS', 'required when EMAIL_PROVIDER=resend (an address on your verified domain)');
    }
  });

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:');
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = {
  ...parsed.data,
  NEW_MEMBER_ALERT_EMAIL: parsed.data.NEW_MEMBER_ALERT_EMAIL ?? parsed.data.EMAIL_FROM_ADDRESS,
  PUBLIC_URL: (
    parsed.data.PUBLIC_URL ??
    process.env.RENDER_EXTERNAL_URL ??
    `http://localhost:${parsed.data.PORT}`
  ).replace(/\/+$/, ''),
};
