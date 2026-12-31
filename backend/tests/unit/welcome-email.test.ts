import '../helpers/env';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { welcomeEmail } from '../../src/modules/auth/templates/welcome.email';

const LOGO = 'https://api.example.com/public/email/emblem.png';
const WHATSAPP = 'https://chat.whatsapp.com/AbC123?x=1&y=2';

describe('welcome email', () => {
  it('greets the member by name, with the logo and the WhatsApp button', () => {
    const email = welcomeEmail({ name: 'Ada Obi', logoUrl: LOGO, whatsappUrl: WHATSAPP });
    assert.equal(email.subject, 'Welcome to the Brethren Bible Reading Club');
    assert.match(email.html, /Dear Ada Obi,/);
    assert.ok(email.html.includes(`src="${LOGO}"`));
    // & in the link is escaped for the HTML attribute
    assert.ok(email.html.includes('href="https://chat.whatsapp.com/AbC123?x=1&#38;y=2"'));
    assert.match(email.html, /Join our WhatsApp group/);
    assert.match(email.text, /^Dear Ada Obi,/);
    assert.ok(email.text.includes(WHATSAPP));
  });

  it('lists all three guidelines', () => {
    const { html, text } = welcomeEmail({ name: 'Ada', logoUrl: LOGO });
    for (const days of ['4–6 reading days', '3 reading days', 'Less than 3 reading days']) {
      assert.ok(html.includes(days), days);
      assert.ok(text.includes(days), days);
    }
  });

  it('points to the app when no WhatsApp link is set up', () => {
    const { html, text } = welcomeEmail({ name: 'Ada', logoUrl: LOGO });
    assert.doesNotMatch(html, /Join our WhatsApp group/);
    assert.match(html, /Find the link to our WhatsApp group in the app/);
    assert.match(text, /using the link provided in the app/);
  });

  it('escapes the name', () => {
    const { html } = welcomeEmail({ name: '<b>Ada</b>', logoUrl: LOGO });
    assert.doesNotMatch(html, /<b>Ada<\/b>/);
  });
});
