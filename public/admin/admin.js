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
  var state = { token: sessionStorage.getItem(TOKEN_KEY) || "", tab: "dash", dash: null, acc: null, tabLoaded: {}, cfg: null, ban: null, banQ: "" };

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
  // render(daftar node) — dipakai tab baru
  function render(nodes) { clear(view); (nodes || []).forEach(function (n) { add(view, n); }); }
  // modal sederhana
  function closeModal() { var m = document.getElementById("modal"); if (m) m.remove(); }
  function openModal(judul, isi) {
    closeModal();
    var box = el("div", { class: "panel modal", id: "modal" },
      el("div", { class: "modal-head" }, el("h3", { text: judul }),
        btn("✕", "ghost sm", function () { closeModal(); })),
      el("div", { class: "modal-body" }, isi));
    var bg = el("div", { class: "modal-bg", id: "modal-bg" }, box);
    bg.addEventListener("click", function (e) { if (e.target === bg) closeModal(); });
    document.body.appendChild(bg);
  }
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
  // ---------------------------------------------------------------- CONFIG (semua config.json)
  var CFG_GROUPS = [
    { judul: "Identitas", kunci: ["identitas.brand", "identitas.dashboard_title", "identitas.developer_url", "identitas.channel_url", "identitas.shop_url"] },
    { judul: "Telegram", kunci: ["telegram.owner_ids", "telegram.approval_group_id", "telegram.notify_channel_id"] },
    { judul: "Tampilan", kunci: ["tampilan.lang", "tampilan.prefix", "tampilan.premium_emoji", "tampilan.start_loading_ms", "tampilan.use_wss", "tampilan.debug_cmd"] },
    { judul: "Waktu & Uang", kunci: ["waktu_dan_uang.timezone_offset", "waktu_dan_uang.timezone_label", "waktu_dan_uang.currency"] },
    { judul: "Paket & Role", kunci: ["paket_dan_role.default_paket", "paket_dan_role.default_days"] },
    { judul: "Pembayaran (KiPay)", kunci: ["pembayaran.kipay.api_key", "pembayaran.kipay.webhook_secret", "pembayaran.kipay.base_url"] },
    { judul: "Mesin Siaran", kunci: ["sewa_bc.mesin.delay_grup", "sewa_bc.mesin.jeda_menit", "sewa_bc.mesin.max_panjang", "sewa_bc.mesin.foto_aktif", "sewa_bc.mesin.foto_maks_mb"] },
    { judul: "Filter Konten", kunci: ["sewa_bc.filter.aktif", "sewa_bc.filter.mode", "sewa_bc.filter.tolak_link", "sewa_bc.filter.maks_link_per_teks", "sewa_bc.filter.maks_emoji_per_teks"] },
    { judul: "Blokir Otomatis", kunci: ["sewa_bc.fraud.aktif", "sewa_bc.fraud.ambang", "sewa_bc.fraud.durasi_jam"] },
    { judul: "Mini App", kunci: ["sewa_bc.webapp.url", "sewa_bc.webapp.short_name", "sewa_bc.webapp.proxy_secret", "sewa_bc.webapp.admin_path", "sewa_bc.webapp.admin_pass", "sewa_bc.webapp.max_age"] },
  ];
  var LABEL = {
    "identitas.brand": "Nama brand", "identitas.dashboard_title": "Judul dashboard",
    "identitas.developer_url": "URL developer", "identitas.channel_url": "URL channel", "identitas.shop_url": "URL toko",
    "telegram.owner_ids": "Owner IDs (pisah koma)", "telegram.approval_group_id": "Grup persetujuan",
    "telegram.notify_channel_id": "Channel notifikasi",
    "tampilan.lang": "Bahasa", "tampilan.prefix": "Prefiks perintah", "tampilan.premium_emoji": "Emoji premium",
    "tampilan.start_loading_ms": "Loading /start (ms)", "tampilan.use_wss": "Pakai WSS", "tampilan.debug_cmd": "Perintah debug",
    "waktu_dan_uang.timezone_offset": "Offset zona (jam)", "waktu_dan_uang.timezone_label": "Label zona", "waktu_dan_uang.currency": "Mata uang",
    "paket_dan_role.default_paket": "Paket bawaan", "paket_dan_role.default_days": "Hari bawaan",
    "pembayaran.kipay.api_key": "KiPay API key", "pembayaran.kipay.webhook_secret": "KiPay webhook secret", "pembayaran.kipay.base_url": "KiPay base URL",
    "sewa_bc.mesin.delay_grup": "Delay antar grup (dtk)", "sewa_bc.mesin.jeda_menit": "Jeda per putaran (mnt)",
    "sewa_bc.mesin.max_panjang": "Maks panjang teks", "sewa_bc.mesin.foto_aktif": "Fitur foto", "sewa_bc.mesin.foto_maks_mb": "Maks foto (MB)",
    "sewa_bc.filter.aktif": "Filter aktif", "sewa_bc.filter.mode": "Mode filter (blokir/peringatan)",
    "sewa_bc.filter.tolak_link": "Tolak tautan", "sewa_bc.filter.maks_link_per_teks": "Maks tautan/teks", "sewa_bc.filter.maks_emoji_per_teks": "Maks emoji/teks",
    "sewa_bc.fraud.aktif": "Blokir otomatis aktif", "sewa_bc.fraud.ambang": "Ambang poin blokir", "sewa_bc.fraud.durasi_jam": "Durasi blokir (jam, 0=permanen)",
    "sewa_bc.webapp.url": "URL Mini App", "sewa_bc.webapp.short_name": "Nama pendek (t.me)", "sewa_bc.webapp.proxy_secret": "Proxy secret",
    "sewa_bc.webapp.admin_path": "Path admin rahasia", "sewa_bc.webapp.admin_pass": "Sandi admin", "sewa_bc.webapp.max_age": "Umur initData (dtk)",
  };
  var RAHASIA = { "pembayaran.kipay.api_key": 1, "pembayaran.kipay.webhook_secret": 1, "sewa_bc.webapp.proxy_secret": 1, "sewa_bc.webapp.admin_pass": 1 };
  var CFG_BOOL = { "tampilan.premium_emoji": 1, "tampilan.use_wss": 1, "tampilan.debug_cmd": 1, "sewa_bc.mesin.foto_aktif": 1, "sewa_bc.filter.aktif": 1, "sewa_bc.filter.tolak_link": 1, "sewa_bc.fraud.aktif": 1 };

  function renderCfg(data) {
    var values = data.values || {};
    state.cfg = values;
    var out = [];
    out.push(panel(
      el("h2", { text: "Pengaturan Config" }),
      el("p", { class: "hint", text: "Semua isi config.json bisa diubah dari sini. Perubahan ditulis ke file; sebagian kunci baru berlaku setelah bot di-restart." })
    ));

    var form = el("div");
    CFG_GROUPS.forEach(function (g) {
      var body = el("div", { class: "cfggrid" });
      g.kunci.forEach(function (k) {
        if (!(k in values)) return;
        var v = values[k];
        var inp;
        if (CFG_BOOL[k]) {
          inp = el("select", { "data-k": k },
            el("option", { value: "true" }, "Aktif"),
            el("option", { value: "false" }, "Mati"));
          inp.value = v === false || v === "false" ? "false" : "true";
        } else {
          inp = el("input", { type: RAHASIA[k] ? "text" : "text", "data-k": k, value: v == null ? "" : (Array.isArray(v) ? v.join(",") : String(v)) });
          if (RAHASIA[k]) inp.setAttribute("placeholder", v ? "(tidak diubah)" : "belum diisi");
        }
        body.appendChild(el("label", { class: "fld" }, el("span", { text: LABEL[k] || k }), inp));
      });
      form.appendChild(panel(el("h3", { text: g.judul }), body));
    });
    out.push(form);

    var simpan = btn("Simpan Semua Perubahan", "primary", function () {
      var changes = {};
      form.querySelectorAll("[data-k]").forEach(function (inp) {
        var k = inp.getAttribute("data-k");
        var val = inp.value;
        if (CFG_BOOL[k]) val = val === "true";
        else if (RAHASIA[k] && (val === "" || val.indexOf("•") >= 0)) return; // jangan kirim rahasia kosong
        changes[k] = val;
      });
      return api("adm.cfg.set", { changes: changes }).then(function (j) {
        toast("Tersimpan: " + (j.diubah || []).length + " kunci" + (j.perluRestart ? " · restart bot untuk sebagian kunci" : ""), "ok");
        return loadTab("cfg");
      });
    });
    out.push(panel(el("div", { class: "row" }, simpan)));
    render(out);
  }

  // ---------------------------------------------------------------- BANNER (bisa banyak)
  function renderBanner(j) {
    var values = (j && j.values) || {};
    var list = Array.isArray(values["sewa_bc.webapp.banner_list"]) ? values["sewa_bc.webapp.banner_list"].slice() : [];
    state.banner = list;
    var out = [];
    out.push(panel(
      el("h2", { text: "Banner Mini App" }),
      el("p", { class: "hint", text: "Banner tampil sebagai carousel di Beranda Mini App. Bisa lebih dari satu. Gambar harus https:// (yang http:// ditolak)." })
    ));

    // daftar banner
    if (!list.length) {
      out.push(panel(el("div", { class: "empty", text: "Belum ada banner. Tambahkan di bawah." })));
    } else {
      list.forEach(function (b, i) {
        var prev = el("div", { class: "banner-row" });
        if (b.gambar) {
          prev.appendChild(el("img", { class: "banner-thumb", src: b.gambar, alt: b.judul || "banner", loading: "lazy" }));
        } else {
          prev.appendChild(el("div", { class: "banner-thumb ph", text: "tanpa gambar" }));
        }
        prev.appendChild(el("div", { class: "banner-meta" },
          el("b", { text: b.judul || "(tanpa judul)" }),
          el("span", { text: (b.label ? b.label + " · " : "") + (b.teks || "") }),
          b.url ? el("span", { class: "mono", text: b.url }) : null));
        var aksi = el("div", { class: "row" });
        aksi.appendChild(btn("↑", "sm ghost", function () { return moveBanner(i, -1); }));
        aksi.appendChild(btn("↓", "sm ghost", function () { return moveBanner(i, 1); }));
        aksi.appendChild(btn("Hapus", "sm danger", function () {
          if (!confirm("Hapus banner " + (i + 1) + "?")) return;
          list.splice(i, 1);
          return simpanBanner(list);
        }));
        prev.appendChild(aksi);
        out.push(panel(prev));
      });
    }

    // form tambah
    var fLabel = el("input", { type: "text", placeholder: "Label kecil (mis. PROMO)" });
    var fJudul = el("input", { type: "text", placeholder: "Judul banner" });
    var fTeks = el("input", { type: "text", placeholder: "Satu kalimat penjelas" });
    var fGambar = el("input", { type: "text", placeholder: "https://... (gambar)" });
    var fUrl = el("input", { type: "text", placeholder: "https://... (tautan saat ditekan, opsional)" });
    var bTambah = btn("Tambah Banner", "primary", function () {
      var b = {
        label: fLabel.value.trim(),
        judul: fJudul.value.trim(),
        teks: fTeks.value.trim(),
        gambar: fGambar.value.trim(),
        url: fUrl.value.trim(),
      };
      if (!b.judul && !b.gambar) throw new Error("Isi minimal judul atau gambar.");
      if (b.gambar && !/^https:\/\//i.test(b.gambar)) throw new Error("Gambar harus https://");
      if (b.url && !/^https?:\/\//i.test(b.url)) throw new Error("Tautan harus http(s)://");
      if (list.length >= 10) throw new Error("Maksimal 10 banner.");
      list.push(b);
      return simpanBanner(list);
    });
    out.push(panel(
      el("h3", { text: "Tambah Banner" }),
      el("div", { class: "cfggrid" },
        el("label", { class: "fld" }, el("span", { text: "Label" }), fLabel),
        el("label", { class: "fld" }, el("span", { text: "Judul" }), fJudul),
        el("label", { class: "fld" }, el("span", { text: "Teks" }), fTeks),
        el("label", { class: "fld" }, el("span", { text: "URL gambar (https)" }), fGambar),
        el("label", { class: "fld" }, el("span", { text: "Tautan (opsional)" }), fUrl)),
      el("div", { class: "row", style: "margin-top:10px" }, bTambah)));
    render(out);
  }
  function moveBanner(i, d) {
    var l = state.banner || [];
    var j = i + d;
    if (j < 0 || j >= l.length) return Promise.resolve();
    var t = l[i]; l[i] = l[j]; l[j] = t;
    return simpanBanner(l);
  }
  function simpanBanner(list) {
    return api("adm.cfg.set", { changes: { "sewa_bc.webapp.banner_list": list } }).then(function () {
      toast("Banner disimpan", "ok");
      return loadTab("banner");
    });
  }

  // ---------------------------------------------------------------- BLOKIR
  function renderBan(j) {
    state.ban = j;
    var out = [];
    out.push(panel(
      el("h2", { text: "Blokir Pengguna" }),
      el("p", { class: "hint", text: "Blokir berlaku di bot dan Mini App. Alasan ditampilkan ke pengguna. Riwayat pelanggaran tercatat otomatis." })
    ));

    var cari = el("input", { type: "text", placeholder: "Cari ID / nama / username", value: state.banQ || "" });
    var tombolCari = btn("Cari", "sm", function () { state.banQ = cari.value.trim(); return loadTab("ban"); });
    cari.addEventListener("keydown", function (e) { if (e.key === "Enter") { state.banQ = cari.value.trim(); loadTab("ban"); } });
    out.push(panel(el("div", { class: "row" }, cari, tombolCari)));

    // form blokir manual
    var fId = el("input", { type: "text", placeholder: "ID Telegram" });
    var fAlasan = el("input", { type: "text", placeholder: "Alasan (dilihat pengguna)", value: "Melanggar ketentuan layanan" });
    var fJam = el("input", { type: "number", placeholder: "Durasi jam (0 = permanen)", value: "0" });
    var bBlokir = btn("Blokir", "danger", function () {
      if (!fId.value.trim()) throw new Error("Isi ID Telegram.");
      return api("adm.user.ban", { id: fId.value.trim(), ban: true, alasan: fAlasan.value, jam: Number(fJam.value) || 0 })
        .then(function () { toast("Pengguna diblokir", "ok"); fId.value = ""; return loadTab("ban"); });
    });
    out.push(panel(
      el("h3", { text: "Blokir Manual" }),
      el("div", { class: "cfggrid" },
        el("label", { class: "fld" }, el("span", { text: "ID Telegram" }), fId),
        el("label", { class: "fld" }, el("span", { text: "Alasan" }), fAlasan),
        el("label", { class: "fld" }, el("span", { text: "Durasi (jam)" }), fJam)),
      el("div", { class: "row" }, bBlokir)));

    var items = j.items || [];
    var rows = items.map(function (u) {
      var aksi = el("div", { class: "row" });
      if (u.banned) {
        aksi.appendChild(btn("Buka Blokir", "sm", function () {
          return api("adm.ban.bebas", { id: u.id, reset: true }).then(function () { toast("Blokir dibuka", "ok"); return loadTab("ban"); });
        }));
      } else {
        aksi.appendChild(btn("Blokir", "sm danger", function () {
          var alasan = prompt("Alasan blokir untuk " + u.id + ":", "Melanggar ketentuan layanan");
          if (alasan === null) return;
          return api("adm.user.ban", { id: u.id, ban: true, alasan: alasan, jam: 0 })
            .then(function () { toast("Diblokir", "ok"); return loadTab("ban"); });
        }));
      }
      aksi.appendChild(btn("Detail", "sm ghost", function () {
        return api("adm.ban.detail", { id: u.id }).then(showBanDetail);
      }));
      return [
        u.id,
        (u.username ? "@" + u.username : u.nama || "-"),
        rp(u.saldo),
        u.banned ? pill("DIBLOKIR", "bad") : pill("aktif", "ok"),
        String(u.bobot || 0),
        aksi,
      ];
    });
    out.push(panel(
      el("h3", { text: "Daftar (" + (j.total || 0) + ")" }),
      table(["ID", "Nama", "Saldo", "Status", "Poin", ""], rows, "Belum ada pengguna.")));
    render(out);
  }

  function showBanDetail(d) {
    var isi = [
      el("p", { class: "hint", text: "ID " + d.id + (d.nama ? " · " + d.nama : "") }),
      el("div", { class: "kv" }, el("span", { text: "Status" }), el("b", { text: d.banned ? "DIBLOKIR" : "aktif" })),
      d.alasan ? el("div", { class: "kv" }, el("span", { text: "Alasan" }), el("b", { text: d.alasan })) : null,
      d.catatan ? el("div", { class: "kv" }, el("span", { text: "Catatan" }), el("b", { text: d.catatan })) : null,
      d.sampai ? el("div", { class: "kv" }, el("span", { text: "Berakhir" }), el("b", { text: dt(d.sampai) })) : null,
      d.oleh ? el("div", { class: "kv" }, el("span", { text: "Oleh" }), el("b", { text: d.oleh })) : null,
    ];
    var st = (d.strikes || []).map(function (s) {
      return el("div", { class: "kv" },
        el("span", { text: dt(s.t) }),
        el("b", { text: (s.rule || "-") + " · " + (s.weight || 1) + " poin" }));
    });
    isi.push(el("h3", { style: "margin-top:14px", text: "Riwayat pelanggaran (" + (d.strikes || []).length + ")" }));
    if (st.length) st.forEach(function (x) { isi.push(x); });
    else isi.push(el("p", { class: "hint", text: "Belum ada pelanggaran tercatat." }));

    var tutup = btn("Tutup", "ghost", function () { closeModal(); });
    isi.push(el("div", { class: "row", style: "margin-top:14px" }, tutup));
    openModal("Detail Blokir", isi);
  }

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
    cfg: function () { return api("adm.cfg.get").then(renderCfg); },
    banner: function () { return api("adm.cfg.get").then(renderBanner); },
    ban: function () { return api("adm.ban.list", { q: state.banQ || "" }).then(renderBan); },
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
