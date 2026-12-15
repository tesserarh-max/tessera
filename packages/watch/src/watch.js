#!/usr/bin/env node
// pqvault-watch: poll Robinhood Chain and send alerts. Usage: pqvault-watch 0xAddr[:label] ... [--every 60] [--once] [--test]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { kindOf, readWallet, readVault, readSentinel, diff, sentinelDiff } from './core.js';
import { channels, notify } from './notify.js';

const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
if (flag('-h') || flag('--help')) {
  console.log(`pqvault-watch 0xAddress[:label] ... [--every 60] [--once] [--test] [--state file]

Wallets and Tessera vaults are read on Robinhood Chain mainnet (set TESSERA_NET=testnet for testnet vaults). The Sentinel canary is always watched.
Alerts go to every channel you configure with environment variables:
  TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID   Telegram bot
  DISCORD_WEBHOOK_URL                     Discord channel webhook
  SLACK_WEBHOOK_URL                       Slack incoming webhook
  NTFY_TOPIC [NTFY_SERVER]                ntfy push to your phone (free app)
  WEBHOOK_URL                             any URL, JSON {text, address, label, level}
Addresses can also come from WATCH (comma separated).`);
  process.exit(0);
}
const skip = new Set(['--every', '--state']);
const raw = [...argv.filter((a, i) => !a.startsWith('--') && !skip.has(argv[i - 1])), ...(process.env.WATCH || '').split(',').filter(Boolean)];
const items = raw.map((s) => { const [a, ...l] = s.trim().split(':'); return { a, label: l.join(':') }; });
for (const it of items) if (!/^0x[0-9a-fA-F]{40}$/.test(it.a)) { console.error('Not an address: ' + it.a); process.exit(2); }
const every = Math.max(15, Number(opt('--every', 60)));
const statePath = opt('--state', join(homedir(), '.pqvault-watch.json'));
const chs = channels();
const log = (m) => console.log(new Date().toISOString() + ' ' + m);

if (flag('--test')) {
  if (!chs.length) { console.error('No channel configured. See --help.'); process.exit(2); }
  const errs = await notify(chs, 'Tessera watch: test alert. If you can read this, alerts work.');
  console.log(errs.length ? 'Failed: ' + errs.join('; ') : 'Sent to ' + chs.map((c) => c.name).join(', '));
  process.exit(errs.length ? 1 : 0);
}
if (!chs.length) log('No alert channel set; alerts will only be printed here. See --help.');

let state = {};
try { if (existsSync(statePath)) state = JSON.parse(readFileSync(statePath, 'utf8')); } catch {}
for (const it of items) it.kind = state[it.a]?.kind || await kindOf(it.a);
log(`Watching ${items.length} address(es) every ${every}s via ${chs.map((c) => c.name).join(', ') || 'console'}`);

async function alert(it, msg, level) {
  const who = it ? (it.label || it.a) : 'Sentinel';
  const text = `${level === 'bad' ? '⚠️' : '✅'} Tessera: ${who}\n${msg}${it ? '\n' + it.a : ''}`;
  log(text.replace(/\n/g, ' | '));
  const errs = await notify(chs, text, { address: it?.a || null, label: it?.label || null, level });
  for (const e of errs) log('delivery failed: ' + e);
}

async function tick() {
  try { const n = await readSentinel(); for (const [m, l] of sentinelDiff(state.__sentinel, n)) await alert(null, m, l); state.__sentinel = n; } catch (e) { log('sentinel: ' + e.message); }
  for (const it of items) {
    try {
      const n = it.kind === 'vault' ? await readVault(it.a) : await readWallet(it.a);
      for (const [m, l] of diff(state[it.a]?.last, n)) await alert(it, m, l);
      state[it.a] = { kind: it.kind, last: n };
    } catch (e) { log(`${it.a}: ${e.message}`); }
  }
  try { writeFileSync(statePath, JSON.stringify(state)); } catch {}
}
await tick();
if (flag('--once')) process.exit(0);
setInterval(tick, every * 1000);
