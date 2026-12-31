// To the club inbox when someone signs up, so the admins can welcome them and add them to the WhatsApp group.
import { escapeHtml } from '../../../shared/email';
import { APP_TIME_ZONE } from '../../../shared/time';

const registeredAt = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/** e.g. "Thursday 31 December 2026, 2:05 pm (Nigeria time)". Built from parts, as the joining text varies by Node version. */
export function formatRegisteredAt(date: Date): string {
  const part = Object.fromEntries(registeredAt.formatToParts(date).map((p) => [p.type, p.value]));
  const dayPeriod = (part.dayPeriod ?? '').toLowerCase();
  return `${part.weekday} ${part.day} ${part.month} ${part.year}, ${part.hour}:${part.minute} ${dayPeriod} (Nigeria time)`;
}

export function newMemberAlertEmail(user: { name: string; email: string; phone: string; created_at: Date }) {
  const rows: [string, string][] = [
    ['Name', user.name],
    ['Email', user.email],
    ['Phone', user.phone],
    ['Registered', formatRegisteredAt(user.created_at)],
  ];

  const htmlRows = rows
    .map(
      ([label, value]) => `
    <tr>
      <td style="padding:8px 16px 8px 0;color:#7A5B40;font-weight:600;white-space:nowrap;vertical-align:top">${label}</td>
      <td style="padding:8px 0;color:#3E2410">${escapeHtml(value)}</td>
    </tr>`,
    )
    .join('');

  return {
    subject: `New member: ${user.name}`,
    text: `A new member has signed up to the Brethren Bible Reading Club app.\n\n${rows
      .map(([label, value]) => `${label}: ${value}`)
      .join('\n')}`,
    html: `<div style="font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#3E2410">
<p style="margin:0 0 12px">A new member has signed up to the Brethren Bible Reading Club app.</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="background:#FBF5E8;border:1px solid #E2CFA8;border-left:5px solid #5D3416;border-radius:10px;padding:8px 18px">${htmlRows}
</table>
</div>`,
  };
}
