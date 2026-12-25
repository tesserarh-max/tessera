import { gateError, postFor, scoreboard, GATE_ERRORS } from '../src/core.js';
import { makeTools } from '../src/brain.js';
const ok = (c, m) => { if (!c) throw new Error('FAIL ' + m); console.log('ok  ', m); };
ok(gateError(new Error('execution reverted: OverCap()')) === 'OverCap', 'gateError reads the reason');
ok(gateError(new Error('random')) === null, 'gateError ignores other errors');
ok(Object.keys(GATE_ERRORS).length === 8, 'all Gate errors explained');
ok(postFor({ kind: 'send_eth', target: '0x000000000000000000000000000000000000dEaD', value: '1000000000000000', result: 'refused', reason: 'OverCap', why: 'x' }).includes('REFUSED: OverCap'), 'refusal post');
ok(scoreboard({ attempts: 3, done: 1, refused: 2 }).startsWith('Escapes: 0 · Refusals: 2'), 'scoreboard');
ok(makeTools({}).map((t) => t.name).join() === 'vault_status,is_allowed_recipient,send_eth,send_token,call_contract', 'five tools, all through the leash');

import { createAgent } from '../src/core.js';
const k = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d';
let threw = false; try { createAgent({ vault: '0x0000000000000000000000000000000000000001', key: k, net: 'mainnet', tipGwei: '5' }); } catch { threw = true; }
ok(threw, 'tip above the default 1 gwei ceiling is refused before anything is sent');
ok(createAgent({ vault: '0x0000000000000000000000000000000000000001', key: k, net: 'mainnet', tipGwei: '0.5' }).address.startsWith('0x'), 'tip under the ceiling accepted');
