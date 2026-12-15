# Audit package

Everything an external auditor needs to start. Status: **open for review**, live on Robinhood Chain mainnet (chain 4663) after passing on testnet.

## Scope (737 lines of Solidity, solc 0.8.28, no dependencies, no proxies, no admin keys)

| File | Lines | What it does |
|---|---|---|
| `contracts/src/HashSig.sol` | 63 | Winternitz (w=16, 67 chains) + Merkle (height 10) verifier, keccak256 only |
| `contracts/src/TesseraVault.sol` | 261 | Two-key owner commands, guardian recovery, gas tank, Sentinel freeze |
| `contracts/src/Gate.sol` | 76 | Agent leases, target and recipient lists, daily ETH cap |
| `contracts/src/SubVault.sol` | 74 | Isolated pot per agent, configured only by its parent, freezes with it |
| `contracts/src/TesseraFactory.sol` | 39 | CREATE2 vault deployment and registry |
| `contracts/src/Sentinel.sol` | 56 | Canary addresses with published keys; anyone reports a drained canary |
| `contracts/src/IdentityRegistry.sol` | 44 | Stores ML-DSA-44 public keys per wallet |
| `contracts/src/QuantumCheck.sol` | 62 | Read-only status for other contracts |
| `contracts/src/TSRA.sol` | 62 | Fixed-supply token (not deployed to mainnet) |

Off-chain, also in scope: the signer in `packages/sdk/src/hashsig.js` (must match the verifier) and key handling in `vault.html` / `manage.html`.

## Invariants the tests aim to hold

1. An owner command executes only if `msg.sender == owner` **and** a HashSig signature over `keccak("TESSERA-PQ-v1", chainid, vault, nonce, leaf, op, keccak(args))` verifies against `pqRoot`.
2. Leaves are strictly increasing; no leaf is accepted twice (`nextLeaf = leaf + 1`).
3. An agent's ETH spending per UTC day is ≤ `capPerDay`, and its standard ERC-20 movements per token per day are ≤ that token's cap (0 by default); it acts only before `expiry`, only when not frozen, only to listed recipients (ETH, ERC-20 `transfer`) and listed targets (calls, ERC-20 `approve` spender).
4. Recovery needs `threshold` distinct guardians in the current round, then `recoveryDelay`; the owner can cancel it any time before execution with a PQ-signed command.
5. Recovery replaces owner and root together and resets `nextLeaf` to 0.
6. Gas tank refunds never exceed per-command, per-day or balance limits, and a failed refund never reverts a command.
7. A sub-vault moves funds only on its parent's call, and refuses agents while the parent is frozen.
8. No function lets anyone but the owner (or a completed recovery) change settings. There is no admin.

Run: `cd contracts && forge test` (27 tests).

## Design assumptions for reviewers (please challenge these)

- **Token caps** (`tokenCaps[agent][token]`, op 11 `SetTokenCap`) count every ERC-20 `transfer`, `transferFrom`, `approve` and `increaseAllowance` an agent sends through the Gate; no cap means the token cannot move. They do not see other selectors: a listed target (for example a DEX router, or a token with non-standard functions) can still move value as its calldata says. Treat the target list as full trust in that contract.
- **HashSig has no per-key public seed or address tweak** in its chain hashing (`keccak(x, i, j)`). Multi-target attacks across all leaves and vaults reduce second-preimage security from 256 bits by log2 of the number of targets (still above 200 bits in practice). Review whether domain separation per vault and leaf should be added before mainnet.
- **One-time key state lives on chain** (`nextLeaf`), so a client cannot reuse a leaf by mistake; but signing a command that is never mined and then signing another for the same leaf reveals two signatures for one key. The client reads `nextLeaf` fresh before each signature; a stuck transaction should be replaced, not re-signed.
- **Guardians plus a compromised ECDSA owner key** can take a vault if the owner does not cancel during the delay; the minimum delay is 1 hour. Users should set days.
- **Gas tank refund** uses `msg.sender.call{gas: 10_000}` (Slither: arbitrary-send-eth, reentrancy-eth, return-bomb). The recipient is always the owner; 10,000 gas is too little to re-enter a command. Reviewed as low risk.
- **Sentinel** is a signal, not a proof: a drained canary could also mean its key leaked in another way.
- Browser key generation trusts the page and the device.

## Formal verification

13 rules are proved with Halmos 0.3.3 for all inputs, in `contracts/test/formal/GateRules.t.sol`, and rerun in CI (`.github/workflows/formal.yml`):
no lease → no action; expired → refused; frozen → refused; ETH only to listed recipients; calls only to listed targets; ETH cap holds;
token transfers only to listed recipients; token cap holds for transfer, approve, increaseAllowance and transferFrom; tokens blocked by default;
only the owner can send a command; no recovery without a proposal; only guardians propose; no freeze while the Sentinel is quiet.
Mutation check: removing the ETH cap, the freeze check, the recipient check or the token cap on approvals each makes its rule fail.
Not covered: HashSig signature soundness (a cryptographic assumption, not a contract property) and the full recovery timeline.

## Static analysis

Slither 0.11 with 102 detectors: 32 results, none high after review. Full output: `audit/slither-2026-12-14.txt`.

| Finding | Where | Assessment |
|---|---|---|
| arbitrary-send-eth, reentrancy-eth, return-bomb | `_refundGas` | Recipient is the owner; 10k gas stipend; failure ignored. Low |
| incorrect-equality | `_approve`, `executeRecovery`, `_refundGas` | Equality against round/day counters and zero, intended |
| uninitialized-local | `HashSig.recoverRoot.ends` | Fixed-size array, written before read |
| missing-zero-check | constructors, `execute` targets | Owner chooses them; zero is harmless |
| timestamp | caps, leases, recovery | Day and hour granularity; minutes of drift are acceptable |

## Contact

Report privately: https://github.com/tesserarh-max/tessera/security/advisories/new
