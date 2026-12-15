// Reads chain state and compares snapshots. No dependencies: plain JSON-RPC over fetch.
export const NETS = {
  mainnet: { chainId: 4663, rpc: 'https://rpc.mainnet.chain.robinhood.com', explorer: 'https://robinhoodchain.blockscout.com' },
  testnet: { chainId: 46630, rpc: 'https://rpc.testnet.chain.robinhood.com', explorer: 'https://explorer.testnet.chain.robinhood.com' },
};
export const TESTNET = {
  factories: ['0x15BF6f8540885c6ED7422129C69d4b960477d266', '0xB7F47F1427E8372699b094dC8FD6223F41005475', '0xc29822ffC1815FD163B1D3a247e1134fC4814eB1', '0x21e06Dfb70ac76B35CBd2f1358f89A09d4651480', '0xed0d32bb068988b1c88cd020bd72e2d9dc944a40'],
  sentinel: '0x97536040666e84D6C33D82d240B59F50D55D291e',
};
export const MAINNET = {
  factories: ['0x3d0d66F7261263f3F1679DdfFba0C0383958CA54'],
  sentinel: '0xeD0d32bB068988B1c88cD020Bd72e2d9dc944A40',
};
// Network for vaults and the Sentinel: mainnet unless TESSERA_NET=testnet.
const ON_TESTNET = typeof process !== 'undefined' && process.env && process.env.TESSERA_NET === 'testnet';
export const APP = ON_TESTNET ? { ...NETS.testnet, ...TESTNET } : { ...NETS.mainnet, ...MAINNET };
const SEL = { isVault: '0x652b9b41', owner: '0x8da5cb5b', nextLeaf: '0x66c7cb11', frozen: '0x054f7d9c', recovery: '0xddceafa9', highestTripped: '0xf35289c9', canary: '0x789c7215' };
const ZERO = '0x0000000000000000000000000000000000000000';
const word = (h) => h.padStart(64, '0');

export async function rpc(url, method, params, f = fetch) {
  const r = await f(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
}
const call = (to, data, f) => rpc(APP.rpc, 'eth_call', [{ to, data }, 'latest'], f);

export async function kindOf(a, f) {
  for (const fac of APP.factories) {
    try { if (BigInt(await call(fac, SEL.isVault + word(a.slice(2).toLowerCase()), f))) return 'vault'; } catch {}
  }
  return 'wallet';
}

export async function readWallet(a, f) {
  const u = NETS.mainnet.rpc;
  const [n, b, c] = await Promise.all([rpc(u, 'eth_getTransactionCount', [a, 'latest'], f), rpc(u, 'eth_getBalance', [a, 'latest'], f), rpc(u, 'eth_getCode', [a, 'latest'], f)]);
  return { kind: 'wallet', nonce: Number(BigInt(n)), bal: BigInt(b).toString(), deleg: c.length === 48 && c.toLowerCase().startsWith('0xef0100') };
}

export async function readVault(a, f) {
  const [o, l, fr, r, b] = await Promise.all([call(a, SEL.owner, f), call(a, SEL.nextLeaf, f), call(a, SEL.frozen, f), call(a, SEL.recovery, f), rpc(APP.rpc, 'eth_getBalance', [a, 'latest'], f)]);
  const w = (i) => r.slice(2 + 64 * i, 2 + 64 * (i + 1));
  return { kind: 'vault', owner: '0x' + o.slice(26), left: 1024 - Number(BigInt(l)), frozen: BigInt(fr) !== 0n, recOwner: '0x' + w(0).slice(24), readyAt: Number(BigInt('0x' + w(2))), bal: BigInt(b).toString() };
}

export async function readSentinel(f) {
  const [h, c] = await Promise.all([call(APP.sentinel, SEL.highestTripped, f), call(APP.sentinel, SEL.canary + word('0'), f)]);
  const addr = '0x' + c.slice(26, 66), base = BigInt('0x' + c.slice(66, 130));
  const bal = BigInt(await rpc(APP.rpc, 'eth_getBalance', [addr, 'latest'], f));
  return { tripped: Number(BigInt(h)), drained: bal < base };
}

const eth = (wei) => (Number(BigInt(wei)) / 1e18).toFixed(6).replace(/\.?0+$/, '');
const short = (a) => a.slice(0, 6) + '…' + a.slice(-4);

/** Returns a list of [message, level] for what changed between two snapshots. */
export function diff(o, n) {
  const out = [];
  if (!o) return out;
  if (BigInt(n.bal) < BigInt(o.bal)) out.push([`Balance dropped from ${eth(o.bal)} to ${eth(n.bal)} ETH`, 'bad']);
  if (n.kind === 'wallet') {
    if (o.nonce === 0 && n.nonce > 0) out.push(['Public key is now exposed: this wallet sent its first transaction', 'bad']);
    if (!o.deleg && n.deleg) out.push(['Wallet now has EIP-7702 delegated code', 'bad']);
  } else {
    if (o.recOwner === ZERO && n.recOwner !== ZERO) out.push([`Guardian recovery proposed: new owner ${short(n.recOwner)}. Cancel it from Manage if this was not you.`, 'bad']);
    if (!o.readyAt && n.readyAt) out.push([`Recovery reached its approvals; it can finish after ${new Date(n.readyAt * 1000).toISOString()}`, 'bad']);
    if (o.recOwner !== ZERO && n.recOwner === ZERO && o.owner === n.owner) out.push(['Pending recovery was cancelled', 'good']);
    if (o.owner !== n.owner) out.push([`Owner changed to ${short(n.owner)} (recovery finished)`, 'bad']);
    if (!o.frozen && n.frozen) out.push(['Vault is now frozen', 'bad']);
    if (o.frozen && !n.frozen) out.push(['Vault unfrozen', 'good']);
    if (o.left >= 50 && n.left < 50) out.push([`Only ${n.left} one-time keys left: rotate soon`, 'bad']);
  }
  return out;
}

export function sentinelDiff(o, n) {
  const out = [];
  if (!o) return out;
  if (!o.drained && n.drained) out.push(['Sentinel canary was drained. ECDSA may be broken: freeze vaults that follow the Sentinel.', 'bad']);
  if (!o.tripped && n.tripped) out.push([`Sentinel tripped at level ${n.tripped}`, 'bad']);
  return out;
}
