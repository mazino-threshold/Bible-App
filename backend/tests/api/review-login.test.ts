import '../helpers/env';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { deleteTestData, emailSubjectsTo, lastLoginCode, startApi, type TestApi } from '../helpers/harness';

const P = 'test.review.';
const REVIEW_EMAIL = `${P}reviewer@example.com`;
const OTHER_EMAIL = `${P}member@example.com`;

describe('app review account', () => {
  let api: TestApi;

  before(async () => {
    api = await startApi();
    await deleteTestData(P);
  });
  after(async () => {
    await deleteTestData(P);
    await api.close();
  });

  it('registers without sending an email', async () => {
    const r = await api.request('POST', '/auth/register', {
      body: { name: 'Play Review', email: REVIEW_EMAIL.toUpperCase(), phone: '08030000000', acceptedRules: true },
    });
    assert.equal(r.status, 201);
    assert.deepEqual(emailSubjectsTo(REVIEW_EMAIL), []);
  });

  it('signs in with the fixed code', async () => {
    const r = await api.request('POST', '/auth/verify-code', { body: { email: REVIEW_EMAIL, code: '246810' } });
    assert.equal(r.status, 200);
    assert.equal(r.body.user.email, REVIEW_EMAIL);
  });

  it('does not let other accounts use the fixed code', async () => {
    const reg = await api.request('POST', '/auth/register', {
      body: { name: 'Other Member', email: OTHER_EMAIL, phone: '08030000001', acceptedRules: true },
    });
    assert.equal(reg.status, 201);
    // The login code, then the welcome email
    assert.equal(emailSubjectsTo(OTHER_EMAIL).length, 2);
    const fixed = lastLoginCode() === '246810' ? '135790' : '246810';
    const r = await api.request('POST', '/auth/verify-code', { body: { email: OTHER_EMAIL, code: fixed } });
    assert.equal(r.status, 400);
  });
});
