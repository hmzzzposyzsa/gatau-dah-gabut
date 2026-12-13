# MINIAPP_CLOUDFLARE — paket website Mini App + Konsol Admin

Paket ini **berdiri sendiri**. Bot UBOT ada di paket terpisah `UBOT_PTERODACTYL`
(dijalankan di panel Pterodactyl). Keduanya hanya terhubung lewat HTTP.

```
public/                     halaman Mini App (Telegram) + /admin (konsol admin)
  index.html  app.js  app.css
  admin/      index.html  admin.js  admin.css
  _headers    _routes.json
functions/
  api/app/[[path]].js       proxy /api/app/*   -> API bot (Mini App, pakai initData)
  api/admin/[[path]].js     proxy /api/admin/* -> API bot (konsol admin, pakai token)
  api/_lib/proxy.js         helper bersama
  p/[[path]].js             sajikan konsol admin di PATH RAHASIA (ADMIN_PATH)
worker/index.js             entry point WORKER (gabungan semua API + aset)
wrangler.toml               config WORKER (default, dipakai `npx wrangler deploy`)
wrangler.pages.toml         config PAGES (alternatif)
package.json                skrip deploy (wrangler)
DEPLOY.md                   panduan deploy lengkap
KONTRAK_API.md              titik sambung dengan paket bot
```

## Dua mode deploy (pilih satu)

| | **Workers** (default) | **Pages** |
|---|---|---|
| Config | `wrangler.toml` | `wrangler.pages.toml` |
| Kode server | `worker/index.js` | `functions/` |
| Deploy command | `npx wrangler deploy` | kosongkan |
| Output directory | — | `public` |

Keduanya sudah diuji dan memberi hasil sama (`/`, `/admin`, `/p/<rahasia>`, `/api/app/*`, `/api/admin/*`).

## Deploy cepat (Workers)

```bash
npx wrangler login
npx wrangler deploy          # memakai wrangler.toml (main = worker/index.js)
```

Environment yang wajib diisi di Cloudflare Pages (Settings > Variables and Secrets):

| Nama | Tipe | Isi |
|---|---|---|
| `BOT_API_ORIGIN` | Plaintext | `https://api.domainanda.com` (alamat HTTPS bot) |
| `PROXY_SECRET` | Secret | sama dengan `sewa.webapp_proxy_secret` di bot |
| `ADMIN_PATH` | Plaintext | path rahasia konsol admin, sama dengan `sewa.webapp_admin_path` |

Setelah itu: `https://<situs>.pages.dev/api/app/health` harus `{"ok":true,"bot":200}`.

Panduan langkah demi langkah: **`DEPLOY.md`**. Titik sambung dengan bot: **`KONTRAK_API.md`**.

## Yang TIDAK ada di paket ini (sengaja)

`config.json`, `bot_token`, `api_id`/`api_hash`, `kipay.api_key`, `kipay.webhook_secret`,
folder `data/`, dan semua file `.js` milik bot. Semua itu tetap di server Pterodactyl.
