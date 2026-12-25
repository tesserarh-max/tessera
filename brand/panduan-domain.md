# Panduan membeli dan memasang domain untuk Tessera

Waktu yang dibutuhkan: sekitar 15 menit. Biaya: sekitar USD 2–15 untuk tahun pertama.

---

## Langkah 1: Pilih nama domain

Urutan saran (pakai yang masih tersedia):

1. `tesseravault.xyz`: paling disarankan. Jelas berbeda dari token "Tessera" di Base.
2. `tesseravault.com`
3. `usetessera.com` / `usetessera.xyz`
4. `tesserapq.xyz`

Hindari:
- Domain yang memuat nama merek atau chain lain. Bisa dianggap meniru merek.
- `.io`, karena lebih mahal.

Tips: pilih nama yang sama dengan username X yang akan dipakai (misalnya `tesseravault.xyz` + `@tesseravault`).

---

## Langkah 2: Beli domain

Pilih salah satu penyedia. Ketiganya terpercaya dan menerima kartu debit/kredit atau PayPal.

| Penyedia | Situs | Kelebihan |
|---|---|---|
| **Porkbun** | porkbun.com | Murah, privasi WHOIS gratis, tampilan sederhana |
| **Namecheap** | namecheap.com | Populer, banyak panduan berbahasa Indonesia di YouTube |
| **Cloudflare Registrar** | dash.cloudflare.com | Harga modal tanpa markup; harus membuat akun Cloudflare dulu |

Cara membeli (contoh di Porkbun; di penyedia lain hampir sama):

1. Buka porkbun.com, ketik nama domain di kotak pencarian, lalu tekan Enter.
2. Kalau tersedia, klik ikon keranjang (**Add to cart**).
3. Klik **Checkout**.
4. Buat akun: isi email dan password. Simpan password di tempat aman.
5. Pastikan opsi berikut:
   - **WHOIS Privacy: ON** (menyembunyikan nama dan alamat Anda dari publik; biasanya gratis)
   - **Auto-renew: ON** (agar domain tidak hilang setelah 1 tahun)
   - Lama sewa: 1 tahun sudah cukup
6. Bayar.
7. **Aktifkan verifikasi 2 langkah (2FA)** di pengaturan akun. Ini penting: siapa pun yang menguasai akun domain bisa mengalihkan situs Anda ke situs palsu.

Jangan membeli tambahan seperti hosting, email, SSL atau "website builder". Semuanya tidak diperlukan: hosting dan SSL sudah gratis dari GitHub.

---

## Langkah 3: Atur DNS

Di penyedia domain, buka menu **DNS** / **Manage DNS** / **DNS Records** untuk domain Anda.

1. **Hapus** catatan bawaan yang mengarah ke "parking page", biasanya tipe `A`, `ALIAS` atau `CNAME` dengan host kosong, `@` atau `www`.
2. **Tambahkan** catatan berikut persis seperti ini:

| Tipe | Host / Name | Nilai / Answer / Points to |
|---|---|---|
| A | `@` (atau kosong) | `185.199.108.153` |
| A | `@` (atau kosong) | `185.199.109.153` |
| A | `@` (atau kosong) | `185.199.110.153` |
| A | `@` (atau kosong) | `185.199.111.153` |
| AAAA | `@` (atau kosong) | `2606:50c0:8000::153` |
| AAAA | `@` (atau kosong) | `2606:50c0:8001::153` |
| AAAA | `@` (atau kosong) | `2606:50c0:8002::153` |
| AAAA | `@` (atau kosong) | `2606:50c0:8003::153` |
| CNAME | `www` | `tesserarh-max.github.io` |

- TTL: biarkan bawaan (Auto, 300 atau 600).
- Kalau memakai Cloudflare: set setiap catatan ke **DNS only** (awan abu-abu), bukan Proxied (awan oranye).

---

## Langkah 4 (disarankan): Verifikasi domain di GitHub

Ini mencegah orang lain memakai domain Anda di GitHub.

1. Login ke github.com sebagai **tesserarh-max**.
2. Klik foto profil → **Settings** → **Pages** (menu kiri, bagian "Code, planning, and automation").
3. Klik **Add a domain**, ketik domain Anda (misalnya `tesseravault.xyz`), lalu klik **Add domain**.
4. GitHub menampilkan satu catatan **TXT**. Tambahkan catatan TXT itu di DNS penyedia domain (Langkah 3), persis seperti yang ditampilkan.
5. Tunggu 5–30 menit, lalu klik **Verify**.

---

## Langkah 5: Kirim ke Claude

Setelah Langkah 3 selesai, kirim pesan:

> Domain sudah dibeli: `namadomain.xyz`

Saya yang mengerjakan sisanya:
- Memasang domain di GitHub Pages (file `CNAME`) dan menyalakan HTTPS.
- Mengganti semua link di situs, README, docs, brand kit, banner dan bahan X ke domain baru.
- Mengecek bahwa alamat lama `tesserarh-max.github.io/tessera` otomatis pindah ke domain baru.

---

## Berapa lama sampai aktif?

- DNS: biasanya 5–60 menit, paling lama 24 jam.
- HTTPS (gembok): biasanya 15–60 menit setelah DNS aktif.

Selama menunggu, situs lama tetap bisa diakses seperti biasa.

---

## Yang tidak boleh dilakukan

- Jangan membagikan password atau kode 2FA akun domain ke siapa pun, termasuk ke saya. Saya tidak membutuhkannya.
- Jangan matikan auto-renew. Domain yang kedaluwarsa bisa dibeli orang lain dan dipakai untuk situs palsu.
- Jangan mengarahkan domain ke layanan lain selain alamat GitHub di atas.
