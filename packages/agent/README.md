# tessera-agent

An AI agent on a leash. Claude is the brain; a [Tessera](https://tesseravault.xyz/agent.html) vault on Robinhood Chain is the leash.

- The AI never holds the owner keys. It acts with a **leased agent key**.
- Before anything is sent, the agent **simulates** the action against the vault's Gate (free, no gas).
- Refused actions are logged with the Gate's reason: `NoLease`, `LeaseExpired`, `RecipientNotAllowed`, `TargetNotAllowed`, `OverCap`, `OverTokenCap`, `IsFrozen`.
- Allowed actions are sent on chain and logged with their transaction.

## Quick start

```bash
export TESSERA_AGENT_KEY=0x...   # the leased agent key, never your owner key
export ANTHROPIC_API_KEY=...     # or: ant auth login
npx tessera-agent probe  --vault 0xYourVault   # tries what the leash must stop; sends nothing
npx tessera-agent status --vault 0xYourVault
npx tessera-agent run    --vault 0xYourVault --goal "Pay each listed contributor 0.001 ETH" --dry-run
```

Share what happened: `npx tessera-agent posts --journal log.jsonl` prints short updates and a scoreboard (offline).

Options: `--net mainnet|testnet`, `--rpc URL`, `--journal log.jsonl`, `--model`, `--effort`, `--steps`, `--tip-gwei N` (optional Priority Gas Auctions tip, paid by the agent key, hard ceiling `--max-tip-gwei`, default 1).

## In code

```js
import { createAgent, postFor } from 'tessera-agent';
import { think } from 'tessera-agent/brain';

const agent = createAgent({ vault, key: process.env.TESSERA_AGENT_KEY, onEvent: (row) => console.log(postFor(row)) });
await agent.sendEth('0x…', '0.001', 'tip');           // goes through the Gate
const { text } = await think(agent, 'Pay the listed contributors');
```

Claude runs with the server-side refusal fallback enabled (`fallbacks: "default"`). Tools: `vault_status`, `is_allowed_recipient`, `send_eth`, `send_token`, `call_contract`.

Tests: `npm test` (unit), `node test/e2e.mjs` (local anvil + forge). MIT.
