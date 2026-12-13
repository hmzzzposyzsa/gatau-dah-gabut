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
  function topbar() {
    var u = S.me.user || {}, initial = String(u.name || "?").trim().charAt(0).toUpperCase() || "?";
    return h("div", { class: "topbar" },
      h("div", { class: "ava" }, initial),
      h("div", { class: "who" },
        h("div", { class: "nm" }, u.name || "Pengguna"),
        h("div", { class: "sb" }, (u.username ? "@" + u.username : "ID " + (u.id || "-")) + " · " + brand())),
      h("div", { class: "chip-gw" }, S.me.cfg.gateway || "QRIS"));
  }

  // banner: bisa diatur owner lewat config (sewa_bc.webapp.banner)
  function banner() {
    var b = (S.me.cfg && S.me.cfg.banner) || null;
    // banner gambar (kalau owner mengisi URL gambar)
    if (b && b.gambar) {
      var box = h("div", { class: "banner has-img" },
        h("img", { src: b.gambar, alt: b.judul || "Banner", loading: "lazy" }));
      var ov = h("div", { class: "ov" });
      if (b.label) ov.appendChild(h("div", { class: "kick" }, b.label));
      if (b.judul) ov.appendChild(h("h2", null, b.judul));
      if (b.teks) ov.appendChild(h("p", null, b.teks));
      box.appendChild(ov);
      return box;
    }
    // banner teks (bawaan): menyesuaikan keadaan pengguna
    var r = S.me.rental;
    var label, judul, teks, aksi;
    if (!r) {
      // belum sewa: banner promosi, satu CTA utama
      label = "Jasa Sebar Telegram";
      judul = "Promosi otomatis ke ratusan grup";
      teks = "Isi teks sekali, sistem yang menyebar. Mulai dari Rp15.000.";
      aksi = [["Mulai Sewa", function () { go("sewa"); }], ["Lihat Paket", function () { go("role"); }, true]];
    } else if (!r.running) {
      label = "Berhenti";
      judul = "Siaran Anda sedang berhenti";
      teks = "Teks promosi tetap tersimpan. Lanjutkan kapan saja.";
      aksi = [["Mulai Siaran", function () { go("home"); }, true]];
    } else {
      // sedang berjalan: JANGAN ulangi masa aktif (sudah ada di kartu Status Sewa).
      // banner = pengingat yang berguna saja, satu CTA.
      var sisa = r.end - nowMs();
      var kosong = 0;
      (r.texts || []).forEach(function (t) { if (!t || !String(t).trim()) kosong++; });
      if (sisa < 2 * 86400000) {
        label = "Segera berakhir";
        judul = "Masa aktif tinggal " + dur(sisa);
        teks = "Perpanjang sekarang supaya siaran tidak terputus.";
        aksi = [["Perpanjang", function () { go("sewa"); }]];
      } else if (kosong > 0) {
        label = "Saran";
        judul = kosong + " slot teks masih kosong";
        teks = "Isi lebih dari satu teks supaya promosi tidak terlihat berulang.";
        aksi = [["Isi Teks", function () { go("teks"); }]];
      } else {
        label = "Semua siap";
        judul = "Siaran berjalan normal";
        teks = "Tidak ada yang perlu dilakukan. Pantau hasil di tab Sewa.";
        aksi = [["Lihat Sewa", function () { go("sewa"); }, true]];
      }
    }
    if (b) {
      // owner menimpa isi banner: CTA lama jadi tidak relevan, ganti netral
      var ditimpa = false;
      if (b.label) { label = b.label; ditimpa = true; }
      if (b.judul) { judul = b.judul; ditimpa = true; }
      if (b.teks) { teks = b.teks; ditimpa = true; }
      if (ditimpa) aksi = [["Lihat Paket", function () { go("role"); }, true]];
    }
    var box = h("div", { class: "banner" },
      h("div", { class: "kick" }, label),
      h("h2", null, judul),
      h("p", null, teks));
    if (aksi && aksi.length) {
      var row = h("div", { class: "act" });
      aksi.forEach(function (a) {
        var btn = h("button", { class: "btn" + (a[2] ? " sec" : ""), type: "button" }, a[0]);
        btn.addEventListener("click", function () { tap(); a[1](); });
        row.appendChild(btn);
      });
      box.appendChild(row);
    }
    return box;
  }

  function trustRow() {
    return h("div", { class: "tiny", style: "margin:0 2px var(--gap-lg)" },
      "Pembayaran aman via " + (S.me.cfg.gateway || "QRIS") + " · saldo masuk otomatis");
  }
  function balanceCard() {
    var dep = h("button", { class: "btn" }, "Top Up");
    dep.addEventListener("click", function () { tap(); go("saldo"); });
    var tarik = h("button", { class: "btn sec" }, "Riwayat");
    tarik.addEventListener("click", function () { tap(); S.hist = null; go("saldo"); });
    return h("div", { class: "balance" },
      h("div", { class: "lbl" }, "Saldo Anda"),
      h("div", { class: "val" }, rp(S.me.saldo)),
      h("div", { class: "row2" }, dep, tarik));
  }
  function quickActions() {
    var items = [
      ["sewa", "Sewa", function () { go("sewa"); }],
      ["role", "Beli Role", function () { go("role"); }],
      ["teks", "Teks Promo", function () { go("teks"); }],
      ["info", "Bantuan", function () { go("bantuan"); }],
    ];
    var wrap = h("div", { class: "sect" },
      h("div", { class: "sect-h" }, "Aksi Cepat"));
    wrap.appendChild(h("div", { class: "quick" }, items.map(function (it) {
      var b = h("button", { type: "button" }, h("div", { class: "ic" }, icon(it[0])), h("div", { class: "lb" }, it[1]));
      b.addEventListener("click", function () { tap(); it[2](); });
      return b;
    })));
    return wrap;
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
    out.push(topbar(), banner(), balanceCard(), trustRow(), quickActions());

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

    var toggle = h("button", { class: "btn " + (r.running ? "danger-outline" : "ok") },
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
      h("div", { class: "stats" },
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
      return [topbar(), card("Perlu sewa aktif", "info",
        h("p", { class: "muted" }, "Anda perlu sewa aktif untuk mengisi teks promosi."),
        (function () { var b = h("button", { class: "btn" }, "Sewa Sekarang"); b.addEventListener("click", function () { go("sewa"); }); return h("div", { class: "btns" }, b); })())];
    }
    var out = [topbar(),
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
    var out = [topbar(), balanceCard(), trustRow()];
    out.push(card("Pilih Paket", "sewa", m.rental ? "PERPANJANG" : null,
      m.rental ? h("p", { class: "tiny", style: "margin:0 0 10px" }, "Anda sudah punya sewa aktif — pembelian menambah masa sewa.") : null));

    [["standar", "Standar", "Lebih hemat · ada watermark", false], ["premium", "Premium", "Tanpa watermark · lebih profesional", true]].forEach(function (p) {
      var b7 = h("button", { class: "btn sec" }, h("span", null, "7 Hari"), h("small", null, rp(m.plans[p[0]][7])));
      var b30 = h("button", { class: "btn" }, h("span", null, "30 Hari"), h("small", null, rp(m.plans[p[0]][30])));
      b7.addEventListener("click", function () { act(b7, function () { return buy(p[0], 7); }); });
      b30.addEventListener("click", function () { act(b30, function () { return buy(p[0], 30); }); });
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
    var out = [topbar(), balanceCard(), trustRow()];
    var list = S.roles || [];
    if (!list.length) {
      out.push(card("Beli Role", "role",
        h("p", { class: "muted" }, "Memuat daftar role…"),
        (function () { var b = h("button", { class: "btn sec" }, "Muat Ulang"); b.addEventListener("click", function () { act(b, function () { S.roles = null; return api("role.list").then(function (j) { S.roles = j.items || []; render(); }); }); }); return h("div", { class: "btns" }, b); })()));
      if (!S.roles) {
        api("role.list").then(function (j) { S.roles = j.items || []; render(); }).catch(function (e) {
          S.roles = [];
          out = [topbar(), balanceCard(), card("Beli Role", "role", h("p", { class: "muted" }, e.message))];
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

  // ------------------------------------------------------------ tab: BANTUAN
  function viewBantuan() {
    var m = S.me;
    return [topbar(),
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
    var out = [topbar()];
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

  // ------------------------------------------------------------ kerangka
  var TABS = [["home", "Beranda"], ["teks", "Teks"], ["sewa", "Sewa"], ["role", "Role"], ["saldo", "Saldo"]];
  var TAB_ICON = { home: "home", teks: "teks", sewa: "sewa", role: "role", saldo: "saldo" };
  function go(t) { S.tab = t; if (t === "saldo") S.hist = null; render(); window.scrollTo(0, 0); }
  function render() {
    if (!S.me) return;
    var body = S.tab === "teks" ? viewTeks() : S.tab === "sewa" ? viewSewa() : S.tab === "role" ? viewRole()
      : S.tab === "saldo" ? viewSaldo() : S.tab === "bantuan" ? viewBantuan() : viewHome();
    var nav = h("div", { class: "nav" });
    TABS.forEach(function (t) {
      var b = h("button", { class: S.tab === t[0] ? "on" : "", "aria-label": t[1], "aria-current": S.tab === t[0] ? "page" : null });
      b.innerHTML = I[TAB_ICON[t[0]]] || "";
      b.appendChild(document.createTextNode(t[1]));
      b.addEventListener("click", function () { tap(); go(t[0]); });
      nav.appendChild(b);
    });
    var frag = h("div");
    body.forEach(function (x) { add(frag, x); });
    mount(frag, nav);
  }
  function tick() {
    var els = document.querySelectorAll(".cd");
    for (var i = 0; i < els.length; i++) els[i].textContent = dur(Number(els[i].dataset.end) - nowMs());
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
  setInterval(tick, 1000);
  setInterval(function () { if (!document.hidden && S.me) load(true); }, 15000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && S.me) load(true); });
})();
