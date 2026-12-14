/* ══════════════════════════════════════════════════════════════════
   웹버전 어댑터 — 이 브라우저 저장소 + 구글 시트(WageDays·WageSettings) 동기화
   미니앱과 같은 시트를 봅니다: 어느 쪽에서 고쳐도 품목·금액이 같아집니다.
   ══════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var LS = "wage_state_v2";
  var SS = "pw_session_v2";
  var SHEET_URL = "https://script.google.com/macros/s/AKfycbyNUbMyLNcHmiD6IXVzky2HUTnzETwiOivnc4GS5y4gWKmdRN4iMzNJPzFWk20_d8ri/exec";
  var LS_AT = "wage_sheet_at_v2";
  var SET_KEYS = ["prices_json", "default_wage", "pipe_settings", "rice_vendors"];

  function readJSON(k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
  function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pin() { try { var s = JSON.parse(sessionStorage.getItem(SS) || "null"); return (s && s.pin) || ""; } catch (e) { return ""; } }

  function blank() {
    return {
      seq: 1, items: [], attendance: [], periods: [], gongsu: [], stewDed: {},
      settings: { prices: window.BASE_PRICES || [], pipe_settings: { shore_ratio: 90, loading_pct: 8 },
        rice_vendors: ["삼양", "아람", "삼양산업", "태광"], inbound_places: {}, stev_overrides: {},
        daeju_prices: {}, midi_defaults: {}, stevedore_list: [], roster_birth: {}, default_wage: 100560 }
    };
  }
  var ST = readJSON(LS, null);
  if (!ST) { ST = blank(); writeJSON(LS, ST); }
  if (!ST.items) ST.items = [];
  if (!ST.settings) ST.settings = blank().settings;
  if (!Array.isArray(ST.settings.prices) || !ST.settings.prices.length) ST.settings.prices = window.BASE_PRICES || [];
  function save() { writeJSON(LS, ST); }

  /* ── 시트 통신 ──────────────────────────────────────────── */
  function setMsg(t, cls) {
    var el = document.getElementById("syncBadge");
    if (!el) return;
    el.textContent = t;
    el.className = "badge-sync " + (cls || "");
  }
  async function sheetFetch(opt) {
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { try { ctl.abort(); } catch (e) {} }, (opt && opt.ms) || 15000) : null;
    try {
      var res = (opt && opt.body)
        ? await fetch(SHEET_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(opt.body), redirect: "follow", cache: "no-store", signal: ctl ? ctl.signal : undefined })
        : await fetch(SHEET_URL + "?" + opt.query + "&_=" + Date.now(), { redirect: "follow", cache: "no-store", signal: ctl ? ctl.signal : undefined });
      var txt = await res.text();
      try { return JSON.parse(txt); } catch (e) { return null; }
    } finally { if (timer) clearTimeout(timer); }
  }
  function atMap() { return readJSON(LS_AT, {}); }
  function markAt(type, key, at) { var m = atMap(); m[type + ":" + key] = at; writeJSON(LS_AT, m); }
  function getAt(type, key) { return atMap()[type + ":" + key] || 0; }

  async function pullDay(date) {
    var p = pin(); if (!p) return false;
    try {
      var j = await sheetFetch({ query: "action=wage_load&pin=" + encodeURIComponent(p) + "&date=" + encodeURIComponent(date), ms: 20000 });
      if (!j || j.ok !== true) throw new Error((j && (j.message || j.error)) || "시트 응답 없음");
      applySettings(j.settings || {});
      var day = j.day;
      if (day && Array.isArray(day.items)) {
        if ((day.at || 0) >= getAt("day", date)) {
          ST.items = ST.items.filter(function (x) { return x.work_date !== date; });
          day.items.forEach(function (it) { ST.items.push(normalizeIn(it, date)); });
          save(); markAt("day", date, day.at || 0);
        }
      }
      setMsg("시트 연결됨 · " + (day && day.items ? date.slice(5) + " " + day.items.length + "건" : "이 날짜는 시트에 없음"), "ok");
      return true;
    } catch (e) { setMsg("시트에 닿지 못했습니다 — 이 브라우저 값으로 계산", "err"); return false; }
  }
  function applySettings(sets) {
    Object.keys(sets || {}).forEach(function (k) {
      var s = sets[k]; if (!s || s.value === undefined) return;
      var at = Number(s.at) || 0;
      if (at <= getAt("set", k)) return;
      if (k === "prices_json" && Array.isArray(s.value) && s.value.length) ST.settings.prices = s.value;
      else if (k === "default_wage") ST.settings.default_wage = Number(s.value) || ST.settings.default_wage;
      else if (k === "pipe_settings" && s.value) ST.settings.pipe_settings = Object.assign({}, ST.settings.pipe_settings, s.value);
      else if (k === "rice_vendors" && Array.isArray(s.value)) ST.settings.rice_vendors = s.value;
      markAt("set", k, at);
    });
    save();
  }
  async function pushDay(date) {
    var p = pin(); if (!p) return false;
    var items = ST.items.filter(function (x) { return x.work_date === date; }).map(canonical);
    var cnt = items.length;
    var pay = payCountOf(date);
    var send = async function (at) {
      return await sheetFetch({ ms: 20000, body: { action: "wage_save_day", pin: p, date: date, items: items, at: at, pay_count: pay, source: "web" } });
    };
    try {
      var at = Date.now();
      var j = await send(at);
      if (j && j.ok !== true && j.error === "stale") { at = (Number(j.at) || Date.now()) + 1000; j = await send(at); }
      if (!j || j.ok !== true) throw new Error((j && (j.message || j.error)) || "시트 저장 실패");
      markAt("day", date, j.at || at);
      setMsg("시트 저장됨 · " + (cnt ? cnt + "건" : "비움"), "ok");
      return true;
    } catch (e) { setMsg("시트 저장 실패 — 이 브라우저에는 저장됨", "err"); return false; }
  }
  async function pushSetting(key) {
    var p = pin(); if (!p) return false;
    var val = settingValueOf(key);
    if (val === undefined) return false;
    try {
      var at = Date.now();
      var j = await sheetFetch({ ms: 20000, body: { action: "wage_save_settings", pin: p, key: key, value: val, at: at, source: "web" } });
      if (j && j.ok !== true && j.error === "stale") { at = (Number(j.at) || Date.now()) + 1000; j = await sheetFetch({ ms: 20000, body: { action: "wage_save_settings", pin: p, key: key, value: val, at: at, source: "web" } }); }
      if (!j || j.ok !== true) throw new Error("설정 저장 실패");
      markAt("set", key, j.at || at);
      setMsg("시트 저장됨 · 단가·설정", "ok");
      return true;
    } catch (e) { setMsg("설정 저장 실패", "err"); return false; }
  }
  function settingValueOf(key) {
    if (key === "prices_json") return ST.settings.prices;
    if (key === "default_wage") return ST.settings.default_wage;
    if (key === "pipe_settings") return ST.settings.pipe_settings;
    if (key === "rice_vendors") return ST.settings.rice_vendors;
    return undefined;
  }
  var pushTimer = null, pushQ = { day: "", sets: {} };
  function queuePush(kind, key) {
    if (!pin()) return;
    if (kind === "day") pushQ.day = key; else if (key) pushQ.sets[key] = 1;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(flushPush, 900);
  }
  async function flushPush() {
    var job = pushQ; pushQ = { day: "", sets: {} };
    if (job.day) await pushDay(job.day);
    var keys = Object.keys(job.sets);
    for (var i = 0; i < keys.length; i++) await pushSetting(keys[i]);
  }

  function normalizeIn(it, date) {
    return {
      id: it.uid || ("w" + Math.random().toString(36).slice(2, 9)),
      work_date: it.work_date || date, stevedore: it.stevedore || "", location: it.location || "",
      vessel: it.vessel || "", work_mode: it.work_mode || "bulk", item_code: it.item_code || "",
      item_name: it.item_name || "", work_kind: it.work_kind || "both",
      tonnage: Number(it.tonnage) || 0, unit_price: Number(it.unit_price) || 0,
      night_ton: Number(it.night_ton) || 0, midnight_ton: Number(it.midnight_ton) || 0,
      holiday_ton: Number(it.holiday_ton) || 0, heat_ton: Number(it.heat_ton) || 0,
      workers: Number(it.workers) || 0, daily_rate: Number(it.daily_rate) || 0,
      hours: it.hours || {}, meta: it.meta || {}, memo: it.memo || "",
      amount: Math.round(Number(it.amount) || 0)
    };
  }
  function canonical(it) {
    return {
      uid: String(it.id), work_date: it.work_date, stevedore: it.stevedore, location: it.location,
      vessel: it.vessel, work_mode: it.work_mode, item_code: it.item_code, item_name: it.item_name,
      work_kind: it.work_kind, tonnage: it.tonnage, unit_price: it.unit_price, night_ton: it.night_ton,
      midnight_ton: it.midnight_ton, holiday_ton: it.holiday_ton, heat_ton: it.heat_ton,
      workers: it.workers, daily_rate: it.daily_rate, hours: it.hours, meta: it.meta, memo: it.memo,
      amount: it.amount
    };
  }
  function rosterBirth() { return ST.settings.roster_birth || {}; }
  function pitchStatus(date) {
    var st = {};
    ST.periods.forEach(function (p) { if (p.start_date <= date && p.end_date >= date) st[p.member_id] = p.status; });
    ST.attendance.forEach(function (a) { if (a.work_date === date) st[a.member_id] = a.status; });
    return st;
  }
  function payCountOf(date) {
    var st = pitchStatus(date);
    var PAY = ["출근", "당직", "부당직", "외부당직", "해외휴가", "휴가", "근속휴가", "경조사", "퇴직여행", "교육"];
    var n = 0;
    (window.WUI ? window.WUI.MEMBERS : []).forEach(function (m) { if (PAY.indexOf(st[m.id] || "출근") >= 0) n++; });
    return n || 117;
  }

  var adapter = {
    async load(date, force) {
      if (force) await pullDay(date);
      var items = ST.items.filter(function (x) { return x.work_date === date; });
      var names = [];
      ST.items.forEach(function (x) { var n = String(x.stevedore || "").trim(); if (n && names.indexOf(n) < 0) names.push(n); });
      (ST.settings.stevedore_list || []).forEach(function (n) { if (n && names.indexOf(n) < 0) names.push(n); });
      return {
        work_date: date, wage_items: items, prices: ST.settings.prices, stevedore_names: names,
        settings: ST.settings, roster_birth: rosterBirth(), rice_vendors: ST.settings.rice_vendors,
        default_wage: ST.settings.default_wage, sheet_sync: { pin: !!pin() }
      };
    },
    async report(from, to) {
      function inR(d) { return d >= from && d <= to; }
      return {
        items: ST.items.filter(function (x) { return inR(x.work_date); }),
        attendance: ST.attendance.filter(function (x) { return inR(x.work_date); }),
        periods: ST.periods.filter(function (p) { return p.start_date <= to && p.end_date >= from; }),
        gongsu: ST.gongsu.filter(function (x) { return inR(x.work_date); }),
        legacy: [],
        deductions: {},
        stew_deductions: ST.stewDed || {},
        stevedore_names: (function () {
          var n = []; ST.items.forEach(function (x) { var s = String(x.stevedore || "").trim(); if (s && n.indexOf(s) < 0) n.push(s); });
          (ST.settings.stevedore_list || []).forEach(function (s) { if (s && n.indexOf(s) < 0) n.push(s); });
          return n;
        })(),
        roster_birth: rosterBirth()
      };
    },
    async saveItem(payload, id) {
      var it = payload.item, date = payload.date;
      if (id) {
        var i = ST.items.findIndex(function (x) { return String(x.id) === String(id); });
        if (i < 0) return { ok: false, message: "항목을 찾지 못했습니다." };
        ST.items[i] = normalizeIn(Object.assign({}, it, { work_date: date }), date);
        ST.items[i].id = id;
      } else {
        it.id = "w" + (ST.seq++) + "-" + Date.now().toString(36);
        ST.items.push(normalizeIn(it, date));
      }
      save(); queuePush("day", date);
      return { ok: true };
    },
    async deleteItem(id) {
      var it = ST.items.filter(function (x) { return String(x.id) === String(id); })[0];
      ST.items = ST.items.filter(function (x) { return String(x.id) !== String(id); });
      save(); if (it) queuePush("day", it.work_date);
      return { ok: true };
    },
    async saveAttendance(date, updates, ban) {
      Object.keys(updates || {}).forEach(function (m) {
        ST.attendance = ST.attendance.filter(function (a) { return !(a.work_date === date && a.member_id === m); });
        if (updates[m] && updates[m] !== "출근") ST.attendance.push({ work_date: date, member_id: m, status: updates[m] });
      });
      save(); queuePush("day", date);
      return { ok: true };
    },
    async resetAttendance(date) {
      ST.attendance = ST.attendance.filter(function (a) { return a.work_date !== date; });
      save(); queuePush("day", date);
      return { ok: true };
    },
    async saveGongsu(date, items, ban) {
      Object.keys(items || {}).forEach(function (m) {
        ST.gongsu = ST.gongsu.filter(function (g) { return !(g.work_date === date && g.member_id === m); });
        var v = items[m];
        if (v && (v.day || v.night)) ST.gongsu.push({ work_date: date, member_id: m, day: v.day ? 1 : 0, night: v.night ? 1 : 0 });
      });
      save();
      return { ok: true };
    },
    async addPeriod(p) {
      p.id = "p" + (ST.seq++);
      ST.periods.push(p); save(); queuePush("day", p.end_date || p.start_date);
      return { ok: true };
    },
    async deletePeriod(id) {
      var p = ST.periods.filter(function (x) { return String(x.id) === String(id); })[0];
      ST.periods = ST.periods.filter(function (x) { return String(x.id) !== String(id); });
      save(); queuePush("day", (p && p.end_date) || new Date().toISOString().slice(0, 10));
      return { ok: true };
    },
    async saveDeduction2(memberId, stevedore, values) {
      ST.stewDed[memberId + "|" + stevedore] = Object.assign({ member_id: memberId, stevedore: stevedore }, values);
      save();
      return { ok: true };
    },
    async savePrices(arr) {
      ST.settings.prices = arr; save(); queuePush("set", "prices_json");
      return { ok: true };
    },
    async saveSetting(key, value) {
      ST.settings[key] = value; save();
      if (SET_KEYS.indexOf(key) >= 0) queuePush("set", key);
      return { ok: true };
    },
    async bulkMonth(payload) {
      var missing = payload.days.filter(function (d) { return !d.date || d.date.slice(0, 7) !== payload.ym; });
      if (missing.length) return { ok: false, message: "날짜가 월과 맞지 않습니다." };
      /* 전부 저장 또는 전부 취소 — 새 배열을 만들어 한 번에 바꾼다 */
      var next = ST.items.slice();
      payload.days.forEach(function (d) {
        next = next.filter(function (x) { return !(x.work_date === d.date && x.item_name === payload.item_name && (x.stevedore || "") === payload.stevedore); });
        next.push(normalizeIn({
          work_date: d.date, stevedore: payload.stevedore, item_name: payload.item_name,
          location: payload.location, work_mode: "bulk", work_kind: payload.work_kind,
          tonnage: d.tonnage, unit_price: payload.unit_price,
          meta: d.manual ? { manual_amount: d.amount } : {}, amount: d.amount
        }, d.date));
      });
      ST.items = next;
      save();
      payload.days.forEach(function (d) { queuePush("day", d.date); });
      return { ok: true };
    }
  };

  window.WAGE_WEB = { pin: pin, pullDay: pullDay, pushDay: pushDay, ST: ST };

  /* 잠금 화면 — 총무 비번을 서버에서 확인한다(웹 앱 주소가 열려 있을 때) */
  function unlock(pinValue) {
    return new Promise(function (resolve) {
      var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timer = ctl ? setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 25000) : null;
      fetch(SHEET_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "ping_admin", scope: "admin", pin: pinValue }),
        redirect: "follow", cache: "no-store", signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.text(); })
        .then(function (t) {
          var j = null; try { j = JSON.parse(t); } catch (e) {}
          if (j && j.ok === true) return resolve({ ok: true });
          resolve({ ok: false, message: (j && (j.message || j.error === "unauthorized" ? "비밀번호가 맞지 않습니다" : j.error)) || "확인하지 못했습니다" });
        })
        .catch(function () { resolve({ ok: false, message: "서버에 닿지 못했습니다. 이 브라우저 값으로만 계산할 수 있습니다." }); })
        .finally(function () { if (timer) clearTimeout(timer); });
    });
  }
  window.WAGE_UNLOCK = unlock;

  window.WUI.mount({ mode: "web", adapter: adapter });
})();
