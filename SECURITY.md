# Security policy

Tessera runs live on Robinhood Chain **mainnet**, with every contract tested and formally checked, and a free testnet playground.

## Reporting a vulnerability

Please report privately through GitHub: **Security → Report a vulnerability** on
https://github.com/tesserarh-max/tessera/security/advisories/new

Please keep reports private until a fix ships. Include the contract or page, the steps, and what an attacker gains.
We aim to reply within 3 days and to publish a fix and an advisory within 30 days, crediting you unless you ask otherwise.

## Scope

In scope:
- Contracts in `contracts/src` (TesseraVault, Gate, SubVault, TesseraFactory, Sentinel, IdentityRegistry, QuantumCheck)
- The HashSig verifier and signer (`contracts/src/HashSig.sol`, `packages/sdk`)
- The MCP server (`packages/mcp`): any way an agent key can do more than its lease allows
- The website: key handling in the browser (seeds, encrypted identity files)

Out of scope: testnet RPC or explorer outages, missing best-practice headers, social engineering, issues needing a compromised browser or device.

## Credit

Valid reports are credited in the advisory and the README, unless you ask otherwise.

## Safe harbour

Testing on testnet or mainnet, against your own vaults, in good faith, is welcome. Please keep tests to your own vaults and go easy on the public RPC.
