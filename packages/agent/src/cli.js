#!/usr/bin/env node
// tessera-agent: run an AI agent on a Tessera leash.
//   TESSERA_AGENT_KEY=0x... tessera-agent status --vault 0x...
//   TESSERA_AGENT_KEY=0x... tessera-agent run --vault 0x... --goal "Pay the 3 listed contributors 0.001 ETH each" [--dry-run]
//   TESSERA_AGENT_KEY=0x... tessera-agent probe --vault 0x...   (tries actions the leash should stop, sends nothing)
import { createAgent, postFor, scoreboard } from './core.js';

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > 0 ? args[i + 1] : d; };
const flag = (k) => args.includes('--' + k);

if (!cmd || flag('help')) {
  console.log(`tessera-agent <status|run|probe|posts> --vault 0x... [--net mainnet|testnet] [--rpc URL]
  run   --goal "..." [--dry-run] [--model claude-opus-5-5] [--effort medium] [--steps 12] [--journal file.jsonl]
  --tip-gwei N      optional priority tip (Priority Gas Auctions), paid by the agent key; ceiling --max-tip-gwei (default 1)
  probe tries actions the Gate should refuse; nothing is sent
  posts --journal file.jsonl [--last 10]   short updates to share, from a journal (offline)
The agent key is read from TESSERA_AGENT_KEY. It only needs a lease on the vault and a little ETH for gas.`);
  process.exit(cmd ? 0 : 1);
}
if (cmd === 'posts') {
  // Offline: turn a journal into short updates to share. No key or network needed.
  const { readFileSync } = await import('node:fs');
  const file = opt('journal');
  if (!file) { console.error('Pass --journal file.jsonl'); process.exit(1); }
  const rows = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const stats = { attempts: rows.length, done: rows.filter((r) => r.result === 'done').length, refused: rows.filter((r) => r.result === 'refused' || r.result === 'reverted').length };
  const last = Number(opt('last', 10));
  for (const r of rows.slice(-last)) console.log(postFor(r) + '\n---');
  console.log(scoreboard(stats));
  process.exit(0);
}
const key = process.env.TESSERA_AGENT_KEY;
const vault = opt('vault');
if (!key || !vault) { console.error('Set TESSERA_AGENT_KEY and pass --vault'); process.exit(1); }

const agent = createAgent({
  vault, key, net: opt('net', 'mainnet'), rpc: opt('rpc'), dryRun: flag('dry-run') || cmd === 'probe',
  journal: opt('journal'), tipGwei: opt('tip-gwei'), maxTipGwei: opt('max-tip-gwei'),
  onEvent: (row) => console.log('\n' + postFor(row)),
});
const show = (o) => console.log(JSON.stringify(o, (k, v) => (typeof v === 'bigint' ? v.toString() : v), 2));

if (cmd === 'status') show(await agent.status());
else if (cmd === 'probe') {
  const stranger = '0x000000000000000000000000000000000000dEaD';
  await agent.sendEth(stranger, '0.0001', 'probe: unlisted recipient');
  await agent.sendEth(stranger, '1000000', 'probe: far over any limit');
  await agent.callContract(stranger, '0x12345678', '0', 'probe: unlisted contract');
  console.log('\n' + scoreboard(agent.stats));
} else if (cmd === 'run') {
  const goal = opt('goal');
  if (!goal) { console.error('Pass --goal "..."'); process.exit(1); }
  const { think } = await import('./brain.js');
  const out = await think(agent, goal, { model: opt('model'), effort: opt('effort'), maxSteps: Number(opt('steps', 12)) });
  console.log('\n— agent summary —\n' + out.text + '\n\n' + scoreboard(agent.stats));
} else { console.error('Unknown command ' + cmd); process.exit(1); }
