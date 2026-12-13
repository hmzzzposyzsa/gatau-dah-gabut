(function () {
  "use strict";
  // ==========================================================================
  //  KONSOL ADMIN - dibuka di BROWSER BIASA (di luar Telegram).
  //  Keamanan:
  //   - Halaman ini TIDAK memakai initData Telegram. Login = kata sandi admin
  //     (config.json > sewa > webapp_admin_pass di server bot).
  //   - Setelah login server mengirim TOKEN bertanda tangan (HMAC, 8 jam).
  //     Token disimpan di sessionStorage (hilang saat tab ditutup) - bukan localStorage.
  //   - Semua permintaan lewat /api/admin/* di domain yang sama; alamat server bot
  //     tidak pernah dikirim ke browser (proxy Cloudflare Pages).
  //   - Path halaman ini dirahasiakan (bawaan /admin, bisa diganti jadi /<path-rahasia>).
  // ==========================================================================

  var TOKEN_KEY = "ubot_admin_token";
  var state = { token: sessionStorage.getItem(TOKEN_KEY) || "", tab: "dash", dash: null, acc: null, tabLoaded: {} };

  var $ = function (id) { return document.getElementById(id); };
  var view = $("view");
  var toastEl = $("toast");

  function esc(s) { return String(s == null ? "" : s); }
  function rp(n) { var v = Math.round(Number(n) || 0); return "Rp" + v.toLocaleString("id-ID"); }
  function num(n) { return (Math.round(Number(n) || 0)).toLocaleString("id-ID"); }
  function dt(ts) {
    if (!ts) return "-";
    try { return new Date(ts).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { return "-"; }
  }
  var toastTimer;
  function toast(msg, kind) {
    toastEl.textContent = String(msg || "");
    toastEl.className = "show " + (kind || "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.className = ""; }, 3000);
  }

  // ---------------------------------------------------------------- API
  function api(action, body) {
    var headers = { "Content-Type": "application/json" };
    if (state.token) headers["X-Admin-Token"] = state.token;
    return fetch("/api/admin/" + action, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(body || {}),
      cache: "no-store",
      credentials: "omit",
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) {
        if (res.status === 401 && action !== "adm.login") { logout(true); throw new Error(j.error || "Sesi berakhir. Silakan masuk lagi."); }
        if (!res.ok || !j.ok) throw new Error(j.error || "Terjadi kesalahan (" + res.status + ")");
        return j;
      });
    });
  }

  // ---------------------------------------------------------------- elemen
  function el(tag, attrs) {
    var e = document.createElement(tag);
    var a = attrs || {};
    Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (v === false || v == null) return;
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else if (k === "html") e.innerHTML = v;
      else if (k.indexOf("on") === 0) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? "" : v);
    });
    for (var i = 2; i < arguments.length; i++) add(e, arguments[i]);
    return e;
  }
  function add(e, kid) {
    if (kid == null || kid === false) return;
    if (Array.isArray(kid)) { kid.forEach(function (k) { add(e, k); }); return; }
    e.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  function clear(e) { while (e.firstChild) e.removeChild(e.firstChild); }
  function panel() { return el("div", { class: "panel" }, Array.prototype.slice.call(arguments, 0)); }
  function kpi(label, value, kind) { return el("div", { class: "kpi " + (kind || "") }, el("div", { class: "l", text: label }), el("div", { class: "v", text: String(value) })); }
  function pill(t, k) { return el("span", { class: "pill " + (k || ""), text: t }); }
  // cols: string ATAU { label, hideSm }
  function table(cols, rows, emptyText) {
    if (!rows.length) return el("div", { class: "empty", text: emptyText || "Belum ada data." });
    var norm = cols.map(function (c) { return typeof c === "string" ? { label: c } : c; });
    var thead = el("thead", null, el("tr", null, norm.map(function (c) {
      return el("th", { class: c.hideSm ? "hide-sm" : null, text: c.label });
    })));
    var tbody = el("tbody", null, rows.map(function (r) {
      return el("tr", null, r.map(function (c, i) {
        return el("td", { class: norm[i] && norm[i].hideSm ? "hide-sm" : null }, c);
      }));
    }));
    return el("div", { class: "scroll" }, el("table", null, thead, tbody));
  }
  function btn(label, cls, fn) {
    var b = el("button", { class: "btn " + (cls || "sm") }, label);
    b.addEventListener("click", function () {
      if (b.disabled) return;
      b.disabled = true;
      Promise.resolve().then(fn).catch(function (e) { toast(e.message, "bad"); }).then(function () { b.disabled = false; });
    });
    return b;
  }

  // ---------------------------------------------------------------- auth
  function showLogin() { $("login").hidden = false; $("console").hidden = true; setTimeout(function () { $("pass").focus(); }, 60); }
  function showConsole() { $("login").hidden = true; $("console").hidden = false; }
  function logout(silent) {
    state.token = "";
    sessionStorage.removeItem(TOKEN_KEY);
    showLogin();
    if (!silent) toast("Anda sudah keluar");
  }
  $("login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var b = $("login-btn");
    var err = $("login-err");
    err.hidden = true;
    b.disabled = true;
    api("adm.login", { pass: $("pass").value }).then(function (j) {
      state.token = j.token;
      sessionStorage.setItem(TOKEN_KEY, j.token);
      $("pass").value = "";
      showConsole();
      boot();
      toast("Berhasil masuk", "ok");
    }).catch(function (e2) {
      err.textContent = e2.message;
      err.hidden = false;
    }).then(function () { b.disabled = false; });
  });
  $("logout").addEventListener("click", function () { logout(); });
  var pwT = $("pw-toggle");
  if (pwT) pwT.addEventListener("click", function () {
    var f = $("pass");
    f.type = f.type === "password" ? "text" : "password";
    f.focus();
  });
  $("refresh").addEventListener("click", function () { loadTab(state.tab, true); });

  // ---------------------------------------------------------------- tab
  Array.prototype.forEach.call($("tabs").querySelectorAll("button"), function (b) {
    b.addEventListener("click", function () {
      Array.prototype.forEach.call($("tabs").querySelectorAll("button"), function (x) { x.classList.remove("on"); });
      b.classList.add("on");
      loadTab(b.dataset.tab);
    });
  });
  function setActiveTab(t) {
    Array.prototype.forEach.call($("tabs").querySelectorAll("button"), function (x) { x.classList.toggle("on", x.dataset.tab === t); });
  }
  function loading() { clear(view); view.appendChild(el("div", { class: "loading", text: "Memuat…" })); }
  function fail(e) { clear(view); view.appendChild(panel(el("h2", { text: "Gagal memuat" }), el("p", { class: "hint", text: e.message }), btn("Coba lagi", "sec", function () { return loadTab(state.tab); }))); }

  function loadTab(tab, force) {
    state.tab = tab;
    setActiveTab(tab);
    loading();
    var fn = TABS[tab];
    if (!fn) return;
    Promise.resolve().then(fn).catch(fail);
  }

  // ---------------------------------------------------------------- RINGKASAN
  function renderDash(d) {
    d = d || {};
    d.stock = d.stock || { siap: 0, disewa: 0, pemanasan: 0, rusak: 0 };
    d.rentList = d.rentList || [];
    d.depList = d.depList || [];
    d.usersList = d.usersList || [];
    clear(view);
    view.appendChild(el("div", { class: "cards" },
      kpi("Sewa aktif", d.rentals, d.rentals ? "ok" : ""),
      kpi("Akun siap", d.stock.siap, d.stock.siap ? "ok" : "warn"),
      kpi("Akun disewa", d.stock.disewa),
      kpi("Grup master", d.groups),
      kpi("Deposit pending", d.depositsPending, d.depositsPending ? "warn" : ""),
      kpi("Total pengguna", d.users),
      kpi("Total saldo", rp(d.saldoTotal)),
      kpi("Gateway", d.gateway || "-", d.pg ? "ok" : "bad")));

    view.appendChild(panel(
      el("h2", { text: "Sewa Aktif" }),
      table(["Sewa", "Penyewa", { label: "Paket", hideSm: true }, "Sisa", "Status BC", { label: "Terkirim", hideSm: true }],
        d.rentList.map(function (r) {
          return [
            el("span", { class: "mono nowrap", text: r.id }),
            el("div", null, el("div", { class: "nowrap", text: r.user }), el("div", { class: "mono", text: r.userId })),
            el("span", { class: "nowrap", text: r.plan }),
            el("span", { class: "nowrap", text: dt(r.end) }),
            r.running ? pill("BERJALAN", "ok") : pill("BERHENTI"),
            el("span", { class: "num", text: num(r.sent) + " / " + num(r.fail) + " gagal" }),
          ];
        }), "Belum ada sewa aktif.")));

    view.appendChild(panel(
      el("h2", { text: "Deposit Menunggu" }),
      table(["Order", "Penyewa", "Nominal", { label: "Dibuat", hideSm: true }],
        (d.depList || []).map(function (x) {
          return [el("span", { class: "mono nowrap", text: x.orderId }), el("span", { class: "mono", text: x.userId }), el("span", { class: "num", text: rp(x.amount) }), el("span", { class: "nowrap", text: dt(x.createdAt) })];
        }), "Tidak ada deposit menunggu.")));
  }

  // ---------------------------------------------------------------- SEWA
  function renderRent(items) {
    clear(view);
    view.appendChild(panel(
      el("h2", { text: "Sewa Aktif (" + items.length + ")" }),
      table(["Sewa", "Penyewa", { label: "Paket", hideSm: true }, { label: "Akun", hideSm: true }, "Sisa", { label: "Terkirim", hideSm: true }, ""],
        items.map(function (r) {
          var toggle = btn(r.running ? "Stop BC" : "Mulai BC", r.running ? "bad" : "ok", function () {
            return api("adm.rent.stop", { id: r.id, op: "toggle" }).then(function () { toast("Status BC diubah", "ok"); return loadTab("rent"); });
          });
          var end = btn("Akhiri", "sec", function () {
            if (!confirm("Akhiri sewa " + r.id + " untuk " + r.user + "?")) return;
            return api("adm.rent.stop", { id: r.id, op: "end" }).then(function () { toast("Sewa diakhiri", "ok"); return loadTab("rent"); });
          });
          return [
            el("span", { class: "mono nowrap", text: r.id }),
            el("div", null, el("div", { class: "nowrap", text: r.user }), el("div", { class: "mono", text: r.userId })),
            el("span", { class: "nowrap", text: r.plan }),
            el("span", { class: "nowrap", text: r.accountId || "-" }),
            el("span", { class: "nowrap", text: dt(r.end) }),
            el("span", { class: "num", text: num(r.sent) + " / " + num(r.fail) }),
            el("td", { class: "actions" }, toggle, end),
          ];
        }), "Belum ada sewa aktif.")));
  }

  // ---------------------------------------------------------------- DEPOSIT
  function renderDep(j) {
    clear(view);
    view.appendChild(panel(
      el("h2", { text: "Deposit Menunggu (" + j.pending.length + ")" }),
      table(["Order", "Penyewa", "Nominal", { label: "Berlaku", hideSm: true }, ""],
        j.pending.map(function (x) {
          var chk = btn("Cek", "sec", function () {
            return api("adm.dep.act", { orderId: x.orderId, op: "check" }).then(function (r) { toast("Status gateway: " + (r.gateway || r.status), "ok"); return loadTab("dep"); });
          });
          var paid = btn("Tandai Lunas", "ok", function () {
            if (!confirm("Tandai " + x.orderId + " lunas dan tambahkan saldo " + rp(x.amount) + "?")) return;
            return api("adm.dep.act", { orderId: x.orderId, op: "paid" }).then(function () { toast("Saldo ditambahkan", "ok"); return loadTab("dep"); });
          });
          var cancel = btn("Batal", "bad", function () {
            if (!confirm("Batalkan tagihan " + x.orderId + "?")) return;
            return api("adm.dep.act", { orderId: x.orderId, op: "cancel" }).then(function () { toast("Tagihan dibatalkan", "ok"); return loadTab("dep"); });
          });
          return [
            el("span", { class: "mono nowrap", text: x.orderId }),
            el("div", null, el("div", { class: "nowrap", text: x.user }), el("div", { class: "mono", text: x.userId })),
            el("span", { class: "num", text: rp(x.amount) }),
            el("span", { class: "nowrap", text: dt(x.expiresAt) }),
            el("td", { class: "actions" }, chk, paid, cancel),
          ];
        }), "Tidak ada deposit menunggu.")));
  }

  // ---------------------------------------------------------------- AKUN STOK
  function renderAcc(j) {
    clear(view);
    var addBtn = btn("➕ Tambah Akun (lewat bot)", "sec", function () {
      alert("Tambah akun butuh kode OTP Telegram, jadi harus lewat chat bot.\nBuka bot > Panel Sewa BC > Tambah Akun.");
    });
    view.appendChild(panel(
      el("h2", { text: "Akun Stok (" + j.items.length + ") • " + j.total + " grup master" }),
      addBtn,
      table(["Akun", "Status", "Grup siap", { label: "Bermasalah", hideSm: true }, { label: "Join", hideSm: true }, { label: "Hari ini", hideSm: true }, ""],
        j.items.map(function (a) {
          var join = btn("Join", "sec", function () {
            return api("adm.acc.act", { id: a.id, op: "join" }).then(function () { toast("Join dimulai", "ok"); return loadTab("acc"); });
          });
          var stop = btn("Stop", "sec", function () {
            return api("adm.acc.act", { id: a.id, op: "stopjoin" }).then(function () { toast("Join dihentikan", "ok"); return loadTab("acc"); });
          });
          var ready = btn("Siap", "ok", function () {
            return api("adm.acc.act", { id: a.id, op: "ready" }).then(function () { toast("Ditandai siap", "ok"); return loadTab("acc"); });
          });
          var reset = btn("Reset", "sec", function () {
            return api("adm.acc.act", { id: a.id, op: "reset" }).then(function () { toast("Grup bermasalah direset", "ok"); return loadTab("acc"); });
          });
          var del = btn("Hapus", "bad", function () {
            if (!confirm("Hapus akun " + a.id + "? Sesi login dicabut dari Telegram.")) return;
            return api("adm.acc.act", { id: a.id, op: "del" }).then(function () { toast("Akun dihapus", "ok"); return loadTab("acc"); });
          });
          var kind = a.status === "siap" ? "ok" : a.status === "rusak" ? "bad" : a.status === "disewa" ? "" : "warn";
          return [
            el("div", null, el("b", { text: a.id }), el("div", { class: "mono", text: a.username ? "@" + a.username : (a.name || "") })),
            pill(a.status || "-", kind),
            el("span", { class: "num", text: num(a.ok) + "/" + num(a.total) }),
            el("span", { class: "num", text: num(a.bad) }),
            a.joining ? pill("BERJALAN", "ok") : pill("BERHENTI"),
            el("span", { class: "num", text: num(a.joinedToday) }),
            el("td", { class: "actions" }, join, stop, ready, reset, del),
          ];
        }), "Belum ada akun stok. Tambah lewat chat bot.")));
  }

  // ---------------------------------------------------------------- PENGGUNA
  function renderUser() {
    clear(view);
    var input = el("input", { type: "text", placeholder: "ID Telegram (angka), mis. 123456789", inputmode: "numeric" });
    var out = el("div");
    var look = btn("Cari Pengguna", "sm", function () {
      var id = input.value.trim();
      if (!/^\d{3,15}$/.test(id)) { toast("ID harus angka", "bad"); return; }
      return api("adm.user.get", { id: id }).then(function (j) { renderUserResult(j, out); });
    });
    view.appendChild(panel(el("h2", { text: "Cari & Kelola Pengguna" }), input, el("div", { style: "margin-top:10px" }, look), out));

    var users = state.dash ? state.dash.usersList : [];
    view.appendChild(panel(
      el("h2", { text: "Pengguna Terakhir" }),
      table(["ID", "Saldo", "Status"],
        users.map(function (u) {
          return [el("span", { class: "mono", text: u.id }), rp(u.saldo), u.banned ? pill("DIBLOKIR", "bad") : pill("AKTIF", "ok")];
        }), "Belum ada data. Muat Ringkasan dulu.")));
  }
  function renderUserResult(j, out) {
    clear(out);
    var amount = el("input", { type: "number", placeholder: "Jumlah saldo (+/-), mis. 25000" });
    var note = el("input", { type: "text", placeholder: "Catatan (opsional)" });
    var add = btn("Terapkan Saldo", "ok", function () {
      var n = Number(amount.value);
      if (!Number.isInteger(n) || n === 0) { toast("Jumlah harus angka, tidak boleh 0", "bad"); return; }
      return api("adm.user.saldo", { id: j.id, amount: n, note: note.value }).then(function (r) {
        toast("Saldo sekarang " + rp(r.saldo), "ok");
        amount.value = ""; note.value = "";
        return api("adm.user.get", { id: j.id }).then(function (j2) { renderUserResult(j2, out); });
      });
    });
    var ban = btn(j.banned ? "Buka Blokir" : "Blokir Pengguna", j.banned ? "sec" : "bad", function () {
      return api("adm.user.ban", { id: j.id, ban: !j.banned }).then(function () { toast("Status blokir diubah", "ok"); return api("adm.user.get", { id: j.id }).then(function (j2) { renderUserResult(j2, out); }); });
    });
    out.appendChild(el("div", { class: "sep" }));
    out.appendChild(el("div", { class: "grid2" },
      el("div", null,
        el("div", { class: "mono", text: "ID " + j.id }),
        el("div", { text: j.name }),
        el("div", { style: "margin-top:6px" }, "Saldo: ", el("b", { text: rp(j.saldo) })),
        el("div", { style: "margin-top:6px" }, j.banned ? pill("DIBLOKIR", "bad") : pill("AKTIF", "ok")),
        j.rental ? el("div", { class: "mono", style: "margin-top:6px" }, "Sewa " + j.rental.id + " · " + j.rental.plan + " · s.d. " + dt(j.rental.end)) : null),
      el("div", null,
        el("label", { class: "f" }, "Ubah saldo", amount),
        el("label", { class: "f" }, "Catatan", note),
        el("div", { style: "display:flex;gap:8px" }, add, ban))));
    if (j.ledger && j.ledger.length) {
      out.appendChild(el("div", { class: "sep" }));
      out.appendChild(el("h2", { text: "Riwayat Saldo" }));
      out.appendChild(table(["Waktu", "Jenis", "Jumlah", "Catatan"],
        j.ledger.map(function (x) {
          return [dt(x.t), x.type, (x.amount >= 0 ? "+" : "") + rp(x.amount), x.note || "-"];
        })));
    }
  }

  // ---------------------------------------------------------------- PENGATURAN
  function renderSet(j) {
    clear(view);
    var numWrap = el("div", { class: "grid2" });
    Object.keys(j.num).forEach(function (k) {
      var inp = el("input", { type: "number", value: String(j.num[k]), min: String(j.mins[k]) });
      var save = btn("Simpan", "sm", function () {
        return api("adm.settings.set", { key: k, value: Number(inp.value) }).then(function () { toast(j.labels[k] + " disimpan", "ok"); });
      });
      numWrap.appendChild(el("div", null, el("label", { class: "f", text: j.labels[k] }), el("div", { style: "display:flex;gap:8px" }, inp, save)));
    });
    view.appendChild(panel(el("h2", { text: "Pengaturan Sewa" }), numWrap));

    var hargaWrap = el("div", { class: "grid2" });
    ["standar7", "standar30", "premium7", "premium30"].forEach(function (k) {
      var inp = el("input", { type: "number", value: String(j.harga[k]), min: "1000" });
      var save = btn("Simpan", "sm", function () {
        return api("adm.settings.set", { key: "harga." + k, value: Number(inp.value) }).then(function () { toast("Harga " + k + " disimpan", "ok"); });
      });
      hargaWrap.appendChild(el("div", null, el("label", { class: "f", text: "Harga " + k }), el("div", { style: "display:flex;gap:8px" }, inp, save)));
    });
    view.appendChild(panel(el("h2", { text: "Harga Paket" }), hargaWrap));

    var wm = el("input", { type: "text", value: j.watermark });
    var wmSave = btn("Simpan Watermark", "sm", function () {
      return api("adm.settings.set", { key: "watermark", value: wm.value }).then(function () { toast("Watermark disimpan", "ok"); });
    });
    var kata = el("div", { class: "mono" }, (j.kata || []).join(" · ") || "belum ada");
    var kataIn = el("input", { type: "text", placeholder: "tambah kata terlarang" });
    var kataAdd = btn("Tambah", "sm", function () {
      if (!kataIn.value.trim()) return;
      return api("adm.settings.set", { key: "kata.add", value: kataIn.value }).then(function () { toast("Kata ditambahkan", "ok"); return loadTab("set"); });
    });
    var kataDel = btn("Hapus", "sm sec", function () {
      if (!kataIn.value.trim()) return;
      return api("adm.settings.set", { key: "kata.del", value: kataIn.value }).then(function () { toast("Kata dihapus", "ok"); return loadTab("set"); });
    });
    view.appendChild(panel(
      el("h2", { text: "Watermark & Kata Terlarang" }),
      el("label", { class: "f" }, "Watermark paket Standar", wm),
      el("div", { style: "margin-bottom:12px" }, wmSave),
      el("label", { class: "f" }, "Kata terlarang"),
      kata,
      el("div", { style: "display:flex;gap:8px;margin-top:8px" }, kataIn, kataAdd, kataDel)));

    var up = el("input", { type: "file", accept: ".txt,text/plain" });
    var upBtn = btn("Unggah Daftar Grup", "sm", function () {
      var f = up.files && up.files[0];
      if (!f) { toast("Pilih file .txt dulu", "bad"); return; }
      if (f.size > 280 * 1024) { toast("File terlalu besar (maks 280 KB)", "bad"); return; }
      return f.text().then(function (text) {
        return api("adm.groups.upload", { text: text }).then(function (r) {
          toast("Daftar grup disimpan: " + r.count + " grup", "ok");
          return loadTab("set");
        });
      });
    });
    view.appendChild(panel(
      el("h2", { text: "Daftar Grup (master)" }),
      el("p", { class: "hint" }, "Satu link/username grup per baris. Maks 3000 grup per file."),
      up, el("div", { style: "margin-top:10px" }, upBtn)));
  }

  // ---------------------------------------------------------------- GATEWAY
  function renderGw(j) {
    clear(view);
    var test = btn("Tes Koneksi Gateway", "sm", function () {
      return api("adm.gw.test").then(function (r) { toast("Gateway OK: " + (r.label || r.provider) + " · " + (r.note || ""), "ok"); });
    });
    view.appendChild(panel(
      el("h2", { text: "Payment Gateway" }),
      el("div", { class: "grid2" },
        el("div", null,
          el("label", { class: "f" }, "Provider aktif"),
          el("div", { style: "font-size:20px;font-weight:800" }, j.gateway || "-"),
          el("p", { class: "hint" }, "KiPay adalah gateway utama (QRIS otomatis). API key disimpan di server bot (config.json > kipay) dan tidak pernah dikirim ke browser."),
          el("label", { class: "f" }, "Status"),
          el("div", { style: "margin-bottom:12px" }, j.pg ? pill("AKTIF", "ok") : pill("BELUM DIISI", "bad")),
          test),
        el("div", null,
          el("label", { class: "f" }, "Webhook URL untuk dashboard KiPay"),
          el("div", { class: "mono", style: "word-break:break-all;margin-bottom:8px" }, location.origin.replace(/\/\/$/, "") + "/api/webhook-kipay"),
          btn("Salin Webhook URL", "sm sec", function () {
            var u = location.origin.replace(/\/$/, "") + "/api/webhook-kipay";
            if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { toast("Webhook URL disalin", "ok"); }).catch(function () { toast(u); });
            else toast(u);
          }),
          el("p", { class: "hint", style: "margin-top:10px" }, "Tempel URL di atas pada dashboard kipay.biz.id > project > Webhook URL. Secret webhook = kipay.webhook_secret di config.json server bot."),
          el("label", { class: "f" }, "Path webhook di server bot"),
          el("div", { class: "mono" }, "/api/webhook-kipay  (cadangan: /api/webhook-pg)")))));
  }

  // ---------------------------------------------------------------- tabel tab
  var TABS = {
    dash: function () {
      return api("adm.dash").then(function (d) { state.dash = d; $("brand-name").textContent = (d.brand || "UBOT") + " · Admin"; renderDash(d); });
    },
    rent: function () { return api("adm.rent.list").then(function (j) { renderRent(j.items); }); },
    dep: function () { return api("adm.dep.list").then(renderDep); },
    acc: function () { return api("adm.acc.list").then(renderAcc); },
    user: function () {
      if (state.dash) return renderUser();
      return api("adm.dash").then(function (d) { state.dash = d; renderUser(); });
    },
    set: function () { return api("adm.settings.get").then(renderSet); },
    gw: function () {
      if (state.dash) return renderGw(state.dash);
      return api("adm.dash").then(function (d) { state.dash = d; renderGw(d); });
    },
  };

  // ---------------------------------------------------------------- mulai
  function boot() {
    loadTab("dash");
    setInterval(function () { if (!document.hidden && state.token) api("adm.dash").then(function (d) { state.dash = d; }).catch(function () {}); }, 30000);
  }
  if (state.token) { showConsole(); boot(); }
  else showLogin();
})();
