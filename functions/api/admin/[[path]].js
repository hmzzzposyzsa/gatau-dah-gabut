// Cloudflare Pages Function: meneruskan /api/admin/* ke API bot (KONSOL ADMIN di luar Telegram).
// Halaman /admin memanggil endpoint ini dengan header X-Admin-Token (hasil adm.login).
// Tidak ada API key, tidak ada alamat server bot yang dikirim ke browser.
import { out, forward, passThrough, readJson } from "../_lib/proxy.js";

const ALLOWED = new Set([
  "adm.login", "adm.dash", "adm.dep.list", "adm.dep.act", "adm.rent.list", "adm.rent.stop",
  "adm.acc.list", "adm.acc.act", "adm.acc.add", "adm.groups.list", "adm.groups.get", "adm.groups.upload",
  "adm.joinall", "adm.limit.run", "adm.user.get", "adm.user.saldo", "adm.user.ban",
  "adm.settings.get", "adm.settings.set", "adm.cmds", "adm.gw.test", "adm.overview",
]);

export async function onRequest({ request, env, params }) {
  const action = Array.isArray(params.path) ? params.path.join("/") : String(params.path || "");
  if (request.method !== "POST") return out(405, { ok: false, error: "Metode tidak diizinkan" });
  if (!ALLOWED.has(action)) return out(404, { ok: false, error: "Aksi tidak dikenal" });

  const { text, err } = await readJson(request, action === "adm.groups.upload" ? 300 * 1024 : 64 * 1024);
  if (err) return err;

  const adminToken = request.headers.get("X-Admin-Token") || "";
  if (action !== "adm.login" && (!adminToken || adminToken.length > 512)) {
    return out(401, { ok: false, error: "Sesi admin tidak valid atau kedaluwarsa. Silakan masuk lagi." });
  }
  const r = await forward(env, `/api/admin/${action}`, { adminToken, body: text });
  return passThrough(r);
}
