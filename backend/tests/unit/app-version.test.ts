import '../helpers/env';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { env } from '../../src/config/env';
import { isOlderVersion, parseVersion, updateRequiredReason } from '../../src/shared/app-version';

describe('app version check', () => {
  afterEach(() => {
    env.MIN_APP_VERSION = undefined;
    env.BLOCK_OLD_APPS_FROM = undefined;
  });

  it('reads versions like 1.2.0 only', () => {
    assert.deepEqual(parseVersion('1.2.0'), [1, 2, 0]);
    assert.deepEqual(parseVersion(' 10.0.3 '), [10, 0, 3]);
    for (const bad of [undefined, '', '1.2', 'v1.2.0', '1.2.0-beta']) assert.equal(parseVersion(bad), null, String(bad));
  });

  it('compares versions number by number, not as text', () => {
    assert.equal(isOlderVersion([1, 9, 0], [1, 10, 0]), true);
    assert.equal(isOlderVersion([1, 10, 0], [1, 9, 0]), false);
    assert.equal(isOlderVersion([1, 1, 0], [1, 1, 0]), false);
    assert.equal(isOlderVersion([0, 9, 9], [1, 0, 0]), true);
  });

  it('allows everything when nothing is set', () => {
    assert.equal(updateRequiredReason(undefined), null);
    assert.equal(updateRequiredReason('0.0.1'), null);
  });

  it('allows installs with no version until the block date, then refuses them', () => {
    env.BLOCK_OLD_APPS_FROM = '2027-01-07';
    assert.equal(updateRequiredReason(undefined, '2027-01-06'), null);
    assert.equal(updateRequiredReason(undefined, '2027-01-07'), 'no version');
    assert.equal(updateRequiredReason('garbage', '2027-01-08'), 'no version');
    // Apps that report a version are not affected by the block date
    assert.equal(updateRequiredReason('1.1.0', '2027-01-08'), null);
  });

  it('refuses versions below the minimum', () => {
    env.MIN_APP_VERSION = '1.2.0';
    assert.equal(updateRequiredReason('1.1.9'), 'below 1.2.0');
    assert.equal(updateRequiredReason('1.2.0'), null);
    assert.equal(updateRequiredReason('2.0.0'), null);
  });
});
