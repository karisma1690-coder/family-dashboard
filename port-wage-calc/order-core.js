/* ══════════════════════════════════════════════════════════════
   일반연락소 작업 오더 — 화면·배치 엔진 (미니앱·웹 공용)
   HOST(window.ORDER_HOST)가 저장·출결을 맡고, 이 파일은 화면과 배치만 한다.
   ══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  const HOST = window.ORDER_HOST || {};
  const U_MAX = 21, B_MAX = 89;

  const PIER = {
    yyp:    { label: "용연", full: "용연 YYP", rank: 10, hint: "61P~65P", cls: "yyp", chips: ["61P", "62P", "63P", "64P", "65P"] },
    ymp:    { label: "염포", full: "염포 YMP", rank: 20, hint: "81P~82P", cls: "ymp", chips: ["81P", "82P"] },
    main:   { label: "본항", full: "본항", rank: 30, hint: "1P~9P", cls: "main", chips: ["1P", "2P", "3P", "4P", "5P", "6P", "7P", "8P", "9P"] },
    roro:   { label: "6부두 차배", full: "6부두 차배", rank: 36, hint: "RORO", cls: "roro", chips: [] },
    coal:   { label: "석탄", full: "석탄사업소", rank: 50, hint: "복포", cls: "coal", chips: [] },
    land:   { label: "육상", full: "육상·일용", rank: 60, hint: "상차·복포", cls: "land", chips: [] },
    custom: { label: "직접", full: "직접 입력", rank: 45, hint: "부두명 직접", cls: "custom", chips: [] }
  };

  const BUILTIN_TYPES = [
    { key: "gang", name: "갱 작업", kind: "gang" },
    { key: "fork1", name: "지 1대", kind: "fork", crew: 1 },
    { key: "fork11", name: "지 1+1", kind: "fork", crew: 2 },
    { key: "fork22", name: "지 2+2", kind: "fork", crew: 4 },
    { key: "coal", name: "석탄 복포", kind: "coal" },
    { key: "roro", name: "차배 RORO", kind: "roro" },
    { key: "manual", name: "육상·일용", kind: "manual" }
  ];

  const EXCL_ORDER = ["산재", "공상", "질병", "결근", "징계", "무단결근",
    "휴가", "근속휴가", "경조사", "퇴직여행", "해외휴가", "교육", "당직", "부당직", "외부당직"];
  const NONPAID = ["산재", "공상", "질병", "결근", "징계", "무단결근", "일반열외", "일반 열외"];
  const PAID = ["휴가", "근속휴가", "경조사", "퇴직여행", "해외휴가", "교육"];

  const S = {
    date: "", mode: "day",
    att: { ok: false, available_u: [], available_b: [], excluded: [] },
    orders: [], settings: { startU: 1, startB: 1, priorityU: [], priorityB: [], extraExclU: [], extraExclB: [], shrink: false },
    config: { roroSigU: [], roroSigB: [] }, types: [],
    editingId: null, result: null, saveTimer: null, saveState: "idle", loaded: false,
    hidePri: false, _timeWinch: {}, workerNote: ""
  };

  const F = {
    id: null, time: "08:00", pier: "yyp", berth: "", ship: "", cargo: "",
    type: "gang", typeName: "갱 작업", qty: 1, withGp: true, gangU: 2, gangB: 6,
    unitU: 0, unitB: 0, mu: 0, mb: 0, roroSig: -1, roroU: -1, roroB: -1, prev: false, note: "",
    extras: []
  };

  // ── 도우미 ─────────────────────────────────────────────────
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const dot = (arr) => (arr && arr.length ? arr.join(".") : "");
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const uid = () => "o" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const isRoro = (o) => o.type === "roro";
  const isFork = (o) => o.type === "fork1" || o.type === "fork11" || o.type === "fork22";
  const isCustom = (o) => String(o.type || "").indexOf("c:") === 0;

  function toast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), 2100);
  }

  function fmtKo(d) {
    if (!d) return "";
    const p = d.split("-").map(Number);
    const wd = ["일", "월", "화", "수", "목", "금", "토"];
    const dt = new Date(p[0], p[1] - 1, p[2]);
    return p[0] + "." + String(p[1]).padStart(2, "0") + "." + String(p[2]).padStart(2, "0") + "(" + wd[dt.getDay()] + ")";
  }
  function todayStr() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function addDays(d, n) {
    const p = d.split("-").map(Number);
    const dt = new Date(p[0], p[1] - 1, p[2] + n);
    return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
  }
  function parseNums(str, hi) {
    const out = [];
    String(str || "").split(/[^0-9\-~]+/).forEach((tok) => {
      if (!tok) return;
      const m = tok.match(/^(\d+)\s*[-~]\s*(\d+)$/);
      if (m) {
        let a = Number(m[1]), b = Number(m[2]);
        if (a > b) { const t = a; a = b; b = t; }
        for (let n = a; n <= b; n++) if (n >= 1 && n <= hi && out.indexOf(n) < 0) out.push(n);
        return;
      }
      const n = Number(tok);
      if (n >= 1 && n <= hi && out.indexOf(n) < 0) out.push(n);
    });
    return out;
  }

  // ── 순번 큐 ────────────────────────────────────────────────
  function Queue(seq) { this.seq = seq.slice(); this.i = 0; }
  Queue.prototype.avail = function () { return this.seq.length - this.i; };
  Queue.prototype.take = function (k) {
    const out = [];
    while (out.length < k && this.i < this.seq.length) out.push(this.seq[this.i++]);
    return out;
  };
  Queue.prototype.has = function (n) { return this.seq.indexOf(n, this.i) >= 0; };
  Queue.prototype.takeOne = function (n) {
    const idx = this.seq.indexOf(n, this.i);
    if (idx < 0) return null;
    this.seq.splice(idx, 1);
    return n;
  };
  Queue.prototype.rest = function () { return this.seq.slice(this.i); };
  Queue.prototype.peek = function () { return this.seq[this.i]; };

  function buildQueue(avail, pri, start, max) {
    const A = new Set(avail);
    const seq = [], seen = new Set();
    (pri || []).forEach((n) => { if (A.has(n) && !seen.has(n)) { seq.push(n); seen.add(n); } });
    const st = clamp(Number(start) || 1, 1, max);
    for (let i = 0; i < max; i++) {
      const n = ((st - 1 + i) % max) + 1;
      if (A.has(n) && !seen.has(n)) { seq.push(n); seen.add(n); }
    }
    return new Queue(seq);
  }

  // ── 부두·정렬 ──────────────────────────────────────────────
  function berthNo(o) {
    const m = String(o.berth || "").match(/\d+/);
    return m ? Number(m[0]) : 0;
  }
  function pierOf(o) { return PIER[o.pier] || PIER.custom; }
  function rankOf(o) {
    const p = pierOf(o);
    if (o.pier === "main") return p.rank + berthNo(o);
    return p.rank;
  }
  function sortKey(o) {
    return [String(o.time || "99:99"), o.prev ? 0 : 1, (isRoro(o) && (S._timeWinch[o.time] || false)) ? 1 : 0, rankOf(o)];
  }
  function cmpOrder(a, b) {
    const ka = sortKey(a), kb = sortKey(b);
    for (let i = 0; i < ka.length; i++) {
      if (ka[i] < kb[i]) return -1;
      if (ka[i] > kb[i]) return 1;
    }
    return 0;
  }

  // ── 필요 인원 ──────────────────────────────────────────────
  function specOf(o) {
    const q = Math.max(1, Number(o.qty) || 1);
    if (o.type === "gang") return { count: q, u: Math.max(0, Number(o.gangU) || 0), b: Math.max(0, Number(o.gangB) || 0), hard: true, unit: "갱" };
    if (isFork(o)) {
      const t = BUILTIN_TYPES.find((x) => x.key === o.type);
      const crew = t ? t.crew : 1;
      return { count: q, u: 0, b: o.withGp ? crew : crew * 2, hard: true, unit: "대" };
    }
    if (o.type === "coal") return { count: 1, u: 0, b: Math.max(0, Number(o.qty) || 10), hard: false, unit: "" };
    if (isCustom(o)) return { count: q, u: Math.max(0, Number(o.unitU) || 0), b: Math.max(0, Number(o.unitB) || 0), hard: true, unit: "수" };
    if (o.type === "manual") return { count: 1, u: Math.max(0, Number(o.mu) || 0), b: Math.max(0, Number(o.mb) || 0), hard: false, unit: "" };
    return { count: 0, u: 0, b: 0, hard: false, unit: "" };
  }

  function needOf(o) {
    if (o.type === "roro") return { u: 0, b: 0, total: Math.max(0, Number(o.qty) || 0) };
    const s = specOf(o);
    return { u: s.u * s.count, b: s.b * s.count, count: s.count };
  }

  // ── 동시 배치(추가 유형) ──────────────────────────────────
  // 부모 오더(시간·부두·모선을 함께 씀) + 추가 유형의 인원 설정을 합친 가상 오더
  function mergeExtra(parent, ex) {
    return Object.assign({}, parent, {
      type: ex.type,
      typeName: ex.typeName || "",
      qty: Number(ex.qty) || 1,
      gangU: ex.gangU == null ? 2 : Number(ex.gangU),
      gangB: ex.gangB == null ? 6 : Number(ex.gangB),
      unitU: Number(ex.unitU) || 0,
      unitB: Number(ex.unitB) || 0,
      withGp: ex.withGp !== false,
      mu: Number(ex.mu) || 0,
      mb: Number(ex.mb) || 0,
      extras: []
    });
  }
  function extraName(ex) {
    const t = (S.types || []).find((x) => ("c:" + x.name) === ex.type);
    const nm = t ? t.name : (ex.typeName || String(ex.type || "").replace(/^c:/, ""));
    const q = Number(ex.qty) || 1;
    const unit = ex.type === "gang" ? "갱" : (isForkType(ex.type) ? "대" : "");
    return nm + (q > 1 ? (unit ? "×" + q : " ×" + q) : "");
  }
  function extraTypesList(curKey) {
    const out = BUILTIN_TYPES.filter((t) => t.kind !== "roro" && t.key !== curKey)
      .map((t) => ({ key: t.key, name: t.name, kind: t.kind }));
    (S.types || []).forEach((t) => {
      if (("c:" + t.name) !== curKey) out.push({ key: "c:" + t.name, name: t.name, kind: "custom" });
    });
    return out;
  }

  function needText(o) {
    let base;
    if (o.type === "roro") {
      const sg = o.roroSig >= 0 ? "신호수 " + o.roroSig : "신호수 자동";
      base = sg + " · 총 " + (Number(o.qty) || 0) + "명";
    } else {
      const s = specOf(o);
      const bits = [];
      if (s.u) bits.push("우 " + s.u * s.count);
      if (s.b) bits.push("반 " + s.b * s.count);
      if (s.count > 1) bits.unshift(s.count + s.unit);
      base = bits.length ? bits.join(" · ") : "인원 미지정";
    }
    const ex = (o.extras || []).map((x) => {
      const so = mergeExtra(o, x);
      const s = specOf(so);
      const bits = [];
      if (s.u) bits.push("우 " + s.u * s.count);
      if (s.b) bits.push("반 " + s.b * s.count);
      return extraName(x) + (bits.length ? " " + bits.join("·") : "");
    });
    return base + (ex.length ? " + " + ex.join(" · ") : "");
  }

  function typeBaseLabel(o) {
    if (o.type === "gang") return "갱" + (o.qty > 1 ? o.qty : 1);
    if (o.type === "coal") return "석탄복포 " + (o.qty || 10) + "명";
    if (o.type === "roro") return "차배 " + (o.qty || 0) + "명";
    if (o.type === "manual") return "육상 우" + (o.mu || 0) + "·반" + (o.mb || 0);
    if (isFork(o)) {
      const t = BUILTIN_TYPES.find((x) => x.key === o.type);
      return (t ? t.name : "지") + (o.qty > 1 ? "×" + o.qty : "") + (o.withGp ? "+GP" : "");
    }
    const t = S.types.find((x) => ("c:" + x.name) === o.type);
    const nm = t ? t.name : (o.typeName || String(o.type).replace(/^c:/, ""));
    return nm + (o.qty > 1 ? "×" + o.qty : "");
  }

  function typeLabel(o) {
    const ex = (o.extras || []).map(extraName);
    return typeBaseLabel(o) + (ex.length ? " + " + ex.join(" + ") : "");
  }

  // 추가 유형의 배치 줄 (공지문)
  function extraNoticeLines(ex) {
    const out = [];
    const nm = extraName(ex);
    if (ex.type === "coal") { out.push("＋ " + nm + " - " + (dot(ex.b) || "-")); return out; }
    if (ex.type === "gang") {
      ex.units.forEach((u) => {
        const w = dot(u.u), c = dot(u.b);
        const line = w && c ? w + " ~ " + c : (w ? "우 " + w : (c ? "~ " + c : "-"));
        const suffix = u.bNeed > 1 ? " (아래 " + (u.bNeed - 1) + "명)" : "";
        out.push("＋ " + nm + " " + (ex.units.length > 1 ? u.no + "# " : "") + line + suffix);
      });
      return out;
    }
    if (ex.units.length > 1) {
      ex.units.forEach((u) => {
        const bits = [];
        if (u.u.length) bits.push("우 " + dot(u.u));
        if (u.b.length) bits.push("반 " + dot(u.b));
        out.push("＋ " + nm + " " + u.no + "# " + (bits.join(" / ") || "-") + (ex.gp ? " + GP" : ""));
      });
      return out;
    }
    const bits = [];
    if (ex.u.length) bits.push("우 " + dot(ex.u));
    if (ex.b.length) bits.push("반 " + dot(ex.b));
    out.push("＋ " + nm + " " + (bits.join(" / ") || "-") + (ex.gp ? " + GP" : ""));
    return out;
  }
  function orderTitle(o) {
    const p = pierOf(o);
    return [p.label, o.berth, o.ship, o.cargo].filter(Boolean).join(" ");
  }

  // ── 열외 ──────────────────────────────────────────────────
  function exclSets() {
    const exU = new Set(), exB = new Set();
    (S.att.excluded || []).forEach((e) => { (e.kind === "u" ? exU : exB).add(e.num); });
    (S.settings.extraExclU || []).forEach((n) => exU.add(n));
    (S.settings.extraExclB || []).forEach((n) => exB.add(n));
    return { exU, exB };
  }
  function statusClassOf(st) {
    if (NONPAID.indexOf(st) >= 0) return "nonpaid";
    if (PAID.indexOf(st) >= 0) return "paid";
    return "other";
  }
  function exclGroups() {
    const groups = {};
    const push = (status, kind, num, cls) => {
      const g = (groups[status] = groups[status] || { u: [], b: [], cls: cls });
      g[kind].push(num);
    };
    (S.att.excluded || []).forEach((e) => push(e.status || "열외", e.kind, e.num, e.cls || statusClassOf(e.status)));
    (S.settings.extraExclU || []).forEach((n) => {
      if (!(S.att.excluded || []).some((e) => e.kind === "u" && e.num === n)) push("직접", "u", n, "other");
    });
    (S.settings.extraExclB || []).forEach((n) => {
      if (!(S.att.excluded || []).some((e) => e.kind === "b" && e.num === n)) push("직접", "b", n, "other");
    });
    Object.keys(groups).forEach((k) => {
      groups[k].u.sort((a, b) => a - b);
      groups[k].b.sort((a, b) => a - b);
    });
    return groups;
  }

  // ── 배치 계산 ──────────────────────────────────────────────
  function computeResult() {
    const s = S.settings;
    const { exU, exB } = exclSets();
    const availU = (S.att.available_u || []).filter((n) => !exU.has(n));
    const availB = (S.att.available_b || []).filter((n) => !exB.has(n));
    S.availU = availU; S.availB = availB;

    const qU = buildQueue(availU, (s.priorityU || []).filter((n) => !exU.has(n)), s.startU, U_MAX);
    const qB = buildQueue(availB, (s.priorityB || []).filter((n) => !exB.has(n)), s.startB, B_MAX);

    // 같은 시작시간에 윈치(우)가 필요한 작업이 있으면 차배는 그 뒤로 (윈치는 갱 작업 우선)
    const tw = {};
    S.orders.forEach((o) => {
      if (isRoro(o)) return;
      const sp = specOf(o);
      if (((sp.u || 0) * (sp.count || 1)) > 0) tw[o.time] = true;
    });
    S._timeWinch = tw;

    const seq = S.orders.map((o, idx) => ({ o, idx }))
      .sort((a, b) => cmpOrder(a.o, b.o) || (a.idx - b.idx));

    const rows = seq.map(({ o }, i) => allocOne(o, i + 1, qU, qB));

    let cutU = 0, cutB = 0, shortU = 0, shortB = 0, assigned = 0;
    rows.forEach((r) => {
      cutU += r.cutU; cutB += r.cutB; shortU += r.shortU; shortB += r.shortB;
      assigned += r.u.length + r.b.length + (r.o.type === "roro" ? r.sig.length : 0);
    });

    return {
      rows, availU, availB, assigned, cutU, cutB, shortU, shortB,
      shrink: !!s.shrink,
      shortage: shortU > 0 || shortB > 0,
      unU: qU.rest().sort((a, b) => a - b),
      unB: qB.rest().sort((a, b) => a - b),
      nextU: qU.peek(), nextB: qB.peek(),
      unUOrder: qU.rest(), unBOrder: qB.rest()
    };
  }

  function newRow(o, rank) {
    return {
      id: o.id, o: o, rank: rank, u: [], b: [], units: [], sig: [], sigU: [], sigB: [], drvU: [], drvB: [],
      extras: [], gp: 0, shortU: 0, shortB: 0, cutU: 0, cutB: 0, need: needOf(o), sigGreen: 0
    };
  }

  function allocOne(o, rank, qU, qB) {
    const row = newRow(o, rank);
    const shrink = !!S.settings.shrink;

    if (o.type === "roro") { allocRoro(o, row, qU, qB, shrink); return row; }

    allocSpecInto(row, o, o, qU, qB, shrink);
    (o.extras || []).forEach((ex) => allocSpecInto(row, o, mergeExtra(o, ex), qU, qB, shrink, ex));
    return row;
  }

  // 한 오더(기본 유형 + 추가 유형들)의 인원을 차례로 배정한다.
  function allocSpecInto(row, parent, so, qU, qB, shrink, extra) {
    const isExtra = !!extra;
    const spec = specOf(so);
    if (!spec.count) return;
    const res = { units: [], u: [], b: [], cutU: 0, cutB: 0, shortU: 0, shortB: 0, gp: (isFork(so) && so.withGp) ? 1 : 0 };

    if (!spec.hard) {
      // 석탄 복포·육상 — 여러 명을 부분 충원해도 됨
      const wu = Math.min(spec.u, qU.avail()), wb = Math.min(spec.b, qB.avail());
      const gu = qU.take(wu), gb = qB.take(wb);
      res.u = gu; res.b = gb;
      res.cutU = spec.u - gu.length; res.cutB = spec.b - gb.length;
      if (!shrink) { res.shortU = res.cutU; res.shortB = res.cutB; res.cutU = 0; res.cutB = 0; }
      res.units.push({ no: 1, u: gu, b: gb, uNeed: spec.u, bNeed: spec.b });
    } else {
      for (let i = 0; i < spec.count; i++) {
        const left = spec.count - i;
        const cu = Math.min(spec.u, qU.avail()), cb = Math.min(spec.b, qB.avail());
        if (shrink && (cu < spec.u || cb < spec.b)) {
          res.cutU += spec.u * left;
          res.cutB += spec.b * left;
          break;
        }
        const w = qU.take(cu), c = qB.take(cb);
        if (cu < spec.u) res.shortU += spec.u - cu;
        if (cb < spec.b) res.shortB += spec.b - cb;
        res.units.push({ no: i + 1, u: w, b: c, uNeed: spec.u, bNeed: spec.b });
        res.u = res.u.concat(w);
        res.b = res.b.concat(c);
      }
    }

    row.cutU += res.cutU; row.cutB += res.cutB;
    row.shortU += res.shortU; row.shortB += res.shortB;
    if (isExtra) {
      row.extras.push({
        name: extraName(extra), type: extra.type, typeName: extra.typeName || "",
        u: res.u, b: res.b, units: res.units, gp: res.gp,
        need: { u: spec.u * spec.count, b: spec.b * spec.count },
        cutU: res.cutU, cutB: res.cutB, shortU: res.shortU, shortB: res.shortB
      });
      row.u = row.u.concat(res.u);
      row.b = row.b.concat(res.b);
    } else {
      row.units = res.units; row.u = res.u; row.b = res.b; row.gp = res.gp;
      row.mainU = res.u.slice(); row.mainB = res.b.slice();
    }
  }

  function greenList() {
    const U = (S.config.roroSigU || []).map((n) => ({ k: "u", n: n }));
    const B = (S.config.roroSigB || []).map((n) => ({ k: "b", n: n }));
    return U.concat(B);
  }

  function allocRoro(o, row, qU, qB, shrink) {
    const total = Math.max(0, Number(o.qty) || 0);
    if (!total) return;
    const qmap = { u: qU, b: qB };
    const AUTO_SIG = 3;   // 차배 신호수 기본 인원(현장 관례) — 오더마다 고칠 수 있다
    const explicitSig = o.roroSig >= 0;
    const sigCap = explicitSig ? Math.min(o.roroSig, total) : Math.min(AUTO_SIG, total);

    // ① 초록색 차배 신호수(가용자) 먼저
    const greens = greenList();
    row.greenSet = {};
    for (let i = 0; i < greens.length && row.sig.length < sigCap; i++) {
      const g = greens[i];
      if (qmap[g.k].has(g.n)) {
        qmap[g.k].takeOne(g.n);
        row.sig.push(g.n);
        (g.k === "u" ? row.sigU : row.sigB).push(g.n);
        row.greenSet[g.n] = true;
        row.sigGreen++;
      }
    }
    // ② 신호수 자리가 남으면 남은 인원에서 (윈치 우선, 없으면 반원)
    if (sigCap > 0) {
      while (row.sig.length < sigCap) {
        let n = null, k = "u";
        if (qU.avail()) n = qU.take(1)[0];
        else if (qB.avail()) { n = qB.take(1)[0]; k = "b"; }
        if (n == null) break;
        row.sig.push(n);
        (k === "u" ? row.sigU : row.sigB).push(n);
      }
    }

    let rest = total - row.sig.length;
    // ③ 이송기사 — 윈치 수·반원 수 지정(기본: 윈치 0, 반원 먼저 — 갱 작업 윈치 우선권 보호)
    let wantU = o.roroU >= 0 ? Math.min(o.roroU, rest) : 0;
    let wantB = o.roroB >= 0 ? Math.min(o.roroB, rest - wantU) : (rest - wantU);

    let du = qU.take(Math.min(wantU, qU.avail()));
    let db = qB.take(Math.min(wantB, qB.avail()));
    let left = rest - du.length - db.length;
    if (left > 0) {
      // 남은 자리는 반원 → 윈치 순으로 채운다
      const more = qB.take(Math.min(left, qB.avail()));
      db = db.concat(more); left -= more.length;
      if (left > 0) { const m2 = qU.take(Math.min(left, qU.avail())); du = du.concat(m2); left -= m2.length; }
    }
    row.drvU = du; row.drvB = db;
    row.u = du.slice();      // 신호수는 sig 에 따로 표시
    row.b = db.slice();
    row.mainU = du.slice(); row.mainB = db.slice();
    row.total = total;
    if (left > 0) {
      if (shrink) row.cutB = left; else row.shortB = left;
    }
  }

  // ── 공지문 ────────────────────────────────────────────────
  // 그날 배치가 실제로 지나간 번호 구간 (시작번호 → 마지막 배치번호, 순환 포함)
  //  - 전일 미근무 우선 배정 번호는 순번 순환과 무관하므로 구간 계산에서 뺀다.
  //  - 마지막 배치번호 바로 다음이 열외(미근무)면 그 번호까지만 덧붙인다(번호가 왜 건너뛰는지 보이도록).
  function reachRange(assigned, start, max, pri, excl) {
    const out = new Set();
    if (!assigned || !assigned.length) return out;
    const pos = {};
    for (let i = 0; i < max; i++) pos[((start - 1 + i) % max) + 1] = i;
    const priSet = new Set(pri || []);
    let last = -1;
    assigned.forEach((n) => { if (priSet.has(n)) return; const p = pos[n]; if (p != null && p > last) last = p; });
    if (last < 0) assigned.forEach((n) => { const p = pos[n]; if (p != null && p > last) last = p; });
    if (last < 0) return out;
    if (excl && excl.size) {
      let i = last + 1;
      while (i < max && excl.has(((start - 1 + i) % max) + 1)) { last = i; i++; }
    }
    for (let i = 0; i <= last; i++) out.add(((start - 1 + i) % max) + 1);
    return out;
  }

  // 공지문·인쇄물의 미근무자(열외) 줄 — 그날 배치가 지나간 번호만
  function noticeExcl(r) {
    const usedU = [], usedB = [];
    r.rows.forEach((row) => {
      (row.u || []).forEach((n) => usedU.push(n));
      (row.b || []).forEach((n) => usedB.push(n));
      (row.drvU || []).forEach((n) => usedU.push(n));
      (row.drvB || []).forEach((n) => usedB.push(n));
      (row.sigU || []).forEach((n) => usedU.push(n));
      (row.sigB || []).forEach((n) => usedB.push(n));
    });
    const exSetU = new Set((S.att.excluded || []).filter((e) => e.kind === "u").map((e) => e.num).concat(S.settings.extraExclU || []));
    const exSetB = new Set((S.att.excluded || []).filter((e) => e.kind === "b").map((e) => e.num).concat(S.settings.extraExclB || []));
    const reachU = reachRange(usedU, S.settings.startU, U_MAX, S.settings.priorityU, exSetU);
    const reachB = reachRange(usedB, S.settings.startB, B_MAX, S.settings.priorityB, exSetB);
    const groups = exclGroups();
    const keys = Object.keys(groups).sort((a, b) => {
      const ia = EXCL_ORDER.indexOf(a), ib = EXCL_ORDER.indexOf(b);
      return (ia < 0 ? 90 : ia) - (ib < 0 ? 90 : ib) || a.localeCompare(b);
    });
    const exU = [], exB = [];
    keys.forEach((k) => {
      groups[k].u.forEach((n) => { if (reachU.has(n)) exU.push(n); });
      groups[k].b.forEach((n) => { if (reachB.has(n)) exB.push(n); });
    });
    exU.sort((a, b) => a - b); exB.sort((a, b) => a - b);
    return { keys, groups, exU, exB, reachU, reachB };
  }

  function buildNotice() {
    const r = S.result;
    if (!r) return "";
    const L = [];
    L.push("【일반연락소 " + (S.mode === "night" ? "철야" : "주간") + " 작업 오더】 " + fmtKo(S.date));
    L.push("");

    const nx = noticeExcl(r);
    const keys = nx.keys, groups = nx.groups, reachU = nx.reachU, reachB = nx.reachB;
    const exU = nx.exU, exB = nx.exB;
    L.push("우: (" + (dot(exU) || "없음") + ")." + S.settings.startU + " ~");
    L.push("반: (" + (dot(exB) || "없음") + ")." + S.settings.startB + " ~");
    keys.forEach((k) => {
      const g = groups[k];
      const gu = g.u.filter((n) => reachU.has(n));
      const gb = g.b.filter((n) => reachB.has(n));
      const bits = [];
      if (gb.length) bits.push(dot(gb));
      if (gu.length) bits.push("(우 " + dot(gu) + ")");
      if (bits.length) L.push(k + (g.cls === "paid" ? "(유급)" : "") + ": " + bits.join(" "));
    });
    L.push("");

    r.rows.forEach((row) => {
      const o = row.o, p = pierOf(o);
      const head = [o.time, o.berth ? p.label + " " + o.berth : p.label];
      if (o.ship) head.push(o.ship);
      if (o.cargo) head.push(o.cargo);
      head.push(typeLabel(o));
      if (o.prev) head.push("(전일 연속)");
      L.push(head.join(" · "));

      if (o.type === "gang") {
        row.units.forEach((u) => {
          const w = dot(u.u), c = dot(u.b);
          const line = w && c ? w + " ~ " + c : (w ? "우 " + w : (c ? "~ " + c : "-"));
          const suffix = u.bNeed > 1 ? " (아래 " + (u.bNeed - 1) + "명)" : "";
          L.push("  " + u.no + "# " + line + suffix);
        });
      } else if (isCustom(o) || isFork(o)) {
        row.units.forEach((u) => {
          const bits = [];
          if (u.u.length) bits.push("우 " + dot(u.u));
          if (u.b.length) bits.push("반 " + dot(u.b));
          L.push("  " + u.no + "# " + (bits.join(" / ") || "-") + (o.withGp && isFork(o) ? " + GP" : ""));
        });
      } else if (o.type === "coal") {
        L.push("  석탄 복포 - " + (dot(row.mainB || row.b) || "-"));
      } else if (o.type === "roro") {
        const drv = [];
        if (row.drvU.length) drv.push("우 " + dot(row.drvU));
        if (row.drvB.length) drv.push("반 " + dot(row.drvB));
        L.push("  신호수 " + (dot(row.sig) || "-") + " / 이송기사 " + (drv.length ? drv.join(" ") : "-"));
      } else {
        const mu = row.mainU || row.u, mb = row.mainB || row.b;
        if (mu.length) L.push("  우 " + dot(mu));
        if (mb.length) L.push("  반 " + dot(mb));
      }

      // 갰과 함께 동시 배치한 추가 유형
      (row.extras || []).forEach((ex) => { extraNoticeLines(ex).forEach((ln) => L.push("  " + ln)); });

      if (row.cutU || row.cutB) L.push("  ↳ 축소 배치 (가용인원 기준)");
      if (row.shortU || row.shortB) L.push("  ⚠ 인원 부족");
      if (o.note) L.push("  ※ " + o.note);
      L.push("");
    });

    // 하단 요약줄(총 투입·미배치·익일 인계)은 넣지 않는다 — 부족할 때만 한 줄
    if (r.shortage) {
      const bits = [];
      if (r.shortU) bits.push("우 " + r.shortU);
      if (r.shortB) bits.push("반 " + r.shortB);
      L.push("⚠ 인원 부족 — " + bits.join(" · ") + "명");
    }
    while (L.length && L[L.length - 1] === "") L.pop();

    const note = String(S.workerNote || "").trim();
    if (note) {
      L.push("");
      L.push("※ 작업자 전달사항");
      note.split(/\r?\n/).forEach((ln) => L.push(ln));
    }
    return L.join("\n");
  }

  // ── 화면 ──────────────────────────────────────────────────
  function numChip(n, kind) { return '<span class="num ' + kind + '">' + n + "</span>"; }
  function numsHtml(arr, kind) {
    if (!arr || !arr.length) return '<span class="num dim">없음</span>';
    return arr.map((n) => numChip(n, kind)).join("");
  }

  function renderStats() {
    const r = S.result;
    const groups = exclGroups();
    const exTotal = Object.keys(groups).reduce((a, k) => a + groups[k].u.length + groups[k].b.length, 0);
    $("statU").textContent = r ? r.availU.length : "–";
    $("statB").textContent = r ? r.availB.length : "–";
    $("statEx").textContent = r ? exTotal : "–";
    $("statAssign").textContent = r ? r.assigned : "–";
    const box = $("statAssignBox");
    box.classList.toggle("warn", !!(r && r.shortage && !r.shrink));
    const cut = $("statCut");
    if (cut) {
      const c = r ? r.cutU + r.cutB : 0;
      cut.textContent = c ? "−" + c : "0";
      cut.parentNode.classList.toggle("on", !!c);
    }
  }

  function renderExcl() {
    const groups = exclGroups();
    const keys = Object.keys(groups).sort((a, b) => {
      const ia = EXCL_ORDER.indexOf(a), ib = EXCL_ORDER.indexOf(b);
      return (ia < 0 ? 90 : ia) - (ib < 0 ? 90 : ib) || a.localeCompare(b);
    });
    const box = $("exclGroups");
    const total = keys.reduce((a, k) => a + groups[k].u.length + groups[k].b.length, 0);
    $("exclCount").textContent = total ? total + "명" : "없음";
    if (!keys.length) {
      box.innerHTML = '<div class="note-mini">출결 기준 오늘 열외가 없습니다 — 전원 배치 가능.</div>';
      return;
    }
    box.innerHTML = keys.map((k) => {
      const g = groups[k];
      const cls = g.cls || statusClassOf(k);
      const tag = cls === "nonpaid" ? "배치제외" : (cls === "paid" ? "유급" : "");
      const chips = (g.b || []).map((n) => '<span class="num ex" title="반 ' + n + '">반' + n + "</span>")
        .concat((g.u || []).map((n) => '<span class="num ex" title="우 ' + n + '">우' + n + "</span>"));
      return '<div class="excl-row"><span class="excl-st ' + cls + '">' + esc(k) +
        (tag ? '<em>' + tag + "</em>" : "") + "</span>" + chips.join("") + "</div>";
    }).join("");
  }

  function renderPriChips() {
    [["u", "priU", "priUChips"], ["b", "priB", "priBChips"]].forEach(([kind, inputId, chipId]) => {
      const arr = kind === "u" ? S.settings.priorityU : S.settings.priorityB;
      const box = $(chipId);
      if (!box) return;
      if (!arr.length) {
        box.innerHTML = '<span class="note-mini" style="margin:0">없음 — 시작번호부터 배치</span>';
      } else {
        box.innerHTML = arr.map((n, i) =>
          '<span class="pri-chip ' + kind + '" data-n="' + n + '">' +
            '<b class="rk">' + (i + 1) + "순위</b>" +
            '<span class="nn">' + n + "</span>" +
            '<button type="button" data-pri="up" data-kind="' + kind + '" data-n="' + n + '" aria-label="순위 올리기">▲</button>' +
            '<button type="button" data-pri="down" data-kind="' + kind + '" data-n="' + n + '" aria-label="순위 내리기">▼</button>' +
            '<button type="button" data-pri="del" data-kind="' + kind + '" data-n="' + n + '" aria-label="빼기">✕</button>' +
          "</span>").join("");
      }
      const inp = $(inputId);
      if (inp && document.activeElement !== inp) inp.value = dot(arr);
    });
  }

  function renderPicker(kind) {
    const grid = document.querySelector('.pgrid[data-grid="' + kind + '"]');
    if (!grid) return;
    const isCfgU = kind === "cfgu", isCfgB = kind === "cfgb";
    const max = (kind === "u" || isCfgU) ? U_MAX : B_MAX;
    const sel = isCfgU ? (S.config.roroSigU || []) : isCfgB ? (S.config.roroSigB || []) : (kind === "u" ? S.settings.priorityU : S.settings.priorityB);
    const { exU, exB } = exclSets();
    const exNums = (kind === "u" || isCfgU) ? exU : exB;
    let html = "";
    for (let n = 1; n <= max; n++) {
      const on = sel.indexOf(n) >= 0;
      const dis = !isCfgU && !isCfgB && exNums.has(n);
      html += '<button type="button" data-n="' + n + '" class="' + (on ? "on" : "") + '"' + (dis ? " disabled" : "") + ">" + n + "</button>";
    }
    grid.innerHTML = html;
  }

  function typeChipsHtml() {
    const cur = F.type;
    let html = BUILTIN_TYPES.map((t) =>
      '<button type="button" data-type="' + t.key + '" class="' + (cur === t.key ? "on" : "") + '">' + esc(t.name) + "</button>").join("");
    (S.types || []).forEach((t) => {
      const key = "c:" + t.name;
      html += '<button type="button" data-type="' + esc(key) + '" class="cust ' + (cur === key ? "on" : "") + '">' + esc(t.name) + "</button>";
    });
    html += '<button type="button" data-type="__new" class="new ' + (cur === "__new" ? "on" : "") + '">＋ 새 유형</button>';
    return html;
  }

  function stepperHtml(key, label, val, min, max, step, unit) {
    return '<div class="stp"><span class="stp-l">' + esc(label) + "</span>" +
      '<div class="stepper"><button type="button" data-step="' + key + '" data-d="-1">−</button>' +
      '<input type="number" data-fkey="' + key + '" value="' + val + '" min="' + min + '" max="' + max + '">' +
      '<button type="button" data-step="' + key + '" data-d="1">+</button></div>' +
      (unit ? '<span class="stp-u">' + unit + "</span>" : "") + "</div>";
  }

  function renderTypeFields() {
    const box = $("typeFields");
    if (!box) return;
    const t = F.type;
    let html = "";
    if (t === "__new") {
      html =
        '<div class="newtype">' +
          '<label class="lbl" for="ntName">새 작업유형 이름</label>' +
          '<input type="text" id="ntName" placeholder="예: 벌크 하역, 지 3대, 복포+GP" maxlength="20" />' +
          '<div class="grid2" style="margin-top:8px">' +
            '<div><label class="lbl" for="ntU">기본 윈치(우)</label><input type="number" id="ntU" min="0" max="20" value="0" /></div>' +
            '<div><label class="lbl" for="ntB">기본 반원(반)</label><input type="number" id="ntB" min="0" max="40" value="6" /></div>' +
          "</div>" +
          '<div class="note-mini">저장하면 다음부터 유형 칩에서 바로 고를 수 있습니다.</div>' +
          '<button type="button" class="btn sm primary block" id="btnSaveType" style="margin-top:8px">유형 저장하고 쓰기</button>' +
        "</div>";
      box.innerHTML = html;
      return;
    }
    if (t === "gang") {
      html = '<div class="grid3">' +
        stepperHtml("qty", "갱 수", F.qty, 1, 6, 1, "갱") +
        stepperHtml("gangU", "갱당 윈치", F.gangU, 0, 6, 1, "우") +
        stepperHtml("gangB", "갱당 반원", F.gangB, 0, 20, 1, "반") +
        "</div>" +
        '<div class="note-mini">' + F.qty + "갱 = 우 " + (F.qty * F.gangU) + " · 반 " + (F.qty * F.gangB) + "명 (갱당 우" + F.gangU + "·반" + F.gangB + ")</div>";
    } else if (isForkType(t)) {
      const crew = forkCrew(t);
      html = stepperHtml("qty", "대수", F.qty, 1, 9, 1, "대") +
        '<label class="lbl" style="display:flex;align-items:center;gap:7px;font-weight:700;margin-top:8px">' +
          '<input type="checkbox" id="fGp"' + (F.withGp ? " checked" : "") + ' style="width:18px;height:18px;accent-color:#3B6EA5"> GP 함께 차출</label>' +
        '<div class="note-mini">' + (F.withGp
          ? "본조 반원 " + crew + " + GP " + crew + " = " + (crew * 2) + "명 (1대)"
          : "GP 없이 본조 반원 " + (crew * 2) + "명 (1대)") + "</div>";
    } else if (t === "coal") {
      html = '<label class="lbl">투입 인원 (복포)</label><input type="number" data-fkey="qty" value="' + (F.qty || 10) + '" min="1" max="40">' +
        '<div class="note-mini">반원으로 채웁니다 · 인원이 모자라면 가용 한도까지</div>';
    } else if (t === "roro") {
      const greens = greenList().length;
      html = '<div class="grid2">' +
          '<div><label class="lbl">총 인원</label><input type="number" data-fkey="qty" value="' + (F.qty || 12) + '" min="1" max="80"></div>' +
          '<div><label class="lbl">신호수 (초록)</label><input type="number" data-fkey="roroSig" value="' + F.roroSig + '" min="-1" max="20" placeholder="-1=기본3명"></div>' +
        "</div>" +
        '<div class="grid2" style="margin-top:8px">' +
          '<div><label class="lbl">투입 윈치(우)</label><input type="number" data-fkey="roroU" value="' + F.roroU + '" min="-1" max="21" placeholder="-1=자동"></div>' +
          '<div><label class="lbl">투입 반원(반)</label><input type="number" data-fkey="roroB" value="' + F.roroB + '" min="-1" max="89" placeholder="-1=자동"></div>' +
        "</div>" +
        '<div class="note-mini">신호수·투입 수에 <b>−1</b>을 넣으면 자동입니다. <b>초록색 신호수</b>(저장 ' + greens + '명)가 신호수로 먼저 서고(기본 3명), 남은 인원이 이송기사가 됩니다. 윈치는 갱 작업에 먼저 배치됩니다.</div>';
    } else if (t === "manual") {
      html = '<div class="grid2">' +
        '<div><label class="lbl">우 인원</label><input type="number" data-fkey="mu" value="' + F.mu + '" min="0" max="21"></div>' +
        '<div><label class="lbl">반 인원</label><input type="number" data-fkey="mb" value="' + F.mb + '" min="0" max="89"></div>' +
        "</div>";
    } else {
      html = '<div class="grid3">' +
        stepperHtml("qty", "수량", F.qty, 1, 9, 1, "수") +
        stepperHtml("unitU", "1수 윈치", F.unitU, 0, 10, 1, "우") +
        stepperHtml("unitB", "1수 반원", F.unitB, 0, 30, 1, "반") +
        "</div>" +
        '<div class="note-mini">' + F.qty + "수 = 우 " + (F.qty * F.unitU) + " · 반 " + (F.qty * F.unitB) + "명</div>";
    }
    box.innerHTML = html;
  }

  function isForkType(t) { return t === "fork1" || t === "fork11" || t === "fork22"; }
  function forkCrew(t) {
    const b = BUILTIN_TYPES.find((x) => x.key === t);
    return b ? b.crew : 1;
  }

  // ── 추가 유형 동시 배치 (폼) ───────────────────────────────
  function renderExtras() {
    const chips = $("extraChips"), rows = $("extraRows");
    if (!chips || !rows) return;
    const used = (F.extras || []).map((x) => x.type);
    const list = extraTypesList(F.type).filter((t) => used.indexOf(t.key) < 0);
    chips.innerHTML = list.length
      ? list.map((t) => '<button type="button" data-extadd="' + esc(t.key) + '">＋ ' + esc(t.name) + "</button>").join("")
      : '<span class="note-mini" style="margin:0">더 넣을 유형이 없습니다</span>';
    rows.innerHTML = (F.extras || []).map((x, i) => extraRowHtml(x, i)).join("");
  }

  function extraRowHtml(x, i) {
    const num = (k, label, val, min, max, unit) =>
      '<label class="exf"><span>' + esc(label) + "</span>" +
      '<input type="number" inputmode="numeric" data-exf="' + i + ":" + k + '" value="' + (val == null ? 0 : val) +
      '" min="' + min + '" max="' + max + '">' + (unit ? "<em>" + unit + "</em>" : "") + "</label>";
    let fields = "";
    if (x.type === "gang") {
      fields = num("qty", "갱 수", x.qty, 1, 6, "갱") + num("gangU", "갱당 윈치", x.gangU, 0, 6, "우") + num("gangB", "갱당 반원", x.gangB, 0, 20, "반");
    } else if (isForkType(x.type)) {
      fields = num("qty", "대수", x.qty, 1, 9, "대") +
        '<label class="exf chk"><input type="checkbox" data-exf="' + i + ':withGp"' + (x.withGp !== false ? " checked" : "") + "><span>GP 포함</span></label>";
    } else if (x.type === "coal") {
      fields = num("qty", "인원", x.qty, 1, 40, "명");
    } else if (x.type === "manual") {
      fields = num("mu", "우", x.mu, 0, 21, "명") + num("mb", "반", x.mb, 0, 89, "명");
    } else {
      fields = num("qty", "수량", x.qty, 1, 9, "수") + num("unitU", "1수 윈치", x.unitU, 0, 10, "우") + num("unitB", "1수 반원", x.unitB, 0, 30, "반");
    }
    return '<div class="xrow" data-exrow="' + i + '">' +
      '<div class="xh"><span class="xname">＋ ' + esc(extraName(x)) + "</span>" +
        '<button type="button" class="xdel" data-extdel="' + i + '" aria-label="빼기">✕</button></div>' +
      '<div class="xf">' + fields + "</div>" +
      '<div class="xnote" id="exnote-' + i + '">' + esc(extraNote(x)) + "</div></div>";
  }

  function extraNote(x) {
    if (x.type === "coal") return "석탄 복포 — 반원으로 " + (Number(x.qty) || 0) + "명 충원 (가용 한도까지)";
    const s = specOf(mergeExtra({ time: "08:00" }, x));
    const bits = [];
    if (s.u) bits.push("우 " + s.u * s.count);
    if (s.b) bits.push("반 " + s.b * s.count);
    return extraName(x) + " = " + (bits.length ? bits.join(" · ") : "인원 미지정");
  }

  function addExtra(key) {
    const t = (S.types || []).find((x) => "c:" + x.name === key);
    const b = BUILTIN_TYPES.find((x) => x.key === key);
    const ex = {
      type: key,
      typeName: t ? t.name : (b ? b.name : String(key).replace(/^c:/, "")),
      qty: 1, gangU: 2, gangB: 6,
      unitU: t ? Number(t.u) || 0 : 0, unitB: t ? Number(t.b) || 0 : 0,
      withGp: true, mu: 0, mb: 0
    };
    if (key === "coal") ex.qty = 10;
    if (key === "manual") { ex.mu = 0; ex.mb = 4; }
    F.extras = (F.extras || []).concat([ex]);
    renderExtras();
  }

  function delExtra(i) {
    F.extras = (F.extras || []).filter((x, k) => k !== i);
    renderExtras();
  }

  function renderBerthChips() {
    const p = PIER[F.pier] || PIER.custom;
    const box = $("berthChips");
    if (!box) return;
    if (!p.chips.length) { box.innerHTML = ""; return; }
    const cur = String(F.berth || "").trim();
    box.innerHTML = p.chips.map((c) =>
      '<button type="button" data-berth="' + c + '" class="' + (cur === c ? "on" : "") + '">' + c + "</button>").join("");
  }

  function renderTimeChips() {
    document.querySelectorAll("#timeChips button").forEach((b) => {
      b.classList.toggle("on", b.dataset.time === F.time);
    });
  }

  function renderFormTitle() {
    $("formTitle").textContent = S.editingId ? "오더 수정" : (S.mode === "night" ? "철야 오더 추가" : "주간 오더 추가");
    $("btnAdd").textContent = S.editingId ? "수정 저장" : "오더 추가";
    $("btnCancelEdit").style.display = S.editingId ? "" : "none";
  }

  function renderOrderList() {
    const box = $("orderList");
    $("orderCount").textContent = S.orders.length + "건";
    if (!S.orders.length) {
      box.innerHTML = '<div class="empty">아직 오더가 없습니다.<br>' +
        (S.mode === "day" ? "전날 저녁에 주간 오더를 만들어 두세요." : "당일 15:00~17:00 사이에 철야 오더를 만듭니다.") +
        "<br><b>예시로 채워보기</b>로 먼저 눌러 볼 수 있습니다.</div>";
      return;
    }
    const seq = S.orders.map((o, i) => ({ o, i })).sort((a, b) => cmpOrder(a.o, b.o) || (a.i - b.i));
    box.innerHTML = seq.map(({ o }) => {
      const p = pierOf(o);
      return '<div class="oitem" data-id="' + o.id + '">' +
        '<div class="body">' +
          '<div class="l1"><span class="t">' + esc(o.time || "--:--") + "</span>" +
            '<span class="pier ' + p.cls + '">' + esc(p.label) + "</span>" +
            (o.berth ? '<span class="chip-type">' + esc(o.berth) + "</span>" : "") +
            '<span class="chip-type">' + esc(typeLabel(o)) + "</span>" +
            (o.prev ? '<span class="badge-prev">전일 연속</span>' : "") +
            (o.pier === "roro" ? '<span class="badge-sig">초록 신호수</span>' : "") + "</div>" +
          '<div class="l2">' + esc([o.ship, o.cargo].filter(Boolean).join(" ") || "모선·화물 미입력") +
            " · " + esc(needText(o)) + "</div>" +
        "</div>" +
        '<div class="tools">' +
          '<button class="icon-btn" data-act="up" title="위로">↑</button>' +
          '<button class="icon-btn" data-act="down" title="아래로">↓</button>' +
          '<button class="icon-btn" data-act="edit" title="수정">✎</button>' +
          '<button class="icon-btn danger" data-act="del" title="삭제">✕</button>' +
        "</div></div>";
    }).join("");
  }

  function renderResult() {
    const r = S.result;
    const board = $("board");
    const sum = $("resultSummary");
    if (!r || !S.orders.length) {
      board.innerHTML = '<div class="empty">오더를 추가하면 거리순으로 자동 배치합니다.</div>';
      sum.innerHTML = "";
      $("resultHint").textContent = "";
      $("unassignedBox").innerHTML = "";
      return;
    }
    $("resultHint").textContent = S.orders.length + "건 · " + (S.mode === "night" ? "철야" : "주간") + " · 거리순";
    sum.innerHTML = '<span>총 투입 <b>' + r.assigned + "명</b></span>" +
      '<span>가용 <b>우' + r.availU.length + "·반" + r.availB.length + "</b></span>" +
      ((r.cutU || r.cutB)
        ? '<span style="color:var(--amber)">축소 우' + r.cutU + "·반" + r.cutB + "</span>"
        : "") +
      (r.shortage
        ? '<span style="color:var(--red)">부족 우' + r.shortU + "·반" + r.shortB + "</span>"
        : '<span style="color:var(--green)">인원 충분</span>');

    const groups = [];
    r.rows.forEach((row) => {
      const t = row.o.time || "--:--";
      let g = groups[groups.length - 1];
      if (!g || g.time !== t) { g = { time: t, rows: [] }; groups.push(g); }
      g.rows.push(row);
    });

    board.innerHTML = groups.map((g) => {
      const cards = g.rows.map((row) => resultCard(row)).join("");
      return '<div class="tg"><div class="tg-rail"><span class="t">' + esc(g.time) + '</span><span class="l">' +
        g.rows.map((x) => x.rank).join("·") + '</span></div><div class="tg-body">' + cards + "</div></div>";
    }).join("");

    const unU = r.unU, unB = r.unB;
    const unTotal = unU.length + unB.length;
    const unInner = '<div class="gline"><span class="k">우</span><div class="v nums">' + numsHtml(unU, "u") + "</div></div>" +
      '<div class="gline"><span class="k">반</span><div class="v nums">' + numsHtml(unB, "b") + "</div></div>" +
      '<div class="gfoot">익일 인계 시작 순번 — 우 ' + (r.nextU || "-") + " / 반 " + (r.nextB || "-") + "</div>";
    $("unassignedBox").innerHTML = '<div style="margin-top:12px;padding-top:11px;border-top:1px dashed var(--line)">' +
      (unTotal > 24
        ? '<details><summary class="lbl" style="margin:0;cursor:pointer">미배치 — 익일 우선권 대상 <b>' + unTotal + "명</b> (우 " + unU.length + " · 반 " + unB.length + ")</summary><div style=\"margin-top:7px\">" + unInner + "</div></details>"
        : '<div class="lbl" style="margin-bottom:6px">미배치 — 익일 우선권 대상</div>' + unInner) +
      "</div>";
  }

  function extrasUnitsHtml(list) {
    return list.map((ex) => {
      const line = (u, prefix) => {
        const bits = [];
        if (u.uNeed) bits.push('<span class="sep">우</span>' + (u.u.length ? numsHtml(u.u, "u") : '<span class="num dim">없음</span>'));
        if (u.bNeed) bits.push('<span class="sep">반</span>' + (u.b.length ? numsHtml(u.b, "b") : '<span class="num dim">없음</span>'));
        const miss = (u.uNeed - u.u.length) + (u.bNeed - u.b.length);
        return '<div class="unit extra"><span class="un">＋' + prefix + "</span>" + bits.join("") +
          (ex.gp && u.no === 1 ? '<span class="chip-type">+ GP</span>' : "") +
          (miss > 0 ? '<span class="miss">' + miss + "명 모자람</span>" : "") + "</div>";
      };
      if (ex.type === "gang" || ex.units.length > 1) {
        return ex.units.map((u) => line(u, esc(ex.name) + (ex.units.length > 1 ? " " + u.no + "#" : ""))).join("");
      }
      return line({ no: 1, u: ex.u, b: ex.b, uNeed: ex.need.u, bNeed: ex.need.b }, esc(ex.name));
    }).join("");
  }

  function resultCard(row) {
    const o = row.o, p = pierOf(o);
    const bad = row.shortU || row.shortB;
    const cut = row.cutU || row.cutB;
    let body = "";

    if (o.type === "gang" || isForkType(o.type) || isCustom(o)) {
      body = '<div class="units">' + row.units.map((u) => {
        const bits = [];
        if (u.uNeed) bits.push('<span class="sep">우</span>' + (u.u.length ? numsHtml(u.u, "u") : '<span class="num dim">없음</span>'));
        if (u.bNeed) bits.push('<span class="sep">반</span>' + (u.b.length ? numsHtml(u.b, "b") : '<span class="num dim">없음</span>'));
        const miss = (u.uNeed - u.u.length) + (u.bNeed - u.b.length);
        return '<div class="unit"><span class="un">' + u.no + "#</span>" + bits.join("") +
          (u.no === 1 && row.gp ? '<span class="chip-type">+ GP ' + row.gp + "</span>" : "") +
          (miss > 0 ? '<span class="miss">' + miss + "명 모자람</span>" : "") + "</div>";
      }).join("") + "</div>";
    } else if (o.type === "roro") {
      body = '<div class="gline"><span class="k">신호수</span><div class="v nums">' +
          (row.sig.length ? row.sig.map((n) => {
            const green = (row.greenSet && row.greenSet[n]) ? true : false;
            return '<span class="num u' + (green ? " sig" : "") + '">' + n + "</span>";
          }).join("") : '<span class="num dim">없음</span>') +
          '<span class="chip-type">초록 ' + (row.sigGreen || 0) + "명</span></div></div>" +
        '<div class="gline"><span class="k">이송</span><div class="v nums">' +
          (row.drvU.length ? '<span class="sep">우</span>' + numsHtml(row.drvU, "u") : "") +
          (row.drvB.length ? '<span class="sep">반</span>' + numsHtml(row.drvB, "b") : "") +
          (!row.drvU.length && !row.drvB.length ? '<span class="num dim">없음</span>' : "") + "</div></div>";
    } else {
      const mU = row.mainU || row.u, mB = row.mainB || row.b;
      const showU = mU.length > 0 || (row.need && row.need.u > 0);
      const showB = mB.length > 0 || (row.need && row.need.b > 0);
      body = (showU ? '<div class="gline"><span class="k">우</span><div class="v nums">' + numsHtml(mU, "u") + "</div></div>" : "") +
        (showB ? '<div class="gline"><span class="k">반</span><div class="v nums">' + numsHtml(mB, "b") + "</div></div>" : "");
    }

    if (row.extras && row.extras.length) body += '<div class="units extras">' + extrasUnitsHtml(row.extras) + "</div>";

    const foot = "필요 " + needText(o) + " · 배치 " + (row.u.length + row.b.length + (o.type === "roro" ? row.sig.length : 0)) + "명" +
      (o.note ? " · " + esc(o.note) : "");

    return '<article class="gcard' + (bad && !S.settings.shrink ? " short" : "") + (cut ? " shrunk" : "") + '">' +
      '<div class="ghead"><span class="rank">' + row.rank + "</span>" +
      '<span class="pier ' + p.cls + '">' + esc(p.label) + "</span>" +
      (o.berth ? '<span class="berth">' + esc(o.berth) + "</span>" : "") +
      '<span class="ship">' + esc([o.ship, o.cargo].filter(Boolean).join(" ") || p.full) + "</span>" +
      (o.prev ? '<span class="badge-prev">전일 연속</span>' : "") +
      '<span class="chip-type">' + esc(typeLabel(o)) + "</span>" +
      (cut ? '<span class="badge-cut">축소 −' + (cut) + "</span>" : "") +
      (bad && !S.settings.shrink ? '<span class="badge-short">부족 ' + (row.shortU ? "우" + row.shortU : "") + (row.shortB ? "반" + row.shortB : "") + "</span>" : "") +
      "</div>" + body + '<div class="gfoot">' + foot + "</div></article>";
  }

  function renderNotice() {
    const t = buildNotice();
    $("noticeText").textContent = t || "오더를 추가하면 공지문이 만들어집니다.";
    const ta = $("workerNote");
    if (ta && document.activeElement !== ta && ta.value !== (S.workerNote || "")) ta.value = S.workerNote || "";
    const cnt = $("workerNoteState");
    if (cnt) cnt.textContent = (S.workerNote || "").trim() ? "공지문에 포함됨" : "";
  }

  function renderPrint() {
    const r = S.result;
    if (!r || !S.orders.length) { $("printArea").innerHTML = ""; return; }
    const rows = r.rows.map((row) => {
      const o = row.o, p = pierOf(o);
      const placed = (o.type === "roro")
        ? "신호수 " + (dot(row.sig) || "-") + (row.drvU.length ? " / 우 " + dot(row.drvU) : "") + (row.drvB.length ? " / 반 " + dot(row.drvB) : "")
        : (row.mainU || row.u).length ? "우 " + dot(row.mainU || row.u) + (((row.mainB || row.b).length) ? " / 반 " + dot(row.mainB || row.b) : "")
          : (((row.mainB || row.b).length) ? "반 " + dot(row.mainB || row.b) : "");
      const exTxt = (row.extras || []).map((ex) => {
        const bits = [];
        if (ex.u.length) bits.push("우 " + dot(ex.u));
        if (ex.b.length) bits.push("반 " + dot(ex.b));
        return "＋" + ex.name + " " + (bits.join(" / ") || "-");
      }).join(" / ");
      const placedAll = placed + (exTxt ? " / " + exTxt : "");
      return "<tr><td>" + esc(o.time) + "</td><td>" + esc(p.label + (o.berth ? " " + o.berth : "")) + "</td><td>" +
        esc([o.ship, o.cargo].filter(Boolean).join(" ")) + "</td><td>" + esc(typeLabel(o)) + "</td><td>" +
        esc(placedAll + (row.cutU || row.cutB ? " (축소)" : "") + (row.shortU || row.shortB ? " ⚠부족" : "")) +
        "</td></tr>";
    }).join("");
    const nx = noticeExcl(r);
    $("printArea").innerHTML =
      "<h2>일반연락소 " + (S.mode === "night" ? "철야" : "주간") + " 작업 오더 — " + esc(fmtKo(S.date)) + "</h2>" +
      '<div class="p-head">우: (' + (dot(nx.exU) || "없음") + ")." + S.settings.startU +
      " ~ &nbsp;&nbsp;&nbsp; 반: (" + (dot(nx.exB) || "없음") + ")." + S.settings.startB + " ~</div>" +
      '<h3>배치표</h3><table><colgroup><col style="width:9%"><col style="width:15%"><col style="width:18%"><col style="width:12%"><col style="width:46%"></colgroup>' +
      "<thead><tr><th>시간</th><th>부두·선석</th><th>모선·화물</th><th>작업</th><th>배치 번호</th></tr></thead><tbody>" + rows + "</tbody></table>" +
      "<h3>공지문</h3><pre>" + esc(buildNotice()) + "</pre>" +
      '<h3>익일 우선권 대상 (미배치)</h3><div class="small">우: ' + (dot(r.unU) || "없음") + "<br>반: " + (dot(r.unB) || "없음") + "</div>";
  }

  function renderConfig() {
    const cfg = S.config || { roroSigU: [], roroSigB: [] };
    const box = $("roroCfg");
    if (!box) return;
    const chip = (k, n) => '<span class="pri-chip ' + k + '"><span class="nn">' + (k === "u" ? "우" : "반") + n + "</span>" +
      '<button type="button" data-cfgdel="' + k + ":" + n + '" aria-label="빼기">✕</button></span>';
    const listU = (cfg.roroSigU || []).map((n) => chip("u", n)).join("");
    const listB = (cfg.roroSigB || []).map((n) => chip("b", n)).join("");
    box.innerHTML = '<div class="cfglabel">우(윈치) 신호수 <b>' + (cfg.roroSigU || []).length + "</b>명</div>" +
      '<div class="nums" id="roroCfgU">' + (listU || '<span class="note-mini" style="margin:0">없음</span>') + "</div>" +
      '<div class="cfglabel" style="margin-top:8px">반(반원) 신호수 <b>' + (cfg.roroSigB || []).length + "</b>명</div>" +
      '<div class="nums" id="roroCfgB">' + (listB || '<span class="note-mini" style="margin:0">없음</span>') + "</div>";
    const chk = $("shrinkToggle");
    if (chk) chk.checked = !!S.settings.shrink;
  }

  function renderAll() {
    S.result = computeResult();
    renderStats();
    renderExcl();
    renderPriChips();
    renderOrderList();
    renderResult();
    renderNotice();
    renderPrint();
    renderConfig();
  }

  // ── 저장 ──────────────────────────────────────────────────
  function setSaveState(kind, text) {
    S.saveState = kind;
    const el = $("saveState");
    if (!el) return;
    el.textContent = text;
    el.className = "save-state" + (kind === "err" ? " err" : "");
  }
  function scheduleSave() {
    clearTimeout(S.saveTimer);
    setSaveState("saving", "저장 중…");
    S.saveTimer = setTimeout(saveNow, 700);
  }
  async function saveNow() {
    clearTimeout(S.saveTimer);
    S.saveTimer = null;
    try {
      const res = await HOST.savePlan(S.date, S.mode, S.orders, S.settings, S.workerNote);
      if (res === false) throw new Error("save");
      const t = new Date();
      setSaveState("ok", "저장됨 " + String(t.getHours()).padStart(2, "0") + ":" + String(t.getMinutes()).padStart(2, "0"));
    } catch (e) {
      setSaveState("err", "저장 안 됨 · 다시 시도");
    }
  }

  // ── 서버/시트 → 화면 ───────────────────────────────────────
  function applyState(payload) {
    if (!payload || !payload.ok) return false;
    S.date = payload.date || S.date;
    S.mode = payload.mode === "night" ? "night" : "day";
    S.att = payload.attendance || S.att;
    const plan = payload.plan || { orders: [], settings: {} };
    S.orders = (plan.orders || []).map(normalizeOrder);
    S.settings = Object.assign({}, defaultSettings(), plan.settings || {});
    S.workerNote = String(plan.worker_note || "").slice(0, 2000);
    if (payload.meta) {
      if (payload.meta.config) S.config = payload.meta.config;
      if (payload.meta.types) S.types = payload.meta.types;
    }
    S.loaded = true;
    const di = $("dateInput");
    if (di) di.value = S.date;
    renderTypeChips();
    if (F.type !== "__new") renderTypeFields();
    renderExtras();
    $("startU").value = S.settings.startU;
    $("startB").value = S.settings.startB;
    $("exU").value = dot(S.settings.extraExclU || []);
    $("exB").value = dot(S.settings.extraExclB || []);
    const badge = $("dbBadge");
    if (S.att.ok) {
      badge.textContent = "출결 연동 · 열외 " + (S.att.excluded.length) + "명";
      badge.className = "top-badge ok";
    } else {
      badge.textContent = "출결 수동 입력";
      badge.className = "top-badge warn";
    }
    renderAll();
    if (plan.updated_at && !plan.updated_atAlt) setSaveState("ok", "저장본 " + String(plan.updated_at).slice(11, 16));
    else setSaveState("idle", "");
    return true;
  }

  function defaultSettings() {
    return { startU: 1, startB: 1, priorityU: [], priorityB: [], extraExclU: [], extraExclB: [], shrink: false };
  }

  function normalizeOrder(o) {
    const t = String(o.type || "gang");
    const extras = (Array.isArray(o.extras) ? o.extras : []).slice(0, 6).map((x) => ({
      type: String((x && x.type) || ""),
      typeName: (x && x.typeName) || "",
      qty: Number(x && x.qty) || 1,
      gangU: x && x.gangU != null ? Number(x.gangU) : 2,
      gangB: x && x.gangB != null ? Number(x.gangB) : 6,
      unitU: Number(x && x.unitU) || 0,
      unitB: Number(x && x.unitB) || 0,
      withGp: !x || x.withGp !== false,
      mu: Number(x && x.mu) || 0,
      mb: Number(x && x.mb) || 0
    })).filter((x) => x.type && x.type !== "roro");
    return {
      id: o.id || uid(),
      time: o.time || "08:00",
      pier: PIER[o.pier] ? o.pier : "custom",
      berth: o.berth || "",
      ship: o.ship || "",
      cargo: o.cargo || "",
      type: t,
      typeName: o.typeName || "",
      qty: Number(o.qty) || (t === "coal" ? 10 : t === "roro" ? 12 : 1),
      withGp: o.withGp !== false,
      gangU: o.gangU == null ? 2 : Number(o.gangU),
      gangB: o.gangB == null ? 6 : Number(o.gangB),
      unitU: Number(o.unitU) || 0,
      unitB: Number(o.unitB) || 0,
      mu: Number(o.mu) || 0,
      mb: Number(o.mb) || 0,
      roroSig: o.roroSig == null ? -1 : Number(o.roroSig),
      roroU: o.roroU == null ? -1 : Number(o.roroU),
      roroB: o.roroB == null ? -1 : Number(o.roroB),
      prev: !!o.prev,
      note: o.note || "",
      extras: extras
    };
  }

  async function loadDate(d, mode, force) {
    mode = mode || S.mode;
    setSaveState("saving", force ? "시트에서 불러오는 중…" : "불러오는 중…");
    try {
      const data = await HOST.loadState(d, mode, !!force);
      if (data && data.ok) {
        applyState(data);
        if (force) toast(data.synced_from_sheet ? "시트(웹 버전)에서 다시 불러왔습니다" : "시트에 이 날짜 오더가 없습니다");
        else if (data.synced_from_sheet) toast("웹에서 만든 오더를 불러왔습니다");
      } else {
        toast("출결을 불러오지 못했습니다");
        setSaveState("err", "불러오기 실패");
      }
    } catch (e) {
      toast("출결을 불러오지 못했습니다");
      setSaveState("err", "불러오기 실패");
    }
  }

  // ── 폼 ────────────────────────────────────────────────────
  function resetForm(keepType) {
    S.editingId = null;
    F.id = null;
    F.berth = ""; F.ship = ""; F.cargo = ""; F.note = "";
    F.prev = false;
    F.qty = 1; F.withGp = true; F.gangU = 2; F.gangB = 6;
    F.mu = 0; F.mb = 0; F.roroSig = -1; F.roroU = -1; F.roroB = -1;
    F.extras = [];
    if (!keepType) selectType(F.type);
    $("fBerth").value = ""; $("fShip").value = ""; $("fCargo").value = ""; $("fNote").value = "";
    $("fPrev").checked = false;
    renderFormTitle();
    renderTypeFields();
    renderExtras();
    renderBerthChips();
  }

  function selectType(key) {
    F.type = key;
    if (key === "__new") { renderTypeFields(); renderTypeChips(); return; }
    if (key === "gang") { F.typeName = "갱 작업"; if (!F.qty) F.qty = 1; if (F.gangU == null) F.gangU = 2; if (F.gangB == null) F.gangB = 6; }
    else if (isForkType(key)) { F.typeName = (BUILTIN_TYPES.find((x) => x.key === key) || {}).name || "지"; }
    else if (key === "coal") { F.typeName = "석탄 복포"; if (!F.qty || F.qty < 2) F.qty = 10; }
    else if (key === "roro") { F.typeName = "차배 RORO"; if (!F.qty || F.qty < 2) F.qty = 12; }
    else if (key === "manual") { F.typeName = "육상·일용"; }
    else {
      const t = (S.types || []).find((x) => "c:" + x.name === key);
      if (t) { F.typeName = t.name; F.unitU = t.u; F.unitB = t.b; F.qty = F.qty || 1; }
    }
    renderTypeChips();
    renderTypeFields();
    renderExtras();
  }

  function renderTypeChips() { $("typeChips").innerHTML = typeChipsHtml(); }

  function editOrder(id) {
    const o = S.orders.find((x) => x.id === id);
    if (!o) return;
    S.editingId = id;
    F.id = id;
    F.time = o.time; F.pier = o.pier; F.berth = o.berth; F.ship = o.ship; F.cargo = o.cargo;
    F.type = o.type; F.typeName = o.typeName; F.qty = o.qty; F.withGp = o.withGp;
    F.gangU = o.gangU; F.gangB = o.gangB; F.unitU = o.unitU; F.unitB = o.unitB;
    F.mu = o.mu; F.mb = o.mb; F.roroSig = o.roroSig; F.roroU = o.roroU; F.roroB = o.roroB;
    F.prev = o.prev; F.note = o.note;
    F.extras = (o.extras || []).map((x) => Object.assign({}, x));
    $("fTime").value = o.time;
    $("fPier").value = o.pier;
    $("fBerth").value = o.berth;
    $("fShip").value = o.ship;
    $("fCargo").value = o.cargo;
    $("fNote").value = o.note;
    $("fPrev").checked = !!o.prev;
    renderFormTitle();
    renderTypeChips();
    renderTypeFields();
    renderExtras();
    renderBerthChips();
    renderTimeChips();
    const panel = $("panel-order");
    if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function collectForm() {
    const t = $("fTime").value || "08:00";
    const o = {
      id: S.editingId || uid(),
      time: t,
      pier: $("fPier").value,
      berth: $("fBerth").value.trim(),
      ship: $("fShip").value.trim(),
      cargo: $("fCargo").value.trim(),
      type: F.type === "__new" ? "gang" : F.type,
      typeName: F.typeName,
      qty: Number(F.qty) || 0,
      withGp: !!F.withGp,
      gangU: Number(F.gangU) || 0,
      gangB: Number(F.gangB) || 0,
      unitU: Number(F.unitU) || 0,
      unitB: Number(F.unitB) || 0,
      mu: Number(F.mu) || 0,
      mb: Number(F.mb) || 0,
      roroSig: Number(F.roroSig),
      roroU: Number(F.roroU),
      roroB: Number(F.roroB),
      prev: !!$("fPrev").checked,
      note: $("fNote").value.trim(),
      extras: (F.extras || []).map((x) => Object.assign({}, x))
    };
    if (isNaN(o.roroSig)) o.roroSig = -1;
    if (isNaN(o.roroU)) o.roroU = -1;
    if (isNaN(o.roroB)) o.roroB = -1;
    return o;
  }

  function submitOrder() {
    const o = collectForm();
    if (F.type === "__new") { toast("작업유형을 먼저 저장하거나 골라 주세요"); return; }
    if (o.type === "manual" && !o.mu && !o.mb) { toast("우/반 인원을 적어 주세요"); return; }
    if (o.type === "coal" && !o.qty) { toast("복포 인원을 적어 주세요"); return; }
    if (o.type === "gang" && !o.qty) o.qty = 1;
    if (o.type === "roro" && !o.qty) { toast("차배 총 인원을 적어 주세요"); return; }
    if (S.editingId) {
      const i = S.orders.findIndex((x) => x.id === S.editingId);
      if (i >= 0) S.orders[i] = normalizeOrder(o);
      toast("오더를 수정했습니다");
    } else {
      S.orders.push(normalizeOrder(o));
      toast("오더를 추가했습니다");
    }
    resetForm(true);
    S.editingId = null;
    renderFormTitle();
    renderAll();
    scheduleSave();
  }

  function moveOrder(id, dir) {
    const i = S.orders.findIndex((x) => x.id === id);
    if (i < 0) return;
    const j = i + dir;
    if (j < 0 || j >= S.orders.length) return;
    const t = S.orders[i]; S.orders[i] = S.orders[j]; S.orders[j] = t;
    renderAll();
    scheduleSave();
  }

  function deleteOrder(id) {
    S.orders = S.orders.filter((x) => x.id !== id);
    if (S.editingId === id) { S.editingId = null; resetForm(true); }
    renderAll();
    scheduleSave();
    toast("오더를 지웠습니다");
  }

  function movePri(kind, n, dir) {
    const key = kind === "u" ? "priorityU" : "priorityB";
    const arr = S.settings[key].slice();
    const i = arr.indexOf(n);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= arr.length) return;
    arr[i] = arr[j]; arr[j] = n;
    S.settings[key] = arr;
    renderPriChips();
    renderAll();
    scheduleSave();
  }

  function addPri(kind, n) {
    const key = kind === "u" ? "priorityU" : "priorityB";
    const { exU, exB } = exclSets();
    if ((kind === "u" ? exU : exB).has(n)) { toast("오늘 배치 제외(비유급) 인원입니다"); return; }
    const arr = S.settings[key].filter((x) => x !== n);
    arr.push(n);
    S.settings[key] = arr;
    renderPriChips();
    renderAll();
    scheduleSave();
  }

  // ── 이벤트 ────────────────────────────────────────────────
  function bindEvents() {
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach((x) => x.classList.remove("active"));
        document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
        b.classList.add("active");
        const p = $("panel-" + b.dataset.tab);
        if (p) p.classList.add("active");
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    document.querySelectorAll("#modeBar button").forEach((b) => {
      b.addEventListener("click", async () => {
        const m = b.dataset.mode === "night" ? "night" : "day";
        if (m === S.mode) return;
        await saveNow();
        document.querySelectorAll("#modeBar button").forEach((x) => x.classList.toggle("on", x === b));
        S.mode = m;
        S.editingId = null;
        resetForm(true);
        await loadDate(S.date, m);
      });
    });

    $("dateInput").addEventListener("change", () => {
      const d = $("dateInput").value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
      try { localStorage.setItem("orderLastDate", d); } catch (e) {}
      loadDate(d, S.mode);
    });

    document.addEventListener("click", (ev) => {
      const st = ev.target.closest("[data-step]");
      if (st) {
        const key = st.dataset.step;
        const d = Number(st.dataset.d);
        const inp = st.parentNode.querySelector("input");
        const min = Number(inp.min || 0), max = Number(inp.max || 99);
        const v = clamp((Number(inp.value) || 0) + d, min, max);
        inp.value = v;
        if (key === "startU" || key === "startB") {
          S.settings[key] = v;
          renderAll(); scheduleSave();
          return;
        }
        F[key] = v;
        renderTypeFields();
        return;
      }
      const pr = ev.target.closest("[data-pri]");
      if (pr) {
        const n = Number(pr.dataset.n), kind = pr.dataset.kind, act = pr.dataset.pri;
        if (act === "del") {
          const key = kind === "u" ? "priorityU" : "priorityB";
          S.settings[key] = S.settings[key].filter((x) => x !== n);
          renderPriChips(); renderAll(); scheduleSave();
        } else movePri(kind, n, act === "up" ? -1 : 1);
        return;
      }
      const tc = ev.target.closest("[data-type]");
      if (tc) { selectType(tc.dataset.type); return; }

      const ea = ev.target.closest("[data-extadd]");
      if (ea) { addExtra(ea.dataset.extadd); return; }
      const ed = ev.target.closest("[data-extdel]");
      if (ed) { delExtra(Number(ed.dataset.extdel)); return; }

      const cfgd = ev.target.closest("[data-cfgdel]");
      if (cfgd) {
        const [k, ns] = cfgd.dataset.cfgdel.split(":");
        const n = Number(ns);
        const key = k === "u" ? "roroSigU" : "roroSigB";
        S.config[key] = (S.config[key] || []).filter((x) => x !== n);
        HOST.saveConfig(S.config).then((c) => { if (c) S.config = c; renderConfig(); renderAll(); });
        return;
      }

      const bc = ev.target.closest("[data-berth]");
      if (bc) {
        F.berth = F.berth === bc.dataset.berth ? "" : bc.dataset.berth;
        $("fBerth").value = F.berth;
        renderBerthChips();
        return;
      }
      const tm = ev.target.closest("#timeChips button");
      if (tm) {
        F.time = tm.dataset.time;
        $("fTime").value = F.time;
        renderTimeChips();
        return;
      }
      const pk = ev.target.closest("[data-picker]");
      if (pk) {
        const kind = pk.dataset.picker;
        const boxId = kind === "u" ? "pickerU" : kind === "b" ? "pickerB" : (kind === "cfgu" ? "pickerCfgU" : "pickerCfgB");
        const box = $(boxId);
        if (box) box.classList.toggle("open");
        renderPicker(kind);
        return;
      }
      const pn = ev.target.closest(".pgrid button[data-n]");
      if (pn && !pn.disabled) {
        const grid = pn.closest(".pgrid");
        const kind = grid.dataset.grid;
        const n = Number(pn.dataset.n);
        if (kind === "cfgu" || kind === "cfgb") {
          const key = kind === "cfgu" ? "roroSigU" : "roroSigB";
          const arr = (S.config[key] || []).slice();
          const i = arr.indexOf(n);
          if (i >= 0) arr.splice(i, 1); else arr.push(n);
          S.config[key] = arr;
          HOST.saveConfig(S.config).then((c) => { if (c) S.config = c; renderPicker(kind); renderConfig(); renderAll(); })
            .catch(() => toast("신호수 명단을 저장하지 못했습니다"));
          return;
        }
        const key = kind === "u" ? "priorityU" : "priorityB";
        const arr = S.settings[key];
        if (arr.indexOf(n) >= 0) S.settings[key] = arr.filter((x) => x !== n);
        else S.settings[key] = arr.concat([n]);
        renderPicker(kind); renderPriChips(); renderAll(); scheduleSave();
        return;
      }
      const ol = ev.target.closest("#orderList button[data-act]");
      if (ol) {
        const id = ol.closest(".oitem").dataset.id;
        const act = ol.dataset.act;
        if (act === "up") moveOrder(id, -1);
        else if (act === "down") moveOrder(id, 1);
        else if (act === "edit") editOrder(id);
        else if (act === "del") deleteOrder(id);
        return;
      }
    });

    document.addEventListener("input", (ev) => {
      const el = ev.target;
      if (el.dataset && el.dataset.exf) {
        const parts = el.dataset.exf.split(":");
        const x = (F.extras || [])[Number(parts[0])];
        if (x) {
          const k = parts[1];
          if (el.type === "checkbox") x[k] = el.checked;
          else x[k] = clamp(Number(el.value) || 0, 0, 99);
          const n = document.getElementById("exnote-" + parts[0]);
          if (n) n.textContent = extraNote(x);
        }
        return;
      }
      if (el.dataset && el.dataset.fkey) {
        const k = el.dataset.fkey;
        const v = el.value === "" ? 0 : Number(el.value);
        F[k] = isNaN(v) ? 0 : v;
        const note = document.querySelector("#typeFields .note-mini");
        if (note) {
          const t = F.type;
          if (t === "gang") note.textContent = F.qty + "갱 = 우 " + (F.qty * F.gangU) + " · 반 " + (F.qty * F.gangB) + "명 (갱당 우" + F.gangU + "·반" + F.gangB + ")";
          else if (isCustom({ type: t })) note.textContent = F.qty + "수 = 우 " + (F.qty * F.unitU) + " · 반 " + (F.qty * F.unitB) + "명";
        }
        return;
      }
      if (el.id === "priU") { S.settings.priorityU = parseNums(el.value, U_MAX); renderAll(); scheduleSave(); }
      else if (el.id === "priB") { S.settings.priorityB = parseNums(el.value, B_MAX); renderAll(); scheduleSave(); }
      else if (el.id === "exU") { S.settings.extraExclU = parseNums(el.value, U_MAX); renderAll(); scheduleSave(); }
      else if (el.id === "exB") { S.settings.extraExclB = parseNums(el.value, B_MAX); renderAll(); scheduleSave(); }
      else if (el.id === "startU" || el.id === "startB") {
        const max = el.id === "startU" ? U_MAX : B_MAX;
        S.settings[el.id] = clamp(Number(el.value) || 1, 1, max);
        renderAll(); scheduleSave();
      }
      else if (el.id === "workerNote") {
        S.workerNote = String(el.value || "").slice(0, 2000);
        renderNotice(); renderPrint(); scheduleSave();
      }
    });

    document.addEventListener("change", (ev) => {
      const el = ev.target;
      if (el.id === "fGp") { F.withGp = el.checked; renderTypeFields(); }
      else if (el.id === "fPrev") { F.prev = el.checked; }
      else if (el.id === "fPier") {
        F.pier = el.value;
        F.berth = "";
        $("fBerth").value = "";
        renderBerthChips();
      }
      else if (el.id === "fTime") { F.time = el.value; renderTimeChips(); }
      else if (el.id === "shrinkToggle") { S.settings.shrink = el.checked; renderAll(); scheduleSave(); toast(el.checked ? "부족하면 가용인원에 맞춰 축소 배치합니다" : "축소 없이 부족 경고만 표시합니다"); }
      else if (el.dataset && el.dataset.exf && el.type === "checkbox") {
        const parts = el.dataset.exf.split(":");
        const x = (F.extras || [])[Number(parts[0])];
        if (x) { x[parts[1]] = el.checked; const n = document.getElementById("exnote-" + parts[0]); if (n) n.textContent = extraNote(x); }
      }
    });

    $("btnAdd").addEventListener("click", submitOrder);
    $("btnCancelEdit").addEventListener("click", () => { S.editingId = null; resetForm(true); renderFormTitle(); renderAll(); });

    $("btnSample").addEventListener("click", () => {
      S.orders = [
        normalizeOrder({ time: "08:00", pier: "yyp", berth: "62P", ship: "한진부산", cargo: "PTA", type: "gang", qty: 1, prev: true }),
        normalizeOrder({ time: "08:00", pier: "main", berth: "3P", ship: "", cargo: "야적", type: "fork11" }),
        normalizeOrder({ time: "13:00", pier: "roro", ship: "글로리스", cargo: "자동차", type: "roro", qty: 12 })
      ];
      renderAll(); scheduleSave(); toast("예시 오더 3건을 넣었습니다");
    });

    $("btnClear").addEventListener("click", () => {
      if (!S.orders.length) { toast("지울 오더가 없습니다"); return; }
      S.orders = [];
      S.editingId = null;
      resetForm(true);
      renderAll(); scheduleSave(); toast("오더를 모두 지웠습니다");
    });

    $("btnImportPrev").addEventListener("click", async () => {
      const pd = addDays(S.date, -1);
      try {
        const data = await HOST.loadState(pd, S.mode);
        const prev = (data && data.plan && data.plan.orders) || [];
        if (!prev.length) { toast(fmtKo(pd) + " 오더가 없습니다"); return; }
        let added = 0;
        const have = new Set(S.orders.map((o) => (o.ship || "") + "|" + (o.type || "")));
        prev.forEach((o) => {
          const k = (o.ship || "") + "|" + (o.type || "");
          if (have.has(k)) return;
          S.orders.push(normalizeOrder(Object.assign({}, o, { id: uid(), prev: true })));
          added++;
        });
        renderAll(); scheduleSave();
        toast(added ? fmtKo(pd) + " 오더 " + added + "건을 '전일 연속'으로 가져왔습니다" : "이미 모두 들어 있습니다");
      } catch (e) { toast("전일 오더를 불러오지 못했습니다"); }
    });

    document.addEventListener("click", (ev) => {
      if (ev.target.closest("#btnSaveType")) { saveCustomType(); }
    });

    function saveCustomType() {
      const name = ($("ntName").value || "").trim();
      const u = Number($("ntU").value) || 0;
      const b = Number($("ntB").value) || 0;
      if (!name) { toast("유형 이름을 적어 주세요"); return; }
      if (!u && !b) { toast("윈치나 반원 수를 하나 이상 정해 주세요"); return; }
      HOST.saveType({ name: name, u: u, b: b }).then((types) => {
        if (types) S.types = types;
        F.unitU = u; F.unitB = b; F.qty = 1; F.typeName = name;
        S.types = (S.types || []).filter((x) => x.name !== name).concat([{ name: name, u: u, b: b }]);
        selectType("c:" + name);
        toast("작업유형 '" + name + "'을 저장했습니다");
      }).catch(() => toast("유형을 저장하지 못했습니다"));
    }

    async function copyNotice() {
      const text = $("noticeText").textContent;
      let ok = false;
      try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); ok = true; } } catch (e) { ok = false; }
      if (!ok) {
        try {
          const ta = document.createElement("textarea");
          ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
          document.body.appendChild(ta); ta.select();
          ok = document.execCommand("copy"); ta.remove();
        } catch (e) { ok = false; }
      }
      if (ok) { toast("공지문을 복사했습니다"); return; }
      try {
        const el = $("noticeText");
        const range = document.createRange(); range.selectNodeContents(el);
        const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
        toast("공지문을 선택했습니다 — 길게 눌러 복사하세요");
      } catch (e) { toast("길게 눌러 공지문을 복사해 주세요"); }
    }
    $("btnCopy").addEventListener("click", copyNotice);
    $("btnCopy2").addEventListener("click", copyNotice);

    function doPrint() { renderPrint(); setTimeout(() => window.print(), 80); }
    $("btnPrint").addEventListener("click", doPrint);
    $("btnPrint2").addEventListener("click", doPrint);

    $("btnNextDay").addEventListener("click", async () => {
      const r = S.result;
      if (!r || !S.orders.length) { toast("먼저 오더를 배치해 주세요"); return; }
      const nd = addDays(S.date, 1);
      try {
        const data = await HOST.loadState(nd, "day");
        const plan = (data && data.plan) || { orders: [], settings: {} };
        const settings = Object.assign({}, defaultSettings(), plan.settings || {}, {
          priorityU: (r.unUOrder || r.unU).slice(0, 21),
          priorityB: (r.unBOrder || r.unB).slice(0, 89)
        });
        await HOST.savePlan(nd, "day", plan.orders || [], settings, plan.worker_note || "");
        toast(fmtKo(nd) + " 우선권으로 넘겼습니다");
      } catch (e) { toast("넘기지 못했습니다"); }
    });

    $("saveState").addEventListener("click", () => { if (S.saveState === "err") saveNow(); });
    const pullBtn = $("btnPullSheet");
    if (pullBtn) pullBtn.addEventListener("click", () => loadDate(S.date, S.mode, true));

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible" || !S.loaded) return;
      HOST.loadState(S.date, S.mode).then((data) => {
        if (!data || !data.ok) return;
        S.att = data.attendance || S.att;
        const badge = $("dbBadge");
        if (S.att.ok) { badge.textContent = "출결 연동 · 열외 " + S.att.excluded.length + "명"; badge.className = "top-badge ok"; }
        renderAll();
      }).catch(() => {});
    });
  }

  // ── 시작 ──────────────────────────────────────────────────
  async function boot() {
    $("app").innerHTML = template();
    bindEvents();
    renderTypeChips();
    selectType("gang");
    renderBerthChips();
    renderTimeChips();
    renderFormTitle();
    renderConfig();

    let last = "";
    try { last = localStorage.getItem("orderLastDate") || ""; } catch (e) {}
    const useLast = /^\d{4}-\d{2}-\d{2}$/.test(last) && last >= addDays(todayStr(), -7);
    const d = useLast ? last : todayStr();
    S.date = d;
    $("dateInput").value = d;
    await loadDate(d, "day");
  }

  // ── HTML ──────────────────────────────────────────────────
  function template() {
    return STYLE + `
<header class="top">
  <div class="wrap top-in">
    <div class="brand">
      <span class="mark">🚢</span>
      <div>
        <h1>일반연락소 작업 오더</h1>
        <p>동시간대 거리순 배치판 · 울산항운노동조합</p>
      </div>
    </div>
    <div class="top-right">
      <div class="modebar" id="modeBar">
        <button type="button" data-mode="day" class="on">주간 오더</button>
        <button type="button" data-mode="night">철야 오더</button>
      </div>
      <input type="date" id="dateInput" aria-label="작업 날짜" />
      <span class="top-badge" id="dbBadge">출결 확인 중</span>
      <span class="save-state" id="saveState"></span>
    </div>
  </div>
</header>

<main class="wrap">
  <section class="stats">
    <div class="stat u"><div class="lbl">가용 우</div><div class="val" id="statU">–</div></div>
    <div class="stat b"><div class="lbl">가용 반</div><div class="val" id="statB">–</div></div>
    <div class="stat ex"><div class="lbl">열외</div><div class="val" id="statEx">–</div></div>
    <div class="stat as" id="statAssignBox"><div class="lbl">배치</div><div class="val" id="statAssign">–</div></div>
    <div class="stat cut"><div class="lbl">축소</div><div class="val" id="statCut">0</div></div>
  </section>

  <nav class="tabs">
    <button class="tab-btn active" data-tab="order">오더 입력</button>
    <button class="tab-btn" data-tab="result">배치 결과</button>
    <button class="tab-btn" data-tab="notice">공지문</button>
    <button class="tab-btn" data-tab="config">설정</button>
  </nav>

  <div class="layout">
    <section class="panel active" id="panel-order">
      <div class="card">
        <div class="card-title">오늘 조건 <span class="hint">시작번호·전일 미근무자 순위</span></div>

        <div class="field">
          <div class="grid2">
            <div>
              <label class="lbl" for="startU">우 시작번호</label>
              <div class="stepper">
                <button type="button" data-step="startU" data-d="-1">−</button>
                <input type="number" id="startU" min="1" max="21" value="1" />
                <button type="button" data-step="startU" data-d="1">+</button>
              </div>
            </div>
            <div>
              <label class="lbl" for="startB">반 시작번호</label>
              <div class="stepper">
                <button type="button" data-step="startB" data-d="-1">−</button>
                <input type="number" id="startB" min="1" max="89" value="1" />
                <button type="button" data-step="startB" data-d="1">+</button>
              </div>
            </div>
          </div>
        </div>

        <div class="field">
          <label class="lbl" for="priU">전일 미근무자 — 우 <span class="hint2">1순위부터 차례로</span></label>
          <div class="pri-input">
            <input type="text" id="priU" placeholder="예: 3,5,12 — 적은 순서가 순위" inputmode="numeric" />
            <button type="button" class="btn sm" data-picker="u">번호판</button>
          </div>
          <div class="pri-list" id="priUChips"></div>
          <div class="picker" id="pickerU"><div class="pgrid" data-grid="u"></div></div>
        </div>

        <div class="field">
          <label class="lbl" for="priB">전일 미근무자 — 반 <span class="hint2">1순위부터 차례로</span></label>
          <div class="pri-input">
            <input type="text" id="priB" placeholder="예: 4,7,22 — 적은 순서가 순위" inputmode="numeric" />
            <button type="button" class="btn sm" data-picker="b">번호판</button>
          </div>
          <div class="pri-list" id="priBChips"></div>
          <div class="picker" id="pickerB"><div class="pgrid" data-grid="b"></div></div>
        </div>

        <div class="field">
          <div class="card-title" style="margin-bottom:6px;font-size:12.5px">
            오늘 열외 <span class="hint" id="exclCount"></span>
          </div>
          <div class="excl-groups" id="exclGroups"></div>
          <div class="note-mini">산재·공상·질병·결근(비유급)은 배치 번호에서 완전히 빠집니다. 휴가·교육 등 유급 열외도 배치에서는 빠집니다.</div>
          <details style="margin-top:8px">
            <summary style="font-size:11.5px;font-weight:700;color:var(--muted);cursor:pointer">열외 직접 추가</summary>
            <div class="grid2" style="margin-top:6px">
              <input type="text" id="exU" placeholder="우 예: 7,19" inputmode="numeric" />
              <input type="text" id="exB" placeholder="반 예: 34,61" inputmode="numeric" />
            </div>
          </details>
        </div>
      </div>

      <div class="card">
        <div class="card-title" id="formTitle">오더 추가</div>

        <div class="field">
          <label class="lbl">시작시간</label>
          <div class="seg" id="timeChips">
            <button type="button" data-time="07:00">07:00</button>
            <button type="button" data-time="08:00">08:00</button>
            <button type="button" data-time="13:00">13:00</button>
            <button type="button" data-time="15:00">15:00</button>
            <button type="button" data-time="17:00">17:00</button>
            <button type="button" data-time="19:00">19:00</button>
            <button type="button" data-time="21:00">21:00</button>
          </div>
          <input type="time" id="fTime" value="08:00" style="margin-top:6px" />
        </div>

        <div class="field">
          <div class="grid2">
            <div>
              <label class="lbl" for="fPier">부두</label>
              <select id="fPier">
                <option value="yyp">용연부두 (YYP)</option>
                <option value="ymp">염포부두 (YMP)</option>
                <option value="main">본항 (1P~9P)</option>
                <option value="roro">6부두 차배 (RORO)</option>
                <option value="coal">석탄사업소</option>
                <option value="land">육상·일용</option>
                <option value="custom">직접 입력</option>
              </select>
            </div>
            <div>
              <label class="lbl" for="fBerth">선석 / 세부</label>
              <input type="text" id="fBerth" placeholder="62P" />
            </div>
          </div>
          <div class="seg" id="berthChips" style="margin-top:6px"></div>
        </div>

        <div class="field">
          <div class="grid2">
            <div>
              <label class="lbl" for="fShip">모선명</label>
              <input type="text" id="fShip" placeholder="예: 한진부산" />
            </div>
            <div>
              <label class="lbl" for="fCargo">화물명</label>
              <input type="text" id="fCargo" placeholder="예: PTA" />
            </div>
          </div>
        </div>

        <div class="field">
          <label class="lbl">작업 유형 <span class="hint2">직접 입력해 저장할 수 있어요</span></label>
          <div class="seg typechips" id="typeChips"></div>
          <div id="typeFields" style="margin-top:9px"></div>
        </div>

        <div class="field">
          <label class="lbl">＋ 추가 유형 동시 배치 <span class="hint2">같은 시간·모선에 다른 작업도 함께</span></label>
          <div class="seg typechips" id="extraChips"></div>
          <div class="extra-rows" id="extraRows"></div>
          <div class="note-mini" id="extraHint">예: 갱 작업에 <b>입고</b>를 더하면 같은 모선·시간으로 한 번에 배치됩니다.</div>
        </div>

        <div class="field">
          <label class="lbl" style="display:flex;align-items:center;gap:8px;font-weight:800;color:var(--text)">
            <input type="checkbox" id="fPrev" style="width:18px;height:18px;accent-color:#3B6EA5">
            전일 작업 모선 (이 모선 인원 먼저 배치)
          </label>
          <div class="note-mini">같은 시작시간 안에서 전일 하던 모선이 먼저 번호를 받고, 새 모선은 그다음 번호를 받습니다.</div>
        </div>

        <div class="field">
          <label class="lbl" for="fNote">비고 (선택)</label>
          <input type="text" id="fNote" placeholder="하역사·특이사항" />
        </div>

        <div class="row" style="margin-top:4px">
          <button class="btn primary grow" id="btnAdd">오더 추가</button>
          <button class="btn ghost" id="btnCancelEdit" style="display:none">취소</button>
        </div>
      </div>

      <div class="card">
        <div class="card-title">오더 목록 <span class="hint" id="orderCount">0건</span></div>
        <div class="olist" id="orderList"></div>
        <div class="row" style="margin-top:9px">
          <button class="btn sm ghost" id="btnImportPrev">전일 오더 가져오기</button>
          <button class="btn sm ghost" id="btnSample">예시로 채워보기</button>
          <button class="btn sm ghost" id="btnClear">전체 지우기</button>
        </div>
      </div>

      <div class="card">
        <details class="rules">
          <summary>배치 규칙 보기</summary>
          <ul>
            <li>동일 시작시간이면 <b>전일 모선 → 새 모선</b> 순, 그다음 <b>먼 거리순</b>: 용연(YYP) → 염포(YMP) → 본항 1P~9P → 6부두 차배 → 석탄 → 육상.</li>
            <li>전일 미근무자는 <b>정한 순위(1순위·2순위…)</b> 차례로 먼저 배치하고, 그 뒤 오늘 시작번호부터 순환합니다.</li>
            <li><b>산재·공상·질병·결근</b>(임금 빠지는 열외)은 배치 번호에서 완전히 빠집니다. 휴가·교육 등 유급 열외도 배치에서는 빠집니다.</li>
            <li>갱은 <b>갱마다 윈치(우)·반원(반) 수를 따로</b> 정합니다. 기본 갱당 우2·반6(아래 5명).</li>
            <li><b>윈치(우)는 갱 작업에 먼저</b> 배치됩니다 — 같은 시간대면 차배(RORO)는 갱·지 작업 다음에 채웁니다.</li>
            <li>6부두 차배는 <b>초록색 신호수</b>가 먼저 서고, 남은 인원이 이송기사가 됩니다(투입 윈치·반원 수 조정 가능).</li>
            <li><b>부족 시 자동 축소</b>를 켜면 가용인원 한도에 맞춰 인원을 줄여 배치하고, 어느 오더에서 몇 명 줄었는지 표시합니다.</li>
          </ul>
        </details>
      </div>
    </section>

    <section class="panel" id="panel-result">
      <div class="card">
        <div class="card-title">배치 결과 <span class="hint" id="resultHint"></span></div>
        <div class="sumline" id="resultSummary"></div>
        <div style="height:10px"></div>
        <div class="board" id="board"></div>
        <div id="unassignedBox"></div>
      </div>
    </section>

    <section class="panel" id="panel-notice">
      <div class="card">
        <div class="card-title">공지문 <span class="hint">점(.) 구분 · 복사/인쇄</span></div>
        <div class="notefield">
          <label class="lbl" for="workerNote">작업자 전달사항 <span class="hint2" id="workerNoteState"></span></label>
          <textarea id="workerNote" rows="3" placeholder="현장 전달사항이나 주의사항을 입력하세요"></textarea>
          <div class="note-mini">여기 쓴 내용은 공지문 맨 아래에 붙어 복사·인쇄(PDF)에 함께 들어갑니다.</div>
        </div>
        <div class="notice-wrap">
          <pre class="notice-text" id="noticeText">오더를 추가하면 공지문이 만들어집니다.</pre>
        </div>
        <div class="notice-actions">
          <button class="btn sm primary" id="btnCopy">📋 공지 복사</button>
          <button class="btn sm" id="btnPrint">🖨️ 인쇄 / PDF</button>
          <button class="btn sm ghost" id="btnNextDay">익일 우선권으로 넘기기</button>
        </div>
        <div class="note-mini">미배치 번호를 다음 날 ‘전일 미근무자’ 순위로 올려 둡니다.</div>
      </div>
    </section>

    <section class="panel" id="panel-config">
      <div class="card">
        <div class="card-title">배치 방식</div>
        <label class="switch">
          <input type="checkbox" id="shrinkToggle">
          <span>부족 시 가용인원에 맞춰 자동 축소 배치</span>
        </label>
        <div class="note-mini">필요 인원이 오늘 가용 인원보다 많으면, 마지막 오더부터 차례로 줄여 배치하고 어느 오더에서 몇 명 줄었는지 표시합니다. 끄면 부족 경고만 띄웁니다.</div>
        <div class="row" style="margin-top:10px">
          <button type="button" class="btn sm" id="btnPullSheet">🔄 시트(웹 버전)에서 다시 불러오기</button>
        </div>
        <div class="note-mini">폰과 웹에서 같은 오더를 씁니다. 다른 쪽에서 고쳤으면 이 버튼으로 받아 오세요.</div>
      </div>

      <div class="card">
        <div class="card-title">6부두 차배 신호수 (초록색) <span class="hint">명판 2026.10.01</span></div>
        <div id="roroCfg"></div>
        <div class="note-mini" style="margin-top:8px">명판에서 초록색으로 표시된 조합원입니다. 차배 오더가 나오면 이 사람들이 <b>신호수로 먼저</b> 서고, 남은 인원이 이송기사가 됩니다. 번호판에서 고치면 저장됩니다.</div>
        <div class="row" style="margin-top:8px">
          <button type="button" class="btn sm" data-picker="cfgu">우 번호판</button>
          <button type="button" class="btn sm" data-picker="cfgb">반 번호판</button>
        </div>
        <div class="picker" id="pickerCfgU"><div class="pgrid" data-grid="cfgu"></div></div>
        <div class="picker" id="pickerCfgB"><div class="pgrid" data-grid="cfgb"></div></div>
      </div>
    </section>
  </div>
</main>

<div class="actionbar">
  <button class="btn" id="btnCopy2">📋 공지 복사</button>
  <button class="btn primary" id="btnPrint2">🖨️ 인쇄 / PDF</button>
</div>

<div class="toast" id="toast"></div>
<div id="printArea"></div>
`;
  }

  const STYLE = `<style>
  :root{
    --bg:#F2F5F9;--card:#FFFFFF;--text:#132538;--muted:#6C7E91;--line:#DBE3EC;
    --blue:#2F6096;--blue-bg:#E8F0F9;--green:#1B7350;--green-bg:#E3F3EB;
    --amber:#8F5C0C;--amber-bg:#FBF0DB;--red:#A8324A;--red-bg:#FBE8EC;
    --surface-2:#EEF3F9;--border:#DBE3EC;--fill:#3B6EA5;--fill-ink:#FFFFFF;
    --head-1:#1E3A5F;--head-2:#3B6EA5;
    --yyp:#0F6E63;--yyp-bg:#DFF1EE;--ymp:#1F5EA8;--ymp-bg:#E3ECF8;
    --main:#2C4A6E;--main-bg:#E6ECF3;--roro:#8A5A12;--roro-bg:#FAEEDC;
    --coal:#6B5340;--coal-bg:#EFE9E2;--land:#1B7350;--land-bg:#E3F3EB;
    --custom:#5A5F73;--custom-bg:#EBEDF2;--page:1180px;--r:14px;
  }
  @media (prefers-color-scheme: dark){
    :root{
      --bg:#0C141E;--card:#131F2C;--text:#E8EFF6;--muted:#8296A9;--line:#25374A;
      --blue:#8FB4DC;--blue-bg:#1A2E44;--green:#5FBC92;--green-bg:#12332A;
      --amber:#E0AE63;--amber-bg:#2E2413;--red:#F08CA0;--red-bg:#331A22;
      --surface-2:#182636;--border:#25374A;--fill:#3B6EA5;--fill-ink:#FFFFFF;
      --head-1:#122C47;--head-2:#1E4A75;
      --yyp:#6FC6B9;--yyp-bg:#10302C;--ymp:#8DB8EC;--ymp-bg:#152B44;
      --main:#A9C3DE;--main-bg:#1A2838;--roro:#E2B26B;--roro-bg:#2E2412;
      --coal:#C6AD97;--coal-bg:#291F19;--land:#5FBC92;--land-bg:#12332A;
      --custom:#A3AABE;--custom-bg:#1D2330;
    }
  }
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{max-width:100%;overflow-x:hidden}
  html{background:var(--bg)}
  body{font-family:Pretendard,-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif;
    background:var(--bg);color:var(--text);line-height:1.45;font-variant-numeric:tabular-nums;
    -webkit-font-smoothing:antialiased;padding-bottom:calc(84px + env(safe-area-inset-bottom))}
  @media (min-width:900px){body{padding-bottom:24px}}
  .top{background:linear-gradient(135deg,var(--head-1),var(--head-2));color:#fff;
    padding:calc(12px + env(safe-area-inset-top)) 0 14px;position:relative;overflow:hidden}
  .top::after{content:"";position:absolute;left:0;right:0;bottom:0;height:26px;
    background:repeating-linear-gradient(90deg,rgba(255,255,255,.10) 0 1px,transparent 1px 42px);pointer-events:none}
  .wrap{max-width:var(--page);margin:0 auto;padding:0 14px}
  .top-in{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;flex-wrap:wrap}
  .brand{display:flex;align-items:center;gap:10px;min-width:0}
  .brand .mark{font-size:26px;line-height:1}
  .brand h1{font-size:19px;font-weight:800;letter-spacing:-.2px}
  .brand p{font-size:11.5px;opacity:.78;font-weight:600;margin-top:1px}
  .top-right{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .top-right input[type=date]{background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.28);
    color:#fff;border-radius:10px;padding:7px 10px;font-size:13px;font-weight:700;font-family:inherit}
  .top-right input[type=date]::-webkit-calendar-picker-indicator{filter:invert(1);opacity:.8}
  .modebar{display:flex;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.24);
    border-radius:10px;padding:3px;gap:2px}
  .modebar button{border:none;background:transparent;color:rgba(255,255,255,.75);font-family:inherit;
    font-size:12px;font-weight:800;padding:5px 9px;border-radius:8px;cursor:pointer;white-space:nowrap}
  .modebar button.on{background:#fff;color:#1E3A5F}
  .top-badge{font-size:11.5px;font-weight:700;padding:5px 9px;border-radius:999px;
    background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.22);color:#fff;white-space:nowrap}
  .top-badge.ok{background:rgba(120,220,170,.22);border-color:rgba(120,220,170,.45)}
  .top-badge.warn{background:rgba(240,180,90,.22);border-color:rgba(240,180,90,.5)}
  .stats{display:grid;grid-template-columns:repeat(5,1fr);gap:7px;margin:12px 0 10px}
  .stat{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px 9px;min-width:0}
  .stat .lbl{font-size:10.5px;color:var(--muted);font-weight:700;white-space:nowrap}
  .stat .val{font-size:18px;font-weight:800;margin-top:1px;letter-spacing:-.4px}
  .stat.u .val{color:var(--blue)}.stat.b .val{color:var(--text)}
  .stat.ex .val{color:var(--red)}.stat.as .val{color:var(--green)}
  .stat.cut .val{color:var(--muted)}
  .stat.cut.on{border-color:var(--amber)}
  .stat.cut.on .val{color:var(--amber)}
  .stat.warn{border-color:var(--red);box-shadow:inset 0 0 0 1px var(--red-bg)}
  .tabs{display:flex;gap:4px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:5px;margin-bottom:12px}
  .tab-btn{flex:1;border:none;background:transparent;color:var(--muted);font-family:inherit;
    font-size:12px;font-weight:700;padding:9px 4px;border-radius:9px;cursor:pointer}
  .tab-btn.active{background:var(--fill);color:var(--fill-ink)}
  @media (min-width:900px){.tabs{display:none}}
  .layout{display:block}
  .panel{display:none;min-width:0}
  .panel.active{display:block}
  @media (min-width:900px){
    .layout{display:grid;grid-template-columns:430px minmax(0,1fr);gap:14px;align-items:start}
    .panel{display:block}
    #panel-order{grid-column:1;grid-row:1 / span 3}
    #panel-result{grid-column:2;grid-row:1}
    #panel-notice{grid-column:2;grid-row:2}
    #panel-config{grid-column:2;grid-row:3}
  }
  .card{background:var(--card);border:1px solid var(--line);border-radius:var(--r);padding:13px;margin-bottom:12px;min-width:0}
  .card-title{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;
    font-size:14px;font-weight:800;margin-bottom:10px}
  .card-title .hint{font-size:11.5px;font-weight:600;color:var(--muted)}
  .hint2{font-size:10.5px;font-weight:600;color:var(--muted)}
  .lbl{display:block;font-size:11.5px;font-weight:700;color:var(--muted);margin-bottom:5px}
  .row{display:flex;gap:8px;flex-wrap:wrap}
  .grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .grid3{display:grid;grid-template-columns:1fr;gap:6px}
  .grow{flex:1 1 120px;min-width:0}
  input[type=text],input[type=number],input[type=time],select,textarea{width:100%;font-family:inherit;
    font-size:14px;font-weight:600;color:var(--text);background:var(--surface-2);
    border:1px solid var(--border);border-radius:10px;padding:9px 10px;
    font-variant-numeric:tabular-nums;-webkit-appearance:none;appearance:none}
  input:focus,select:focus,textarea:focus{outline:2px solid var(--fill);outline-offset:1px}
  input[type=number]{text-align:center}
  .seg{display:flex;gap:5px;flex-wrap:wrap}
  .seg button{font-family:inherit;font-size:12px;font-weight:700;padding:6px 10px;border-radius:999px;
    border:1px solid var(--border);background:var(--surface-2);color:var(--muted);cursor:pointer}
  .seg button.on{background:var(--fill);border-color:var(--fill);color:var(--fill-ink)}
  .seg.typechips button.cust{border-style:dashed}
  .seg.typechips button.new{color:var(--blue);border-color:var(--blue);background:transparent}
  .btn{font-family:inherit;font-size:13.5px;font-weight:800;border-radius:10px;padding:10px 14px;
    border:1px solid var(--border);background:var(--surface-2);color:var(--text);cursor:pointer}
  .btn.primary{background:var(--fill);border-color:var(--fill);color:var(--fill-ink)}
  .btn.ghost{background:transparent}
  .btn.sm{font-size:12px;padding:6px 10px;border-radius:8px}
  .btn.block{width:100%}
  .btn:active{transform:translateY(1px)}
  .btn[disabled]{opacity:.5}
  .num{display:inline-flex;align-items:center;justify-content:center;min-width:25px;height:23px;
    padding:0 6px;border-radius:7px;font-size:12.5px;font-weight:800;letter-spacing:-.2px}
  .num.u{background:var(--blue-bg);color:var(--blue)}
  .num.b{background:var(--surface-2);color:var(--text);border:1px solid var(--line)}
  .num.ex{background:var(--red-bg);color:var(--red);border:none;text-decoration:line-through}
  .num.dim{background:transparent;color:var(--muted);border:1px dashed var(--line)}
  .num.sig{background:var(--green-bg);color:var(--green);box-shadow:inset 0 0 0 1.5px var(--green)}
  .nums{display:flex;gap:4px;flex-wrap:wrap;align-items:center}
  .nums .sep{color:var(--muted);font-size:11px;font-weight:700;margin:0 2px}
  .field{margin-bottom:10px}
  .field:last-child{margin-bottom:0}
  .stepper{display:flex;align-items:center;gap:6px;min-width:0}
  .stepper button{width:34px;height:36px;border-radius:9px;border:1px solid var(--border);
    background:var(--surface-2);color:var(--text);font-size:16px;font-weight:800;cursor:pointer;font-family:inherit;flex:0 0 auto}
  .stepper input{min-width:0;width:100%;max-width:90px}
  .stp{display:flex;align-items:center;gap:8px;min-width:0}
  .stp-l{flex:0 0 66px;font-size:11px;font-weight:700;color:var(--muted);margin:0;white-space:nowrap}
  .stp .stepper{flex:1;min-width:0}
  .stp-u{display:none}
  .pri-input{display:flex;gap:6px}
  .pri-input input{flex:1}
  .pri-list{display:flex;gap:5px;flex-wrap:wrap;margin-top:7px;align-items:center}
  .pri-chip{display:inline-flex;align-items:center;gap:2px;background:var(--blue-bg);
    border:1px solid var(--blue);border-radius:9px;padding:2px 3px 2px 6px}
  .pri-chip.b{background:var(--surface-2);border-color:var(--line)}
  .pri-chip .rk{font-size:9.5px;font-weight:800;color:var(--blue);min-width:32px}
  .pri-chip.b .rk{color:var(--muted)}
  .pri-chip .nn{font-size:13px;font-weight:800;color:var(--text);min-width:18px;text-align:center}
  .pri-chip button{border:none;background:transparent;color:var(--muted);font-size:10px;
    cursor:pointer;font-family:inherit;padding:3px 3px;line-height:1;border-radius:5px}
  .pri-chip button:active{background:var(--card)}
  .picker{display:none;margin-top:8px;padding:8px;background:var(--surface-2);border:1px solid var(--line);border-radius:10px}
  .picker.open{display:block}
  .picker .pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(34px,1fr));gap:4px}
  .picker .pgrid button{font-family:inherit;font-size:12px;font-weight:800;padding:7px 0;border-radius:7px;
    border:1px solid var(--border);background:var(--card);color:var(--text);cursor:pointer}
  .picker .pgrid button.on{background:var(--fill);border-color:var(--fill);color:var(--fill-ink)}
  .picker .pgrid button:disabled{opacity:.3;text-decoration:line-through}
  .excl-groups{display:flex;flex-direction:column;gap:6px}
  .excl-row{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
  .excl-st{font-size:10.5px;font-weight:800;color:var(--red);background:var(--red-bg);
    padding:3px 7px;border-radius:6px;min-width:44px;text-align:center;display:inline-flex;
    align-items:center;gap:4px;justify-content:center}
  .excl-st em{font-style:normal;font-size:9px;font-weight:800;opacity:.8;border-left:1px solid currentColor;padding-left:4px}
  .excl-st.paid{color:var(--amber);background:var(--amber-bg)}
  .excl-st.other{color:var(--muted);background:var(--surface-2)}
  .olist{display:flex;flex-direction:column;gap:7px}
  .oitem{display:flex;align-items:flex-start;gap:8px;padding:9px 10px;border:1px solid var(--line);
    border-radius:11px;background:var(--surface-2)}
  .oitem .body{flex:1;min-width:0}
  .oitem .l1{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
  .oitem .t{font-size:13px;font-weight:800}
  .oitem .l2{font-size:11.5px;color:var(--muted);font-weight:600;margin-top:2px}
  .oitem .tools{display:flex;gap:3px;flex-shrink:0}
  .icon-btn{width:27px;height:27px;border-radius:7px;border:1px solid var(--border);background:var(--card);
    color:var(--muted);font-size:12px;cursor:pointer;font-family:inherit;font-weight:800}
  .icon-btn.danger{color:var(--red);border-color:var(--red-bg);background:var(--red-bg)}
  .empty{text-align:center;padding:16px 8px;color:var(--muted);font-size:12.5px;font-weight:600;line-height:1.7}
  .pier{font-size:11.5px;font-weight:800;padding:3px 8px;border-radius:7px;white-space:nowrap}
  .pier.yyp{color:var(--yyp);background:var(--yyp-bg)}
  .pier.ymp{color:var(--ymp);background:var(--ymp-bg)}
  .pier.main{color:var(--main);background:var(--main-bg)}
  .pier.roro{color:var(--roro);background:var(--roro-bg)}
  .pier.coal{color:var(--coal);background:var(--coal-bg)}
  .pier.land{color:var(--land);background:var(--land-bg)}
  .pier.custom{color:var(--custom);background:var(--custom-bg)}
  .chip-type{font-size:11px;font-weight:700;color:var(--muted);background:var(--surface-2);
    border:1px solid var(--line);padding:3px 7px;border-radius:7px;white-space:nowrap}
  .badge-prev{font-size:10px;font-weight:800;color:#fff;background:var(--blue);padding:2px 6px;border-radius:999px;white-space:nowrap}
  .badge-sig{font-size:10px;font-weight:800;color:var(--green);background:var(--green-bg);
    border:1px solid var(--green);padding:2px 6px;border-radius:999px;white-space:nowrap}
  .badge-cut{font-size:10px;font-weight:800;color:var(--amber);background:var(--amber-bg);
    border:1px solid var(--amber);padding:2px 6px;border-radius:999px;white-space:nowrap}
  .badge-short{font-size:10.5px;font-weight:800;color:#fff;background:var(--red);padding:2px 7px;border-radius:999px}
  .board{display:flex;flex-direction:column}
  .tg{display:flex;gap:10px;min-width:0}
  .tg-rail{width:52px;flex:0 0 52px;display:flex;flex-direction:column;align-items:flex-end;padding-top:3px}
  .tg-rail .t{font-size:14px;font-weight:800;letter-spacing:-.4px}
  .tg-rail .l{font-size:10.5px;color:var(--muted);font-weight:700;margin-top:1px}
  .tg-body{flex:1;min-width:0;border-left:2px solid var(--line);padding:0 0 12px 11px}
  .tg:last-child .tg-body{padding-bottom:0}
  .gcard{border:1px solid var(--line);border-radius:12px;padding:10px 11px;margin-bottom:8px;background:var(--card)}
  .gcard:last-child{margin-bottom:0}
  .gcard.short{border-color:var(--red);background:var(--red-bg)}
  .gcard.shrunk{border-color:var(--amber)}
  .ghead{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:7px}
  .rank{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:6px;
    background:var(--fill);color:var(--fill-ink);font-size:11px;font-weight:800;flex-shrink:0}
  .ghead .ship{font-size:13px;font-weight:800;min-width:0;overflow:hidden;text-overflow:ellipsis;
    white-space:nowrap;max-width:100%}
  .ghead .berth{font-size:11.5px;font-weight:800;color:var(--text)}
  .gline{display:flex;align-items:flex-start;gap:6px;margin-top:5px;min-width:0}
  .gline .k{font-size:11px;font-weight:800;color:var(--muted);flex-shrink:0;width:30px;padding-top:4px}
  .gline .v{flex:1;min-width:0}
  .units{display:flex;flex-direction:column;gap:4px;margin-top:4px}
  .unit{display:flex;align-items:center;gap:4px;flex-wrap:wrap;background:var(--surface-2);
    border:1px solid var(--line);border-radius:8px;padding:4px 7px;font-size:12.5px;font-weight:700}
  .unit .un{font-size:11px;font-weight:800;color:var(--muted);min-width:20px}
  .unit .miss{font-size:10.5px;font-weight:800;color:var(--red);margin-left:auto}
  .gfoot{font-size:11px;color:var(--muted);font-weight:600;margin-top:6px}
  .notice-wrap{background:var(--surface-2);border:1px solid var(--line);border-radius:11px;padding:11px}
  .notice-text{font-family:Pretendard,-apple-system,sans-serif;font-size:12.5px;line-height:1.7;
    white-space:pre-wrap;overflow-wrap:anywhere;font-variant-numeric:tabular-nums;margin:0;
    -webkit-user-select:text;user-select:text}
  .notice-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
  .sumline{display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:12px;font-weight:700;color:var(--muted)}
  .sumline b{color:var(--text);font-size:14px}
  .actionbar{position:fixed;left:0;right:0;bottom:0;z-index:20;display:flex;gap:8px;
    padding:9px 14px calc(9px + env(safe-area-inset-bottom));background:var(--card);border-top:1px solid var(--line)}
  .actionbar .btn{flex:1}
  @media (min-width:900px){.actionbar{display:none}}
  .toast{position:fixed;left:50%;transform:translateX(-50%) translateY(12px);
    bottom:calc(88px + env(safe-area-inset-bottom));z-index:60;background:#0E1C2A;color:#fff;
    font-size:12.5px;font-weight:700;padding:9px 15px;border-radius:999px;opacity:0;pointer-events:none;
    transition:opacity .18s,transform .18s;max-width:90vw;text-align:center}
  .toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
  details.rules{margin-top:2px}
  details.rules summary{font-size:12px;font-weight:700;color:var(--muted);cursor:pointer}
  details.rules ul{margin:8px 0 0 16px;font-size:12px;color:var(--muted);line-height:1.75}
  details.rules b{color:var(--text)}
  .save-state{font-size:11px;font-weight:700;color:var(--muted);white-space:nowrap}
  .save-state.err{color:var(--red);cursor:pointer;text-decoration:underline}
  .note-mini{font-size:11px;color:var(--muted);font-weight:600;margin-top:5px;line-height:1.6}
  .switch{display:flex;align-items:center;gap:9px;font-size:13px;font-weight:800;cursor:pointer}
  .switch input{width:20px;height:20px;accent-color:#3B6EA5}
  .cfglabel{font-size:11px;font-weight:700;color:var(--muted);margin-bottom:4px}
  .cfglabel b{color:var(--text)}
  .extra-rows{display:flex;flex-direction:column;gap:6px;margin-top:7px}
  .extra-rows:empty{display:none}
  .xrow{border:1px dashed var(--border);border-radius:10px;padding:8px 9px;background:var(--surface-2);min-width:0}
  .xh{display:flex;align-items:center;justify-content:space-between;gap:6px}
  .xname{font-size:12.5px;font-weight:800;color:var(--blue)}
  .xdel{width:24px;height:24px;border-radius:7px;border:1px solid var(--line);background:var(--card);
    color:var(--muted);font-family:inherit;font-size:11px;font-weight:800;cursor:pointer;flex:0 0 auto}
  .xf{display:flex;gap:5px;flex-wrap:wrap;margin-top:6px}
  .exf{display:flex;align-items:center;gap:4px;border:1px solid var(--border);background:var(--card);
    border-radius:8px;padding:3px 6px;min-width:0}
  .exf>span{font-size:10.5px;font-weight:700;color:var(--muted);white-space:nowrap}
  .exf>input[type=number]{width:42px;padding:2px 1px;border:none;background:transparent;font-size:13px;text-align:center;min-width:0}
  .exf>input[type=number]:focus{outline:none}
  .exf>input[type=checkbox]{width:16px;height:16px;accent-color:#3B6EA5;flex:0 0 auto}
  .exf>em{font-style:normal;font-size:10px;font-weight:700;color:var(--muted)}
  .exf.chk>span{color:var(--text);font-size:11.5px;font-weight:700}
  .xnote{font-size:10.5px;font-weight:600;color:var(--muted);margin-top:5px}
  .unit.extra{background:var(--blue-bg);border-color:var(--blue)}
  .unit.extra .un{color:var(--blue)}
  .notefield{margin-bottom:10px}
  #workerNote{min-height:74px;resize:vertical;line-height:1.5;font-size:13px}
  #printArea{display:none}
  @media print{
    @page{size:A4;margin:12mm}
    body{background:#fff!important;color:#000!important;padding:0!important}
    .top,.stats,.tabs,.layout,.actionbar,.toast{display:none!important}
    #printArea{display:block!important;font-family:Pretendard,sans-serif;color:#000}
    #printArea h2{font-size:15pt;margin-bottom:6pt}
    #printArea h3{font-size:11pt;margin:12pt 0 4pt;border-bottom:1px solid #333;padding-bottom:2pt}
    #printArea .p-head{font-size:11pt;font-weight:700;margin-bottom:2pt}
    #printArea .p-sub{font-size:9pt;color:#333;margin-bottom:8pt}
    #printArea table{width:100%;max-width:100%;table-layout:fixed;border-collapse:collapse;font-size:8.5pt;margin-bottom:6pt}
    #printArea th,#printArea td{border:1px solid #666;padding:3pt 4pt;text-align:left;vertical-align:top;
      word-break:break-all;overflow-wrap:anywhere;white-space:pre-line}
    #printArea th{background:#eee;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    #printArea pre{font-family:Pretendard,sans-serif;font-size:9.5pt;white-space:pre-wrap;
      overflow-wrap:anywhere;line-height:1.55;border:1px solid #999;padding:6pt 8pt}
    #printArea .small{font-size:8.5pt;color:#333;line-height:1.6;word-break:break-all}
  }
  </style>`;

  window.ORDER_BOOT = boot;
  window.ORDER_TOAST = toast;
  window.__ORDER_DEBUG = {
    S: S, F: F, computeResult: computeResult,
    setOrders: function (list) { S.orders = (list || []).map(normalizeOrder); renderAll(); scheduleSave(); },
    setSettings: function (p) { Object.assign(S.settings, p || {}); renderAll(); scheduleSave(); },
    result: function () { return S.result; },
    save: function () { return saveNow(); }
  };
})();
