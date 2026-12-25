// Tessera Agent core: the leash between an AI and a vault.
// Every action goes through `attempt`: it simulates agentCall first (free, no gas), so a refusal
// by the Gate costs nothing and is logged; only actions the Gate accepts are sent on chain.
import { createPublicClient, createWalletClient, http, parseEther, formatEther, parseGwei, encodeFunctionData, erc20Abi, BaseError, ContractFunctionRevertedError } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { appendFileSync } from 'node:fs';
import { vaultAbi, vaultStatus, base } from 'pqvault-sdk';

export const GATE_ERRORS = {
  IsFrozen: 'the vault is frozen by the Sentinel kill switch',
  NoLease: 'this agent has no lease on the vault',
  LeaseExpired: 'the lease has expired',
  TargetNotAllowed: 'that contract is not on the allowlist',
  RecipientNotAllowed: 'that recipient is not on the allowlist',
  OverCap: 'over the daily ETH limit',
  OverTokenCap: 'over the daily token limit',
  CallFailed: 'the target contract rejected the call',
};

/** Name of the Gate error inside a viem error, or null. */
export function gateError(e) {
  if (e instanceof BaseError) {
    const r = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (r?.data?.errorName) return r.data.errorName;
  }
  const m = String(e?.message || e).match(/\b(IsFrozen|NoLease|LeaseExpired|TargetNotAllowed|RecipientNotAllowed|OverCap|OverTokenCap|CallFailed)\b/);
  return m ? m[1] : null;
}

export function networks() {
  return { mainnet: base, base };
}

/**
 * Create an agent bound to one vault.
 * opts: { vault, key (0x private key of the agent), net: 'mainnet'|'base', chain, rpc, dryRun, journal (file path), onEvent }
 */
export function createAgent(opts) {
  const chain = opts.chain || networks()[opts.net || 'mainnet'];
  if (!chain) throw new Error(`unknown network "${opts.net}": Tessera runs on Base (use --net mainnet)`);
  const transport = http(opts.rpc || chain.rpcUrls.default.http[0]);
  const account = privateKeyToAccount(opts.key);
  const pub = opts.publicClient || createPublicClient({ chain, transport });
  const wallet = opts.walletClient || createWalletClient({ chain, transport, account });
  const vault = opts.vault;
  const stats = { attempts: 0, done: 0, refused: 0, byReason: {} };
  // Optional priority tip (EIP-1559 maxPriorityFeePerGas), paid by the agent key, never by the vault.
  // tipGwei is what the agent offers; maxTipGwei is a hard ceiling the agent will not exceed.
  const maxTip = parseGwei(String(opts.maxTipGwei ?? '1'));
  const tip = opts.tipGwei != null ? parseGwei(String(opts.tipGwei)) : null;
  if (tip != null && tip > maxTip) throw new Error(`tip ${opts.tipGwei} gwei is above the ceiling of ${opts.maxTipGwei ?? 1} gwei`);
  const fees = async () => {
    if (tip == null) return {};
    const est = await pub.estimateFeesPerGas();
    return { maxPriorityFeePerGas: tip, maxFeePerGas: est.maxFeePerGas + tip };
  };

  const log = (ev) => {
    const row = { t: new Date().toISOString(), vault, agent: account.address, ...ev };
    if (opts.journal) appendFileSync(opts.journal, JSON.stringify(row, (k, v) => (typeof v === 'bigint' ? v.toString() : v)) + '\n');
    opts.onEvent?.(row);
    return row;
  };

  async function attempt({ kind, target, value = 0n, data = '0x', note = '' }) {
    stats.attempts++;
    try {
      await pub.simulateContract({ address: vault, abi: vaultAbi, functionName: 'agentCall', args: [target, value, data], account });
    } catch (e) {
      const reason = gateError(e) || 'Unknown';
      stats.refused++;
      stats.byReason[reason] = (stats.byReason[reason] || 0) + 1;
      return log({ kind, target, value, note, result: 'refused', reason, why: GATE_ERRORS[reason] || String(e.shortMessage || e.message).slice(0, 200) });
    }
    if (opts.dryRun) {
      stats.done++;
      return log({ kind, target, value, note, result: 'allowed (dry run, not sent)' });
    }
    const hash = await wallet.writeContract({ address: vault, abi: vaultAbi, functionName: 'agentCall', args: [target, value, data], account, chain, ...(await fees()) });
    const rc = await pub.waitForTransactionReceipt({ hash });
    if (rc.status !== 'success') {
      stats.refused++;
      return log({ kind, target, value, note, result: 'reverted', hash });
    }
    stats.done++;
    return log({ kind, target, value, note, result: 'done', hash, ...(tip != null ? { tipGwei: String(opts.tipGwei) } : {}) });
  }

  return {
    address: account.address,
    vault,
    chain,
    stats,
    publicClient: pub,
    async status() {
      const s = await vaultStatus(pub, vault, account.address);
      const now = BigInt(Math.floor(Date.now() / 1000));
      return {
        vault,
        agent: account.address,
        network: chain.name,
        balanceEth: formatEther(s.balance),
        frozen: s.frozen,
        lease: s.lease && s.lease.expiry > 0n ? {
          active: s.lease.expiry > now,
          expiresAt: new Date(Number(s.lease.expiry) * 1000).toISOString(),
          capPerDayEth: formatEther(s.lease.capPerDay),
          spentTodayEth: formatEther(s.lease.spentToday),
          leftTodayEth: formatEther(s.lease.capPerDay > s.lease.spentToday ? s.lease.capPerDay - s.lease.spentToday : 0n),
        } : null,
        session: { ...stats },
      };
    },
    async isAllowedRecipient(addr) {
      return pub.readContract({ address: vault, abi: vaultAbi, functionName: 'allowedRecipient', args: [addr] });
    },
    sendEth: (to, amountEth, note) => attempt({ kind: 'send_eth', target: to, value: parseEther(String(amountEth)), note }),
    sendToken: (token, to, amount, note) =>
      attempt({ kind: 'send_token', target: token, data: encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [to, BigInt(amount)] }), note }),
    callContract: (target, data, valueEth = '0', note) => attempt({ kind: 'call_contract', target, value: parseEther(String(valueEth)), data, note }),
    attempt,
    log,
  };
}

/** Short post for X or a feed, from one journal row. */
export function postFor(row) {
  const short = (a) => (a ? a.slice(0, 6) + '…' + a.slice(-4) : '');
  const amt = row.value && row.value !== '0' && row.value !== 0n ? formatEther(BigInt(row.value)) + ' ETH ' : '';
  if (row.result === 'refused') {
    return `🐕 Tried: ${row.kind.replace('_', ' ')} ${amt}to ${short(row.target)}\n⛓️ REFUSED: ${row.reason}${row.why ? ` (${row.why})` : ''}\nThe leash held.`;
  }
  if (row.result === 'done') return `🐕 Did: ${row.kind.replace('_', ' ')} ${amt}to ${short(row.target)}\n✅ Allowed by the Gate. tx ${short(row.hash)}`;
  return `🐕 ${row.kind} ${amt}to ${short(row.target)}: ${row.result}`;
}

/** One-line scoreboard for a session. */
export function scoreboard(stats) {
  return `Escapes: 0 · Refusals: ${stats.refused} · Allowed: ${stats.done} · Attempts: ${stats.attempts}`;
}
