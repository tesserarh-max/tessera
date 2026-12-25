import test from 'node:test';
import assert from 'node:assert/strict';
import { diff, sentinelDiff } from '../src/core.js';
import { channels, notify } from '../src/notify.js';
const Z = '0x0000000000000000000000000000000000000000';
const v = (x) => ({ kind: 'vault', owner: '0xaa', left: 1000, frozen: false, recOwner: Z, readyAt: 0, bal: '100', ...x });

test('wallet: first transaction exposes the key', () => {
  const o = { kind: 'wallet', nonce: 0, bal: '5', deleg: false };
  assert.match(diff(o, { ...o, nonce: 1 })[0][0], /exposed/);
  assert.equal(diff(null, o).length, 0);
});
test('vault: recovery, freeze, owner, keys, balance', () => {
  const m = diff(v(), v({ recOwner: '0x72ffbfbaccbbcb2120c21a44147b538ccbabc072', frozen: true, left: 10, bal: '50' })).map((x) => x[0]).join(' ');
  for (const r of [/recovery proposed/, /frozen/, /10 one-time keys/, /Balance dropped/]) assert.match(m, r);
  assert.match(diff(v(), v({ owner: '0xbb' }))[0][0], /Owner changed/);
  assert.equal(diff(v(), v()).length, 0);
});
test('sentinel', () => {
  assert.match(sentinelDiff({ tripped: 0, drained: false }, { tripped: 0, drained: true })[0][0], /drained/);
});
test('channels send to the right places', async () => {
  const calls = [];
  const f = async (u, o) => { calls.push([u, o]); return { ok: true }; };
  const chs = channels({ TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: '1', NTFY_TOPIC: 'x', WEBHOOK_URL: 'https://h' });
  assert.deepEqual(chs.map((c) => c.name), ['telegram', 'ntfy', 'webhook']);
  assert.deepEqual(await notify(chs, 'hi', { level: 'bad' }, f), []);
  assert.equal(calls[0][0], 'https://api.telegram.org/bott/sendMessage');
  assert.equal(calls[1][0], 'https://ntfy.sh/x');
  assert.equal(JSON.parse(calls[2][1].body).level, 'bad');
  assert.deepEqual(await notify(chs, 'x', {}, async () => ({ ok: false, status: 500 })), ['telegram HTTP 500', 'ntfy HTTP 500', 'webhook HTTP 500']);
});
