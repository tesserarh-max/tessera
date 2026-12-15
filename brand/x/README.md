# Bahan akun X: Tessera

## 1. Profil

| Kolom | Isi |
|---|---|
| Nama tampilan | `Tessera` |
| Username | `@tesseravault` (aktif) |
| Foto profil | `avatar.png` (800×800) |
| Banner | `banner.png` (3000×1000). Teks sengaja di tengah agar tidak tertutup foto profil |
| Lokasi | `Robinhood Chain` |
| Website | `https://tesseravault.xyz/` |

**Bio** (maks. 160 karakter, pilih satu):

- `Post-quantum vaults for Robinhood Chain. Two keys for every owner command, AI agents on a leash. Open source · live on testnet.`
- `Every key, set in stone. Post-quantum security and agent vaults on Robinhood Chain. Open source, live on testnet.`

## 2. Postingan yang disematkan (thread peluncuran)

Lampirkan `post-launch.png` di postingan pertama.

**1/**
Tessera is live on Robinhood Chain testnet.

A vault a quantum computer can't open: every owner command needs your wallet AND a hash-based post-quantum signature.

Try it free with test ETH 👇
https://tesseravault.xyz/try.html

**2/**
Why it matters: your first transaction publishes your public key. A future quantum computer could turn that key into your private key.

Check any Robinhood Chain address, no wallet connection needed:
https://tesseravault.xyz/scanner.html

**3/**
AI agents get a lease, not your keys.
- daily ETH cap
- daily cap per token (zero until you set it)
- only addresses and contracts you list
- expires on its own

Anything outside your policy is refused on chain.

**4/**
Lose a key? Guardians you choose can recover the vault after a waiting period, and you can cancel it any time before.
Plus key rotation, sub-vaults per agent, and a gas tank that pays back your gas.

**5/**
Don't trust us, check the chain. Every feature, a real testnet transaction:
https://tesseravault.xyz/proof.html

Tests, gas costs and known limits are public:
https://tesseravault.xyz/report.html

**6/**
Open source, MIT. No admin keys, no upgrades.
Live on testnet with free test ETH. Mainnet follows the audit.

Code: https://github.com/tesserarh-max/tessera
Try to break it and tell us what got through.

## 3. Postingan berikutnya (minggu pertama)

**Hari 2**, dengan `post-key.png`:
> Your first transaction publishes your key.
> Sealed → never sent, only a hash is known.
> Revealed → the public key is on chain for good.
> Protected → a second, post-quantum key guards the funds.
> Check yours: https://tesseravault.xyz/scanner.html

**Hari 3**, dengan `post-agent.png`:
> Agents propose. Your policy decides.
> We gave an agent key a 10 TSRA daily cap on testnet. It sent 6. It asked for 5 more: refused. It sent 4: exactly at the cap.
> Every step is on chain: https://tesseravault.xyz/proof.html

**Hari 4**, untuk developer:
> Give your AI agent a wallet it can't drain.
> `npx pqvault-mcp` runs an MCP server that holds only a leased key. Over the cap? Refused. Unknown recipient? Refused.
> Docs: https://tesseravault.xyz/docs.html#agents

**Hari 5**, peringatan ke HP:
> Get a Telegram or phone alert when your wallet's key is exposed, a recovery starts, or your vault freezes.
> `npx pqvault-watch 0xYourAddress`
> No account, nothing goes through us.

**Hari 6**, tantangan:
> 8 rules. Can you break one?
> Free test ETH, real contracts, real refusals.
> https://tesseravault.xyz/try.html

**Hari 7**, pertanyaan untuk keterlibatan:
> When do you think a quantum computer breaks the first real ECDSA key? 👇
> (Our Sentinel canary on Robinhood Chain will tell everyone the moment one does.)

## 4. Tips

- Sebut bahwa ini **live di testnet** dan mainnet menyusul setelah audit. Disampaikan dengan nada positif, ini tetap membangun kepercayaan.
- Jangan pernah meminta orang mengirim dana atau membagikan 24 kata mereka. Tulis di bio atau pin: "We never DM first."
- Tag akun resmi Robinhood Chain hanya kalau ada alasan jelas. Jangan menyiratkan kerja sama resmi.
- Hashtag secukupnya: `#PostQuantum` `#RobinhoodChain` `#AIagents`
- Waktu posting yang baik untuk audiens global: 13:00–16:00 UTC.
