<p align="center">
  <a href="https://tesseravault.xyz"><img src="brand/kit/banner.png" alt="Tessera — Every key, set in stone" width="100%"></a>
</p>

<h1 align="center">Tessera</h1>
<p align="center"><b>Post-quantum security for Robinhood Chain.</b><br>Protect your assets with a key a quantum computer can't forge, and let AI agents trade on your rules.</p>

<p align="center">
  <a href="https://tesseravault.xyz"><img src="https://img.shields.io/badge/website-tesseravault.xyz-e2b25a?style=for-the-badge" alt="Website"></a>
  <a href="https://tesseravault.xyz/try.html"><img src="https://img.shields.io/badge/live_on-Robinhood_Chain_mainnet-2fae86?style=for-the-badge" alt="Live on mainnet"></a>
  <a href="https://x.com/tesseravault"><img src="https://img.shields.io/badge/follow-@tesseravault-121110?style=for-the-badge&logo=x" alt="X"></a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/formal_rules-13_proven-2fae86" alt="13 rules proven">
  <img src="https://img.shields.io/badge/contract_tests-27_passing-2fae86" alt="27 tests">
  <img src="https://img.shields.io/badge/contracts-verified-2fae86" alt="verified">
  <a href="https://www.npmjs.com/package/pqvault-sdk"><img src="https://img.shields.io/npm/v/pqvault-sdk?label=pqvault-sdk&color=d9774b" alt="npm"></a>
  <img src="https://img.shields.io/badge/license-MIT-b3a99c" alt="MIT">
</p>

---

## Why Tessera

Every time you send a transaction, your wallet's public key is written on chain, **forever**. A future quantum computer needs only that key to rebuild your private key.

Tessera adds a **second, post-quantum key** next to your wallet. Every owner command needs both. Your wallet stays the same; your protection doesn't.

| | For holders | For traders & brokers | For builders |
|---|---|---|---|
| 🔐 | Lock assets in a vault that needs two keys | Let AI agents trade inside daily caps and allowlists | SDK, MCP server and watcher on npm |
| 🛟 | Guardians restore access if you lose your keys | Every refused action explained on chain | Plug Tessera into any app or bot in minutes |
| 🐤 | Sentinel canaries warn before an attack | Alerts to Telegram, Discord, Slack | Open source, MIT, fully verified |

## Four layers, one suite

| | Feature | What it does |
|---|---|---|
| 🔎 | **[Scanner](https://tesseravault.xyz/scanner.html)** | Paste any address: see in seconds if its key is hidden, exposed or protected. Free, no wallet needed. |
| 🔐 | **[Vault](https://tesseravault.xyz/vault.html)** | Two keys for every owner command. Key rotation, guardian recovery, no admin, no upgrade path. |
| 🤖 | **[Agent Gate](https://tesseravault.xyz/manage.html)** | AI agents with leases that expire, daily caps per token, and only the recipients and contracts you approve. |
| 🐤 | **[Sentinel](https://tesseravault.xyz/monitor.html)** | Funded canaries watched around the clock. If one moves, vaults can freeze before funds are touched. |

<p align="center">
  <img src="brand/kit/screen-scanner.png" width="49%" alt="Scanner">
  <img src="brand/kit/screen-vault.png" width="49%" alt="Vault">
</p>

## Start in 2 minutes

1. Open **[tesseravault.xyz/try.html](https://tesseravault.xyz/try.html)**
2. Get free test ETH from the faucet
3. Create your post-quantum key in the browser
4. Lock your first vault, then try to break the Gate

## Proof, not promises

- ✅ **13 security rules formally proven** for every possible input ([test report](https://tesseravault.xyz/report.html#formal))
- ✅ **27 contract tests** passing, run on every change
- ✅ **Every contract source-verified** on the Robinhood Chain explorer
- ✅ **Every feature run live on testnet**, each transaction linked: [verify it yourself](https://tesseravault.xyz/proof.html)

---

## Under the hood

| Folder | What it is | Status |
|---|---|---|
| `/` (HTML) | Website: scanner, identity, vault app, explorer, monitor, docs | Live at tesseravault.xyz |
| `contracts/` | Vault with agent Gate, hash-based owner signatures, guardian recovery, factory, sub-vaults, Sentinel, identity registry, test token | 27 Foundry tests, 13 Halmos rules. Live on mainnet and testnet |
| `packages/sdk` | [`pqvault-sdk`](https://www.npmjs.com/package/pqvault-sdk): signer, owner / agent / guardian clients, exposure check | On npm |
| `packages/mcp` | [`pqvault-mcp`](https://www.npmjs.com/package/pqvault-mcp): MCP server so an AI agent acts through a vault | On npm |
| `packages/watch` | [`pqvault-watch`](https://www.npmjs.com/package/pqvault-watch): 24/7 alerts to Telegram, Discord, Slack, ntfy, webhooks | On npm |

### How a vault is controlled

- **Owner:** an ECDSA wallet *and* a hash-based post-quantum signature from 24 words, on every owner command. One phrase signs 1,024 commands; rotate to new words from the Manage page.
- **Agents:** a leased key with an end date and a daily ETH cap. ETH and ERC-20 transfers go only to listed recipients, contract calls only to listed targets. Agents cannot change any rule.
- **Guardians (optional):** up to 10. If the owner loses the wallet or the words, guardians propose new owner keys; after the threshold and a waiting period anyone can finish it. The owner can cancel during the wait. Guardians cannot move funds.
- **Sentinel:** a copper canary holds ETH behind a published key whose private key was destroyed. If it is ever drained, anyone can freeze vaults that follow it.

## Check it yourself

- [Verify it yourself](https://tesseravault.xyz/proof.html): the latest real testnet transaction for each feature, rebuilt from the public RPC with `python3 scripts/collect-proof.py`
- [Test report](https://tesseravault.xyz/report.html): test results, 13 formally proven rules and gas per operation
- [Monitor](https://tesseravault.xyz/monitor.html): browser alerts for exposed keys, balance drops, recoveries, freezes and the Sentinel canary
- [Try it on testnet](https://tesseravault.xyz/try.html): free test ETH, guided steps and a list of rules to try to break
- Alerts around the clock: `npx pqvault-watch 0xYourAddress` sends to Telegram, ntfy, Discord, Slack or any webhook ([packages/watch](packages/watch))
- [AUDIT.md](AUDIT.md): scope, invariants, design assumptions and static analysis for reviewers
- [Security](https://tesseravault.xyz/security.html) and [SECURITY.md](SECURITY.md): how to report privately

## Robinhood Chain mainnet (live)

Chain 4663, RPC `https://rpc.mainnet.chain.robinhood.com`, explorer https://robinhoodchain.blockscout.com. Deployed December 15, 2026, after every feature passed on testnet.

| Contract | Address |
|---|---|
| TesseraFactory | [`0x3d0d66F7261263f3F1679DdfFba0C0383958CA54`](https://robinhoodchain.blockscout.com/address/0x3d0d66F7261263f3F1679DdfFba0C0383958CA54) |
| Sentinel | [`0xeD0d32bB068988B1c88cD020Bd72e2d9dc944A40`](https://robinhoodchain.blockscout.com/address/0xeD0d32bB068988B1c88cD020Bd72e2d9dc944A40) |
| IdentityRegistry | [`0x89425Ac38383D18d6E64CcB98877C835DBaFFD93`](https://robinhoodchain.blockscout.com/address/0x89425Ac38383D18d6E64CcB98877C835DBaFFD93) |
| SubVaultFactory | [`0x5a16f2698FD8c9690aff0b9B1eb19a89a7410baF`](https://robinhoodchain.blockscout.com/address/0x5a16f2698FD8c9690aff0b9B1eb19a89a7410baF) |
| QuantumCheck | [`0xcC63f9732755e88659184BDb0C7c80924535BA87`](https://robinhoodchain.blockscout.com/address/0xcC63f9732755e88659184BDb0C7c80924535BA87) |
| Copper canary | [`0xd5987FDbe0b139eAaf4728a1A788a45eACDa8aC8`](https://robinhoodchain.blockscout.com/address/0xd5987FDbe0b139eAaf4728a1A788a45eACDa8aC8) |

## Robinhood Chain testnet (playground)

Chain 46630, RPC `https://rpc.testnet.chain.robinhood.com`, explorer https://explorer.testnet.chain.robinhood.com, gas from https://faucet.testnet.chain.robinhood.com/. Addresses are also in `contracts/deployments.json`, `site.js` (`RH.testnet`) and the SDK (`deployments[46630]`).

| Contract | Address |
|---|---|
| TesseraFactory | `0x15BF6f8540885c6ED7422129C69d4b960477d266` |
| Sentinel | `0x97536040666e84D6C33D82d240B59F50D55D291e` |
| IdentityRegistry | `0x3d0d66f7261263f3f1679ddffba0c0383958ca54` |
| TSRA (test token) | `0x89425ac38383d18d6e64ccb98877c835dbaffd93` |
| Copper canary | `0xe9c85A552667088a524d8cA4AE5C281562D52Faa` |

All contracts are source-verified on the testnet explorer.

## AI agent on a leash

Let Claude manage a small treasury without handing it the keys. `tessera-agent` checks every action against the vault's Gate first: refusals cost nothing and are logged, allowed actions go on chain.

```bash
npx tessera-agent probe --vault 0xYourVault
npx tessera-agent run   --vault 0xYourVault --goal "Pay each listed contributor 0.001 ETH" --dry-run
```

Live view and a free "test the leash" check: [tesseravault.xyz/agent.html](https://tesseravault.xyz/agent.html) · Source: [packages/agent](packages/agent)

## Use it from code

```bash
npm i pqvault-sdk
```

```js
import { robinhoodTestnet, deployments, keygen, Op, ownerClient, guardianClient, vaultStatus } from 'pqvault-sdk';
```

Run an AI agent against a vault (Claude Desktop or any MCP client):

```json
{ "tessera": { "command": "npx", "args": ["-y", "pqvault-mcp"],
  "env": { "TESSERA_VAULT": "0x…", "TESSERA_CHAIN": "46630", "TESSERA_AGENT_KEY_FILE": "~/.tessera-agent.key" } } }
```

Tools: `vault_status`, `send_eth`, `call_contract`, `check_exposure`. The server refuses to start with the owner key, sends one transaction at a time, and reports the Gate's reason when it refuses (over cap, unlisted recipient, expired lease).

## Run the tests

```bash
cd contracts && forge test
cd packages && npm install                  # installs both, linked
cd packages/sdk && npm test && npm run e2e   # e2e needs anvil and forge
cd packages/mcp && node test/smoke.mjs
```

## Release

- **npm:** bump the version in `packages/sdk` and/or `packages/mcp`, then run the "Publish npm packages" workflow (secret `NPM_TOKEN`). Versions already on npm are skipped.
- **Contracts:** `cd contracts && PRIVATE_KEY=0x... forge script script/Deploy.s.sol --rpc-url https://rpc.testnet.chain.robinhood.com --broadcast`, or the "Deploy contracts (testnet)" workflow (secret `DEPLOY_PRIVATE_KEY`). Then "Verify contracts (testnet explorer)".
