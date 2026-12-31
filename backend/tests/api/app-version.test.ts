import '../helpers/env';
import assert from 'node:assert/strict';
import { after, afterEach, before, describe, it } from 'node:test';
import { env } from '../../src/config/env';
import { deleteTestData, pool, setNigeriaTime, startApi, type TestApi } from '../helpers/harness';

const P = 'test.appversion.';

describe('old app installs and the rules of engagement', () => {
  let api: TestApi;
  let token: string;

  before(async () => {
    api = await startApi();
    await deleteTestData(P);
    token = await api.signUp(`${P}ada@example.com`, 'Ada Test');
  });
  afterEach(() => {
    env.MIN_APP_VERSION = undefined;
    env.BLOCK_OLD_APPS_FROM = undefined;
  });
  after(async () => {
    await deleteTestData(P);
    await api.close();
  });

  it('still lets old installs in before the block date', async () => {
    env.BLOCK_OLD_APPS_FROM = '2099-01-08';
    setNigeriaTime('2099-01-07');
    const r = await api.request('GET', '/me', { token });
    assert.equal(r.status, 200);
  });

  it('tells old installs to update from the block date', async () => {
    env.BLOCK_OLD_APPS_FROM = '2099-01-08';
    setNigeriaTime('2099-01-08');
    const r = await api.request('GET', '/me', { token });
    assert.equal(r.status, 426);
    assert.equal(r.body.code, 'app_update_required');
    assert.match(r.body.error, /Please update the app from the Play Store/);
    // Sign-in is refused too, so the message shows on the sign-in screen
    const signIn = await api.request('POST', '/auth/request-code', { body: { email: `${P}ada@example.com` } });
    assert.equal(signIn.status, 426);
  });

  it('lets apps that report their version in after the block date', async () => {
    env.BLOCK_OLD_APPS_FROM = '2099-01-08';
    setNigeriaTime('2099-01-09');
    const r = await api.request('GET', '/me', { token, headers: { 'X-App-Version': '1.1.0' } });
    assert.equal(r.status, 200);
  });

  it('never refuses health checks or cron jobs', async () => {
    env.BLOCK_OLD_APPS_FROM = '2099-01-08';
    setNigeriaTime('2099-01-09');
    assert.equal((await api.request('GET', '/health/live')).status, 200);
    const cron = await api.request('POST', '/internal/reminders/run', { headers: { 'X-Cron-Secret': 'test-cron-secret-1234567890' } });
    assert.notEqual(cron.status, 426);
  });

  it('asks versions below the minimum to update', async () => {
    env.MIN_APP_VERSION = '1.2.0';
    const old = await api.request('GET', '/me', { token, headers: { 'X-App-Version': '1.1.0' } });
    assert.equal(old.status, 426);
    assert.equal(old.body.code, 'app_update_required');
    const current = await api.request('GET', '/me', { token, headers: { 'X-App-Version': '1.2.0' } });
    assert.equal(current.status, 200);
  });

  it('shows when the rules were accepted, and asks members from before the rules', async () => {
    const me = await api.request('GET', '/me', { token });
    assert.ok(me.body.user.rulesAcceptedAt, 'accepted at registration');

    // A member who joined before the rules existed
    await pool.query('UPDATE users SET rules_accepted_at = NULL WHERE email = $1', [`${P}ada@example.com`]);
    assert.equal((await api.request('GET', '/me', { token })).body.user.rulesAcceptedAt, null);

    const accepted = await api.request('POST', '/me/rules-acceptance', { token });
    assert.equal(accepted.status, 200);
    const first = accepted.body.user.rulesAcceptedAt;
    assert.ok(first);

    // Accepting again keeps the first time
    const again = await api.request('POST', '/me/rules-acceptance', { token });
    assert.equal(again.body.user.rulesAcceptedAt, first);
  });

  it('needs sign-in to accept the rules', async () => {
    assert.equal((await api.request('POST', '/me/rules-acceptance')).status, 401);
  });
});
