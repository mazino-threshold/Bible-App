import '../helpers/env';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { db } from '../../src/db/pool';
import { makeAdmin } from '../../src/modules/users/commands/make-admin.command';
import { deleteTestData, emailSubjectsTo, fakeExpo, lastLoginCode, pool, startApi, type TestApi } from '../helpers/harness';

const P = 'test.auth.';
const EMAIL = `${P}Ada@Example.com`;

describe('auth and profile', () => {
  let api: TestApi;
  let token: string;
  let firstCode: string;

  before(async () => {
    api = await startApi();
    await deleteTestData(P.toLowerCase());
  });
  after(async () => {
    await deleteTestData(P.toLowerCase());
    await api.close();
  });

  it('rejects invalid registration details', async () => {
    const r = await api.request('POST', '/auth/register', { body: { name: 'A', email: 'bad', phone: 'x' } });
    assert.equal(r.status, 400);
    assert.deepEqual(r.body.details.map((d: { field: string }) => d.field), ['name', 'email', 'phone']);
  });

  it('refuses to create an account unless the rules of engagement are accepted', async () => {
    // Older app versions don't send acceptedRules at all
    for (const acceptedRules of [undefined, false]) {
      const r = await api.request('POST', '/auth/register', {
        body: { name: 'Ada Test', email: EMAIL, phone: '+234 803 000 0000', acceptedRules },
      });
      assert.equal(r.status, 400);
      assert.match(r.body.error, /Rules of Engagement/);
      // No field, so older app versions still show the message
      assert.equal(r.body.details, undefined);
    }
    const { rowCount } = await pool.query('SELECT 1 FROM users WHERE email = $1', [EMAIL.toLowerCase()]);
    assert.equal(rowCount, 0);
  });

  it('registers and emails a 6-digit code', async () => {
    const r = await api.request('POST', '/auth/register', {
      body: { name: 'Ada Test', email: EMAIL, phone: '+234 803 000 0000', acceptedRules: true },
    });
    assert.equal(r.status, 201);
    firstCode = lastLoginCode();
    assert.match(firstCode, /^\d{6}$/);
  });

  it('sends the welcome email after the code', () => {
    const subjects = emailSubjectsTo(EMAIL.toLowerCase());
    assert.equal(subjects.length, 2);
    assert.match(subjects[0]!, /code/);
    assert.equal(subjects[1], 'Welcome to the Brethren Bible Reading Club');
  });

  it('tells the club inbox about the new member', () => {
    assert.ok(emailSubjectsTo('test.alerts@example.com').includes('New member: Ada Test'));
  });

  it('records when the rules of engagement were accepted', async () => {
    const { rows } = await pool.query('SELECT rules_accepted_at FROM users WHERE email = $1', [EMAIL.toLowerCase()]);
    assert.ok(rows[0].rules_accepted_at instanceof Date);
    assert.ok(Date.now() - rows[0].rules_accepted_at.getTime() < 60_000);
  });

  it('rejects the same email again, whatever the capitalisation', async () => {
    const r = await api.request('POST', '/auth/register', {
      body: { name: 'Again', email: EMAIL.toUpperCase(), phone: '08030000000', acceptedRules: true },
    });
    assert.equal(r.status, 409);
  });

  it('allows only one code per minute', async () => {
    const r = await api.request('POST', '/auth/request-code', { body: { email: EMAIL } });
    assert.equal(r.status, 429);
  });

  it('tells unknown emails to register', async () => {
    const r = await api.request('POST', '/auth/request-code', { body: { email: `${P}nobody@example.com` } });
    assert.equal(r.status, 404);
  });

  it('rejects a wrong code', async () => {
    const wrong = firstCode === '000000' ? '111111' : '000000';
    const r = await api.request('POST', '/auth/verify-code', { body: { email: EMAIL, code: wrong } });
    assert.equal(r.status, 400);
  });

  it('signs in with the right code', async () => {
    const r = await api.request('POST', '/auth/verify-code', { body: { email: EMAIL.toLowerCase(), code: firstCode } });
    assert.equal(r.status, 200);
    assert.equal(typeof r.body.token, 'string');
    assert.equal(r.body.user.email, EMAIL.toLowerCase());
    token = r.body.token;
  });

  it('does not accept the same code twice', async () => {
    const r = await api.request('POST', '/auth/verify-code', { body: { email: EMAIL, code: firstCode } });
    assert.equal(r.status, 400);
  });

  it('locks a code after 5 wrong guesses, even if the 6th is right', async () => {
    // Skip the 1-minute wait
    await pool.query(
      "UPDATE login_codes SET created_at = created_at - interval '2 minutes' WHERE user_id = (SELECT id FROM users WHERE email = $1)",
      [EMAIL.toLowerCase()],
    );
    assert.equal((await api.request('POST', '/auth/request-code', { body: { email: EMAIL } })).status, 200);
    const code = lastLoginCode();
    const wrong = code === '999999' ? '888888' : '999999';
    for (let i = 0; i < 5; i++) {
      await api.request('POST', '/auth/verify-code', { body: { email: EMAIL, code: wrong } });
    }
    const r = await api.request('POST', '/auth/verify-code', { body: { email: EMAIL, code } });
    assert.equal(r.status, 400);
    assert.match(r.body.error, /Too many wrong attempts/);
  });

  it('needs a token for /me', async () => {
    assert.equal((await api.request('GET', '/me')).status, 401);
  });

  it('returns the profile with reminders on by default', async () => {
    const r = await api.request('GET', '/me', { token });
    assert.equal(r.status, 200);
    assert.equal(r.body.user.remindersEnabled, true);
    assert.equal(r.body.user.role, 'user');
  });

  it('updates only the fields sent', async () => {
    const r = await api.request('PATCH', '/me', { token, body: { remindersEnabled: false } });
    assert.equal(r.status, 200);
    assert.equal(r.body.user.remindersEnabled, false);
    assert.equal(r.body.user.name, 'Ada Test');
  });

  it('rejects an invalid reminders setting', async () => {
    const r = await api.request('PATCH', '/me', { token, body: { remindersEnabled: 'sometimes' } });
    assert.equal(r.status, 400);
  });

  it('rejects a malformed JSON body with 400, not 500', async () => {
    const r = await api.request('POST', '/auth/request-code', { rawBody: '{"email": ' });
    assert.equal(r.status, 400);
    assert.equal(r.body.error, 'The request body is not valid JSON');
  });

  it('make-admin promotes an existing user and rejects unknown emails', async () => {
    const admin = await makeAdmin(EMAIL);
    assert.equal(admin.role, 'admin');
    assert.equal((await api.request('GET', '/me', { token })).body.user.role, 'admin');
    await assert.rejects(makeAdmin(`${P}nobody@example.com`), /No user with email/);
  });

  it("pushes new sign-ups to admins' phones", async () => {
    const adminPhone = 'ExponentPushToken[test-auth-admin]';
    const saved = await api.request('POST', '/me/push-tokens', { token, body: { token: adminPhone } });
    assert.equal(saved.status, 204);
    fakeExpo.reset();

    const r = await api.request('POST', '/auth/register', {
      body: { name: 'Bayo Test', email: `${P}bayo@example.com`, phone: '+234 803 000 0001', acceptedRules: true },
    });
    assert.equal(r.status, 201);
    const push = fakeExpo.calls.flat().find((m) => m.to === adminPhone);
    assert.ok(push, 'the admin got a push');
    assert.equal(push.title, 'New member signed up');
    assert.equal(push.body, 'Bayo Test just created an account.');
    assert.equal(push.data?.type, 'new_member');
  });

  it('health check works', async () => {
    const r = await api.request('GET', '/health');
    assert.equal(r.status, 200);
    assert.equal(r.body.status, 'ok');
  });

  it('the keep-alive check works without touching the database', async () => {
    const realQuery = db.query;
    db.query = () => Promise.reject(new Error('the database should not be called'));
    try {
      const r = await api.request('GET', '/health/live');
      assert.equal(r.status, 200);
      assert.deepEqual(r.body, { status: 'ok' });
    } finally {
      db.query = realQuery;
    }
  });

  it('logout kills the token', async () => {
    assert.equal((await api.request('POST', '/auth/logout', { token, body: {} })).status, 204);
    assert.equal((await api.request('GET', '/me', { token })).status, 401);
  });
});
