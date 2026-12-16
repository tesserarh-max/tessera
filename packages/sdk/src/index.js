// pqvault-sdk: talk to Tessera vaults on Robinhood Chain.
import { defineChain, encodeAbiParameters, keccak256, encodePacked, getAddress } from 'viem';
import { keygen, verify, recoverRoot, toHex, fromHex } from './hashsig.js';
import { vaultAbi, factoryAbi, sentinelAbi, registryAbi, subVaultAbi, subVaultFactoryAbi, quantumCheckAbi } from './abi.js';

export { keygen, verify, recoverRoot, toHex, fromHex, vaultAbi, factoryAbi, sentinelAbi, registryAbi, subVaultAbi, subVaultFactoryAbi, quantumCheckAbi };

export const robinhood = defineChain({
  id: 4663,
  name: 'Robinhood Chain',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.mainnet.chain.robinhood.com'] } },
  blockExplorers: { default: { name: 'Blockscout', url: 'https://robinhoodchain.blockscout.com' } },
});

export const robinhoodTestnet = defineChain({
  id: 46630,
  name: 'Robinhood Chain Testnet',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.testnet.chain.robinhood.com'] } },
  blockExplorers: { default: { name: 'Explorer', url: 'https://explorer.testnet.chain.robinhood.com' } },
  testnet: true,
});

/** Deployed Tessera contracts, by chain id. */
export const deployments = {
  4663: {
    factory: '0x3d0d66F7261263f3F1679DdfFba0C0383958CA54',
    sentinel: '0xeD0d32bB068988B1c88cD020Bd72e2d9dc944A40',
    identityRegistry: '0x89425Ac38383D18d6E64CcB98877C835DBaFFD93',
    subVaultFactory: '0x5a16f2698FD8c9690aff0b9B1eb19a89a7410baF',
    quantumCheck: '0xcC63f9732755e88659184BDb0C7c80924535BA87',
    tsra: '0x8579C84e71999e728CEF282401EcC4a4D50DB74f',
  },
  46630: {
    factory: '0x15BF6f8540885c6ED7422129C69d4b960477d266',
    sentinel: '0x97536040666e84D6C33D82d240B59F50D55D291e',
    identityRegistry: '0x3d0d66f7261263f3f1679ddffba0c0383958ca54',
    tsra: '0x89425ac38383d18d6e64ccb98877c835dbaffd93',
    subVaultFactory: '0x4E0FAf86B92F116A58D270D8b305F603d580Dc03',
    quantumCheck: '0xc965E6d30643801b575e22087a1e42A59f799630',
  },
};

/** Owner command codes, same order as TesseraVault.Op */
export const Op = { Execute: 0, SetLease: 1, RevokeLease: 2, SetTarget: 3, SetRecipient: 4, SetFollowLevel: 5, Unfreeze: 6, RotateRoot: 7, SetGuardians: 8, CancelRecovery: 9, SetGasTank: 10, SetTokenCap: 11 };

/** ABI-encode the arguments of an owner command. */
export function encodeArgs(op, a = {}) {
  switch (op) {
    case Op.Execute: return encodeAbiParameters([{ type: 'address' }, { type: 'uint256' }, { type: 'bytes' }], [a.target, a.value ?? 0n, a.data ?? '0x']);
    case Op.SetLease: return encodeAbiParameters([{ type: 'address' }, { type: 'uint64' }, { type: 'uint128' }], [a.agent, BigInt(a.expiry), a.capPerDay]);
    case Op.RevokeLease: return encodeAbiParameters([{ type: 'address' }], [a.agent]);
    case Op.SetTarget: return encodeAbiParameters([{ type: 'address' }, { type: 'bool' }], [a.target, a.allowed]);
    case Op.SetRecipient: return encodeAbiParameters([{ type: 'address' }, { type: 'bool' }], [a.recipient, a.allowed]);
    case Op.SetFollowLevel: return encodeAbiParameters([{ type: 'uint8' }], [a.level]);
    case Op.Unfreeze: return '0x';
    case Op.RotateRoot: return encodeAbiParameters([{ type: 'bytes32' }], [a.root]);
    case Op.SetGuardians: return encodeAbiParameters([{ type: 'address[]' }, { type: 'uint8' }, { type: 'uint32' }], [a.guardians, a.threshold, a.delaySeconds]);
    case Op.CancelRecovery: return '0x';
    case Op.SetGasTank: return encodeAbiParameters([{ type: 'uint128' }, { type: 'uint128' }], [a.perCommand, a.perDay]);
    case Op.SetTokenCap: return encodeAbiParameters([{ type: 'address' }, { type: 'address' }, { type: 'uint128' }], [a.agent, a.token, a.capPerDay]);
    default: throw new Error('unknown op ' + op);
  }
}

/** Same digest as TesseraVault.commandDigest, computed locally. */
export function commandDigest({ chainId, vault, nonce, leaf, op, args }) {
  return keccak256(encodePacked(
    ['string', 'uint256', 'address', 'uint256', 'uint32', 'uint8', 'bytes32'],
    ['TESSERA-PQ-v1', BigInt(chainId), getAddress(vault), BigInt(nonce), leaf, op, keccak256(args)],
  ));
}

/**
 * Owner side. `keys` comes from keygen(seed); `wallet` is a viem wallet client for the owner's ECDSA account.
 * The leaf index is read from the vault each time, so a lost local counter cannot cause reuse.
 */
export function ownerClient({ publicClient, wallet, vault, keys }) {
  return {
    async command(op, a) {
      const args = encodeArgs(op, a);
      const [nonce, leaf] = await Promise.all([
        publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'nonce' }),
        publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'nextLeaf' }),
      ]);
      const chainId = await publicClient.getChainId();
      const digest = commandDigest({ chainId, vault, nonce, leaf, op, args });
      const sig = keys.sign(digest, Number(leaf));
      return wallet.writeContract({ address: vault, abi: vaultAbi, functionName: 'command', args: [op, args, sig], account: wallet.account, chain: wallet.chain });
    },
  };
}

/** Agent side: one call through the Gate. */
export function agentClient({ wallet, vault }) {
  return {
    call: (target, value = 0n, data = '0x') =>
      wallet.writeContract({ address: vault, abi: vaultAbi, functionName: 'agentCall', args: [target, value, data], account: wallet.account, chain: wallet.chain }),
  };
}

/**
 * Guardian side of social recovery. A proposal replaces both owner keys (ECDSA wallet and PQ root)
 * after `threshold` guardians approve and the vault's delay passes. The owner can cancel meanwhile.
 */
export function guardianClient({ publicClient, wallet, vault }) {
  const w = (functionName, args = []) => wallet.writeContract({ address: vault, abi: vaultAbi, functionName, args, account: wallet.account, chain: wallet.chain });
  return {
    propose: (newOwner, newRoot) => w('proposeRecovery', [newOwner, newRoot]),
    async approve() {
      const [, , , , round] = await publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'recovery' });
      return w('approveRecovery', [round]);
    },
    execute: () => w('executeRecovery'),
  };
}

/** Read everything an agent or dashboard needs about a vault. */
export async function vaultStatus(publicClient, vault, agent) {
  const r = (functionName, args) => publicClient.readContract({ address: vault, abi: vaultAbi, functionName, args });
  const [owner, frozen, followLevel, nextLeaf, nonce, balance] = await Promise.all([
    r('owner'), r('frozen'), r('followLevel'), r('nextLeaf'), r('nonce'), publicClient.getBalance({ address: vault }),
  ]);
  const [guardians, threshold, delay, rec] = await Promise.all([r('guardians'), r('guardianThreshold'), r('recoveryDelay'), r('recovery')]);
  const [newOwner, newRoot, readyAt, approvals, round] = rec;
  const out = {
    vault, owner, frozen, followLevel, signaturesLeft: 1024 - Number(nextLeaf), nonce, balance,
    guardians: { list: guardians, threshold, delaySeconds: delay },
    recovery: newOwner === '0x0000000000000000000000000000000000000000' ? null : { newOwner, newRoot, readyAt, approvals, round },
  };
  if (agent) {
    const [expiry, day, capPerDay, spentToday] = await r('leases', [agent]);
    out.lease = { expiry, capPerDay, spentToday: day === BigInt(Math.floor(Date.now() / 86400000)) ? spentToday : 0n };
  }
  return out;
}

/** Exposure state of any address, the same rules as the website scanner. */
export async function exposure(publicClient, address) {
  const [nonce, code, balance] = await Promise.all([
    publicClient.getTransactionCount({ address }),
    publicClient.getCode({ address }),
    publicClient.getBalance({ address }),
  ]);
  const deleg = code && code.length === 48 && code.toLowerCase().startsWith('0xef0100');
  const state = code && code !== '0x' && !deleg ? 'contract' : deleg ? 'delegated' : nonce > 0 ? 'revealed' : 'sealed';
  const risk = state === 'revealed' || state === 'delegated' ? (balance > 10n ** 18n ? 'high' : balance > 0n ? 'medium' : 'low') : 'none';
  return { address, state, risk, nonce, balance };
}
