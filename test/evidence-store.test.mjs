import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EvidenceStore } from '../src/evidence-store.mjs';

test('persists evidence and returns newest entries first', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'vendorpay-guard-'));
  try {
    const store = new EvidenceStore(directory);
    await store.append({ id: 'one', decision: 'allow' });
    await store.append({ id: 'two', decision: 'block' });

    assert.deepEqual(
      (await store.recent()).map((entry) => entry.id),
      ['two', 'one'],
    );
    const persisted = await readFile(join(directory, 'evidence.jsonl'), 'utf8');
    assert.match(persisted, /"id":"one"/);
    assert.match(persisted, /"id":"two"/);

    const reloaded = new EvidenceStore(directory);
    assert.deepEqual(
      (await reloaded.recent()).map((entry) => entry.id),
      ['two', 'one'],
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
