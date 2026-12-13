(function () {
  "use strict";

  // ============================================================
  //  KONTEKS TELEGRAM
  //  Mini App otomatis terhubung dengan akun Telegram yang MEMBUKANYA:
  //  Telegram menyuntikkan window.Telegram.WebApp.initData (ditandatangani token bot).
  //  initData itu dikirim ke server dan diverifikasi di sana (HMAC-SHA256) -> identitas
  //  pengguna tidak bisa dipalsukan dari browser. Tidak ada login/OTP/kata sandi.
  // ============================================================
  var tg = (window.Telegram && window.Telegram.WebApp) || null;
  var root = document.getElementById("app");
  var toastEl = document.getElementById("toast");
  var sheetWrap = document.getElementById("sheet");
  var sheetBody = document.getElementById("sheet-body");

  var state = {
    me: null,
    tab: "home",
    drafts: ["", "", ""],
    dirty: [false, false, false],
    amount: "",
    dep: null,
    hist: null,
    skew: 0,
    depTimer: null,
    busy: false,
  };

  // ------------------------------------------------------------ util
  function rp(n) {
    var v = Math.round(Number(n) || 0);
    return (v < 0 ? "-" : "") + "Rp" + Math.abs(v).toLocaleString("id-ID");
  }
  function num(n) { return (Math.round(Number(n) || 0)).toLocaleString("id-ID"); }
  function fmt(ts) {
    if (!ts) return "-";
    try { return new Date(ts).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { return "-"; }
  }
  function nowMs() { return Date.now() + state.skew; }
  function dur(ms) {
    if (ms <= 0) return "0 menit";
    var d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
    if (d) return d + " hari " + h + " jam";
    if (h) return h + " jam " + m + " menit";
    return m + " menit";
  }
  // Pembuat elemen: SEMUA teks lewat textContent / createTextNode -> aman dari XSS.
  function h(tag, attrs) {
    var el = document.createElement(tag);
    var a = attrs || {};
    Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (v === false || v == null) return;
      if (k === "class") el.className = v;
      else if (k === "value") el.value = v;
      else if (k === "html") el.innerHTML = v; // hanya untuk markup internal (ikon), bukan data pengguna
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

  var toastTimer = null;
  function toast(msg, kind) {
    toastEl.textContent = String(msg || "");
    toastEl.className = "show " + (kind || "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.className = ""; }, 2800);
  }
  function haptic(type) { try { tg.HapticFeedback.notificationOccurred(type || "success"); } catch (e) {} }
  function confirmBox(msg) {
    return new Promise(function (resolve) {
      if (tg && typeof tg.showConfirm === "function") { try { tg.showConfirm(msg, resolve); return; } catch (e) {} }
      resolve(window.confirm(msg));
    });
  }
  function typing() { var a = document.activeElement; return !!(a && (a.tagName === "TEXTAREA" || a.tagName === "INPUT" || a.tagName === "SELECT")); }

  // ------------------------------------------------------------ API (selalu same-origin)
  // Tidak ada alamat server bot di sini: permintaan pergi ke /api/app/* di domain Mini App sendiri,
  // lalu Pages Function meneruskannya ke bot. Jadi pengguna TIDAK bisa melihat URL backend.
  function api(action, body) {
    var initData = tg && tg.initData ? tg.initData : "";
    return fetch("/api/app/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Telegram-Init-Data": initData },
      body: JSON.stringify(body || {}),
      cache: "no-store",
      credentials: "omit",
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) {
        if (!res.ok || !j.ok) {
          var e = new Error(j.error || "Terjadi kesalahan (" + res.status + ")");
          e.status = res.status;
          throw e;
        }
        return j;
      });
    });
  }
  // Jalankan aksi sambil menonaktifkan tombol (cegah klik ganda)
  function act(btn, fn) {
    if (btn && btn.disabled) return;
    if (btn) btn.disabled = true;
    Promise.resolve().then(fn)
      .catch(function (e) { haptic("error"); toast(e.message, "bad"); })
      .then(function () { if (btn) btn.disabled = false; });
  }

  // ------------------------------------------------------------ data
  function load(silent) {
    return api("me").then(function (j) {
      state.me = j;
      state.skew = (j.now || Date.now()) - Date.now();
      var r = j.rental;
      for (var i = 0; i < 3; i++) if (!state.dirty[i]) state.drafts[i] = (r && r.texts && r.texts[i]) || "";
      if (j.pending && !state.dep) {
        return api("dep.get", { orderId: j.pending.orderId })
          .then(function (d) { state.dep = d.deposit; watchDeposit(); })
          .catch(function () {});
      }
    }).then(function () {
      if (!(silent && typing())) render();
    }).catch(function (e) {
      if (e.status === 401) {
        fatal("Buka lewat bot Telegram", "Mini App hanya bisa dibuka dari tombol di dalam bot. Tekan tombol “Buka Mini App” pada menu bot.");
      } else if (!silent && !state.me) {
        // gagal total (server bot tidak merespons / jaringan) -> beri jalan keluar, jangan halaman mati
        fatal("Mini App gagal dimuat", (e && e.message ? e.message : "Server tidak merespons.") + " Periksa koneksi API bot lalu coba lagi.", true);
      } else if (!silent) {
        toast(e.message, "bad");
      }
    });
  }
  // canRetry = true -> tampilkan tombol "Coba Muat Ulang" (mis. server bot sedang tidak merespons)
  function fatal(title, msg, canRetry) {
    var box = h("div", { class: "fatal" },
      h("h2", null, title),
      h("p", { class: "muted" }, msg));
    if (canRetry) {
      var retry = h("button", { class: "btn", type: "button" }, "Coba Muat Ulang");
      retry.addEventListener("click", function () {
        retry.disabled = true;
        retry.textContent = "Memuat…";
        load();
      });
      box.appendChild(h("div", { class: "btns", style: "max-width:260px;margin:18px auto 0" }, retry));
    }
    box.appendChild(h("p", { class: "muted", style: "margin-top:22px;font-size:12px" }, "© " + new Date().getFullYear() + " " + brandName()));
    mount(box);
    var nav = document.querySelector(".nav"); if (nav) nav.remove();
  }
  function brandName() { return (state.me && state.me.cfg && state.me.cfg.brand) || "UBOT"; }

  // ------------------------------------------------------------ komponen
  function header() {
    var u = state.me.user || {};
    var initial = String(u.name || "?").trim().charAt(0).toUpperCase() || "?";
    return h("div", { class: "head" },
      h("div", { class: "avatar" }, initial),
      h("div", { class: "who" },
        h("div", { class: "nm" }, u.name || "Pengguna"),
        h("div", { class: "sb" }, (u.username ? "@" + u.username + " · " : "") + "Saldo " + rp(state.me.saldo))),
      h("div", { class: "gw", title: "Gateway pembayaran" }, state.me.cfg.gateway || "QRIS"));
  }
  function kv(k, v) { return h("div", { class: "kv" }, h("span", null, k), h("span", null, v)); }
  function cd(end) { var s = h("b", null, dur(end - nowMs())); s.dataset.end = end; s.className = "cd"; return s; }
  function badge(text, kind) { return h("span", { class: "badge " + (kind || "") }, text); }

  // ------------------------------------------------------------ tab: BERANDA
  function viewHome() {
    var m = state.me, r = m.rental;
    if (!r) {
      return h("div", null,
        h("div", { class: "card" },
          h("h3", null, "🤖 " + brandName(), h("span", { class: "tag" }, "BELUM SEWA")),
          h("p", { class: "muted" }, "Sewa satu akun sebar untuk promosi otomatis ke ratusan grup Telegram. Isi teks sekali, promosi berjalan sendiri."),
          kv("Akun tersedia", m.stok > 0 ? num(m.stok) + " akun" : "Penuh"),
          kv("Gateway", m.cfg.gateway || "-"),
          h("div", { class: "btns" },
            h("button", { class: "btn", onclick: function () { go("sewa"); } }, "🛒 Sewa Sekarang"),
            h("button", { class: "btn sec", onclick: function () { go("saldo"); } }, "💰 Deposit")))
      );
    }
    var notes = [];
    if (r.pausedNoAcc) notes.push(h("p", null, badge("Menunggu akun pengganti dari admin", "warn")));
    if (r.cooldownUntil) notes.push(h("p", null, badge("Akun istirahat sementara (batas Telegram)", "warn")));

    var toggle = h("button", { class: "btn " + (r.running ? "bad" : "ok") }, r.running ? "Stop BC" : "Mulai BC");
    toggle.addEventListener("click", function () {
      act(toggle, function () {
        var stop = r.running;
        return (stop ? confirmBox("Hentikan BC sekarang? Promosi berhenti setelah pesan yang sedang dikirim.") : Promise.resolve(true))
          .then(function (ok) {
            if (!ok) return;
            return api(stop ? "bc.stop" : "bc.start").then(function () {
              haptic("success");
              toast(stop ? "BC dihentikan" : "BC dimulai", "ok");
              return load();
            });
          });
      });
    });

    return h("div", null,
      h("div", { class: "card" },
        h("div", { class: "kv" },
          h("span", null, "Sisa masa sewa"),
          h("span", null, cd(r.end))),
        h("div", { class: "kv" }, h("span", null, "Status BC"), h("span", null, r.running ? badge("BERJALAN", "ok") : badge("BERHENTI"))),
        h("div", { class: "kv" }, h("span", null, "Paket"), h("span", null, (r.plan === "premium" ? "Premium" : "Standar") + " · berakhir " + fmt(r.end))),
        notes,
        h("div", { class: "btns" }, toggle)),
      h("div", { class: "card" },
        h("h3", null, "📊 Statistik"),
        h("div", { class: "grid2" },
          h("div", { class: "stat" }, h("b", null, num(r.round || 0)), h("span", null, "Putaran")),
          h("div", { class: "stat" }, h("b", null, num(r.groups || 0)), h("span", null, "Grup tujuan")),
          h("div", { class: "stat" }, h("b", { class: "pos" }, num((r.stats && r.stats.sent) || 0)), h("span", null, "Terkirim")),
          h("div", { class: "stat" }, h("b", { class: "neg" }, num((r.stats && r.stats.fail) || 0)), h("span", null, "Gagal"))),
        r.last ? h("p", { class: "muted", style: "margin-top:12px" }, "Putaran terakhir #" + num(r.last.round) + ": " + num(r.last.sent) + " terkirim, " + num(r.last.fail) + " gagal (" + fmt(r.last.at) + ")") : null,
        r.running && r.nextRoundAt ? h("p", { class: "muted" }, "Putaran berikutnya dalam ", cd(r.nextRoundAt)) : null,
        h("p", { class: "muted" }, "Delay " + m.cfg.delay + " dtk antar grup · jeda " + m.cfg.jeda + " menit per putaran"))
    );
  }

  // ------------------------------------------------------------ tab: TEKS
  function viewTeks() {
    var m = state.me, r = m.rental, c = m.cfg;
    if (!r) {
      return h("div", { class: "card" },
        h("p", null, "Anda perlu sewa aktif untuk mengisi teks promosi."),
        h("button", { class: "btn", onclick: function () { go("sewa"); } }, "🛒 Sewa Sekarang"));
    }
    var wrap = h("div", null,
      h("div", { class: "card" },
        h("p", { class: "muted" }, "Teks dikirim bergantian tiap putaran. Perubahan berlaku mulai putaran berikutnya."),
        r.plan === "standar" ? h("p", { class: "muted" }, "Paket Standar menambahkan otomatis di bawah teks: “" + c.watermark + "”") : null));

    for (var i = 0; i < c.maxTeks; i++) (function (i) {
      var counter = h("div", { class: "counter" }, state.drafts[i].length + "/" + c.maxLen);
      var ta = h("textarea", { maxlength: c.maxLen, placeholder: "Teks promosi " + (i + 1), value: state.drafts[i] });
      ta.addEventListener("input", function () {
        state.drafts[i] = ta.value;
        state.dirty[i] = true;
        counter.textContent = ta.value.length + "/" + c.maxLen;
      });
      var save = h("button", { class: "btn" }, "Simpan");
      var del = h("button", { class: "btn sec" }, "Hapus");
      save.addEventListener("click", function () {
        act(save, function () {
          return api("txt.set", { i: i, text: ta.value }).then(function () {
            state.dirty[i] = false;
            haptic("success");
            toast("Teks " + (i + 1) + " disimpan", "ok");
            return load();
          });
        });
      });
      del.addEventListener("click", function () {
        act(del, function () {
          return confirmBox("Hapus teks " + (i + 1) + "?").then(function (ok) {
            if (!ok) return;
            return api("txt.del", { i: i }).then(function () {
              state.dirty[i] = false;
              state.drafts[i] = "";
              toast("Teks dihapus", "ok");
              return load();
            });
          });
        });
      });
      wrap.appendChild(h("div", { class: "card" },
        h("h3", null, "Teks " + (i + 1), h("span", { class: "tag" }, r.texts[i] ? "TERISI" : "KOSONG")),
        ta, counter,
        h("div", { class: "btns" }, save, del)));
    })(i);
    return wrap;
  }

  // ------------------------------------------------------------ tab: SEWA
  function buy(plan, days) {
    var price = state.me.plans[plan][days];
    var label = (plan === "premium" ? "Premium" : "Standar") + " " + (days === 7 ? "7 hari" : "1 bulan");
    return confirmBox("Sewa " + label + " seharga " + rp(price) + " dari saldo?").then(function (ok) {
      if (!ok) return;
      return api("rent.buy", { plan: plan, days: days }).then(function (j) {
        haptic("success");
        toast(j.isNew ? "Sewa aktif! Isi teks promosi." : "Masa sewa diperpanjang", "ok");
        return load().then(function () { go(j.isNew ? "teks" : "home"); });
      });
    });
  }
  function viewSewa() {
    var m = state.me;
    var wrap = h("div", null,
      h("div", { class: "card" },
        kv("Saldo", rp(m.saldo)),
        kv("Akun tersedia", m.stok > 0 ? String(m.stok) : "Penuh"),
        m.rental ? h("p", { class: "muted", style: "margin-top:8px" }, "Anda sudah punya sewa aktif. Pembelian akan menambah masa sewa.") : null));

    [["standar", "Standar", "Lebih murah. Ada watermark di bawah teks."], ["premium", "Premium", "Tanpa watermark."]].forEach(function (p) {
      var b7 = h("button", { class: "btn sec" }, "7 hari · " + rp(m.plans[p[0]][7]));
      var b30 = h("button", { class: "btn" }, "1 bulan · " + rp(m.plans[p[0]][30]));
      b7.addEventListener("click", function () { act(b7, function () { return buy(p[0], 7); }); });
      b30.addEventListener("click", function () { act(b30, function () { return buy(p[0], 30); }); });
      wrap.appendChild(h("div", { class: "plan" },
        h("h4", null, p[1]),
        h("div", { class: "price" }, p[2]),
        h("div", { class: "btns" }, b7, b30)));
    });
    if (m.saldo < Math.min(m.plans.standar[7], m.plans.standar[30])) {
      wrap.appendChild(h("button", { class: "btn sec", onclick: function () { go("saldo"); } }, "💰 Saldo kurang — Deposit"));
    }
    return wrap;
  }

  // ------------------------------------------------------------ deposit (QRIS)
  function stopWatch() { if (state.depTimer) { clearInterval(state.depTimer); state.depTimer = null; } }
  function watchDeposit() {
    stopWatch();
    state.depTimer = setInterval(function () {
      if (!state.dep) return stopWatch();
      api("dep.status", { orderId: state.dep.orderId }).then(function (j) {
        if (j.status === "pending") return;
        stopWatch();
        var paid = j.status === "paid";
        toast(paid ? "Deposit diterima! 🎉" : "Tagihan " + (j.status === "expired" ? "kedaluwarsa" : "dibatalkan"), paid ? "ok" : "bad");
        haptic(paid ? "success" : "warning");
        state.dep = null;
        state.hist = null;
        return load();
      }).catch(function () {});
    }, 4000);
  }
  function copyText(t) {
    var s = String(t);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(s).then(function () { toast("Disalin", "ok"); }).catch(function () { toast(s); });
    } else { toast(s); }
  }
  function depositCard() {
    var d = state.dep;
    var chk = h("button", { class: "btn" }, "🔄 Cek Status");
    var can = h("button", { class: "btn sec" }, "Batalkan");
    chk.addEventListener("click", function () {
      act(chk, function () {
        return api("dep.status", { orderId: d.orderId }).then(function (j) {
          if (j.status === "pending") { toast("Belum ada pembayaran"); return; }
          state.dep = null; state.hist = null; stopWatch();
          toast(j.status === "paid" ? "Deposit diterima! 🎉" : "Tagihan " + j.status, j.status === "paid" ? "ok" : "bad");
          return load();
        });
      });
    });
    can.addEventListener("click", function () {
      act(can, function () {
        return confirmBox("Batalkan tagihan ini?").then(function (ok) {
          if (!ok) return;
          return api("dep.cancel", { orderId: d.orderId }).then(function () {
            state.dep = null; stopWatch(); toast("Tagihan dibatalkan"); return load();
          });
        });
      });
    });
    return h("div", { class: "card" },
      h("h3", null, "🧾 Tagihan Deposit", h("span", { class: "tag" }, "QRIS")),
      d.qr ? h("div", { class: "qrbox" }, h("img", { alt: "QRIS", src: d.qr })) : h("p", { class: "muted" }, "Gambar QR tidak tersedia, hubungi admin."),
      h("div", { class: "amount" },
        h("div", { class: "muted" }, "Bayar TEPAT (sudah termasuk kode unik)"),
        h("div", { class: "v" }, rp(d.finalAmount))),
      h("button", { class: "btn sec sm", style: "margin:0 auto 4px;display:block", onclick: function () { copyText(d.finalAmount); } }, "Salin nominal"),
      kv("Order", d.orderId),
      d.expiresAt ? kv("Berlaku sampai", fmt(d.expiresAt)) : null,
      h("div", { class: "btns" }, chk, can),
      h("p", { class: "muted", style: "margin-top:10px" }, "Saldo masuk otomatis setelah pembayaran berhasil. Halaman ini memeriksa status tiap 4 detik."));
  }
  function viewSaldo() {
    var m = state.me, c = m.cfg;
    var wrap = h("div", null, h("div", { class: "card" }, h("div", { class: "muted" }, "Saldo Anda"), h("div", { class: "big" }, rp(m.saldo))));

    if (state.dep) wrap.appendChild(depositCard());
    else {
      var input = h("input", { type: "number", inputmode: "numeric", placeholder: "Nominal lain (min " + rp(c.minDeposit) + ")", value: state.amount });
      var chips = h("div", { class: "chips" });
      (c.presets || []).forEach(function (n) {
        var ch = h("div", { class: "chip" + (String(state.amount) === String(n) ? " on" : "") }, rp(n));
        ch.addEventListener("click", function () { state.amount = String(n); render(); });
        chips.appendChild(ch);
      });
      input.addEventListener("input", function () { state.amount = input.value; });
      var go1 = h("button", { class: "btn" }, "Buat QRIS");
      go1.addEventListener("click", function () {
        act(go1, function () {
          return api("dep.create", { amount: Number(state.amount) }).then(function (j) {
            state.dep = j.deposit;
            haptic("success");
            watchDeposit();
            render();
          });
        });
      });
      wrap.appendChild(h("div", { class: "card" },
        h("h3", null, "💰 Deposit Saldo", h("span", { class: "tag" }, c.gateway || "QRIS")),
        c.pg ? null : h("p", null, badge("Pembayaran belum aktif — hubungi admin", "warn")),
        chips, input,
        h("div", { class: "btns" }, go1),
        h("p", { class: "muted", style: "margin-top:10px" }, "Pilih nominal lalu tekan Buat QRIS. Bayar sesuai nominal akhir (ada kode unik).")));
    }

    var list = h("div", { class: "list" }, h("div", { class: "muted" }, "Memuat…"));
    wrap.appendChild(h("div", { class: "card" }, h("h3", null, "📜 Riwayat Saldo"), list));
    var fill = function (items) {
      clear(list);
      if (!items || !items.length) { list.appendChild(h("div", { class: "muted" }, "Belum ada riwayat.")); return; }
      items.forEach(function (x) {
        list.appendChild(h("div", { class: "it" },
          h("span", { class: "t" }, fmt(x.t) + " · " + x.type),
          h("span", { class: x.amount >= 0 ? "pos" : "neg" }, (x.amount >= 0 ? "+" : "") + rp(x.amount))));
      });
    };
    if (state.hist) fill(state.hist);
    else api("hist").then(function (j) { state.hist = j.items; fill(j.items); }).catch(function () { clear(list); list.appendChild(h("div", { class: "muted" }, "Gagal memuat riwayat.")); });
    return wrap;
  }

  // ------------------------------------------------------------ kerangka
  // Ikon SVG inline (bukan emoji) supaya tampil sama di Android / iOS / desktop.
  var ICON = {
    home: '<svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.5 20v-5.5h5V20"/></svg>',
    teks: '<svg viewBox="0 0 24 24"><path d="M4 20h4l10-10a2.5 2.5 0 0 0-3.5-3.5L4.5 16.5 4 20z"/><path d="M13.5 7.5 16.5 10.5"/></svg>',
    sewa: '<svg viewBox="0 0 24 24"><path d="M4 6h2l2.2 10.2A2 2 0 0 0 10.2 18h7.3a2 2 0 0 0 2-1.6L21 9H7"/><circle cx="10.5" cy="20.5" r="1.2"/><circle cx="18" cy="20.5" r="1.2"/></svg>',
    saldo: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10.5h18"/><circle cx="16.5" cy="15" r="1.2"/></svg>',
  };
  var TABS = [["home", "Beranda"], ["teks", "Teks"], ["sewa", "Sewa"], ["saldo", "Saldo"]];
  function go(t) { state.tab = t; if (t === "saldo") state.hist = null; render(); window.scrollTo(0, 0); }
  function render() {
    if (!state.me) return;
    var body = state.tab === "teks" ? viewTeks() : state.tab === "sewa" ? viewSewa() : state.tab === "saldo" ? viewSaldo() : viewHome();
    var nav = h("div", { class: "nav" });
    TABS.forEach(function (t) {
      var b = h("button", {
        class: state.tab === t[0] ? "on" : "",
        "aria-label": t[1],
        "aria-current": state.tab === t[0] ? "page" : null,
        onclick: function () { go(t[0]); },
      });
      b.innerHTML = ICON[t[0]];           // markup internal, bukan data pengguna
      b.appendChild(document.createTextNode(t[1]));
      nav.appendChild(b);
    });
    mount(header(), body, nav);
  }
  function tick() {
    var els = document.querySelectorAll(".cd");
    for (var i = 0; i < els.length; i++) els[i].textContent = dur(Number(els[i].dataset.end) - nowMs());
  }

  // ------------------------------------------------------------ bottom sheet (info)
  function closeSheet() { sheetWrap.hidden = true; }
  document.getElementById("sheet-close").addEventListener("click", closeSheet);
  sheetWrap.addEventListener("click", function (e) { if (e.target === sheetWrap) closeSheet(); });

  // ------------------------------------------------------------ mulai
  // Mode "browser biasa" TIDAK didukung: tanpa initData server menolak (401) -> halaman menampilkan pesan.
  if (tg) {
    try { tg.ready(); tg.expand(); if (tg.enableClosingConfirmation) tg.enableClosingConfirmation(); } catch (e) {}
    try { if (tg.setHeaderColor) tg.setHeaderColor("bg_color"); } catch (e) {}
  }
  if (!tg || !tg.initData) {
    fatal("Buka lewat Telegram", "Mini App ini hanya bisa dibuka dari tombol di dalam bot Telegram. Buka bot, lalu tekan “Buka Mini App”.");
    return;
  }
  load();
  setInterval(tick, 1000);
  setInterval(function () { if (!document.hidden && state.me) load(true); }, 15000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && state.me) load(true); });
})();
