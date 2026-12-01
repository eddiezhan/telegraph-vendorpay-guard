import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decideVendorPayment,
  normalizeVendorRequest,
} from '../src/policy.mjs';

const baseRequest = {
  vendor: 'DataForge API',
  transaction: '0x1234567890abcdef',
  purpose: 'API credits',
  amountUsd: 42,
  threshold: 65,
};

test('normalizes a valid vendor payment request', () => {
  assert.deepEqual(normalizeVendorRequest(baseRequest), baseRequest);
});

test('rejects malformed vendor payment requests', () => {
  assert.throws(
    () => normalizeVendorRequest({ ...baseRequest, vendor: '' }),
    /Vendor must be/,
  );
  assert.throws(
    () => normalizeVendorRequest({ ...baseRequest, amountUsd: 0 }),
    /Purchase amount/,
  );
  assert.throws(
    () => normalizeVendorRequest({ ...baseRequest, threshold: 101 }),
    /Risk threshold/,
  );
});

test('allows a score below the configured threshold', () => {
  const decision = decideVendorPayment(baseRequest, {
    risk_level: 'low',
    risk_score: 18,
  });
  assert.equal(decision.decision, 'allow');
  assert.equal(decision.riskScore, 18);
});

test('blocks a score at the configured threshold', () => {
  const decision = decideVendorPayment(baseRequest, {
    risk_level: 'medium',
    risk_score: 65,
  });
  assert.equal(decision.decision, 'block');
});

test('blocks an explicit critical level even when score is absent', () => {
  const decision = decideVendorPayment(baseRequest, {
    risk_level: 'critical',
  });
  assert.equal(decision.decision, 'block');
});

test('sends medium risk to review', () => {
  const decision = decideVendorPayment(baseRequest, {
    result: { risk_level: 'medium', risk_score: 40 },
  });
  assert.equal(decision.decision, 'review');
});

test('sends unsupported response shapes to review', () => {
  const decision = decideVendorPayment(baseRequest, {
    narrative: 'No normalized risk fields were returned.',
  });
  assert.equal(decision.decision, 'review');
});
