// Helper bersama untuk Pages Functions: meneruskan permintaan ke API bot.
// Alamat server bot HANYA ada di environment Cloudflare (BOT_API_ORIGIN) dan TIDAK pernah dikirim ke browser.
const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "geolocation=(), microphone=(), camera=()",
};

export const out = (status, obj) => new Response(JSON.stringify(obj), { status, headers: HEADERS });

export function originOf(env) {
  const o = String((env && env.BOT_API_ORIGIN) || "").trim().replace(/\/+$/, "");
  return /^https?:\/\/[^\s/]+/i.test(o) ? o : "";
}

// meneruskan permintaan ke bot; mengembalikan { status, text }
// method: "POST" (bawaan) untuk API, "GET" untuk /health (bot hanya menerima GET di situ).
export async function forward(env, path, { initData, adminToken, body, timeout = 22000, method = "POST" } = {}) {
  const origin = originOf(env);
  if (!origin) return { status: 500, text: JSON.stringify({ ok: false, error: "BOT_API_ORIGIN belum diatur di Cloudflare Pages." }) };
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
    const text = await res.text();
    return { status: res.status, text };
  } catch (e) {
    return { status: 502, text: JSON.stringify({ ok: false, error: "Server bot tidak bisa dihubungi. Coba lagi sebentar lagi." }) };
  }
}

export function passThrough(r) {
  try { JSON.parse(r.text); } catch (_) { return out(502, { ok: false, error: "Respons tidak valid dari server bot." }); }
  return new Response(r.text, { status: r.status, headers: HEADERS });
}

export async function readJson(request, max = 64 * 1024) {
  const len = Number(request.headers.get("Content-Length") || 0);
  if (len > max) return { err: out(413, { ok: false, error: "Permintaan terlalu besar." }) };
  const text = await request.text();
  if (text.length > max) return { err: out(413, { ok: false, error: "Permintaan terlalu besar." }) };
  return { text: text || "{}" };
}
