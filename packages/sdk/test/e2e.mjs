// End to end against a local anvil node: deploy with forge, then drive the vault with the SDK.
// Needs anvil and forge on PATH. Run: node test/e2e.mjs
import { spawn, execFileSync } from 'node:child_process';
import { createPublicClient, createWalletClient, http, parseEther, defineChain, decodeEventLog } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { keygen, Op, ownerClient, agentClient, guardianClient, vaultStatus, factoryAbi, exposure } from '../src/index.js';

const chain = defineChain({ id: 31337, name: 'anvil', nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: ['http://127.0.0.1:8547'] } } });
const anvil = spawn('anvil', ['--port', '8547', '--silent']);
await new Promise((r) => setTimeout(r, 1500));
const ok = (c, m) => { if (!c) throw new Error('FAIL ' + m); console.log('ok  ', m); };
try {
  const K0 = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';
  const K1 = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d';
  const out = execFileSync('forge', ['script', 'script/Deploy.s.sol', '--rpc-url', 'http://127.0.0.1:8547', '--broadcast', ...(process.env.SOLC ? ['--use', process.env.SOLC] : [])],
    { cwd: '../../contracts', env: { ...process.env, PRIVATE_KEY: K0 } }).toString();
  const factory = out.match(/TesseraFactory\s+(0x[0-9a-fA-F]{40})/)[1];
  ok(factory, 'contracts deployed, factory ' + factory);

  const pub = createPublicClient({ chain, transport: http() });
  const owner = createWalletClient({ chain, transport: http(), account: privateKeyToAccount(K0) });
  const agentW = createWalletClient({ chain, transport: http(), account: privateKeyToAccount(K1) });
  const friend = '0x000000000000000000000000000000000000f00d';

  const t0 = Date.now();
  const keys = keygen(new Uint8Array(32).fill(1));
  console.log('     key tree built in', Date.now() - t0, 'ms');

  const h = await owner.writeContract({ address: factory, abi: factoryAbi, functionName: 'create', args: [keys.root, 1, '0x' + '00'.repeat(31) + '01'] });
  const rc = await pub.waitForTransactionReceipt({ hash: h });
  const ev = rc.logs.map((l) => { try { return decodeEventLog({ abi: factoryAbi, ...l }); } catch { return null; } }).find((e) => e?.eventName === 'VaultCreated');
  const vault = ev.args.vault;
  ok(vault, 'vault created ' + vault);
  await owner.sendTransaction({ to: vault, value: parseEther('5') });

  const o = ownerClient({ publicClient: pub, wallet: owner, vault, keys });
  const wait = async (p) => pub.waitForTransactionReceipt({ hash: await p });
  await wait(o.command(Op.Execute, { target: friend, value: parseEther('1') }));
  ok((await pub.getBalance({ address: friend })) === parseEther('1'), 'owner command with SDK post-quantum signature accepted');

  await wait(o.command(Op.SetLease, { agent: agentW.account.address, expiry: Math.floor(Date.now() / 1000) + 86400, capPerDay: parseEther('0.5') }));
  await wait(o.command(Op.SetRecipient, { recipient: friend, allowed: true }));
  const a = agentClient({ wallet: agentW, vault });
  await wait(a.call(friend, parseEther('0.3')));
  ok((await pub.getBalance({ address: friend })) === parseEther('1.3'), 'agent call within cap runs');

  let refused = false;
  try { await a.call(friend, parseEther('0.3')); } catch (e) { refused = /OverCap/.test(e.message) || /revert/i.test(e.message); }
  ok(refused, 'agent call over daily cap refused');

  refused = false;
  try { await a.call('0x000000000000000000000000000000000000dEaD', 1n); } catch (e) { refused = true; }
  ok(refused, 'agent call to unlisted recipient refused');

  const st = await vaultStatus(pub, vault, agentW.account.address);
  ok(st.signaturesLeft === 1021, 'status: ' + st.signaturesLeft + ' owner signatures left, frozen=' + st.frozen);
  // guardian recovery: agent wallet acts as the single guardian here
  await wait(o.command(Op.SetGuardians, { guardians: [agentW.account.address], threshold: 1, delaySeconds: 3600 }));
  const g = guardianClient({ publicClient: pub, wallet: agentW, vault });
  await wait(g.propose(friend, '0x' + '11'.repeat(32)));
  let s2 = await vaultStatus(pub, vault);
  ok(s2.guardians.list.length === 1 && s2.recovery && s2.recovery.approvals === 1, 'guardian recovery proposed, ready at ' + s2.recovery.readyAt);
  refused = false;
  try { await g.execute(); } catch { refused = true; }
  ok(refused, 'recovery cannot run before its delay');
  await wait(o.command(Op.CancelRecovery));
  s2 = await vaultStatus(pub, vault);
  ok(s2.recovery === null, 'owner cancelled the recovery with a PQ-signed command');
  const ex = await exposure(pub, owner.account.address);
  ok(ex.state === 'revealed', 'exposure of owner wallet: ' + ex.state + ' / ' + ex.risk);
  console.log('\nall e2e checks passed');
} finally { anvil.kill(); }
