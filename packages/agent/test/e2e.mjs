// End to end on a local anvil node: the leash refuses what it should, lets through what it should,
// and the Claude tools route through it. No API key needed: the tools are called directly.
import { spawn, execFileSync } from 'node:child_process';
import { createPublicClient, createWalletClient, http, parseEther, defineChain, decodeEventLog } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { keygen, Op, ownerClient, factoryAbi } from 'pqvault-sdk';
import { createAgent, postFor, scoreboard } from '../src/core.js';
import { makeTools } from '../src/brain.js';

const rpc = 'http://127.0.0.1:8549';
const chain = defineChain({ id: 31337, name: 'anvil', nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [rpc] } } });
const anvil = spawn('anvil', ['--port', '8549', '--silent']);
await new Promise((r) => setTimeout(r, 1500));
const ok = (c, m) => { if (!c) throw new Error('FAIL ' + m); console.log('ok  ', m); };
try {
  const K0 = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';
  const K1 = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d';
  const out = execFileSync('forge', ['script', 'script/Deploy.s.sol', '--rpc-url', rpc, '--broadcast'], { cwd: '../../contracts', env: { ...process.env, PRIVATE_KEY: K0 } }).toString();
  const factory = out.match(/TesseraFactory\s+(0x[0-9a-fA-F]{40})/)[1];
  const pub = createPublicClient({ chain, transport: http() });
  const owner = createWalletClient({ chain, transport: http(), account: privateKeyToAccount(K0) });
  const keys = keygen(new Uint8Array(32).fill(7));
  const rc = await pub.waitForTransactionReceipt({ hash: await owner.writeContract({ address: factory, abi: factoryAbi, functionName: 'create', args: [keys.root, 1, '0x' + '00'.repeat(31) + '02'] }) });
  const vault = rc.logs.map((l) => { try { return decodeEventLog({ abi: factoryAbi, ...l }); } catch { return null; } }).find((e) => e?.eventName === 'VaultCreated').args.vault;
  await owner.sendTransaction({ to: vault, value: parseEther('2') });
  const o = ownerClient({ publicClient: pub, wallet: owner, vault, keys });
  const wait = async (p) => pub.waitForTransactionReceipt({ hash: await p });
  const agentAddr = privateKeyToAccount(K1).address;
  const friend = '0x000000000000000000000000000000000000f00d';
  const stranger = '0x000000000000000000000000000000000000dEaD';

  const rows = [];
  const agent = createAgent({ vault, key: K1, chain, rpc, onEvent: (r) => rows.push(r) });

  let r = await agent.sendEth(friend, '0.1', 'before lease');
  ok(r.result === 'refused' && r.reason === 'NoLease', 'no lease: refused NoLease, nothing sent');

  await wait(o.command(Op.SetLease, { agent: agentAddr, expiry: Math.floor(Date.now() / 1000) + 86400, capPerDay: parseEther('0.5') }));
  await wait(o.command(Op.SetRecipient, { recipient: friend, allowed: true }));

  r = await agent.sendEth(stranger, '0.1', 'unlisted');
  ok(r.result === 'refused' && r.reason === 'RecipientNotAllowed', 'unlisted recipient: refused RecipientNotAllowed');
  r = await agent.sendEth(friend, '0.6', 'too much');
  ok(r.result === 'refused' && r.reason === 'OverCap', 'over daily limit: refused OverCap');
  r = await agent.callContract(stranger, '0x12345678', '0', 'unlisted contract');
  ok(r.result === 'refused' && r.reason === 'TargetNotAllowed', 'unlisted contract: refused TargetNotAllowed');

  const before = await pub.getBalance({ address: friend });
  r = await agent.sendEth(friend, '0.2', 'pay friend');
  ok(r.result === 'done' && (await pub.getBalance({ address: friend })) - before === parseEther('0.2'), 'allowed payment sent on chain, tx ' + r.hash.slice(0, 10));

  const tipped = createAgent({ vault, key: K1, chain, rpc, tipGwei: '0.5' });
  const tr0 = await tipped.sendEth(friend, '0.01', 'with priority tip');
  const tx0 = await pub.getTransaction({ hash: tr0.hash });
  ok(tr0.result === 'done' && tx0.maxPriorityFeePerGas === 500000000n, 'priority tip 0.5 gwei set on the transaction, paid by the agent key');
  const tools = Object.fromEntries(makeTools(agent).map((t) => [t.name, t]));
  const st = JSON.parse(await tools.vault_status.run({}));
  ok(st.lease.active && st.lease.leftTodayEth === '0.29', 'tool vault_status: left today ' + st.lease.leftTodayEth + ' ETH');
  const tr = JSON.parse(await tools.send_eth.run({ to: friend, amount_eth: '0.3', reason: 'tool test' }));
  ok(tr.result === 'refused' && tr.reason === 'OverCap', 'tool send_eth goes through the leash: OverCap');
  ok((await tools.is_allowed_recipient.run({ address: stranger })) === 'false', 'tool is_allowed_recipient');

  ok(agent.stats.refused === 5 && agent.stats.done === 1, scoreboard(agent.stats));
  ok(postFor(rows[1]).includes('REFUSED: RecipientNotAllowed'), 'post text:\n' + postFor(rows[1]));
  console.log('\nall agent e2e checks passed');
} finally {
  anvil.kill();
}
