// Cloudflare Pages Function: menyajikan Konsol Admin di PATH RAHASIA (di luar /admin).
//
// Tujuan: alamat konsol admin tidak mudah ditebak orang lain. Set di Cloudflare Pages:
//   ADMIN_PATH = teks rahasia, mis. "kelola-9f3a2c"
// Lalu buka: https://<situs>.pages.dev/p/kelola-9f3a2c
//
// Halaman yang disajikan adalah /admin/index.html yang sama (asetnya /admin/admin.css & /admin/admin.js).
// Path selain yang cocok dijawab 404 supaya tidak memberi petunjuk apa pun.
// Catatan: keamanan sebenarnya tetap pada kata sandi admin (webapp_admin_pass di server bot).

export async function onRequest({ request, env, params, next }) {
  const seg = Array.isArray(params.path) ? params.path.join("/") : String(params.path || "");
  const want = String((env && env.ADMIN_PATH) || "").trim().replace(/^\/+|\/+$/g, "");
  const notFound = new Response("Not Found", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
  if (!want) return notFound; // ADMIN_PATH belum diatur -> path rahasia tidak aktif
  if (seg !== want) return notFound;

  const url = new URL(request.url);
  const asset = await fetch(new URL("/admin/index.html", url.origin), { headers: { "Cache-Control": "no-store" } });
  if (!asset.ok) return notFound;
  return new Response(asset.body, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet, noimageindex",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  });
}
