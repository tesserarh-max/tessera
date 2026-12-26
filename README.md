<p align="center">
  <a href="https://tesseravault.xyz"><img src="brand/kit/banner.jpg" alt="Tessera — Every key, set in stone" width="100%"></a>
</p>

<h1 align="center">Tessera</h1>
<p align="center"><b>Post-quantum security on Base.</b><br>Protect your assets with a key a quantum computer can't forge, and let AI agents trade on your rules.</p>

<p align="center">
  <a href="https://tesseravault.xyz"><img src="https://img.shields.io/badge/website-tesseravault.xyz-e2b25a?style=for-the-badge" alt="Website"></a>
  <a href="https://tesseravault.xyz/try.html"><img src="https://img.shields.io/badge/built_on-Base-0052ff?style=for-the-badge" alt="Live on mainnet"></a>
  <a href="https://x.com/tesseravault"><img src="https://img.shields.io/badge/follow-@tesseravault-121110?style=for-the-badge&logo=x" alt="X"></a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/formal_rules-13_proven-2fae86" alt="13 rules proven">
  <img src="https://img.shields.io/badge/contract_tests-27_passing-2fae86" alt="27 tests">
  <img src="https://img.shields.io/badge/BaseScan-source_verified-2fae86" alt="Source verified on BaseScan">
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
| 🐤 | Sentinel freeze stops every agent at once | Alerts to Telegram, Discord, Slack | Open source, MIT |

## Four layers, one suite

| | Feature | What it does |
|---|---|---|
| 🔎 | **[Scanner](https://tesseravault.xyz/scanner.html)** | Paste any address: see in seconds if its key is hidden, exposed or protected. Free, no wallet needed. |
| 🔐 | **[Vault](https://tesseravault.xyz/vault.html)** | Two keys for every owner command. Key rotation, guardian recovery, no admin, no upgrade path. |
| 🤖 | **[Agent Gate](https://tesseravault.xyz/manage.html)** | AI agents with leases that expire, daily caps per token, and only the recipients and contracts you approve. |
| 🐤 | **[Sentinel](https://tesseravault.xyz/monitor.html)** | A funded canary, checked hourly. If it moves, vaults can freeze before funds are touched. |

<p align="center">
  <img src="brand/kit/screen-scanner.jpg" width="49%" alt="Scanner">
  <img src="brand/kit/screen-vault.jpg" width="49%" alt="Vault">
</p>

## Start in 2 minutes

1. Open **[tesseravault.xyz/try.html](https://tesseravault.xyz/try.html)**
2. Get free test ETH from the faucet
3. Create your post-quantum key in the browser
4. Lock your first vault, then try to break the Gate

## Proof, not promises

- ✅ **13 security rules formally proven** for every possible input ([test report](https://tesseravault.xyz/report.html#formal))
- ✅ **27 contract tests** passing, run on every change
- ✅ **Live on Base mainnet**, every deployment transaction linked: [verify it yourself](https://tesseravault.xyz/proof.html)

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

- [Verify it yourself](https://tesseravault.xyz/proof.html): every Base deployment transaction, linked to BaseScan
- [Test report](https://tesseravault.xyz/report.html): test results, 13 formally proven rules and gas per operation
- [Monitor](https://tesseravault.xyz/monitor.html): browser alerts for exposed keys, balance drops, recoveries, freezes and the Sentinel canary
- [Try it](https://tesseravault.xyz/try.html): a free demo vault, guided steps and a list of rules to try to break
- Alerts around the clock: `npx pqvault-watch 0xYourAddress` sends to Telegram, ntfy, Discord, Slack or any webhook ([packages/watch](packages/watch))
- [AUDIT.md](AUDIT.md): scope, invariants, design assumptions and static analysis for reviewers
- [Security](https://tesseravault.xyz/security.html) and [SECURITY.md](SECURITY.md): how to report privately

## Base mainnet (live)

Chain 8453, RPC `https://mainnet.base.org`, explorer https://basescan.org. Deployed December 25, 2026, after every feature passed on testnet. AI agent demo vault: [`0xc75C6F24E141f4d17E136b65fa6992644c6a8207`](https://basescan.org/address/0xc75C6F24E141f4d17E136b65fa6992644c6a8207).

| Contract | Address |
|---|---|
| TesseraFactory | [`0x8c1c6f8D0630A11E25dc1aD08330a1C203BF5ecA`](https://basescan.org/address/0x8c1c6f8D0630A11E25dc1aD08330a1C203BF5ecA) |
| Sentinel | [`0x5161094534D0fb14d726B4cDb00A261164635abb`](https://basescan.org/address/0x5161094534D0fb14d726B4cDb00A261164635abb) |
| IdentityRegistry | [`0x3d0d66F7261263f3F1679DdfFba0C0383958CA54`](https://basescan.org/address/0x3d0d66F7261263f3F1679DdfFba0C0383958CA54) |
| SubVaultFactory | [`0x89425Ac38383D18d6E64CcB98877C835DBaFFD93`](https://basescan.org/address/0x89425Ac38383D18d6E64CcB98877C835DBaFFD93) |
| QuantumCheck | [`0x75D3ad7C93f84a07E13Ae64df5197f7E99e23538`](https://basescan.org/address/0x75D3ad7C93f84a07E13Ae64df5197f7E99e23538) |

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
import { base, deployments, keygen, Op, ownerClient, guardianClient, vaultStatus } from 'pqvault-sdk';
```

Run an AI agent against a vault (Claude Desktop or any MCP client):

```json
{ "tessera": { "command": "npx", "args": ["-y", "pqvault-mcp"],
  "env": { "TESSERA_VAULT": "0x…", "TESSERA_AGENT_KEY_FILE": "~/.tessera-agent.key" } } }
```

Tools: `vault_status`, `send_eth`, `call_contract`, `check_exposure`. The server refuses to start with the owner key, sends one transaction at a time, and reports the Gate's reason when it refuses (over cap, unlisted recipient, expired lease).

## Run the tests

```bash
cd contracts && forge test
cd packages && npm install                  # installs both, linked
cd packages/sdk && npm test && npm run e2e   # e2e needs anvil and forge
cd packages/mcp && node test/smoke.mjs
```

## History

Tessera started on Robinhood Chain and moved to Base on 25 Dec 2026, where every contract was redeployed. An earlier TSRA token exists on Robinhood Chain (`0x8579C84e71999e728CEF282401EcC4a4D50DB74f`); it is not the Base token. The only official $TSRA contract is `0x547dcAe6D7533785eE68127319cB37ba43b7cCCc` on Base, launched on Clanker on 26 Dec 2026.

## Release

- **npm:** bump the version in `packages/sdk` and/or `packages/mcp`, then run the "Publish npm packages" workflow (secret `NPM_TOKEN`). Versions already on npm are skipped.
- **Contracts:** `cd contracts && PRIVATE_KEY=0x... SKIP_TSRA=true forge script script/Deploy.s.sol --rpc-url https://mainnet.base.org --broadcast`.
