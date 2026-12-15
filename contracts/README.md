# Tessera contracts

| Contract | Role |
|---|---|
| `HashSig.sol` | Hash-based signature verifier (Winternitz w=16 one-time keys under a height-10 Merkle tree, keccak256). 1,024 owner commands per root. |
| `TesseraVault.sol` | Holds funds. Owner commands need the ECDSA wallet **and** a HashSig signature. Agents act through leases, checked by the Gate: lease expiry, allowed targets, allowed recipients (ETH and ERC-20 `transfer`), daily cap. Frozen by anyone once its Sentinel level trips. |
| `TesseraFactory.sol` | CREATE2 vault deployer with address prediction. |
| `Sentinel.sol` | Canary alarm. A canary is a funded address whose private key was destroyed; if its balance drops, ECDSA was forged. |
| `IdentityRegistry.sol` | Links a wallet to an ML-DSA-44 public key (stored as hash, published in the event). |
| `TSRA.sol` | Fixed-supply ERC-20, 1,000,000,000, no owner, burnable. |

No contract has an owner, admin or upgrade path.

## Test

```bash
forge test -vv
```

18 tests cover two-key owner commands, signature tampering, leaf reuse, every Gate rule, cap reset, lease expiry and revocation, Sentinel freeze and owner unfreeze, root rotation, registry and token. An owner command costs about 326k gas.

## Deploy to Robinhood Chain testnet (46630)

```bash
export PRIVATE_KEY=0x...        # funded testnet key, never commit it
forge script script/Deploy.s.sol --rpc-url https://rpc.testnet.chain.robinhood.com --broadcast
```

## Design notes

- HashSig chains use plain keccak without per-chain masks (simpler than WOTS+; relies on keccak collision resistance).
- One-time key state lives on chain: the contract tracks `nextLeaf`, so a key is never used twice.
- Agents have a daily ETH cap and a daily cap per ERC-20 token, plus recipient and target allowlists.
- ML-DSA proofs for identities are verified off-chain.
