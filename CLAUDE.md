# Tessera: project notes for Claude

Post-quantum vault, scanner, identity and AI-agent guardrails, **built on Base**.
Site: https://tesseravault.xyz (GitHub Pages, `CNAME` in repo). X: @tesseravault. License: MIT.

## Layout
- Static site at repo root: `index.html`, `scanner.html`, `identity.html`, `vault.html`, `agent.html`, `manage.html`, `monitor.html`, `explorer.html`, `chain.html`, `proof.html`, `docs.html`, `about.html`, `security.html`, `report.html`, `brand.html`, `legal.html`, `try.html`. Shared code in `site.js`, styles in `style.css`.
- `contracts/`: Foundry project (Solidity 0.8.28, optimizer 200). `contracts/deployments.json` holds every address.
- `packages/` (npm workspaces): `sdk` (pqvault-sdk), `mcp` (pqvault-mcp), `watch` (pqvault-watch), `agent` (tessera-agent).
- `.github/workflows/`: `publish.yml` (npm, uses secret NPM_TOKEN, skips versions already on npm), `sentinel-watch.yml` (hourly Sentinel check on Base), `formal.yml`.

## Network: Base mainnet only
- Chain id 8453. Explorer https://basescan.org.
- Site RPC: https://base-rpc.publicnode.com (CORS, event logs up to 49,000 blocks per call; `RH.logs` chunks from the deploy block). Wallets get https://mainnet.base.org. `mainnet.base.org` refuses `eth_getLogs`.
- Node scripts behind the session proxy need `NODE_USE_ENV_PROXY=1`.
- Deployed 2026-12-25, no test token. Sentinel, TesseraFactory and QuantumCheck were redeployed the same day (block 75022284) because the first Sentinel had no canary and canaries are fixed at deployment (`contracts/script/RedeploySentinel.s.sol`). The first set is unused.
  - TesseraFactory `0x8c1c6f8D0630A11E25dc1aD08330a1C203BF5ecA`
  - Sentinel `0x5161094534D0fb14d726B4cDb00A261164635abb` (one copper canary `0x020f54a4F0Dd8df49e2C0Af4e865A0091f699757`, baseline 0.0003 ETH, key never written to disk; silver and gold planned)
  - IdentityRegistry `0x3d0d66F7261263f3F1679DdfFba0C0383958CA54`
  - SubVaultFactory `0x89425Ac38383D18d6E64CcB98877C835DBaFFD93`
  - QuantumCheck `0x75D3ad7C93f84a07E13Ae64df5197f7E99e23538`
- In `site.js`, `RH.mainnet` holds addresses; `RH.testnet` is an alias of it (no testnet).
- Demo vault (agent.html "Use the demo vault"): vault `0xc75C6F24E141f4d17E136b65fa6992644c6a8207`, agent `0x774143df835608874B9781Df0260C675Da23AA0E`, lease until 25 Mar 2027, 0.00002 ETH/day, 0.0002 ETH, one allowed recipient (the deployer).
- Tessera has been built on Base since 2026-12-25.

## How things work
- Vault owner commands are signed with a hash-based (post-quantum) key tree: 1024 one-time signatures.
- Agents act through the **Gate** (`contracts/src/Gate.sol`): lease, daily ETH cap, per-token caps, recipient and target allowlists, frozen by the Sentinel.
- Priority tips: `--tip-gwei` sets the EIP-1559 priority fee, capped by `--max-tip-gwei` (default 1); paid by the agent key, never the vault.
- `tessera-agent`: Claude decides, every action is simulated against the Gate first; refusals cost nothing and are logged, allowed actions are sent.

## Tests
- Contracts: `cd contracts && forge test` (needs a local solc; set `FOUNDRY_SOLC` and `FOUNDRY_OFFLINE=true` if the network blocks solc downloads). Halmos: run `forge clean` first.
- SDK: `node test/hashsig.test.js`, `node test/e2e.mjs` (anvil + forge on PATH).
- MCP: `node test/smoke.mjs`. Watch: `npm test`. Agent: `npm test`, `node test/e2e.mjs`.

## Rules
- Never commit or paste private keys, API tokens or passwords. Deploy keys stay off the repo; npm publishing uses the GitHub secret only.
- Keep wording positive but accurate. Mark unbuilt features "Planned". No price or profit promises.
- Official $TSRA on Base: `0x547dcAe6D7533785eE68127319cB37ba43b7cCCc` (Clanker v5, launched 2026-12-26, 2.5% buy and sell tax, creator `0x7f55F04df5582c47E0715520b2cB3A7d2F194Df2`). List no other address as official. Do not hide or rewrite the history of past token events.
- Mainnet contracts are not externally audited yet; say so where it matters.
- Commit with trailers used in this repo; bump a package version before publishing it.

## Open items
- Base contracts are source-verified on BaseScan (workflow `verify-base.yml`, secret ETHERSCAN_API_KEY).
- Renew the demo vault lease before 25 Mar 2027.
- Decision (Dec 2026): no new token for the AI agent; it is a Tessera demo and content source only.
