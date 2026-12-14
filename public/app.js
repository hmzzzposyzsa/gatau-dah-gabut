(function () {
  "use strict";

  // ==========================================================================
  //  UBOT Mini App — tampilan gaya aplikasi PPOB (OVO / DANA / GoPay)
  //  Login OTOMATIS dari akun Telegram yang membuka (initData), tanpa sandi.
  // ==========================================================================
  var tg = (window.Telegram && window.Telegram.WebApp) || null;
  var root = document.getElementById("app");
  var toastEl = document.getElementById("toast");
  var sheetWrap = document.getElementById("sheet");
  var sheetBody = document.getElementById("sheet-body");

  var S = {
    me: null, tab: "home", drafts: ["", "", ""], dirty: [false, false, false],
    amount: "", dep: null, hist: null, skew: 0, depTimer: null, paket: null, roles: null,
  };

  // ------------------------------------------------------------ ikon garis
  var I = {
    home: '<svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.5 20v-5.5h5V20"/></svg>',
    teks: '<svg viewBox="0 0 24 24"><path d="M4 20h4L18 10a2.5 2.5 0 0 0-3.5-3.5L4.5 16.5 4 20z"/><path d="M13.5 7.5 16.5 10.5"/></svg>',
    sewa: '<svg viewBox="0 0 24 24"><path d="M4 6h2l2.2 10.2A2 2 0 0 0 10.2 18h7.3a2 2 0 0 0 2-1.6L21 9H7"/><circle cx="10.5" cy="20.5" r="1.2"/><circle cx="18" cy="20.5" r="1.2"/></svg>',
    saldo: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10.5h18"/><circle cx="16.5" cy="15" r="1.2"/></svg>',
    role: '<svg viewBox="0 0 24 24"><path d="M12 3l2.4 5.2 5.6.7-4.1 3.9 1.1 5.6L12 15.8 7 18.4l1.1-5.6L4 8.9l5.6-.7z"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4l12 8-12 8z"/></svg>',
    stop: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
    img: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-6 6"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M4 12.5 9 17.5 20 6.5"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    scan: '<svg viewBox="0 0 24 24"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M3 12h18"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    more: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M21 3 10.5 13.5"/><path d="M21 3l-6.5 18-4-8.5L2 8.5z"/></svg>',
    pay: '<svg viewBox="0 0 24 24"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h13A2.5 2.5 0 0 1 21 8.5v7A2.5 2.5 0 0 1 18.5 18h-13A2.5 2.5 0 0 1 3 15.5z"/><path d="M3 10.5h18"/><path d="M7 14.5h3.5"/></svg>',
    "plus-circle": '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
    doc: '<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 16h6"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    wallet: '<svg viewBox="0 0 24 24"><path d="M3 8a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 10h18"/><circle cx="16" cy="14" r="1.3"/></svg>',
    renew: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/></svg>',
    hist: '<svg viewBox="0 0 24 24"><path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="9"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c0-3.5 3-6 7-6s7 2.5 7 6"/></svg>',
    gift: '<svg viewBox="0 0 24 24"><path d="M20 12v9H4v-9M2 7h20v5H2zM12 7v14"/><path d="M12 7S10.5 3 8 3a2.5 2.5 0 0 0 0 5h4zM12 7s1.5-4 4-4a2.5 2.5 0 0 1 0 5h-4z"/></svg>',
  };

  // ------------------------------------------------------------ util
  function rp(n) { var v = Math.round(Number(n) || 0); return (v < 0 ? "-" : "") + "Rp " + Math.abs(v).toLocaleString("id-ID"); }
  function num(n) { return (Math.round(Number(n) || 0)).toLocaleString("id-ID"); }
  function nowMs() { return Date.now() + S.skew; }
  function fmt(ts) {
    if (!ts) return "-";
    try { return new Date(ts).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { return "-"; }
  }
  function dur(ms) {
    if (ms <= 0) return "berakhir";
    var d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
    if (d) return d + " hari " + h + " jam";
    if (h) return h + " jam " + m + " mnt";
    return m + " menit";
  }
  // Semua teks dari server lewat textContent (aman XSS). innerHTML hanya untuk ikon internal.
  function h(tag, attrs) {
    var el = document.createElement(tag), a = attrs || {};
    Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (v === false || v == null) return;
      if (k === "class") el.className = v;
      else if (k === "value") el.value = v;
      else if (k === "html") el.innerHTML = v;
      else if (k.indexOf("on") === 0) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, kid) {
    if (kid == null || kid === false) return;
    if (Array.isArray(kid)) { kid.forEach(function (k) { add(el, k); }); return; }
    el.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function mount() { clear(root); for (var i = 0; i < arguments.length; i++) add(root, arguments[i]); }
  function icon(name, cls) { var s = h("span", { class: cls || "" }); s.innerHTML = I[name] || ""; return s; }

  var toastTimer = null;
  function toast(msg, kind) {
    toastEl.textContent = String(msg || "");
    toastEl.className = "show " + (kind || "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.className = ""; }, 3000);
  }
  function haptic(t) { try { tg.HapticFeedback.notificationOccurred(t || "success"); } catch (e) {} }
  function tap() { try { tg.HapticFeedback.impactOccurred("light"); } catch (e) {} }
  function confirmBox(msg) {
    return new Promise(function (res) {
      if (tg && typeof tg.showConfirm === "function") { try { tg.showConfirm(msg, res); return; } catch (e) {} }
      res(window.confirm(msg));
    });
  }
  function typing() { var a = document.activeElement; return !!(a && /^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName)); }

  // ------------------------------------------------------------ API (same-origin)
  function api(action, body) {
    var initData = tg && tg.initData ? tg.initData : "";
    return fetch("/api/app/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Telegram-Init-Data": initData },
      body: JSON.stringify(body || {}), cache: "no-store", credentials: "omit",
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) {
        if (!res.ok || !j.ok) { var e = new Error(j.error || "Terjadi kesalahan (" + res.status + ")"); e.status = res.status; throw e; }
        return j;
      });
    });
  }
  function act(btn, fn) {
    if (btn && btn.disabled) return;
    if (btn) btn.disabled = true;
    tap();
    Promise.resolve().then(fn)
      .catch(function (e) { haptic("error"); toast(e.message, "bad"); })
      .then(function () { if (btn) btn.disabled = false; });
  }

  // ------------------------------------------------------------ data
  function load(silent) {
    return api("me").then(function (j) {
      S.me = j;
      S.skew = (j.now || Date.now()) - Date.now();
      var r = j.rental;
      for (var i = 0; i < 3; i++) if (!S.dirty[i]) S.drafts[i] = (r && r.texts && r.texts[i]) || "";
      if (j.pending && !S.dep) {
        return api("dep.get", { orderId: j.pending.orderId })
          .then(function (d) { S.dep = d.deposit; watchDeposit(); }).catch(function () {});
      }
    }).then(function () {
      if (!(silent && typing())) render();
    }).catch(function (e) {
      if (e.status === 401) fatal("Buka lewat Telegram", "Mini App hanya bisa dibuka dari tombol di dalam bot.", false);
      else if (!silent && !S.me) fatal("Gagal memuat", (e.message || "Server tidak merespons.") + " Periksa koneksi lalu coba lagi.", true);
      else if (!silent) toast(e.message, "bad");
    });
  }
  function fatal(title, msg, canRetry) {
    var box = h("div", { class: "fatal" },
      h("div", { class: "ic" }, "🔒"),
      h("h2", null, title),
      h("p", { class: "muted" }, msg));
    if (canRetry) {
      var b = h("button", { class: "btn", type: "button" }, "Coba Muat Ulang");
      b.addEventListener("click", function () { b.disabled = true; b.textContent = "Memuat…"; load(); });
      box.appendChild(h("div", { class: "btns", style: "max-width:260px;margin:20px auto 0" }, b));
    }
    mount(box);
    var n = document.querySelector(".nav"); if (n) n.remove();
  }
  function brand() { return (S.me && S.me.cfg && S.me.cfg.brand) || "UBOT"; }

  // ------------------------------------------------------------ komponen
  // kepala halaman: avatar, nama, chip gateway (tanpa gradient)
  // ============================================================ HERO (pola LinkAja)
  // header berwarna + kartu sapaan + dua kartu putih (saldo & role)
  function hero() {
    var m = S.me, u = m.user || {};
    var wrap = h("div", { class: "hero" });

    var top = h("div", { class: "hero-top" },
      h("div", { class: "hero-logo" },
        h("div", { class: "dot" }, String(brand()).charAt(0).toUpperCase() || "U"),
        h("span", null, brand())),
      h("div", { class: "spacer" }));
    var bQr = h("button", { class: "hero-btn", type: "button", "aria-label": "Isi saldo" });
    bQr.innerHTML = I.wallet;
    bQr.addEventListener("click", function () { tap(); go("saldo"); });
    var bInfo = h("button", { class: "hero-btn", type: "button", "aria-label": "Bantuan" });
    bInfo.innerHTML = I.shield;
    bInfo.addEventListener("click", function () { tap(); go("bantuan"); });
    top.appendChild(bQr); top.appendChild(bInfo);
    wrap.appendChild(top);

    var greet = h("div", { class: "greet" },
      h("div", { class: "hi" }, "Hai,"),
      h("div", { class: "nm" }, u.name || "Pengguna"));

    // dua kartu putih: Saldo Kamu + Role (persis pola LinkAja)
    var saldoCard = h("div", { class: "wcard" },
      h("div", { class: "txt" },
        h("div", { class: "lb" }, "Saldo Kamu"),
        h("div", { class: "vl" }, rp(m.saldo))));
    var plus = h("button", { class: "plus", type: "button", "aria-label": "Top up" });
    plus.innerHTML = I.plus;
    plus.addEventListener("click", function () { tap(); go("saldo"); });
    saldoCard.appendChild(plus);

    var roleAktif = m.role || null;
    var roleCard = h("div", { class: "wcard" },
      h("div", { class: "txt" },
        h("div", { class: "lb" }, "Role Ubot"),
        h("div", { class: "vl sm" }, roleAktif ? String(roleAktif).toUpperCase() : "Belum aktif")));
    var rp2 = h("button", { class: "plus", type: "button", "aria-label": "Beli role" });
    rp2.innerHTML = I.arrow;
    rp2.addEventListener("click", function () { tap(); go("role"); });
    roleCard.appendChild(rp2);

    greet.appendChild(h("div", { class: "wallet" }, saldoCard, roleCard));
    wrap.appendChild(greet);
    return wrap;
  }

  // ============================================================ AKSI CEPAT (kartu menumpuk)
  function acts() {
    var items = [
      ["plus-circle", "Isi Saldo", function () { go("saldo"); }],
      ["send", "Kirim", function () { go("pay"); }],
      ["teks", "Teks Promo", function () { go("teks"); }],
      ["more", "Semua", function () { go("bantuan"); }],
    ];
    return h("div", { class: "acts-card" }, items.map(function (it) {
      var b = h("button", { type: "button" },
        (function () { var d = h("div", { class: "ic" }); d.innerHTML = I[it[0]] || I.info; return d; })(),
        h("div", { class: "lb" }, it[1]));
      b.addEventListener("click", function () { tap(); it[2](); });
      return b;
    }));
  }

  // ============================================================ GRID LAYANAN (4x2 polos)
  function gridLayanan() {
    // "Kelola Teks" & "Foto Promo" hanya tampil bila pengguna punya sewa aktif
    var langganan = !!(S.me && S.me.rental);
    var items = langganan ? [
      ["teks", "Kelola Teks", "teks"], ["renew", "Perpanjang", "sewa"], ["send", "Kirim Saldo", "pay"],
      ["hist", "Riwayat", "saldo"], ["gift", "Event", "event"], ["doc", "Aturan", "aturan"],
      ["chart", "Statistik", "home"], ["img", "Foto Promo", "teks"],
    ] : [
      ["sewa", "Sewa Sekarang", "sewa"], ["role", "Beli Role", "role"], ["wallet", "Isi Saldo", "saldo"],
      ["send", "Kirim Saldo", "pay"], ["hist", "Riwayat", "saldo"], ["gift", "Event", "event"],
      ["doc", "Aturan", "aturan"], ["info", "Bantuan", "bantuan"],
    ];
    return h("div", { class: "grid4" }, items.map(function (it) {
      var b = h("button", { type: "button" },
        (function () { var d = h("div", { class: "ic" }); d.innerHTML = I[it[0]] || I.info; return d; })(),
        h("div", { class: "lb" }, it[1]));
      b.addEventListener("click", function () { tap(); go(it[2]); });
      return b;
    }));
  }

  // ============================================================ BANNER CAROUSEL (bisa >1)
  function carousel() {
    var list = (S.me.cfg && S.me.cfg.banner) || null;
    var slides = [];

    if (Array.isArray(list) && list.length) {
      // banner dari admin (bisa banyak)
      list.forEach(function (b) {
        var el = b.gambar
          ? h("button", { class: "slide", type: "button" },
              h("img", { src: b.gambar, alt: b.judul || "Banner", loading: "lazy" }),
              h("div", { class: "ov" },
                b.label ? h("div", { class: "kick" }, b.label) : null,
                b.judul ? h("h3", null, b.judul) : null,
                b.teks ? h("p", null, b.teks) : null))
          : h("button", { class: "slide", type: "button", style: "background:var(--brand)" },
              h("div", { class: "ov" },
                b.label ? h("div", { class: "kick" }, b.label) : null,
                b.judul ? h("h3", null, b.judul) : null,
                b.teks ? h("p", null, b.teks) : null));
        if (b.url) el.addEventListener("click", function () { try { tg.openLink(b.url); } catch (e) { window.open(b.url, "_blank"); } });
        slides.push(el);
      });
    } else {
      // banner otomatis (menyesuaikan keadaan pengguna)
      var r = S.me.rental;
      var a;
      if (!r) a = { kick: "Jasa Sebar Telegram", h3: "Promosi otomatis ke ratusan grup", p: "Isi teks sekali, sistem yang menyebar.", to: "sewa" };
      else if (!r.running) a = { kick: "Berhenti", h3: "Siaran Anda sedang berhenti", p: "Teks tetap tersimpan. Lanjutkan kapan saja.", to: "home" };
      else {
        var sisa = r.end - nowMs();
        var kosong = 0;
        (r.texts || []).forEach(function (t) { if (!t || !String(t).trim()) kosong++; });
        if (sisa < 2 * 86400000) a = { kick: "Segera berakhir", h3: "Masa aktif tinggal " + dur(sisa), p: "Perpanjang supaya siaran tidak terputus.", to: "sewa" };
        else if (kosong > 0) a = { kick: "Saran", h3: kosong + " slot teks masih kosong", p: "Isi lebih dari satu teks agar tidak berulang.", to: "teks" };
        else a = { kick: "Semua siap", h3: "Siaran berjalan normal", p: "Pantau hasil di tab Sewa.", to: "sewa" };
      }
      var sl = h("button", { class: "slide", type: "button" },
        h("div", { class: "ov" }, h("div", { class: "kick" }, a.kick), h("h3", null, a.h3), h("p", null, a.p)));
      sl.addEventListener("click", function () { tap(); go(a.to); });
      slides.push(sl);
    }

    var track = h("div", { class: "carousel" });
    slides.forEach(function (x) { track.appendChild(x); });
    var dots = h("div", { class: "dots" });
    slides.forEach(function (_, i) { dots.appendChild(h("i", { class: i === 0 ? "on" : "" })); });

    // indikator mengikuti posisi geser
    track.addEventListener("scroll", function () {
      var w = track.clientWidth || 1;
      var idx = Math.round(track.scrollLeft / w);
      var kids = dots.children;
      for (var i = 0; i < kids.length; i++) kids[i].className = i === idx ? "on" : "";
    }, { passive: true });

    var wrap = h("div");
    wrap.appendChild(track);
    if (slides.length > 1) wrap.appendChild(dots);
    return wrap;
  }

  function trustRow() {
    return h("p", { class: "tiny", style: "margin:14px 0 0;text-align:center" },
      "Pembayaran aman via " + (S.me.cfg.gateway || "QRIS") + " · saldo masuk otomatis");
  }

  function kv(k, v) { return h("div", { class: "kv" }, h("span", null, k), h("span", null, v)); }
  function cd(end) { var s = h("b", null, dur(end - nowMs())); s.dataset.end = end; s.className = "cd"; return s; }
  function badge(t, kind) { return h("span", { class: "badge " + (kind || "") }, t); }
  function card(title, iconName, tag) {
    var c = h("div", { class: "card" });
    if (title) c.appendChild(h("h3", null, iconName ? icon(iconName) : null, title, tag ? h("span", { class: "tag" }, tag) : null));
    for (var i = 3; i < arguments.length; i++) add(c, arguments[i]);
    return c;
  }

  // ------------------------------------------------------------ tab: BERANDA
  function viewHome() {
    var m = S.me, r = m.rental, out = [];
    // susunan LinkAja: hero berwarna -> panel putih (aksi cepat -> grid -> banner)
    var panel = h("div", { class: "body-panel" });
    panel.appendChild(acts());
    panel.appendChild(h("div", { class: "sec-h" }, h("span", null, "Layanan")));
    panel.appendChild(gridLayanan());
    panel.appendChild(h("div", { class: "sec-h" }, h("span", null, "Promo & Info")));
    panel.appendChild(carousel());
    panel.appendChild(trustRow());
    out.push(hero(), panel);

    if (!r) {
      out.push(card("Belum ada sewa", "info",
        h("p", { class: "muted" }, "Sewa satu akun sebar untuk promosi otomatis ke ratusan grup Telegram. Isi teks sekali, promosi berjalan sendiri."),
        kv("Akun tersedia", m.stok > 0 ? num(m.stok) + " akun" : "Penuh"),
        kv("Gateway", m.cfg.gateway || "-"),
        h("div", { class: "btns" },
          (function () { var b = h("button", { class: "btn" }, "Mulai Sewa"); b.addEventListener("click", function () { go("sewa"); }); return b; })(),
          (function () { var b = h("button", { class: "btn sec" }, "Isi Saldo"); b.addEventListener("click", function () { go("saldo"); }); return b; })())));
      return out;
    }

    // kartu status sewa
    var notes = [];
    if (r.pausedNoAcc) notes.push(h("p", null, badge("Menunggu akun pengganti", "warn")));
    if (r.cooldownUntil) notes.push(h("p", null, badge("Akun istirahat sementara", "warn")));

    var toggle = h("button", { class: "btn " + (r.running ? "bad" : "") },
      icon(r.running ? "stop" : "play"), r.running ? "Hentikan Siaran" : "Mulai Siaran");
    toggle.addEventListener("click", function () {
      act(toggle, function () {
        var stop = r.running;
        return (stop ? confirmBox("Hentikan broadcast sekarang?") : Promise.resolve(true)).then(function (ok) {
          if (!ok) return;
          return api(stop ? "bc.stop" : "bc.start").then(function () {
            haptic("success");
            toast(stop ? "Broadcast dihentikan" : "Broadcast dimulai", "ok");
            return load();
          });
        });
      });
    });

    out.push(card("Status Sewa", "clock", null,
      h("div", { style: "margin:-6px 0 10px" }, badge("PAKET " + (r.plan === "premium" ? "PREMIUM" : "STANDAR"), "solid")),
      kv("Sisa masa aktif", cd(r.end)),
      kv("Status", r.running ? badge("BERJALAN", "ok") : badge("BERHENTI")),
      kv("Berakhir", fmt(r.end)),
      notes.length ? notes : null,
      h("div", { class: "btns" }, toggle)));

    out.push(card("Statistik", "chart",
      h("div", { class: "stats", style: "margin-top:2px" },
        h("div", { class: "stat" }, h("b", null, num(r.round || 0)), h("span", null, "Putaran")),
        h("div", { class: "stat" }, h("b", null, num(r.groups || 0)), h("span", null, "Grup")),
        h("div", { class: "stat ok" }, h("b", null, num((r.stats && r.stats.sent) || 0)), h("span", null, "Terkirim")),
        h("div", { class: "stat bad" }, h("b", null, num((r.stats && r.stats.fail) || 0)), h("span", null, "Gagal"))),
      r.last ? h("p", { class: "tiny", style: "margin:12px 0 0" }, "Putaran #" + num(r.last.round) + ": " + num(r.last.sent) + " terkirim · " + num(r.last.fail) + " gagal · " + fmt(r.last.at)) : null,
      r.running && r.nextRoundAt ? h("p", { class: "tiny", style: "margin:6px 0 0" }, "Putaran berikutnya dalam ", cd(r.nextRoundAt)) : null,
      h("p", { class: "tiny", style: "margin:6px 0 0" }, "Delay " + m.cfg.delay + " dtk antar grup · jeda " + m.cfg.jeda + " menit per putaran")));

    return out;
  }

  // ------------------------------------------------------------ tab: TEKS
  function viewTeks() {
    var m = S.me, r = m.rental, c = m.cfg;
    if (!r) {
      return [hero(), card("Perlu sewa aktif", "info",
        h("p", { class: "muted" }, "Anda perlu sewa aktif untuk mengisi teks promosi."),
        (function () { var b = h("button", { class: "btn" }, "Sewa Sekarang"); b.addEventListener("click", function () { go("sewa"); }); return h("div", { class: "btns" }, b); })())];
    }
    var out = [hero(),
      card("Teks Promosi", "teks", "MAKS " + c.maxTeks,
        h("p", { class: "muted", style: "margin:0" }, "Teks dikirim bergantian tiap putaran. Perubahan berlaku mulai putaran berikutnya."),
        r.plan === "standar" ? h("p", { class: "tiny", style: "margin:8px 0 0" }, "Paket Standar menambahkan watermark otomatis.") : null)];

    for (var i = 0; i < c.maxTeks; i++) (function (i) {
      var counter = h("div", { class: "counter" }, S.drafts[i].length + "/" + c.maxLen);
      var ubahTag = h("span", { class: "tag", style: "display:none" }, "BELUM DISIMPAN");
      var ta = h("textarea", { maxlength: c.maxLen, placeholder: "Tulis teks promosi " + (i + 1) + "…", value: S.drafts[i] });
      ta.addEventListener("input", function () {
        S.drafts[i] = ta.value;
        S.dirty[i] = true;
        counter.textContent = ta.value.length + "/" + c.maxLen;
        ubahTag.style.display = "";
      });

      var simpan = h("button", { class: "btn" }, icon("check"), "Simpan");
      simpan.addEventListener("click", function () {
        act(simpan, function () {
          return api("txt.set", { i: i, text: ta.value }).then(function () {
            S.dirty[i] = false; haptic("success"); toast("Teks " + (i + 1) + " disimpan", "ok"); return load();
          });
        });
      });
      var hapus = h("button", { class: "btn sec" }, "Hapus");
      hapus.addEventListener("click", function () {
        act(hapus, function () {
          return confirmBox("Hapus teks " + (i + 1) + "?").then(function (ok) {
            if (!ok) return;
            return api("txt.del", { i: i }).then(function () { S.dirty[i] = false; S.drafts[i] = ""; toast("Teks dihapus", "ok"); return load(); });
          });
        });
      });

      var fotoRow = null;
      if (c.fotoAktif) {
        var adaFoto = r.fotos && r.fotos[i];
        var fotoBtn = h("button", { class: "btn sec" }, icon("img"), adaFoto ? "Ganti Foto" : "Tambah Foto");
        fotoBtn.addEventListener("click", function () {
          act(fotoBtn, function () {
            return api("foto.info", { i: i }).then(function (j) { openSheet(j); });
          });
        });
        var hapusFoto = null;
        if (adaFoto) {
          hapusFoto = h("button", { class: "btn sec" }, "Hapus Foto");
          hapusFoto.addEventListener("click", function () {
            act(hapusFoto, function () {
              return confirmBox("Hapus foto pada teks " + (i + 1) + "? Teks tetap tersimpan.").then(function (ok) {
                if (!ok) return;
                return api("foto.del", { i: i }).then(function () { hapus("Foto dihapus", "ok"); return load(); });
              });
            });
          });
        }
        fotoRow = h("div", { class: "btns" }, fotoBtn, hapusFoto);
      }

      out.push(card("Teks " + (i + 1), null, S.dirty[i] ? "BELUM DISIMPAN" : (r.texts[i] ? "TERISI" : "KOSONG"),
        ta, counter,
        h("div", { class: "btns" }, simpan, hapus),
        fotoRow,
        c.fotoAktif && r.fotos && r.fotos[i] ? h("p", { class: "tiny", style: "margin:8px 0 0" }, "📷 Foto terpasang — teks dikirim sebagai caption di bawah foto.") : null));
    })(i);
    return out;
  }

  // ------------------------------------------------------------ tab: SEWA
  function buy(plan, days) {
    var price = S.me.plans[plan][days];
    var label = (plan === "premium" ? "Premium" : "Standar") + " " + (days === 7 ? "7 hari" : "30 hari");
    return confirmBox("Sewa " + label + " seharga " + rp(price) + " dari saldo?").then(function (ok) {
      if (!ok) return;
      return api("rent.buy", { plan: plan, days: days }).then(function (j) {
        haptic("success"); toast(j.isNew ? "Sewa aktif! Isi teks promosi." : "Masa sewa diperpanjang", "ok");
        return load().then(function () { go(j.isNew ? "teks" : "home"); });
      });
    });
  }
  function viewSewa() {
    var m = S.me;
    var out = [hero(), balanceCard()];
    out.push(card("Pilih Paket", "sewa", m.rental ? "PERPANJANG" : null,
      m.rental ? h("p", { class: "tiny", style: "margin:0 0 10px" }, "Anda sudah punya sewa aktif — pembelian menambah masa sewa.") : null));

    [["standar", "Standar", "Lebih hemat · ada watermark", false], ["premium", "Premium", "Tanpa watermark · lebih profesional", true]].forEach(function (p) {
      // durasi: 3, 7, 14, 30, 60, 90 hari (yang tersedia di harga saja yang tampil)
      var DURASI = [[3, "3 Hari"], [7, "7 Hari"], [14, "14 Hari"], [30, "30 Hari"], [60, "60 Hari"], [90, "90 Hari"], [180, "6 Bulan"], [365, "1 Tahun"]];
      var row = h("div", { class: "price-row" });
      var ditampilkan = 0;
      DURASI.forEach(function (d) {
        var harga = m.plans[p[0]] && m.plans[p[0]][d[0]];
        if (harga === undefined || harga === null) return;
        ditampilkan++;
        var b = h("button", { class: "btn" + (d[0] === 30 ? "" : " sec") }, h("span", null, d[1]), h("small", null, rp(harga)));
        b.addEventListener("click", function () { act(b, function () { return buy(p[0], d[0]); }); });
        row.appendChild(b);
      });
      if (!ditampilkan) row.appendChild(h("p", { class: "tiny", style: "margin:0" }, "Harga belum diatur admin."));
      out.push(h("div", { class: "plan" + (p[3] ? " hot" : "") },
        h("div", { class: "top" }, h("h4", null, p[1]), p[3] ? h("span", { class: "badge" }, "TERBAIK") : null),
        h("div", { class: "desc" }, p[2]),
        h("div", { class: "price-row" }, b7, b30)));
    });

    if (m.saldo < Math.min(m.plans.standar[7], m.plans.standar[30])) {
      var b = h("button", { class: "btn sec" }, "Saldo kurang — Isi Saldo");
      b.addEventListener("click", function () { go("saldo"); });
      out.push(h("div", { class: "btns" }, b));
    }
    return out;
  }

  // ------------------------------------------------------------ tab: ROLE (beli role ubot)
  function viewRole() {
    var out = [hero(), balanceCard()];
    var list = S.roles || [];
    if (!list.length) {
      out.push(card("Beli Role", "role",
        h("p", { class: "muted" }, "Memuat daftar role…"),
        (function () { var b = h("button", { class: "btn sec" }, "Muat Ulang"); b.addEventListener("click", function () { act(b, function () { S.roles = null; return api("role.list").then(function (j) { S.roles = j.items || []; render(); }); }); }); return h("div", { class: "btns" }, b); })()));
      if (!S.roles) {
        api("role.list").then(function (j) { S.roles = j.items || []; render(); }).catch(function (e) {
          S.roles = [];
          out = [hero(), balanceCard(), card("Beli Role", "role", h("p", { class: "muted" }, e.message))];
        });
      }
      return out;
    }
    out.push(card("Beli Role Ubot", "role", "OTOMATIS",
      h("p", { class: "muted", style: "margin:0" }, "Role aktif otomatis setelah pembayaran berhasil. Tanpa kirim bukti.")));

    list.forEach(function (r) {
      var b = h("button", { class: "btn" }, r.punya ? "Perpanjang" : "Beli");
      b.addEventListener("click", function () {
        act(b, function () {
          return confirmBox("Beli role " + r.nama + " seharga " + rp(r.harga) + "?").then(function (ok) {
            if (!ok) return;
            return api("role.buy", { id: r.id }).then(function (j) {
              haptic("success");
              toast(j.metode === "saldo" ? "Role aktif!" : "Tagihan QRIS dibuat", "ok");
              if (j.metode === "qris" && j.deposit) { S.dep = j.deposit; watchDeposit(); go("saldo"); }
              else { S.roles = null; load(); }
            });
          });
        });
      });
      var durasi = r.hari && r.hari > 0 ? (r.hari >= 999 ? "akses selamanya" : r.hari + " hari") : "sekali bayar";
      var fitur = [];
      if (r.id === "LITE") fitur = ["Semua fitur dasar", "AI 3x per hari"];
      else if (r.id === "GOLD") fitur = ["Semua fitur LITE", "AI lebih banyak", "Prioritas antrean"];
      else if (r.id === "PLATINUM") fitur = ["Semua fitur terbuka", "Tanpa batas AI", "Support prioritas"];
      else if (r.id === "RESELLER") fitur = ["Bisa menambah role", "Harga khusus reseller"];
      else if (r.id === "TANGAN_KANAN") fitur = ["Akses seperti admin", "Kelola semua pengguna"];

      out.push(h("div", { class: "plan" + (r.populer ? " hot" : "") },
        h("div", { class: "top" },
          h("h4", null, r.nama),
          r.punya ? badge("AKTIF", "ok") : (r.populer ? h("span", { class: "badge solid" }, "POPULER") : null)),
        h("div", { class: "desc" }, r.deskripsi || durasi),
        fitur.length ? h("ul", { class: "fitur" }, fitur.map(function (f) { return h("li", null, f); })) : null,
        h("div", { class: "buy-row", style: "margin-top:12px" },
          h("div", { class: "harga" }, rp(r.harga), h("small", null, durasi)),
          b)));
    });
    return out;
  }

  // ------------------------------------------------------------ tab: PAY (kirim saldo)
  function viewPay() {
    var m = S.me;
    var out = [hero()];
    var panel = h("div", { class: "body-panel" });
    panel.appendChild(h("div", { class: "sec-h" }, h("span", null, "Kirim Saldo")));

    var fTo = h("input", { type: "text", inputmode: "numeric", placeholder: "ID Telegram penerima" });
    var fJml = h("input", { type: "number", inputmode: "numeric", placeholder: "Nominal (min Rp1.000)" });
    var info = h("p", { class: "tiny", style: "margin:8px 0 0" });
    var biaya = h("span", null, "Rp1.000");

    // cek penerima saat mengetik
    var timer = null;
    fTo.addEventListener("input", function () {
      clearTimeout(timer);
      var v = fTo.value.trim();
      if (!/^\d{3,15}$/.test(v)) { info.textContent = ""; return; }
      timer = setTimeout(function () {
        api("pay.info", { to: v }).then(function (j) {
          biaya.textContent = rp(j.biaya);
          if (!j.ada) { info.textContent = "⚠️ Penerima belum pernah membuka bot."; info.style.color = "var(--bad)"; }
          else if (j.diblokir) { info.textContent = "⚠️ Penerima sedang diblokir."; info.style.color = "var(--bad)"; }
          else { info.textContent = "✓ " + (j.nama || v); info.style.color = "var(--ok)"; }
        }).catch(function () { info.textContent = ""; });
      }, 450);
    });

    var btnKirim = h("button", { class: "btn", type: "button" }, "Kirim Sekarang");
    btnKirim.addEventListener("click", function () {
      var to = fTo.value.trim(), jml = Math.round(Number(fJml.value) || 0);
      if (!/^\d{3,15}$/.test(to)) return toast("ID penerima harus angka", "bad");
      if (jml < 1000) return toast("Minimal Rp1.000", "bad");
      act(btnKirim, function () {
        return confirmBox("Kirim " + rp(jml) + " ke " + to + "?\nBiaya admin " + rp(m.cfg.payBiaya || 1000) + " dipotong dari saldo Anda.").then(function (ok) {
          if (!ok) return;
          return api("pay.send", { to: to, jumlah: jml }).then(function (j) {
            haptic("success");
            toast("Terkirim " + rp(j.terkirim) + " ke " + j.penerima, "ok");
            fTo.value = ""; fJml.value = ""; info.textContent = "";
            return load();
          });
        });
      });
    });

    panel.appendChild(card("Kirim ke Pengguna Lain", "send",
      h("p", { class: "muted", style: "margin:0 0 12px" }, "Kirim saldo ke sesama pengguna bot. Biaya admin " + rp(m.cfg.payBiaya || 1000) + " per kiriman, dipotong dari saldo pengirim."),
      h("label", { class: "fld" }, "ID Telegram penerima", fTo),
      info,
      h("label", { class: "fld", style: "margin-top:12px" }, "Nominal", fJml),
      h("div", { class: "kv", style: "margin-top:10px" }, h("span", null, "Biaya admin"), biaya),
      h("div", { class: "kv" }, h("span", null, "Saldo Anda"), h("span", null, rp(m.saldo))),
      h("div", { class: "btns" }, btnKirim)));

    var bR = h("button", { class: "btn sec", type: "button" }, "Riwayat Transaksi");
    bR.addEventListener("click", function () { tap(); go("saldo"); });
    panel.appendChild(bR);
    out.push(panel);
    return out;
  }

  // ------------------------------------------------------------ tab: ATURAN
  function viewAturan() {
    var out = [hero()];
    var panel = h("div", { class: "sheet" });
    panel.appendChild(card("Aturan Layanan", "doc",
      h("p", { class: "muted", style: "margin:0 0 12px" }, "Pelanggaran berikut membuat akun diblokir otomatis tanpa pengembalian dana."),
      h("div", { class: "kv" }, h("span", null, "Perjudian / togel / slot"), h("span", { style: "color:var(--bad)" }, "Dilarang")),
      h("div", { class: "kv" }, h("span", null, "Pornografi / konten dewasa"), h("span", { style: "color:var(--bad)" }, "Dilarang")),
      h("div", { class: "kv" }, h("span", null, "Penipuan / phishing"), h("span", { style: "color:var(--bad)" }, "Dilarang")),
      h("div", { class: "kv" }, h("span", null, "Narkoba / barang ilegal"), h("span", { style: "color:var(--bad)" }, "Dilarang")),
      h("div", { class: "kv" }, h("span", null, "Jual akun / data pribadi"), h("span", { style: "color:var(--bad)" }, "Dilarang")),
      h("div", { class: "kv" }, h("span", null, "Mengakali filter kata"), h("span", { style: "color:var(--bad)" }, "Dilarang"))));
    panel.appendChild(card("Sanksi", "shield",
      h("p", { class: "muted", style: "margin:0 0 12px" }, "Setiap pelanggaran dicatat. Total bobot pelanggaran mencapai batas, akun otomatis diblokir."),
      h("div", { class: "kv" }, h("span", null, "Pelanggaran ringan"), h("span", null, "1 poin")),
      h("div", { class: "kv" }, h("span", null, "Pelanggaran sedang"), h("span", null, "2 poin")),
      h("div", { class: "kv" }, h("span", null, "Pelanggaran berat"), h("span", null, "3 poin (langsung blokir)")),
      h("p", { class: "tiny", style: "margin:12px 0 0" }, "Blokir bisa permanen atau sementara tergantung keputusan admin. Ajukan banding lewat chat bot.")));
    var b = h("button", { class: "btn sec", type: "button" }, "Kembali");
    b.addEventListener("click", function () { tap(); go("home"); });
    panel.appendChild(b);
    out.push(panel);
    return out;
  }

  // ------------------------------------------------------------ tab: MUTASI (riwayat transaksi)
  function viewMutasi() {
    var out = [hero()];
    var panel = h("div", { class: "body-panel" });
    panel.appendChild(h("div", { class: "sec-h" }, h("span", null, "Riwayat Transaksi")));
    var box = h("div", { class: "card" }, h("div", { class: "spinner", style: "margin:8px auto" }));
    panel.appendChild(box);
    var bTop = h("button", { class: "btn sec", type: "button", style: "margin-top:12px" }, "Isi Saldo");
    bTop.addEventListener("click", function () { tap(); go("saldo"); });
    panel.appendChild(bTop);
    out.push(panel);
    api("hist", { n: 30 }).then(function (j) {
      clear(box);
      var items = j.items || [];
      if (!items.length) {
        box.appendChild(h("p", { class: "muted", style: "text-align:center;padding:20px 0" }, "Belum ada transaksi."));
        return;
      }
      items.forEach(function (it) {
        var masuk = it.amount > 0;
        box.appendChild(h("div", { class: "it" },
          h("div", { class: "l" },
            h("div", { class: "t1" }, (it.type || "-").replace(/-/g, " ")),
            h("div", { class: "t2" }, fmt(it.t))),
          h("div", { class: "amt " + (masuk ? "pos" : "neg") }, (masuk ? "+" : "") + rp(it.amount))));
      });
    }).catch(function (e) { clear(box); box.appendChild(h("p", { class: "muted" }, e.message)); });
    return out;
  }

  // ------------------------------------------------------------ tab: EVENT (event berjalan + hadiah)
  function viewEvent() {
    var out = [hero()];
    var panel = h("div", { class: "body-panel" });
    panel.appendChild(h("div", { class: "sec-h" }, h("span", null, "Event Berjalan")));
    var box = h("div", null, h("div", { class: "card" }, h("div", { class: "spinner", style: "margin:8px auto" })));
    panel.appendChild(box);
    out.push(panel);
    api("event.list").then(function (j) {
      clear(box);
      var items = j.items || [];
      if (!items.length) {
        box.appendChild(h("div", { class: "card" },
          h("p", { class: "muted", style: "text-align:center;padding:16px 0" }, "Belum ada event berjalan."),
          h("p", { class: "tiny", style: "text-align:center;margin:4px 0 0" }, "Pantau tab ini untuk event berikutnya.")));
        return;
      }
      items.forEach(function (e) {
        var isi = [
          h("p", { class: "muted", style: "margin:0 0 8px" }, e.teks || ""),
          h("div", { class: "kv" }, h("span", null, "Hadiah"), h("span", null, e.hadiah || "-")),
        ];
        if (e.target) isi.push(h("div", { style: "margin-top:10px" },
          h("div", { style: "height:6px;border-radius:3px;background:var(--surface-3);overflow:hidden" },
            h("div", { style: "height:100%;width:" + (e.progres || 0) + "%;background:var(--brand);border-radius:3px" })),
          h("p", { class: "tiny", style: "margin:5px 0 0" }, e.progres + "% dari target")));
        if (e.berakhir) isi.push(h("p", { class: "tiny", style: "margin:8px 0 0" }, "Berakhir: " + fmt(e.berakhir)));
        box.appendChild(h("div", { class: "card" },
          h("h3", null, (e.ikon || "🎁") + " " + (e.judul || "Event")), isi));
      });
    }).catch(function (e) { clear(box); box.appendChild(h("div", { class: "card" }, h("p", { class: "muted" }, e.message))); });
    return out;
  }

  // ------------------------------------------------------------ tab: AKUN (pengaturan & lainnya)
  function viewAkun() {
    var m = S.me, u = m.user || {};
    var out = [hero()];
    var panel = h("div", { class: "body-panel" });

    panel.appendChild(h("div", { class: "sec-h" }, h("span", null, "Akun Saya")));
    panel.appendChild(h("div", { class: "card" },
      h("div", { class: "kv" }, h("span", null, "Nama"), h("span", null, u.name || "-")),
      h("div", { class: "kv" }, h("span", null, "Username"), h("span", null, u.username ? "@" + u.username : "-")),
      h("div", { class: "kv" }, h("span", null, "ID Telegram"), h("span", null, String(u.id || "-"))),
      h("div", { class: "kv" }, h("span", null, "Saldo"), h("span", null, rp(m.saldo))),
      h("div", { class: "kv" }, h("span", null, "Role"), h("span", null, m.role ? String(m.role).toUpperCase() : "Belum aktif"))));

    // salin ID
    var bId = h("button", { class: "btn sec", type: "button" }, "Salin ID Telegram");
    bId.addEventListener("click", function () {
      copyText(String(u.id || ""));
      toast("ID disalin", "ok");
    });
    panel.appendChild(h("div", { style: "margin:12px 0" }, bId));

    // peringkat (posisi pengguna berdasar total transaksi)
    panel.appendChild(h("div", { class: "sec-h" }, h("span", null, "Peringkat")));
    panel.appendChild(h("div", { class: "card" },
      h("p", { class: "muted", style: "margin:0" }, "Peringkat dihitung dari total transaksi Anda dibanding pengguna lain."),
      h("p", { class: "tiny", style: "margin:6px 0 0" }, "Fitur peringkat lengkap menyusul.")));

    panel.appendChild(h("div", { class: "sec-h" }, h("span", null, "Lainnya")));
    var menu = h("div", { class: "card" });
    [["Aturan Layanan", "aturan"], ["Bantuan", "bantuan"]].forEach(function (x) {
      var b = h("div", { class: "kv", style: "cursor:pointer" },
        h("span", { style: "color:var(--fg);font-weight:650" }, x[0]),
        h("span", { style: "color:var(--brand)" }, "›"));
      b.addEventListener("click", function () { tap(); go(x[1]); });
      menu.appendChild(b);
    });
    panel.appendChild(menu);
    panel.appendChild(trustRow());
    out.push(panel);
    return out;
  }

  // ------------------------------------------------------------ tab: BANTUAN
  function viewBantuan() {
    var m = S.me;
    return [hero(),
      card("Cara Pakai", "info",
        h("ol", { style: "margin:0;padding-left:20px;line-height:2;font-size:13.5px" },
          h("li", null, "Top Up saldo lewat QRIS (KiPay). Saldo masuk otomatis."),
          h("li", null, "Pilih paket Sewa, lalu isi teks promosi."),
          h("li", null, "Tambahkan foto bila mau (teks jadi caption)."),
          h("li", null, "Tekan Mulai Siaran — promosi jalan otomatis."))),
      card("Aturan Layanan", "info",
        h("p", { class: "muted", style: "margin:0" }, "Dilarang menyebarkan konten yang melanggar ToS Telegram: perjudian, pornografi, penipuan, pinjaman ilegal, narkoba, dan sejenisnya."),
        h("p", { class: "tiny", style: "margin:10px 0 0" }, "Teks promosi diperiksa otomatis. Pelanggaran = siaran dihentikan tanpa refund.")),
      card("Kontak", "info",
        h("p", { class: "muted", style: "margin:0" }, "Butuh bantuan? Hubungi admin lewat chat bot."),
        (function () {
          var b = h("button", { class: "btn sec", style: "margin-top:12px" }, "Buka Chat Bot");
          b.addEventListener("click", function () { act(b, function () { return api("launch", { id: "sw:m" }).then(function () { toast("Dibuka di chat bot", "ok"); }); }); });
          return b;
        })())];
  }

  // ------------------------------------------------------------ tab: SALDO
  function stopWatch() { if (S.depTimer) { clearInterval(S.depTimer); S.depTimer = null; } }
  function watchDeposit() {
    stopWatch();
    S.depTimer = setInterval(function () {
      if (!S.dep) return stopWatch();
      api("dep.status", { orderId: S.dep.orderId }).then(function (j) {
        if (j.status === "pending") return;
        stopWatch();
        var paid = j.status === "paid";
        toast(paid ? "Pembayaran diterima! 🎉" : "Tagihan " + (j.status === "expired" ? "kedaluwarsa" : "dibatalkan"), paid ? "ok" : "bad");
        haptic(paid ? "success" : "warning");
        S.dep = null; S.hist = null;
        return load();
      }).catch(function () {});
    }, 4000);
  }
  function copyText(t) {
    var s = String(t);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(s).then(function () { toast("Disalin", "ok"); }).catch(function () { toast(s); });
    } else toast(s);
  }
  function depositCard() {
    var d = S.dep;
    var chk = h("button", { class: "btn" }, "Cek Status");
    var can = h("button", { class: "btn sec" }, "Batalkan");
    chk.addEventListener("click", function () {
      act(chk, function () {
        return api("dep.status", { orderId: d.orderId }).then(function (j) {
          if (j.status === "pending") { toast("Belum ada pembayaran"); return; }
          S.dep = null; S.hist = null; stopWatch();
          toast(j.status === "paid" ? "Pembayaran diterima! 🎉" : "Tagihan " + j.status, j.status === "paid" ? "ok" : "bad");
          return load();
        });
      });
    });
    can.addEventListener("click", function () {
      act(can, function () {
        return confirmBox("Batalkan tagihan ini?").then(function (ok) {
          if (!ok) return;
          return api("dep.cancel", { orderId: d.orderId }).then(function () { S.dep = null; stopWatch(); toast("Tagihan dibatalkan"); return load(); });
        });
      });
    });
    return card("Tagihan QRIS", "saldo", "MENUNGGU",
      d.qr ? h("div", { class: "qrbox" }, h("img", { alt: "QRIS", src: d.qr })) : h("p", { class: "muted" }, "Gambar QR tidak tersedia."),
      h("div", { class: "amount" }, h("div", { class: "lbl" }, "Bayar tepat (termasuk kode unik)"), h("div", { class: "v" }, rp(d.finalAmount))),
      h("button", { class: "btn sec sm", style: "margin:0 auto 6px;display:flex", onclick: function () { copyText(d.finalAmount); } }, "Salin Nominal"),
      kv("Order", d.orderId),
      d.expiresAt ? kv("Berlaku sampai", fmt(d.expiresAt)) : null,
      h("div", { class: "btns" }, chk, can),
      h("p", { class: "tiny", style: "margin:12px 0 0" }, "Saldo masuk otomatis. Halaman ini memeriksa status tiap 4 detik."));
  }
  function viewSaldo() {
    var m = S.me, c = m.cfg;
    var out = [hero()];
    out.push(h("div", { class: "balance" }, h("div", { class: "lbl" }, "Saldo Anda"), h("div", { class: "val" }, rp(m.saldo))));

    if (S.dep) out.push(depositCard());
    else {
      var input = h("input", { type: "number", inputmode: "numeric", placeholder: "Nominal lain (min " + rp(c.minDeposit) + ")", value: S.amount });
      var chips = h("div", { class: "chips" });
      (c.presets || []).forEach(function (n) {
        var ch = h("div", { class: "chip" + (String(S.amount) === String(n) ? " on" : "") }, rp(n));
        ch.addEventListener("click", function () { S.amount = String(n); render(); });
        chips.appendChild(ch);
      });
      input.addEventListener("input", function () { S.amount = input.value; });
      var goBtn = h("button", { class: "btn" }, "Buat QRIS");
      goBtn.addEventListener("click", function () {
        act(goBtn, function () {
          return api("dep.create", { amount: Number(S.amount) }).then(function (j) {
            S.dep = j.deposit; haptic("success"); watchDeposit(); render();
          });
        });
      });
      out.push(card("Isi Saldo", "plus", c.gateway || "QRIS",
        c.pg ? null : h("p", null, badge("Pembayaran belum aktif", "warn")),
        chips, input,
        h("div", { class: "btns" }, goBtn),
        h("p", { class: "tiny", style: "margin:12px 0 0" }, "Pilih nominal lalu tekan Buat QRIS. Bayar sesuai nominal akhir (ada kode unik).")));
    }

    var list = h("div", { class: "list" }, h("div", { class: "muted" }, "Memuat…"));
    out.push(card("Riwayat Saldo", "clock", null, list));
    var fill = function (items) {
      clear(list);
      if (!items || !items.length) { list.appendChild(h("div", { class: "muted" }, "Belum ada riwayat.")); return; }
      items.forEach(function (x) {
        list.appendChild(h("div", { class: "it" },
          h("div", { class: "l" }, h("div", { class: "t1" }, x.type), h("div", { class: "t2" }, fmt(x.t))),
          h("div", { class: "amt " + (x.amount >= 0 ? "pos" : "neg") }, (x.amount >= 0 ? "+" : "") + rp(x.amount))));
      });
    };
    if (S.hist) fill(S.hist);
    else api("hist").then(function (j) { S.hist = j.items; fill(j.items); }).catch(function () { clear(list); list.appendChild(h("div", { class: "muted" }, "Gagal memuat riwayat.")); });
    return out;
  }

  // ------------------------------------------------------------ sheet (info foto)
  function openSheet(j) {
    clear(sheetBody);
    add(sheetBody, h("h3", null, j.judul || "Foto Promosi"));
    add(sheetBody, h("p", { class: "muted" }, j.pesan || ""));
    if (j.langkah && j.langkah.length) {
      var ol = h("ol", { style: "margin:12px 0 0;padding-left:20px;font-size:13.5px;line-height:1.9" });
      j.langkah.forEach(function (x) { ol.appendChild(h("li", null, x)); });
      add(sheetBody, ol);
    }
    if (j.buka) {
      var b = h("button", { class: "btn", style: "margin-top:16px" }, j.bukaLabel || "Buka di Bot");
      b.addEventListener("click", function () { act(b, function () { return api("launch", { id: j.buka }).then(function () { closeSheet(); toast("Dibuka di chat bot", "ok"); }); }); });
      add(sheetBody, b);
    }
    sheetWrap.hidden = false;
  }
  function closeSheet() { sheetWrap.hidden = true; }
  document.getElementById("sheet-close").addEventListener("click", closeSheet);
  sheetWrap.addEventListener("click", function (e) { if (e.target === sheetWrap) closeSheet(); });

    // ============================================================ LIVE CHAT
  // Untuk pengguna yang akun Telegram-nya limit: tetap bisa menghubungi admin
  // dari Mini App. Pesan disimpan di server; admin membalas dari Konsol Admin.
  var chat = { buka: false, sejak: 0, timer: null, list: [] };

  function chatBuka() {
    if (chat.buka) return;
    chat.buka = true;
    var panel = h("div", { class: "chatbox" });
    panel.appendChild(h("div", { class: "chat-head" },
      h("div", null, h("b", null, "Chat Admin"), h("div", { class: "tiny" }, "Balasan bisa beberapa saat")),
      h("button", { class: "hero-btn", type: "button", "aria-label": "Tutup" }, "✕")));
    panel.lastChild.lastChild.addEventListener("click", function () { chatTutup(); });

    var isi = h("div", { class: "chat-list" });
    var lampiran = null;

    // kirim gambar / file (dipilih dari perangkat)
    var fFile = h("input", { type: "file", accept: "image/*,.pdf,.doc,.docx,.txt", style: "display:none" });
    fFile.addEventListener("change", function () {
      var f = fFile.files && fFile.files[0];
      if (!f) return;
      if (f.size > 4 * 1024 * 1024) { toast("Lampiran maks 4 MB", "bad"); fFile.value = ""; return; }
      lampiran = { nama: f.name, tipe: f.type || "file", ukuran: f.size };
      chatInfo.textContent = "📎 " + f.name + " (" + (f.size / 1024).toFixed(0) + " KB) — akan dikirim dengan pesan";
    });

    var teks = h("textarea", { class: "chat-in", placeholder: "Tulis pesan…", rows: "1" });
    var info = h("div", { class: "chat-info" });
    var btnLampir = h("button", { class: "chat-btn", type: "button", "aria-label": "Lampirkan" }, "📎");
    btnLampir.addEventListener("click", function () { fFile.click(); });
    var btnKirim = h("button", { class: "chat-btn kirim", type: "button", "aria-label": "Kirim" }, "➤");
    btnKirim.addEventListener("click", function () { kirim(); });
    teks.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); kirim(); } });

    function kirim() {
      var v = teks.value.trim();
      if (!v && !lampiran) return;
      var body = { teks: v };
      if (lampiran) body.file = { nama: lampiran.nama, url: "", tipe: lampiran.tipe };
      btnKirim.disabled = true;
      api("chat.send", body).then(function () {
        teks.value = ""; lampiran = null; info.textContent = "";
        return pollSekarang();
      }).catch(function (e) { toast(e.message, "bad"); })
        .then(function () { btnKirim.disabled = false; });
    }
    chatInfo = info;

    var bawah = h("div", { class: "chat-foot" }, fFile, btnLampir, teks, btnKirim);
    panel.appendChild(isi); panel.appendChild(info); panel.appendChild(bawah);
    document.body.appendChild(panel);
    chat.list = isi;
    pollSekarang();
    chat.timer = setInterval(pollSekarang, 4000);
  }
  var chatInfo;

  function chatTutup() {
    chat.buka = false;
    if (chat.timer) { clearInterval(chat.timer); chat.timer = null; }
    var p = document.querySelector(".chatbox");
    if (p && p.parentNode) p.parentNode.removeChild(p);
  }

  function pollSekarang() {
    if (!chat.buka) return;
    api("chat.poll", { sejak: chat.sejak }).then(function (j) {
      var baru = (j.pesan || []).filter(function (m) { return m.t > chat.sejak; });
      baru.forEach(function (m) {
        chat.sejak = Math.max(chat.sejak, m.t);
        var b = h("div", { class: "msg " + (m.dari === "admin" ? "admin" : "aku") });
        if (m.teks) b.appendChild(h("div", { class: "mtxt" }, m.teks));
        if (m.file) b.appendChild(h("div", { class: "mfile" }, "📎 " + m.file.nama));
        b.appendChild(h("div", { class: "mt" }, fmt(m.t)));
        chat.list.appendChild(b);
      });
      if (baru.length) chat.list.scrollTop = chat.list.scrollHeight;
    }).catch(function () {});
  }

  // tombol mengambang
  function chatFab() {
    var b = h("button", { class: "chat-fab", type: "button", "aria-label": "Chat admin" });
    b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-8 8H7l-4 3V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z"/></svg>';
    b.addEventListener("click", function () { tap(); chatBuka(); });
    return b;
  }

  // ------------------------------------------------------------ kerangka
  var TABS = [["home", "Beranda"], ["mutasi", "Mutasi"], ["pay", "Bayar"], ["event", "Event"], ["akun", "Akun"]];
  // Teks -> Mutasi (riwayat transaksi) · Role -> Event (event + hadiah) · Saldo -> Akun (pengaturan)
  var TAB_ICON = { home: "home", mutasi: "hist", pay: "pay", event: "gift", akun: "user" };
  function go(t) { S.tab = t; if (t === "saldo") S.hist = null; render(); window.scrollTo(0, 0); }
  function render() {
    if (!S.me) return;
    var body = S.tab === "mutasi" ? viewMutasi() : S.tab === "event" ? viewEvent()
      : S.tab === "akun" ? viewAkun()
      : S.tab === "teks" ? viewTeks() : S.tab === "sewa" ? viewSewa() : S.tab === "role" ? viewRole()
      : S.tab === "saldo" ? viewSaldo() : S.tab === "bantuan" ? viewBantuan()
      : S.tab === "aturan" ? viewAturan() : S.tab === "pay" ? viewPay() : viewHome();
    var nav = h("div", { class: "nav" });
    TABS.forEach(function (t, i) {
      // tombol tengah (indeks 2) dibuat menonjol seperti LinkAja
      if (i === 2) {
        var mid = h("button", { class: "mid" + (S.tab === t[0] ? " on" : ""), type: "button", "aria-label": t[1] });
        var fab = h("div", { class: "fab" });
        fab.innerHTML = I[TAB_ICON[t[0]]] || "";
        mid.appendChild(fab);
        mid.appendChild(h("div", { class: "lb2" }, t[1]));
        mid.addEventListener("click", function () { tap(); go(t[0]); });
        nav.appendChild(mid);
        return;
      }
      var b = h("button", { class: S.tab === t[0] ? "on" : "", "aria-label": t[1], "aria-current": S.tab === t[0] ? "page" : null });
      b.innerHTML = I[TAB_ICON[t[0]]] || "";
      b.appendChild(document.createTextNode(t[1]));
      b.addEventListener("click", function () { tap(); go(t[0]); });
      nav.appendChild(b);
    });
    var frag = h("div");
    body.forEach(function (x) { add(frag, x); });
    mount(frag, nav, chatFab());
  }
  function tick() {
    var els = document.querySelectorAll(".cd");
    for (var i = 0; i < els.length; i++) els[i].textContent = dur(Number(els[i].dataset.end) - nowMs());
  }

  // ============================================================ PENJAGA DEVTOOLS
  // BATAS KEMAMPUAN (jujur):
  //   Browser TIDAK bisa mencegah orang membuka DevTools. Yang bisa: mempersulit
  //   sedikit (klik kanan & pintasan) dan menutupi konten saat terdeteksi.
  //
  // PELAJARAN PENTING dari versi sebelumnya:
  //   Deteksi lewat (outerWidth - innerWidth) SALAH BESAR di dalam Telegram.
  //   Webview Telegram tidak fullscreen (ada header/panel Telegram), jadi
  //   selisihnya besar padahal DevTools tidak dibuka -> konten ikut tertutup
  //   dan pengguna tidak bisa memakai Mini App sama sekali.
  //   Karena itu:
  //     - di dalam Telegram (mobile): deteksi ukuran DIMATIKAN total
  //     - hanya di browser desktop: deteksi dipakai, itu pun harus bertahan
  //       beberapa kali cek supaya tidak salah tuduh
  function guardDevtools() {
    // Selalu aktif: matikan SEMUA pintasan yang mengarah ke alat pengembang / sumber halaman.
    // (Tidak ada deteksi ukuran jendela — heuristik itu sering salah tuduh di HP
    //  dan pernah menutupi konten sampai pengguna harus layar penuh.)
    var blokir = function (e) {
      var k = (e.key || "").toLowerCase();
      var F12 = e.key === "F12" || e.keyCode === 123;
      var devShift = (e.ctrlKey || e.metaKey) && e.shiftKey && (k === "i" || k === "j" || k === "c" || k === "k");
      var devAlt = e.altKey && (k === "i" || k === "j" || k === "d");
      var sumber = (e.ctrlKey || e.metaKey) && k === "u"; // lihat sumber
      var simpan = (e.ctrlKey || e.metaKey) && k === "s"; // simpan halaman
      if (F12 || devShift || devAlt || sumber || simpan) { e.preventDefault(); e.stopPropagation(); return false; }
    };
    document.addEventListener("contextmenu", function (e) { e.preventDefault(); }, { passive: false });
    document.addEventListener("keydown", blokir, true);
    document.addEventListener("keyup", blokir, true);
  }

  // ------------------------------------------------------------ mulai
  if (tg) {
    try { tg.ready(); tg.expand(); if (tg.enableClosingConfirmation) tg.enableClosingConfirmation(); } catch (e) {}
    try { if (tg.colorScheme) document.documentElement.setAttribute("data-theme", tg.colorScheme); } catch (e) {}
  }
  if (!tg || !tg.initData) {
    fatal("Buka lewat Telegram", "Mini App ini hanya bisa dibuka dari tombol di dalam bot Telegram. Buka bot, lalu tekan “Buka Mini App”.", false);
    return;
  }
  load();
  guardDevtools();
  setInterval(tick, 1000);
  setInterval(function () { if (!document.hidden && S.me) load(true); }, 15000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && S.me) load(true); });
})();
