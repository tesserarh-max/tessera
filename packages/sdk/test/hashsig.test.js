import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keygen, verify } from '../src/hashsig.js';
import { keccak_256 } from '@noble/hashes/sha3';

const keys = keygen(new Uint8Array(32).fill(7));
const d = keccak_256(new TextEncoder().encode('hello'));

test('sign and verify', () => {
  const s = keys.sign(d, 5);
  assert.equal(s.ots.length, 67);
  assert.equal(s.path.length, 10);
  assert.ok(verify(keys.root, d, s));
});

test('tampered signature fails', () => {
  const s = keys.sign(d, 5);
  s.ots[0] = s.ots[1];
  assert.ok(!verify(keys.root, d, s));
});

test('other digest fails', () => {
  const s = keys.sign(d, 5);
  assert.ok(!verify(keys.root, keccak_256(new TextEncoder().encode('bye')), s));
});

test('wrong leaf index fails', () => {
  const s = keys.sign(d, 5);
  assert.ok(!verify(keys.root, d, { ...s, leaf: 6 }));
});
