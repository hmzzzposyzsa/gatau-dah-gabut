// Cloudflare Pages Function: meneruskan /api/app/* ke API bot (Mini App Telegram).
// Browser memanggil same-origin (/api/app/...), jadi tidak perlu CORS dan alamat server bot tidak terlihat pengguna.
//
// Environment (Cloudflare Pages > Settings > Variables and Secrets):
//   BOT_API_ORIGIN  (wajib)    alamat dasar API bot, mis. https://api.domainanda.com   (tanpa garis miring di akhir)
//   PROXY_SECRET    (wajib)    harus SAMA dengan config.json bot > sewa > webapp_proxy_secret
//
// Diagnosa: buka https://<situs-anda>/api/app/health  -> {"ok":true,...} bila bot terjangkau dari Cloudflare.
import { out, forward, passThrough, readJson } from "../_lib/proxy.js";

const ALLOWED = new Set([
  "me", "dep.create", "dep.get", "dep.status", "dep.cancel", "rent.buy", "txt.set", "txt.del",
  "bc.start", "bc.stop", "hist", "ubot.stop", "launch", "foto.info", "foto.del", "role.list", "role.buy", "pay.send", "pay.info",
]);

export async function onRequest({ request, env, params }) {
  const action = Array.isArray(params.path) ? params.path.join("/") : String(params.path || "");

  if (action === "health" && request.method === "GET") {
    // bot melayani GET /health (bukan POST) -> teruskan sebagai GET
    const r = await forward(env, "/health", { method: "GET", timeout: 9000 });
    let ok = false;
    try { ok = JSON.parse(r.text).ok === true; } catch (_) {}
    return out(r.status === 200 && ok ? 200 : 502, { ok: r.status === 200 && ok, bot: r.status });
  }

  if (request.method !== "POST") return out(405, { ok: false, error: "Metode tidak diizinkan" });
  if (!ALLOWED.has(action)) return out(404, { ok: false, error: "Aksi tidak dikenal" });

  const initData = request.headers.get("X-Telegram-Init-Data") || "";
  if (!initData || initData.length > 4096) return out(401, { ok: false, error: "Buka halaman ini lewat bot Telegram." });

  const { text, err } = await readJson(request, 64 * 1024);
  if (err) return err;

  const r = await forward(env, `/api/app/${action}`, { initData, body: text });
  return passThrough(r);
}
