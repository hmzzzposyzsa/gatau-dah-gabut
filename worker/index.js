// ============================================================================
//  ENTRY POINT WORKER — untuk mode "Workers with static assets".
//
//  Pakai file ini HANYA kalau project Cloudflare kamu bertipe **Worker**
//  (bukan Pages). Isinya sama persis dengan Pages Functions di folder
//  functions/, hanya digabung jadi satu modul + ditambah penyajian aset statis.
//
//  Mode PAGES  -> folder functions/ yang dipakai (file ini diabaikan)
//  Mode WORKER -> file ini yang dipakai (folder functions/ diabaikan)
//
//  Deploy mode Worker:
//     npx wrangler deploy --config wrangler.worker.toml
//
//  Environment (Settings > Variables and Secrets):
//     BOT_API_ORIGIN  (wajib)  alamat HTTPS bot, mis. https://api.domainanda.com
//     PROXY_SECRET    (wajib)  = config.json > sewa > webapp_proxy_secret
//     ADMIN_PATH      (opsional) path rahasia konsol admin, mis. kelola-9f3a2c
//
//  Alamat server bot TIDAK pernah dikirim ke browser: semua permintaan lewat
//  origin yang sama, lalu Worker ini yang meneruskan ke BOT_API_ORIGIN.
// ============================================================================

const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Referrer-Policy": "no-referrer",
};
const out = (status, obj) => new Response(JSON.stringify(obj), { status, headers: HEADERS });

const MAX_BODY = 64 * 1024;
const MAX_BODY_UPLOAD = 300 * 1024;

const APP_ACTIONS = new Set([
  "me", "dep.create", "dep.get", "dep.status", "dep.cancel", "rent.buy", "txt.set", "txt.del",
  "bc.start", "bc.stop", "hist", "ubot.stop", "launch", "foto.info", "foto.del", "role.list", "role.buy", "pay.send", "pay.info",
]);
const ADMIN_ACTIONS = new Set([
  "adm.login", "adm.dash", "adm.dep.list", "adm.dep.act", "adm.rent.list", "adm.rent.stop",
  "adm.acc.list", "adm.acc.act", "adm.acc.add", "adm.groups.list", "adm.groups.get", "adm.groups.upload",
  "adm.joinall", "adm.limit.run", "adm.user.get", "adm.user.saldo", "adm.user.ban",
  "adm.settings.get", "adm.settings.set", "adm.cmds", "adm.gw.test", "adm.overview",
]);

function originOf(env) {
  const o = String((env && env.BOT_API_ORIGIN) || "").trim().replace(/\/+$/, "");
  return /^https?:\/\/[^\s/]+/i.test(o) ? o : "";
}

// Teruskan ke API bot. method "GET" untuk /health (bot hanya menerima GET di situ).
async function forward(env, path, { initData, adminToken, body, timeout = 22000, method = "POST" } = {}) {
  const origin = originOf(env);
  if (!origin) return { status: 500, text: JSON.stringify({ ok: false, error: "BOT_API_ORIGIN belum diatur di Cloudflare." }) };
  const headers = {};
  if (initData) headers["X-Telegram-Init-Data"] = initData;
  if (adminToken) headers["X-Admin-Token"] = adminToken;
  if (env.PROXY_SECRET) headers["X-Proxy-Secret"] = String(env.PROXY_SECRET);
  const isGet = String(method).toUpperCase() === "GET";
  if (!isGet) headers["Content-Type"] = "application/json";
  try {
    const res = await fetch(origin + path, {
      method: isGet ? "GET" : "POST",
      headers,
      body: isGet ? undefined : (body == null ? "{}" : body),
      signal: AbortSignal.timeout(timeout),
    });
    return { status: res.status, text: await res.text() };
  } catch (e) {
    return { status: 502, text: JSON.stringify({ ok: false, error: "Server bot tidak bisa dihubungi. Coba lagi sebentar lagi." }) };
  }
}

function passThrough(r) {
  try { JSON.parse(r.text); } catch (_) { return out(502, { ok: false, error: "Respons tidak valid dari server bot." }); }
  return new Response(r.text, { status: r.status, headers: HEADERS });
}

async function readBody(request, max) {
  const len = Number(request.headers.get("Content-Length") || 0);
  if (len > max) return { err: out(413, { ok: false, error: "Permintaan terlalu besar." }) };
  const text = await request.text();
  if (text.length > max) return { err: out(413, { ok: false, error: "Permintaan terlalu besar." }) };
  return { text: text || "{}" };
}

// ---------------------------------------------------------------- /api/app/*
async function handleApp(request, env, action) {
  if (request.method !== "POST") return out(405, { ok: false, error: "Metode tidak diizinkan" });
  if (!APP_ACTIONS.has(action)) return out(404, { ok: false, error: "Aksi tidak dikenal" });
  const initData = request.headers.get("X-Telegram-Init-Data") || "";
  if (!initData || initData.length > 4096) return out(401, { ok: false, error: "Buka halaman ini lewat bot Telegram." });
  const { text, err } = await readBody(request, MAX_BODY);
  if (err) return err;
  return passThrough(await forward(env, `/api/app/${action}`, { initData, body: text }));
}

// ---------------------------------------------------------------- /api/admin/*
async function handleAdmin(request, env, action) {
  if (request.method !== "POST") return out(405, { ok: false, error: "Metode tidak diizinkan" });
  if (!ADMIN_ACTIONS.has(action)) return out(404, { ok: false, error: "Aksi tidak dikenal" });
  const { text, err } = await readBody(request, action === "adm.groups.upload" ? MAX_BODY_UPLOAD : MAX_BODY);
  if (err) return err;
  const adminToken = request.headers.get("X-Admin-Token") || "";
  if (action !== "adm.login" && (!adminToken || adminToken.length > 512)) {
    return out(401, { ok: false, error: "Sesi admin tidak valid atau kedaluwarsa. Silakan masuk lagi." });
  }
  return passThrough(await forward(env, `/api/admin/${action}`, { adminToken, body: text }));
}

// ---------------------------------------------------------------- halaman konsol admin
function serveAdminPage(request, env, url) {
  // disajikan dari /admin/index.html; header CSP/noindex diatur oleh public/_headers
  return env.ASSETS.fetch(new Request(new URL("/admin/index.html", url.origin), { method: "GET" }));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // ---- diagnosa: laporkan APA YANG TERJADI, jangan sembunyikan penyebabnya
    if (path === "/api/app/health") {
      if (request.method !== "GET") return out(405, { ok: false, error: "Metode tidak diizinkan" });
      const origin = originOf(env);
      if (!origin) return out(500, { ok: false, error: "BOT_API_ORIGIN belum diatur di Worker ini.", fix: "Settings > Variables and Secrets > tambah BOT_API_ORIGIN = https://domain-api-bot-anda" });
      const r = await forward(env, "/health", { method: "GET", timeout: 9000 });
      let body = null;
      try { body = JSON.parse(r.text); } catch (_) {}
      const botOk = r.status === 200 && body && body.ok === true;
      if (botOk) return out(200, { ok: true, bot: 200, gateway: body.gateway || "-", origin });

      // gagal: tampilkan status + cuplikan jawaban bot supaya bisa didiagnosa
      const snippet = String(r.text || "").slice(0, 200);
      let hint = "Bot menjawab tetapi bukan JSON health yang diharapkan.";
      if (r.status === 502) hint = "Bot tidak bisa dihubungi dari Cloudflare. Cek tunnel/reverse proxy + pastikan bot hidup.";
      else if (r.status === 404) hint = "Domain benar tetapi path /health tidak ada. Pastikan yang diarahkan ke port webhook bot (3006), bukan ke aplikasi lain.";
      else if (r.status === 405) hint = "Bot menerima permintaan tetapi metodenya salah (versi bot lama). Update paket bot lalu restart.";
      else if (r.status >= 500) hint = "Bot error saat menangani /health. Cek log console bot di Pterodactyl.";
      return out(502, { ok: false, bot: r.status, origin, hint, answer: snippet });
    }

    // ---- API
    if (path.startsWith("/api/app/")) return handleApp(request, env, path.slice("/api/app/".length));
    if (path.startsWith("/api/admin/")) return handleAdmin(request, env, path.slice("/api/admin/".length));
    if (path.startsWith("/api/")) return out(404, { ok: false, error: "Aksi tidak dikenal" });

    // ---- konsol admin: /admin (bawaan) dan /p/<path-rahasia>
    if (path === "/admin" || path === "/admin/" || path === "/admin/index.html") return serveAdminPage(request, env, url);
    const secret = path.match(/^\/p\/(.+?)\/?$/);
    if (secret) {
      const want = String((env && env.ADMIN_PATH) || "").trim().replace(/^\/+|\/+$/g, "");
      if (want && decodeURIComponent(secret[1]) === want) return serveAdminPage(request, env, url);
      return new Response("Not Found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
    }

    // ---- aset statis (public/)
    return env.ASSETS.fetch(request);
  },
};
