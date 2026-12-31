import '../helpers/env';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatRegisteredAt, newMemberAlertEmail } from '../../src/modules/auth/templates/new-member-alert.email';

describe('new member alert email', () => {
  // 13:05 UTC is 2:05 pm in Nigeria (UTC+1)
  const user = { name: 'Ada <Obi>', email: 'ada@example.com', phone: '+234 803 000 0000', created_at: new Date('2026-12-31T13:05:00Z') };

  it('shows the registration time in Nigeria time', () => {
    assert.equal(formatRegisteredAt(user.created_at), 'Thursday 31 December 2026, 2:05 pm (Nigeria time)');
  });

  it('lists the new member details', () => {
    const email = newMemberAlertEmail(user);
    assert.equal(email.subject, 'New member: Ada <Obi>');
    for (const line of ['Name: Ada <Obi>', 'Email: ada@example.com', 'Phone: +234 803 000 0000', 'Registered: Thursday 31 December 2026, 2:05 pm (Nigeria time)']) {
      assert.ok(email.text.includes(line), line);
    }
    // The name is escaped in the HTML
    assert.ok(email.html.includes('Ada &#60;Obi&#62;'));
  });
});
