import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config.mjs';

test('defaults to the escrow payment scheme', async () => {
  const config = await loadConfig({
    cwd: '/path/that/does/not/exist',
    env: {},
  });

  assert.equal(config.paymentScheme, 'escrow');
});

test('keeps the exact payment scheme available as an explicit opt-in', async () => {
  const config = await loadConfig({
    cwd: '/path/that/does/not/exist',
    env: { PAYMENT_SCHEME: 'exact' },
  });

  assert.equal(config.paymentScheme, 'exact');
});
