# KONTRAK API — UBOT (Pterodactyl) ↔ MINIAPP (Cloudflare Pages)

Dua paket ini **terpisah total**:

| Paket | Isi | Hosting |
|---|---|---|
| **UBOT_PTERODACTYL** | Bot Telegram, userbot, Sewa BC, mesin sebar, API | Panel Pterodactyl (Node.js) |
| **MINIAPP_CLOUDFLARE** | Website Mini App + konsol admin (statis + Pages Functions) | Cloudflare Pages |

Tidak ada file yang dibagi. Satu-satunya hubungan adalah **HTTP** lewat kontrak di bawah ini.
Tidak ada API key, token, atau alamat server bot di dalam paket Mini App — semuanya di
environment Cloudflare (server-side).

---

## Arah koneksi

```
Pengguna (Telegram)  ->  https://<pages>.dev              ->  /api/app/*    ->  Pages Function  ->  https://<api-bot>/api/app/*
Admin (browser)      ->  https://<pages>.dev/p/<rahasia>  ->  /api/admin/*  ->  Pages Function  ->  https://<api-bot>/api/admin/*
```

Pages Function menambahkan header `X-Proxy-Secret` dan meneruskan. Bot **menolak** permintaan
yang tidak membawa secret itu (kalau `webapp_proxy_secret` diisi).

---

## 1. Yang harus SAMA di kedua sisi

| Di bot (`config.json > sewa`) | Di Cloudflare Pages (env) | Catatan |
|---|---|---|
| `webapp_proxy_secret` | `PROXY_SECRET` (Secret) | **wajib sama**, teks acak panjang |
| `webapp_admin_path` | `ADMIN_PATH` | path rahasia konsol admin, mis. `kelola-9f3a2c` |
| — | `BOT_API_ORIGIN` | alamat HTTPS bot, mis. `https://api.domainanda.com` |

`webapp_url` di bot = alamat Pages (untuk tombol Mini App). `webapp_admin_pass` **hanya** di bot.

---

## 2. Endpoint yang disediakan BOT

Base: `http://0.0.0.0:<sewa.webhook_port>` (bawaan **3006**). Semua `POST` + JSON.

### 2.1 Mini App — `/api/app/<aksi>`

Header wajib:

| Header | Isi |
|---|---|
| `X-Telegram-Init-Data` | `window.Telegram.WebApp.initData` (diverifikasi HMAC-SHA256 dengan `bot_token`) |
| `X-Proxy-Secret` | sama dengan `sewa.webapp_proxy_secret` |

Aksi: `me`, `dep.create`, `dep.get`, `dep.status`, `dep.cancel`, `rent.buy`,
`txt.set`, `txt.del`, `bc.start`, `bc.stop`, `hist`, `ubot.stop`, `launch`.

Balasan: `{ ok: true, ... }` atau `{ ok: false, error: "..." }` dengan HTTP 400/401/403/404/429/502.

### 2.2 Konsol Admin — `/api/admin/<aksi>`

Header wajib:

| Header | Isi |
|---|---|
| `X-Admin-Token` | token dari `adm.login` (HMAC, 8 jam). **Tidak** dipakai untuk `adm.login` |
| `X-Proxy-Secret` | sama dengan `sewa.webapp_proxy_secret` |

Aksi: `adm.login`, `adm.dash`, `adm.dep.list`, `adm.dep.act`, `adm.rent.list`, `adm.rent.stop`,
`adm.acc.list`, `adm.acc.act`, `adm.acc.add`, `adm.groups.list`, `adm.groups.get`,
`adm.groups.upload`, `adm.joinall`, `adm.limit.run`, `adm.user.get`, `adm.user.saldo`,
`adm.user.ban`, `adm.settings.get`, `adm.settings.set`, `adm.cmds`, `adm.gw.test`, `adm.overview`.

`adm.login` body: `{ "pass": "<kata sandi admin>" }` -> `{ ok: true, token, exp }`.
Dibatasi 5 percobaan / 5 menit per IP.

### 2.3 Webhook pembayaran (dipanggil KiPay, bukan Mini App)

| Path | Provider |
|---|---|
| `POST /api/webhook-kipay` | **KiPay** (utama) |
| `POST /api/webhook-pg` | PG custom (cadangan) |

KiPay: verifikasi `X-Webhook-Signature` = `HMAC-SHA256("{timestamp}.{deliveryId}.{rawBody}", webhook_secret)`.
Bot balas `200` lalu membaca ulang status transaksi lewat API KiPay sebelum memenuhi order.

### 2.4 Diagnosa

`GET /health` -> `{ "ok": true, "gateway": "KiPay" }`

---

## 3. Cara tes sambungan (tanpa Mini App)

Dari komputer mana pun yang bisa menjangkau bot:

```bash
# 1. bot hidup?
curl -s https://<api-bot>/health

# 2. proxy secret benar? (tanpa secret -> harus 403)
curl -s -X POST https://<api-bot>/api/app/me \
  -H "Content-Type: application/json" -d '{}'
#    -> {"ok":false,"error":"Akses langsung ditolak."}

curl -s -X POST https://<api-bot>/api/app/me \
  -H "Content-Type: application/json" \
  -H "X-Proxy-Secret: <secret>" -d '{}'
#    -> {"ok":false,"error":"Buka halaman ini lewat bot Telegram."}   (401, normal: initData tidak ada)
```

Kalau langkah 2 mengembalikan `404` / `Cannot POST`, berarti port/path salah atau bot belum jalan.

Dari sisi Cloudflare:

```bash
curl -s https://<pages>.dev/api/app/health
# -> {"ok":true,"bot":200}
```

---

## 4. Urutan deploy yang disarankan

1. **Bot dulu** (Pterodactyl): isi config, start, pastikan `/health` terjangkau lewat HTTPS.
2. Isi `webapp_proxy_secret` + `webapp_admin_pass` + `webapp_admin_path` di bot, restart.
3. **Mini App** (Cloudflare): set `BOT_API_ORIGIN`, `PROXY_SECRET`, `ADMIN_PATH`, deploy.
4. Tes `/api/app/health` di domain Pages.
5. Isi `webapp_url` di bot, restart -> tombol **Buka Mini App** muncul.
6. (Opsional) named Mini App BotFather + `webapp_short_name` supaya URL tidak terlihat.
7. Set webhook KiPay ke `https://<api-bot>/api/webhook-kipay`.

---

## 5. Kalau salah satu pindah host

Karena hanya terhubung lewat HTTP, pindah hosting tidak mengubah kode:

- **Bot pindah** (mis. ganti domain tunnel): cukup ubah `BOT_API_ORIGIN` di Cloudflare lalu deploy ulang.
- **Mini App pindah** (mis. ganti project Pages): cukup ubah `sewa.webapp_url` (+ `webapp_short_name`) di bot, restart.

Tidak perlu menyalin file apa pun antar paket.
