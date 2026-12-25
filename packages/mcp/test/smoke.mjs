// Smoke test: local anvil, deploy, vault + lease via SDK, then drive the MCP server over stdio.
import { spawn, execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPublicClient, createWalletClient, http, parseEther, defineChain, decodeEventLog } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { keygen, Op, ownerClient, factoryAbi } from 'pqvault-sdk';

const RPC = 'http://127.0.0.1:8548';
const chain = defineChain({ id: 31337, name: 'anvil', nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const anvil = spawn('anvil', ['--port', '8548', '--silent']);
await new Promise((r) => setTimeout(r, 1500));
const ok = (c, m) => { if (!c) throw new Error('FAIL ' + m); console.log('ok  ', m); };
try {
  const K0 = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';
  const K1 = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d';
  const out = execFileSync('forge', ['script', 'script/Deploy.s.sol', '--rpc-url', RPC, '--broadcast', ...(process.env.SOLC ? ['--use', process.env.SOLC] : [])], { cwd: '../../contracts', env: { ...process.env, PRIVATE_KEY: K0 } }).toString();
  const factory = out.match(/TesseraFactory\s+(0x[0-9a-fA-F]{40})/)[1];
  const pub = createPublicClient({ chain, transport: http() });
  const owner = createWalletClient({ chain, transport: http(), account: privateKeyToAccount(K0) });
  const keys = keygen(new Uint8Array(32).fill(2));
  const rc = await pub.waitForTransactionReceipt({ hash: await owner.writeContract({ address: factory, abi: factoryAbi, functionName: 'create', args: [keys.root, 0, '0x' + '00'.repeat(32)] }) });
  const vault = rc.logs.map((l) => { try { return decodeEventLog({ abi: factoryAbi, ...l }); } catch { return null; } }).find((e) => e?.eventName === 'VaultCreated').args.vault;
  await owner.sendTransaction({ to: vault, value: parseEther('2') });
  const o = ownerClient({ publicClient: pub, wallet: owner, vault, keys });
  const friend = '0x000000000000000000000000000000000000bEEF';
  const agentAddr = privateKeyToAccount(K1).address;
  await pub.waitForTransactionReceipt({ hash: await o.command(Op.SetLease, { agent: agentAddr, expiry: Math.floor(Date.now() / 1000) + 3600, capPerDay: parseEther('0.2') }) });
  await pub.waitForTransactionReceipt({ hash: await o.command(Op.SetRecipient, { recipient: friend, allowed: true }) });

  const dir = mkdtempSync(join(tmpdir(), 'tsr-'));
  writeFileSync(join(dir, 'agent.key'), K1);
  writeFileSync(join(dir, 'owner.key'), K0);
  const env = { ...process.env, TESSERA_VAULT: vault, TESSERA_RPC: RPC };

  const bad = spawnSync('node', ['src/server.js'], { env: { ...env, TESSERA_AGENT_KEY_FILE: join(dir, 'owner.key') }, encoding: 'utf8', timeout: 20000 });
  ok(bad.status === 1 && /owns the vault/.test(bad.stderr), 'refuses to start with the owner key');

  const client = new Client({ name: 'smoke', version: '1' });
  await client.connect(new StdioClientTransport({ command: 'node', args: ['src/server.js'], env: { ...env, TESSERA_AGENT_KEY_FILE: join(dir, 'agent.key') } }));
  const tools = (await client.listTools()).tools.map((t) => t.name);
  ok(['vault_status', 'send_eth', 'call_contract', 'check_exposure'].every((t) => tools.includes(t)), 'tools: ' + tools.join(', '));
  const st = JSON.parse((await client.callTool({ name: 'vault_status', arguments: {} })).content[0].text);
  ok(st.balanceEth === '2' && st.lease.capEth === '0.2', 'vault_status: ' + st.balanceEth + ' ETH, cap ' + st.lease.capEth);
  const sent = (await client.callTool({ name: 'send_eth', arguments: { to: friend, amountEth: '0.15' } })).content[0].text;
  ok(/"tx"/.test(sent), 'send_eth within cap');
  const over = (await client.callTool({ name: 'send_eth', arguments: { to: friend, amountEth: '0.1' } })).content[0].text;
  ok(/over the daily cap/.test(over), 'send_eth over cap refused');
  const stranger = (await client.callTool({ name: 'send_eth', arguments: { to: '0x000000000000000000000000000000000000dEaD', amountEth: '0.01' } })).content[0].text;
  ok(/not on the owner/.test(stranger), 'send_eth to unlisted recipient refused');
  await client.close();
  console.log('\nmcp smoke test passed');
} finally { anvil.kill(); }
