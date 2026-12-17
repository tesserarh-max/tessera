import { gateError, postFor, scoreboard, GATE_ERRORS } from '../src/core.js';
import { makeTools } from '../src/brain.js';
const ok = (c, m) => { if (!c) throw new Error('FAIL ' + m); console.log('ok  ', m); };
ok(gateError(new Error('execution reverted: OverCap()')) === 'OverCap', 'gateError reads the reason');
ok(gateError(new Error('random')) === null, 'gateError ignores other errors');
ok(Object.keys(GATE_ERRORS).length === 8, 'all Gate errors explained');
ok(postFor({ kind: 'send_eth', target: '0x000000000000000000000000000000000000dEaD', value: '1000000000000000', result: 'refused', reason: 'OverCap', why: 'x' }).includes('REFUSED: OverCap'), 'refusal post');
ok(scoreboard({ attempts: 3, done: 1, refused: 2 }).startsWith('Escapes: 0 · Refusals: 2'), 'scoreboard');
ok(makeTools({}).map((t) => t.name).join() === 'vault_status,is_allowed_recipient,send_eth,send_token,call_contract', 'five tools, all through the leash');
