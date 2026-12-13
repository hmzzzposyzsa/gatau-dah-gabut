# MINIAPP — Mini App + Konsol Admin (Cloudflare Pages)

> **Paket ini BERDIRI SENDIRI.** Bot UBOT ada di paket terpisah (**`UBOT_PTERODACTYL`**) yang
> dijalankan di panel Pterodactyl. Tidak ada file yang dibagi antar kedua paket — hubungannya
> hanya **HTTP**. Titik sambung lengkap ada di **`KONTRAK_API.md`**.

Mini App Telegram untuk penyewa (jasa sebar / Sewa BC) **plus** konsol admin yang bisa dibuka
di luar Telegram lewat path khusus. Semuanya jalan di **Cloudflare Pages (gratis)**.

```
public/                     halaman Mini App (Telegram) + /admin (konsol admin)
  index.html  app.js  app.css
  admin/      index.html  admin.js  admin.css
  _headers    _routes.json
functions/
  api/app/[[path]].js       proxy /api/app/*   -> API bot (Mini App, pakai initData)
  api/admin/[[path]].js     proxy /api/admin/* -> API bot (konsol admin, pakai token)
  api/_lib/proxy.js         helper bersama
  p/[[path]].js             menyajikan konsol admin di PATH RAHASIA (ADMIN_PATH)
package.json                skrip deploy (wrangler)
```

## Alur

```
Telegram  ->  https://<situs>.pages.dev      (Mini App, login otomatis dari akun Telegram)
Browser   ->  https://<situs>.pages.dev/p/<RAHASIA>   (konsol admin, login kata sandi)

keduanya -> /api/app/*  atau  /api/admin/*  (same-origin, di situs yang sama)
          -> Pages Function (proxy) -> API bot (BOT_API_ORIGIN)
```

**Alamat server bot tidak pernah dikirim ke browser.** Halaman hanya memanggil `/api/...`
di domainnya sendiri; Pages Function yang meneruskan ke bot memakai `BOT_API_ORIGIN`
(environment Cloudflare, tidak ikut terkirim ke klien).

---

## ⚠️ BACA DULU — pilih mode project dengan benar

Repo ini bisa dipakai untuk **dua tipe project Cloudflare**. Pilih SATU, jangan campur.

| | **A. Cloudflare PAGES** (disarankan) | **B. Cloudflare WORKERS** |
|---|---|---|
| Config | `wrangler.toml` | `wrangler.worker.toml` |
| Kode server | folder `functions/` (otomatis) | `worker/index.js` (sudah disiapkan) |
| Build command | **kosongkan** | `npx wrangler deploy --config wrangler.worker.toml` |
| Output directory | `public` | — (diatur di `wrangler.worker.toml`) |
| Bisa isi Variables? | ✅ ya | ✅ ya |

### Kalau build gagal seperti ini

```
X [ERROR] Missing entry-point to Worker script or to assets directory
```

Project dibuat sebagai **Worker** tetapi tidak ada `main`. Penyebab: build command masih
`npx wrangler deploy` dan `wrangler.worker.toml` belum dipakai.

### Kalau muncul ini

```
▲ [WARNING] It seems that you have run `wrangler deploy` on a Pages project,
  `wrangler pages deploy` should be used instead.
```

Project-nya **Pages**, tapi build command memakai perintah Worker. Dua pilihan:
kosongkan build command (mode A), atau pakai `--config wrangler.worker.toml` (mode B).

### Kalau muncul ini

```
Variables cannot be added to a Worker that only has static assets.
```

Project Worker-nya **tidak punya script** — hanya aset statis. Itu karena `main` belum diisi.
Pakai `wrangler.worker.toml` (mode B) yang sudah menunjuk `worker/index.js`, atau pindah ke Pages (mode A).

---

### A. Membuat project PAGES (paling gampang, tanpa dependency)

1. Cloudflare Dashboard → **Workers & Pages** → **Create**
2. Pilih tab **Pages** → **Connect to Git** → pilih repo ini
3. Isi:
   - **Framework preset** → `None`
   - **Build command** → **kosongkan**
   - **Build output directory** → `public`
4. **Save and Deploy**

### B. Membuat project WORKERS (kalau memang mau Worker)

1. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Worker**
2. Hubungkan ke Git (repo ini)
3. Isi **Deploy command**:
   ```
   npx wrangler deploy --config wrangler.worker.toml
   ```
4. **Deploy**

> Mode B memakai `worker/index.js` yang isinya sama dengan Pages Functions di `functions/`,
> digabung jadi satu modul + penyajian aset `public/`. Diuji: semua route (`/`, `/admin`,
> `/p/<rahasia>`, `/api/app/*`, `/api/admin/*`) jalan sama seperti mode Pages.

---

## 1. Siapkan alamat HTTPS untuk API bot

Bot melayani API di port webhook-nya (bawaan `3006`, path `/api/app/...` dan `/api/admin/...`).
Paket bot **`UBOT_PTERODACTYL`** harus sudah jalan dan terjangkau lewat HTTPS **sebelum** langkah ini.
Cloudflare harus bisa menjangkaunya lewat **hostname HTTPS**:

- **Cloudflare Tunnel (disarankan, gratis):** jalankan `cloudflared` di mesin yang sama dengan bot,
  arahkan `api.domainanda.com` -> `http://localhost:3006`.
- **Reverse proxy** (nginx/Caddy) dengan domain + sertifikat TLS ke port bot.
- **Langsung `http://IP:PORT`**: sering ditolak Cloudflare (IP mentah / port non-standar). Coba dulu;
  kalau gagal pakai dua cara di atas.

## 2. Konfigurasi di sisi BOT (paket `UBOT_PTERODACTYL`)

Bagian ini **tidak** diubah di paket Mini App — isinya di `config.json` server bot.
Ditulis di sini supaya jelas pasangannya:

```json
{
  "kipay": {
    "api_key": "apg_... atau qpg_...",
    "webhook_secret": "...",
    "base_url": "https://api.kipay.biz.id",
    "tz_offset": 7
  },
  "sewa": {
    "webhook_port": 3006,
    "webapp_url": "https://ubot.pages.dev",
    "webapp_short_name": "app",
    "webapp_proxy_secret": "TEKS-ACAK-PANJANG",
    "webapp_admin_pass": "KATA-SANDI-ADMIN-ANDA",
    "webapp_admin_path": "kelola-9f3a2c",
    "webapp_max_age": 86400
  }
}
```

| Kunci | Arti |
|---|---|
| `kipay.api_key` | API key project KiPay (sandbox `apg_`, production `qpg_`). Bisa juga diisi dari bot: **Panel Owner > Mode QRIS > Kunci KiPay**. |
| `kipay.webhook_secret` | Secret webhook project KiPay, untuk memverifikasi `X-Webhook-Signature`. |
| `sewa.webapp_url` | Alamat Cloudflare Pages (HTTPS, **tanpa** `/` di akhir). |
| `sewa.webapp_short_name` | Nama Mini App dari BotFather (`/newapp`). Kalau diisi, tombol memakai `https://t.me/<bot>/<nama>` sehingga **domain Cloudflare tidak terlihat** di header Telegram maupun di chat. |
| `sewa.webapp_proxy_secret` | Harus **sama** dengan `PROXY_SECRET` di Cloudflare. Membuat API bot hanya menerima permintaan dari proxy. |
| `sewa.webapp_admin_pass` | Kata sandi konsol admin. **Kosong = konsol admin dimatikan.** |
| `sewa.webapp_admin_path` | Path rahasia konsol admin -> `https://<situs>/p/<path>`. Kosong = pakai `/admin`. |
| `sewa.webapp_max_age` | Umur maksimum `initData` (detik). Bawaan 86400 (24 jam). |

Bisa juga lewat environment: `KIPAY_API_KEY`, `KIPAY_WEBHOOK_SECRET`, `KIPAY_BASE_URL`,
`WEBAPP_URL`, `WEBAPP_ADMIN_PASS`, `WEBHOOK_PORT`.

Setelah bot restart, tombol **📱 Buka Mini App** muncul di menu Sewa BC dan tombol menu bot ikut diatur.

> Pasangan nilai yang **wajib sama** antara bot dan Cloudflare:
> `webapp_proxy_secret` ↔ `PROXY_SECRET`, dan `webapp_admin_path` ↔ `ADMIN_PATH`.
> `webapp_admin_pass` **hanya** ada di bot (tidak pernah masuk paket ini).

## 3. Webhook KiPay

Di dashboard **kipay.biz.id > project > Webhook URL**, isi:

```
https://api.domainanda.com/api/webhook-kipay
```

(atau alamat yang menjangkau port bot). Secret webhook = `kipay.webhook_secret`.
Jalur lama `/api/webhook-pg` tetap didukung untuk PG custom.

Yang dilakukan server saat webhook masuk:

1. Verifikasi `X-Webhook-Signature` = `HMAC-SHA256("{timestamp}.{deliveryId}.{rawBody}", secret)`.
2. Tolak timestamp lebih tua dari 5 menit (anti-replay).
3. Balas `200` secepatnya (KiPay retry maks 6x kalau bukan 2xx).
4. **Baca ulang status transaksi lewat API KiPay** sebelum saldo/pesanan dipenuhi.
5. Idempoten: saldo hanya bertambah **sekali** per order walau webhook dikirim berulang.

## 4. Deploy ke Cloudflare Pages

**Cara A — upload langsung (paling cepat):**

```bash
npx wrangler login
npx wrangler pages deploy public --project-name gatau-dah-gabut
```

**Cara B — Git:** push folder ini ke repo, lalu Cloudflare Dashboard -> *Workers & Pages* ->
*Create* -> *Pages* -> *Connect to Git*. Build command **kosong**, Build output directory **`public`**,
Root directory = folder ini. Folder `functions/` otomatis menjadi Pages Function.

## 5. Environment variables (Cloudflare)

Dashboard -> project Pages -> *Settings* -> *Variables and Secrets* (Production):

| Nama | Tipe | Isi |
|---|---|---|
| `BOT_API_ORIGIN` | Plaintext | `https://api.domainanda.com` (tanpa `/` di akhir) |
| `PROXY_SECRET` | **Secret** | sama persis dengan `sewa.webapp_proxy_secret` di bot |
| `ADMIN_PATH` | Plaintext | path rahasia konsol admin, mis. `kelola-9f3a2c` (harus sama dengan `sewa.webapp_admin_path`) |

Atau lewat CLI:

```bash
npx wrangler pages secret put BOT_API_ORIGIN --project-name gatau-dah-gabut
npx wrangler pages secret put PROXY_SECRET    --project-name gatau-dah-gabut
npx wrangler pages secret put ADMIN_PATH      --project-name gatau-dah-gabut
```

**Deploy ulang setelah mengubah variabel** agar berlaku.

## 6. Sembunyikan URL Mini App dari pengguna

Supaya pengguna **tidak bisa melihat alamat Cloudflare**:

1. BotFather -> `/newapp` -> pilih bot -> isi judul, deskripsi, foto, lalu **Web App URL** =
   `https://ubot.pages.dev` dan **short name** = `app`.
2. Isi `config.json > sewa > webapp_short_name` = `app`.
3. Restart bot.

Sekarang tombol di bot memakai `https://t.me/<bot>/app`. Telegram membukanya **di dalam Telegram**
dengan **nama bot** di header (bukan domain), dan menu "..." tidak menampilkan alamat situs.
Alamat Cloudflare hanya diketahui Anda (dan admin yang membuka konsol).

Tanpa langkah ini, tombol tetap berfungsi tetapi header Mini App menampilkan nama domain `.pages.dev`.

## 7. Konsol Admin (di luar Telegram)

Buka: `https://<situs>.pages.dev/p/<webapp_admin_path>` (atau `/admin` bila path rahasia kosong).

- Masuk dengan **kata sandi admin** (`sewa.webapp_admin_pass`).
- Setelah login server mengirim **token bertanda tangan** (HMAC, berlaku 8 jam). Token disimpan di
  `sessionStorage` (hilang saat tab ditutup) dan dikirim sebagai header `X-Admin-Token`.
- Kata sandi **tidak pernah** disimpan di browser dan tidak dikirim ulang setelah login.
- Percobaan login dibatasi **5x / 5 menit per IP**.
- Fitur: ringkasan (KPI), sewa aktif (mulai/stop BC, akhiri), deposit (cek gateway, tandai lunas,
  batalkan), akun stok (join, tandai siap, reset grup, hapus), pengguna (cari, ubah saldo, blokir),
  pengaturan (harga, delay, watermark, kata terlarang, unggah daftar grup), gateway (tes koneksi,
  URL webhook).

**Keamanan berlapis:** path rahasia (tidak mudah ditebak) + kata sandi + token berumur pendek +
`PROXY_SECRET` (API bot menolak permintaan bukan dari proxy) + rate limit + `noindex` di header.
Halaman admin juga memakai CSP sendiri (`frame-ancestors 'none'`, `script-src 'self'`).

## 8. Tes

1. `https://<situs>.pages.dev/api/app/health` -> harus `{"ok":true,"bot":200}`.
   - `BOT_API_ORIGIN belum diatur` -> langkah 5.
   - `Bot tidak bisa dihubungi` -> tunnel/domain di langkah 1 salah atau bot mati.
2. Di Telegram: bot -> *Sewa BC* -> **📱 Buka Mini App**.
3. Buka `/p/<rahasia>` di browser -> login -> ringkasan harus memuat angka.
4. Buat deposit kecil, bayar, tunggu webhook -> saldo bertambah **sekali** saja.

## Masalah umum

| Gejala | Penyebab |
|---|---|
| "Akses langsung ditolak" | `PROXY_SECRET` tidak sama dengan `webapp_proxy_secret` |
| "Buka halaman ini lewat bot Telegram" | halaman dibuka di luar Telegram, `initData` kedaluwarsa (`webapp_max_age`), atau `webapp_url` salah |
| "Server bot tidak bisa dihubungi" | tunnel/domain mati, port salah, atau bot belum jalan |
| Tombol Mini App tidak muncul | `webapp_url` kosong / bukan `https://` / bot belum restart |
| Konsol admin 404 di `/p/...` | `ADMIN_PATH` di Cloudflare tidak sama dengan `webapp_admin_path` di bot |
| "Konsol admin belum diaktifkan" | `sewa.webapp_admin_pass` kosong |
| Saldo tidak bertambah | `kipay.webhook_secret` salah / URL webhook salah. Cek log bot: `[kipay] webhook ditolak: ...` |
| Tampilan lama setelah update | deploy ulang; di Telegram tutup lalu buka Mini App lagi |
| `Missing entry-point to Worker script` | Worker tanpa `main`. Pakai `wrangler.worker.toml` (mode B) atau pindah ke Pages (mode A) |
| `wrangler deploy on a Pages project` | Build command salah untuk Pages. Kosongkan (mode A) atau tambah `--config wrangler.worker.toml` (mode B) |
| `Variables cannot be added to a Worker that only has static assets` | Worker tanpa script. Pakai mode B (`main = worker/index.js`) |
| `Executing user deploy command: npx wrangler deploy` di log | Build command masih perintah Worker generik — lihat tabel mode di atas |
| Halaman 404 di semua path | Build output directory belum `public` |

## Apa yang TIDAK ada di paket ini (memang sengaja)

Paket ini **hanya website**. Tidak ada — dan tidak boleh ada — hal berikut:

- `config.json` bot, `bot_token`, `api_id`/`api_hash`, `kipay.api_key`, `kipay.webhook_secret`
- folder `data/` (sesi userbot, saldo, sewa)
- file `.js` milik bot (`bot.js`, `sewa/*.js`, dst.)

Semua rahasia itu tetap di server Pterodactyl. Yang dikirim ke browser hanya token admin
berumur 8 jam (konsol admin) atau `initData` Telegram (Mini App).

## Mengubah tampilan

Edit `public/app.js` + `public/app.css` (Mini App) atau `public/admin/*` (konsol admin), lalu deploy ulang.
Semua teks pengguna dirender lewat `textContent` / `createTextNode` — **pertahankan pola itu**
supaya aman dari XSS. `innerHTML` hanya dipakai untuk ikon SVG internal.
