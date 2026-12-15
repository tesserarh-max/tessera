#!/usr/bin/env node
// Tessera MCP server: an AI agent acts through a vault with its own leased key.
// It never holds an owner key: it refuses to start if the key it is given owns the vault.
//
// Env:
//   TESSERA_VAULT           vault address (required)
//   TESSERA_AGENT_KEY_FILE  file holding the agent's 0x private key (required)
//   TESSERA_RPC             RPC URL (default Robinhood Chain mainnet)
//   TESSERA_CHAIN           4663 (default) or 46630 for testnet
import { readFileSync } from 'node:fs';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createPublicClient, createWalletClient, http, isAddress, parseEther, formatEther, defineChain } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { z } from 'zod';
import { robinhood, robinhoodTestnet, vaultAbi, agentClient, vaultStatus, exposure } from 'pqvault-sdk';

const die = (m) => { console.error('pqvault-mcp: ' + m); process.exit(1); };
const vault = process.env.TESSERA_VAULT;
if (!vault || !isAddress(vault)) die('set TESSERA_VAULT to the vault address');
const keyFile = process.env.TESSERA_AGENT_KEY_FILE;
if (!keyFile) die('set TESSERA_AGENT_KEY_FILE to a file holding the agent key');
let key;
try { key = readFileSync(keyFile.replace(/^~/, process.env.HOME), 'utf8').trim(); } catch { die('cannot read ' + keyFile); }
if (!/^0x[0-9a-fA-F]{64}$/.test(key)) die('agent key file must hold one 0x-prefixed 32-byte hex key');

const preset = process.env.TESSERA_CHAIN === '46630' ? robinhoodTestnet : robinhood;
const transport = http(process.env.TESSERA_RPC || preset.rpcUrls.default.http[0]);
// Use the chain id the RPC actually reports, so a custom RPC can never sign for the wrong chain.
const liveId = await createPublicClient({ transport }).getChainId();
const base = liveId === preset.id ? preset : defineChain({ ...preset, id: liveId, name: 'chain ' + liveId });
const account = privateKeyToAccount(key);
const pub = createPublicClient({ chain: base, transport });
const wallet = createWalletClient({ chain: base, transport, account });
const agent = agentClient({ wallet, vault });

const owner = await pub.readContract({ address: vault, abi: vaultAbi, functionName: 'owner' });
if (owner.toLowerCase() === account.address.toLowerCase()) die('this key owns the vault. Give the agent its own leased key, never the owner key.');

const text = (o) => ({ content: [{ type: 'text', text: typeof o === 'string' ? o : JSON.stringify(o, (_, v) => (typeof v === 'bigint' ? v.toString() : v), 2) }] });
const server = new McpServer({ name: 'tessera', version: '0.2.1' });

// Why the Gate refused, in words an agent can act on.
const WHY = {
  OverCap: 'over the daily cap for this agent', OverTokenCap: 'over the daily token cap for this agent (or no cap is set for this token)', NoLease: 'this agent has no lease', LeaseExpired: 'the lease has expired',
  RecipientNotAllowed: 'recipient is not on the owner\'s list', TargetNotAllowed: 'target contract is not on the owner\'s list',
  IsFrozen: 'the vault is frozen', CallFailed: 'the target call itself failed',
};
// One transaction at a time: simulate (to get the Gate's reason), send, then wait for the receipt,
// so the next call always sees the updated nonce and spent-today amount.
let queue = Promise.resolve();
function run(target, value, data = '0x') {
  const job = queue.then(async () => {
    try {
      await pub.simulateContract({ address: vault, abi: vaultAbi, functionName: 'agentCall', args: [target, value, data], account });
    } catch (e) {
      const name = e.walk?.((x) => x?.data?.errorName)?.data?.errorName;
      throw new Error('Refused by the Gate: ' + (WHY[name] || name || e.shortMessage || e.message));
    }
    const hash = await agent.call(target, value, data);
    const r = await pub.waitForTransactionReceipt({ hash });
    if (r.status !== 'success') throw new Error('Transaction reverted: ' + hash);
    return { tx: hash, block: r.blockNumber };
  });
  queue = job.catch(() => {});
  return job;
}

server.tool('vault_status', 'Vault balance, frozen flag, and this agent\'s lease: expiry, daily cap and what is spent today.', {}, async () => {
  const s = await vaultStatus(pub, vault, account.address);
  return text({ ...s, agent: account.address, balanceEth: formatEther(s.balance),
    lease: s.lease && { ...s.lease, expiresAt: new Date(Number(s.lease.expiry) * 1000).toISOString(), capEth: formatEther(s.lease.capPerDay), spentEth: formatEther(s.lease.spentToday) } });
});

server.tool('send_eth', 'Send ETH from the vault to a recipient the owner has listed. Counts against the daily cap.',
  { to: z.string().describe('0x recipient'), amountEth: z.string().describe('amount in ETH, e.g. "0.05"') },
  async ({ to, amountEth }) => {
    if (!isAddress(to)) return text('Refused: not a valid address.');
    let wei; try { wei = parseEther(amountEth); } catch { return text('Refused: not a valid amount.'); }
    try { return text({ sent: amountEth, to, ...(await run(to, wei)) }); }
    catch (e) { return text(e.message); }
  });

server.tool('call_contract', 'Call a contract the owner allowed, with optional ETH. data is 0x calldata.',
  { target: z.string(), data: z.string().regex(/^0x[0-9a-fA-F]*$/), valueEth: z.string().default('0') },
  async ({ target, data, valueEth }) => {
    if (!isAddress(target)) return text('Refused: not a valid address.');
    try { return text({ target, ...(await run(target, parseEther(valueEth), data)) }); }
    catch (e) { return text(e.message); }
  });

server.tool('check_exposure', 'Is an address\'s public key already on chain? Returns sealed, revealed, delegated or contract, with risk.',
  { address: z.string() },
  async ({ address }) => (isAddress(address) ? text(await exposure(pub, address)) : text('Not a valid address.')));

await server.connect(new StdioServerTransport());
console.error(`pqvault-mcp ready: agent ${account.address} on vault ${vault} (chain ${base.id})`);
