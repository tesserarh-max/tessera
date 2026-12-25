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
- Deployed 2026-12-25, deploy block 74972890, with `SKIP_TSRA=true` (no test token):
  - TesseraFactory `0xeD0d32bB068988B1c88cD020Bd72e2d9dc944A40`
  - Sentinel `0x5ac83C50e67205C8539beeaE2c90Efa29D014daA` (no canary yet)
  - IdentityRegistry `0x3d0d66F7261263f3F1679DdfFba0C0383958CA54`
  - SubVaultFactory `0x89425Ac38383D18d6E64CcB98877C835DBaFFD93`
  - QuantumCheck `0x5a16f2698FD8c9690aff0b9B1eb19a89a7410baF`
- In `site.js`, `RH.mainnet` holds addresses; `RH.testnet` is an alias of it (no testnet).
- Demo vault (agent.html "Use the demo vault"): vault `0xb7CDC98F5F83Be0a5c2F5DcE6e35fbcb26c2726B`, agent `0xa6d7480Eb72eb2d2d4C312c08496fA9c46e52691`, lease until 24 Jan 2027, 0.00002 ETH/day, 0.0002 ETH, one allowed recipient (the deployer).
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
- No official token contract address is listed anywhere until the owner announces one. Do not hide or rewrite the history of past token events.
- Mainnet contracts are not externally audited yet; say so where it matters.
- Commit with trailers used in this repo; bump a package version before publishing it.

## Open items
- Base contracts are source-verified on BaseScan (workflow `verify-base.yml`, secret ETHERSCAN_API_KEY).
- Renew the demo vault lease before 24 Jan 2027.
- Decision (Dec 2026): no new token for the AI agent; it is a Tessera demo and content source only.
