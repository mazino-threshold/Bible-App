// The welcome email every new member gets when they register.
// Email apps ignore most CSS, so this is built from tables with inline styles, at most 600px wide.
import { escapeHtml } from '../../../shared/email';

/** The app's colours (from the club logo), as in the app's theme. */
const c = {
  background: '#F4E7C9',
  surface: '#FBF5E8',
  border: '#E2CFA8',
  text: '#3E2410',
  textMuted: '#7A5B40',
  primary: '#5D3416',
  primaryText: '#FBF5E8',
  accent: '#BB8348',
  error: '#A23B2A',
  errorSurface: '#F6DDD3',
  success: '#4F7A3A',
  successSurface: '#E6EDDC',
  accentSurface: '#F3E3CB',
};

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/** The weekly assessment, as in the BBRC reading and membership guidelines. */
const GUIDELINES = [
  { days: '4–6 reading days a week', text: 'You are on track. Keep it up!', colour: c.success, tint: c.successSurface },
  {
    days: '3 reading days a week',
    text: 'You will receive an encouragement through our WhatsApp group to improve your consistency the following week.',
    colour: c.accent,
    tint: c.accentSurface,
  },
  {
    days: 'Less than 3 reading days a week',
    text: 'You will be removed from both the WhatsApp group and the app, in line with our guidelines. You are welcome to rejoin when you are ready to commit again.',
    colour: c.error,
    tint: c.errorSurface,
  },
];

export interface WelcomeEmailInput {
  name: string;
  /** Full address of the logo image, e.g. https://api.example.com/public/email/emblem.png */
  logoUrl: string;
  /** The club's WhatsApp group invite link, if one is set up. */
  whatsappUrl?: string;
}

export function welcomeEmail({ name, logoUrl, whatsappUrl }: WelcomeEmailInput) {
  const subject = 'Welcome to the Brethren Bible Reading Club';
  return { subject, text: welcomeText(name, whatsappUrl), html: welcomeHtml(subject, name, logoUrl, whatsappUrl) };
}

function welcomeText(name: string, whatsappUrl?: string): string {
  return `Dear ${name},

Welcome to the Brethren Bible Reading Club (BBRC). We are pleased to have you join us.

BBRC is a community committed to helping members develop a consistent habit of reading God's Word. As a member, please take note of our reading and membership guidelines:

${GUIDELINES.map((g) => `- ${g.days}: ${g.text}`).join('\n')}

Please note that only the assigned reading for each day counts towards the weekly assessment, and members are expected to tick their readings on the app.

We strongly encourage you to join our WhatsApp group${whatsappUrl ? `: ${whatsappUrl}` : ' using the link provided in the app'}. The group provides accountability, reminders and an opportunity to ask questions or communicate any challenges that may affect your participation.

While you can use the app without joining the WhatsApp group, being part of the WhatsApp community allows us to engage with you and understand your circumstances when you fall behind.

Once again, welcome to BBRC. We look forward to growing together in God's Word.

Consistency is the goal. One chapter, one day at a time!

Warm regards,
BBRC Admin`;
}

function welcomeHtml(subject: string, name: string, logoUrl: string, whatsappUrl?: string): string {
  const p = (html: string, extra = '') =>
    `<p style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:1.6;color:${c.text};${extra}">${html}</p>`;

  const guidelineRows = GUIDELINES.map(
    (g) => `
            <tr><td style="padding:0 0 10px">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${g.tint};border-radius:10px;border-left:5px solid ${g.colour}">
                <tr><td style="padding:14px 16px">
                  <div style="font-family:${SANS};font-size:15px;font-weight:700;color:${g.colour};margin:0 0 4px">${g.days}</div>
                  <div style="font-family:${SANS};font-size:15px;line-height:1.5;color:${c.text}">${g.text}</div>
                </td></tr>
              </table>
            </td></tr>`,
  ).join('');

  const whatsappButton = whatsappUrl
    ? `
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 14px">
                  <tr><td style="border-radius:999px;background:${c.surface}">
                    <a href="${escapeHtml(whatsappUrl)}" target="_blank" style="display:inline-block;padding:13px 28px;font-family:${SANS};font-size:16px;font-weight:700;color:${c.primary};text-decoration:none;border-radius:999px">Join our WhatsApp group</a>
                  </td></tr>
                </table>
                <p style="margin:0;font-family:${SANS};font-size:13px;line-height:1.5;color:${c.border}">You can also find the link in the app.</p>`
    : `
                <p style="margin:0;font-family:${SANS};font-size:14px;line-height:1.5;color:${c.primaryText}">Find the link to our WhatsApp group in the app.</p>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:${c.background}">
  <!-- Preview line shown next to the subject in the inbox -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">We are pleased to have you join us. Here is how our weekly reading works.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${c.background}">
    <tr><td align="center" style="padding:32px 12px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:${c.surface};border:1px solid ${c.border};border-radius:18px;overflow:hidden">

        <!-- Logo and club name -->
        <tr><td align="center" style="padding:36px 32px 8px">
          <img src="${escapeHtml(logoUrl)}" width="120" height="120" alt="BBRC" style="display:block;width:120px;height:120px;border:0;margin:0 auto 12px">
          <div style="font-family:${SERIF};font-size:28px;font-weight:700;letter-spacing:3px;color:${c.primary}">BRETHREN</div>
          <div style="font-family:${SERIF};font-size:18px;color:${c.primary};margin-top:2px">Bible Reading Club</div>
          <div style="width:64px;height:3px;background:${c.accent};border-radius:3px;margin:20px auto 0;line-height:3px;font-size:0">&nbsp;</div>
        </td></tr>

        <!-- Letter -->
        <tr><td style="padding:24px 36px 8px">
          <h1 style="margin:0 0 18px;font-family:${SERIF};font-size:26px;font-weight:700;color:${c.primary}">Welcome to BBRC</h1>
          ${p(`Dear ${escapeHtml(name)},`)}
          ${p('Welcome to the Brethren Bible Reading Club (BBRC). We are pleased to have you join us.')}
          ${p("BBRC is a community committed to helping members develop a consistent habit of reading God's Word. As a member, please take note of our reading and membership guidelines:")}
        </td></tr>

        <!-- Guidelines -->
        <tr><td style="padding:0 36px 6px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${guidelineRows}
          </table>
        </td></tr>

        <tr><td style="padding:10px 36px 8px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${c.background};border-radius:10px;margin:0 0 20px">
            <tr><td style="padding:14px 16px;font-family:${SANS};font-size:15px;line-height:1.55;color:${c.text}">
              <strong style="color:${c.primary}">Please note:</strong> only the assigned reading for each day counts towards the weekly assessment, and members are expected to tick their readings on the app.
            </td></tr>
          </table>
          ${p(`We strongly encourage you to join our WhatsApp group using the link ${whatsappUrl ? 'below' : 'provided in the app'}. The group provides accountability, reminders and an opportunity to ask questions or communicate any challenges that may affect your participation.`)}
          ${p('While you can use the app without joining the WhatsApp group, being part of the WhatsApp community allows us to engage with you and understand your circumstances when you fall behind.')}
          ${p("Once again, welcome to BBRC. We look forward to growing together in God's Word.")}
        </td></tr>

        <!-- Motto -->
        <tr><td style="padding:4px 36px 24px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${c.border};border-bottom:1px solid ${c.border}">
            <tr><td align="center" style="padding:20px 8px;font-family:${SERIF};font-size:19px;font-style:italic;line-height:1.5;color:${c.primary}">
              Consistency is the goal.<br>One chapter, one day at a time!
            </td></tr>
          </table>
        </td></tr>

        <tr><td style="padding:0 36px 32px">
          ${p(`Warm regards,<br><strong style="color:${c.primary}">BBRC Admin</strong>`, 'margin:0')}
        </td></tr>

        <!-- Footer: WhatsApp group -->
        <tr><td align="center" style="background:${c.primary};padding:28px 32px 30px">
          <div style="font-family:${SERIF};font-size:20px;font-weight:700;color:${c.primaryText};margin:0 0 6px">Stay connected</div>
          <p style="margin:0 0 18px;font-family:${SANS};font-size:14px;line-height:1.5;color:${c.border}">Accountability, reminders and a place to ask questions.</p>${whatsappButton}
        </td></tr>

      </table>

      <p style="max-width:520px;margin:18px auto 0;font-family:${SANS};font-size:12px;line-height:1.5;color:${c.textMuted};text-align:center">
        You are receiving this email because you created an account in the Brethren Bible Reading Club app.
      </p>
    </td></tr>
  </table>
</body>
</html>`;
}
