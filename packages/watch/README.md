# pqvault-watch

Watch Robinhood Chain wallets and [Tessera](https://tesseravault.xyz/) vaults and get an alert on your phone. No account, no server of ours: it runs on your computer or your own server and talks only to the public RPC and the channels you choose.

```bash
npx pqvault-watch 0xYourWallet:savings 0xYourVault:vault
```

## Alerts when
- a wallet sends its first transaction (its public key is now exposed), gets EIP-7702 code, or its balance drops
- a vault gets a guardian recovery proposal, reaches approvals, changes owner, freezes or unfreezes, or has fewer than 50 one-time keys left
- the Sentinel canary is drained or tripped

## Channels (set any, or several)
| Variable | Channel |
|---|---|
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Telegram (make a bot with @BotFather) |
| `NTFY_TOPIC` | Push to your phone with the free ntfy app |
| `DISCORD_WEBHOOK_URL` | Discord |
| `SLACK_WEBHOOK_URL` | Slack |
| `WEBHOOK_URL` | Any URL, JSON `{text, address, label, level}`; use it for email through a service like Zapier or Make |

Check delivery first: `pqvault-watch --test`. Options: `--every 60` (seconds), `--once`, `--state file`.
Keep tokens in environment variables, never on the command line in a shared shell history.
