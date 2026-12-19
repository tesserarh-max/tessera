# Tessera: project notes for Claude

Post-quantum vault, scanner, identity and AI-agent guardrails for **Robinhood Chain**.
Site: https://tesseravault.xyz (GitHub Pages, `CNAME` in repo). X: @tesseravault. License: MIT.

## Layout
- Static site at repo root: `index.html`, `scanner.html`, `identity.html`, `vault.html`, `agent.html`, `manage.html`, `monitor.html`, `explorer.html`, `chain.html`, `proof.html`, `docs.html`, `about.html`, `security.html`, `report.html`, `brand.html`, `legal.html`, `try.html`. Shared code in `site.js`, styles in `style.css`.
- `contracts/`: Foundry project (Solidity 0.8.28, optimizer 200). `contracts/deployments.json` holds every address.
- `packages/` (npm workspaces): `sdk` (pqvault-sdk), `mcp` (pqvault-mcp), `watch` (pqvault-watch), `agent` (tessera-agent).
- `.github/workflows/`: `publish.yml` (npm, uses secret NPM_TOKEN, skips versions already on npm), `sentinel-watch.yml` (hourly canary check on mainnet), `verify-*.yml`, `formal.yml`, `deploy-testnet.yml`.

## Networks
| | Mainnet (default) | Testnet (playground) |
|---|---|---|
| Chain id | 4663 | 46630 |
| RPC | https://rpc.mainnet.chain.robinhood.com | https://rpc.testnet.chain.robinhood.com |
| Explorer | https://robinhoodchain.blockscout.com | https://explorer.testnet.chain.robinhood.com |

Mainnet contracts:
- TesseraFactory `0x3d0d66F7261263f3F1679DdfFba0C0383958CA54`
- Sentinel `0xeD0d32bB068988B1c88cD020Bd72e2d9dc944A40`
- IdentityRegistry `0x89425Ac38383D18d6E64CcB98877C835DBaFFD93`
- SubVaultFactory `0x5a16f2698FD8c9690aff0b9B1eb19a89a7410baF`
- QuantumCheck `0xcC63f9732755e88659184BDb0C7c80924535BA87`
- Canary `0xd5987FDbe0b139eAaf4728a1A788a45eACDa8aC8`

Testnet addresses: see `contracts/deployments.json`. In `site.js`, `RH.mainnet` / `RH.testnet` hold addresses and `RH.app` is the network chosen in the nav (localStorage key `tessera-net`).

Demo vaults (agent leased, small balance, used by the "Use the demo vault" button on agent.html):
- Mainnet: vault `0x9B7c9bF3783A34cD2134629ed00921bb8C4C04e5`, agent `0x0C2303BB9C7441C66Cdd0b0E4632e9C7D9A47E71`, lease until 18 Jan 2027, 0.00002 ETH/day, one allowed recipient (the deployer).
- Testnet: vault `0xC0d92EaD2fe9aCf9B1ea2a3fa5F883917da87C2d`, agent `0x72B8a594A7477C41dA3Bd89C85049a7aedc74d19`, lease until 17 Jan 2027.

## How things work
- Vault owner commands are signed with a hash-based (post-quantum) key tree: 1024 one-time signatures.
- Agents act through the **Gate** (`contracts/src/Gate.sol`): lease, daily ETH cap, per-token caps, recipient and target allowlists, frozen by the Sentinel.
- `tessera-agent`: Claude decides, every action is simulated against the Gate first; refusals cost nothing and are logged, allowed actions are sent.

## Tests
- Contracts: `cd contracts && forge test` (needs a local solc; set `FOUNDRY_SOLC` and `FOUNDRY_OFFLINE=true` if the network blocks solc downloads). Halmos: run `forge clean` first.
- SDK: `node test/hashsig.test.js`, `node test/e2e.mjs` (anvil + forge on PATH).
- MCP: `node test/smoke.mjs`. Watch: `npm test`. Agent: `npm test`, `node test/e2e.mjs`.

## Rules
- Never commit or paste private keys, API tokens or passwords. Deploy keys stay off the repo; npm publishing uses the GitHub secret only.
- Keep wording positive but accurate. Mark unbuilt features "Planned". No price or profit promises.
- No official token contract address is listed anywhere until the owner announces one. Do not hide or rewrite the history of past token events.
- Mainnet contracts are not externally audited yet; say so where it matters.
- Commit with trailers used in this repo; bump a package version before publishing it.

## Open items
- Verify mainnet contracts on Blockscout (manual; automated verify is blocked by Cloudflare).
- Confirm tessera-agent 0.1.0 is fully live on npm.
- Decision (Dec 2026): no new token for the AI agent; it is a Tessera demo and content source only.
