/* ══════════════════════════════════════════════════════════════
   일반연락소 작업 오더 — 화면·배치 엔진 (미니앱·웹 공용)
   HOST(window.ORDER_HOST)가 저장·출결을 맡고, 이 파일은 화면과 배치만 한다.
   ══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  const HOST = window.ORDER_HOST || {};
  const U_MAX = 21, B_MAX = 89;

  const PIER = {
    yyp:    { label: "용연", full: "용연 YYP", rank: 10, hint: "1~3선석", cls: "yyp", chips: ["1선석", "2선석", "3선석"] },
    ymp:    { label: "염포", full: "염포 YMP", rank: 20, hint: "81P~82P", cls: "ymp", chips: ["81P", "82P"] },
    main:   { label: "본항", full: "본항", rank: 30, hint: "1P~9P", cls: "main", chips: ["1P", "2P", "3P", "4P", "5P", "6P", "7P", "8P", "9P"] },
    roro:   { label: "6부두 차배", full: "6부두 차배", rank: 36, hint: "RORO", cls: "roro", chips: [] },
    coal:   { label: "석탄", full: "석탄사업소", rank: 50, hint: "복포", cls: "coal", chips: [] },
    land:   { label: "육상", full: "육상·일용", rank: 60, hint: "상차·복포", cls: "land", chips: [] },
    custom: { label: "직접", full: "직접 입력", rank: 45, hint: "부두명 직접", cls: "custom", chips: [] }
  };

  // 대표 작업유형 — 현장에서 쓰는 순서대로
  const BUILTIN_TYPES = [
    { key: "discharge", name: "양하", kind: "gang" },
    { key: "load", name: "선적", kind: "gang" },
    { key: "mid", name: "중기일용", kind: "mid" },
    { key: "truck", name: "상차", kind: "unit", u: 0, b: 4 },
    { key: "inbound", name: "입고", kind: "unit", u: 0, b: 4 },
    { key: "pickup", name: "적출", kind: "unit", u: 0, b: 4 },
    { key: "daily", name: "일용", kind: "unit", u: 0, b: 4 },
    { key: "lashing", name: "라이싱", kind: "unit", u: 0, b: 2 },
    { key: "indaily", name: "선내일용", kind: "unit", u: 0, b: 3 },
    { key: "coal", name: "석탄 복포", kind: "coal" },
    { key: "roro", name: "차배 RORO", kind: "roro" },
    // 이전 버전에 저장된 오더 호환용 — 칩에는 기본으로 보이지 않는다.
    { key: "gang", name: "갱 작업", kind: "gang", legacy: true },
    { key: "fork1", name: "지 1대", kind: "fork", crew: 1, legacy: true },
    { key: "fork11", name: "지 1+1", kind: "fork", crew: 2, legacy: true },
    { key: "fork22", name: "지 2+2", kind: "fork", crew: 4, legacy: true },
    { key: "manual", name: "육상·일용", kind: "manual", legacy: true }
  ];

  // 중기일용 세부사항·지게차 대수+추가일용
  const MID_DETAILS = ["본선중기", "야적중기", "펄프상차", "펄프야적", "BAG상차", "BAG야적"];
  const FORK_COMBOS = ["1+1", "1+2", "1+3", "2+1", "2+2"];

  // 하역사 — 자주 쓰는 대표 + 직접 입력해 저장
  const STEVEDORES = ["통운", "동방", "동원", "세방", "고려", "대주", "한진",
    "삼양", "삼양산업", "아람", "태광", "KCTC", "CTK"];

  // 차배(RORO) 세부 작업 — 1개조 기본 인원
  //  선적 15(신호수 3 + 이송기사 12) · 양하 14(3 + 11) · 차배 라이싱 12 · 소상 16 · 장비 라이싱 2명 단위(2·4·6·8·10)
  const RORO_MODES = [
    { key: "load", name: "차배 선적", crew: 15, jobs: true },
    { key: "unload", name: "차배 양하", crew: 14, jobs: true },
    { key: "lashing", name: "차배 라이싱", crew: 12, jobs: true },
    { key: "sosang", name: "소상", crew: 16, jobs: false },
    { key: "equip", name: "장비 라이싱", crew: 2, jobs: false, even: true }
  ];
  function roroModeOf(key) { return RORO_MODES.find((x) => x.key === key) || null; }
  function roroJobsOf(o) { return Math.max(1, Number(o.roroJobs) || 1); }
  // 세부 작업별 '기본' 인원 — 신호수(우/반)·이송기사·라이싱을 따로 둔다. 화면에서 각각 0 이상으로 직접 고친다.
  //  선적 15 = 신호수 우1·반2 + 이송기사 12 / 양하 14 = 우1·반2 + 11 / 라이싱·소상은 배 안 고박만이라 신호수 0
  function roroDefaults(modeKey, jobs) {
    const m = roroModeOf(modeKey);
    const n = Math.max(1, Number(jobs) || 1);
    if (!m) return { sig: 3, sigU: 1, sigB: 2, drv: 9, lash: 0 };
    if (m.key === "load") return { sig: 3 * n, sigU: 1 * n, sigB: 2 * n, drv: 12 * n, lash: 0 };
    if (m.key === "unload") return { sig: 3 * n, sigU: 1 * n, sigB: 2 * n, drv: 11 * n, lash: 0 };
    if (m.key === "lashing") return { sig: 0, sigU: 0, sigB: 0, drv: 0, lash: 12 * n };
    if (m.key === "sosang") return { sig: 0, sigU: 0, sigB: 0, drv: 0, lash: 16 };
    return { sig: 0, sigU: 0, sigB: 0, drv: 0, lash: 2 };            // 장비 라이싱
  }
  // 예전 오더(라이싱 인원을 따로 저장하지 않던 형식)의 신호수 자동값 — 선적·양하만 3×조수
  function roroAutoSig(o) {
    const m = roroModeOf(o.roroMode);
    const jobs = roroJobsOf(o);
    if (!m) return 3;
    if (m.key === "load" || m.key === "unload") return 3 * jobs;
    return 0;
  }
  function roroSigCount(o) {
    return o.roroSig >= 0 ? Math.max(0, Number(o.roroSig) || 0) : roroAutoSig(o);
  }
  // 신호수 구성 — { u 우(윈치) 신호수, b 반(반원) 신호수, total }
  //  새 오더는 우/반을 각각 저장하고, 예전 오더(총 신호수만)는 초록 명단 순서(우 먼저)로 나눈다.
  function roroSigSplit(o) {
    const hasU = o.roroSigU != null && o.roroSigU !== "" && Number(o.roroSigU) >= 0;
    const hasB = o.roroSigB != null && o.roroSigB !== "" && Number(o.roroSigB) >= 0;
    const total = roroSigCount(o);
    if (hasU || hasB) {
      const u = hasU ? Math.max(0, Number(o.roroSigU) || 0) : 0;
      const b = hasB ? Math.max(0, Number(o.roroSigB) || 0) : Math.max(0, total - u);
      return { u: u, b: b, total: u + b };
    }
    const u = Math.min(total, (S.config.roroSigU || []).length ? 1 : 0);
    return { u: u, b: total - u, total: total };
  }
  // 사람 구성 — { sig 총 신호수, sigU, sigB, drv 이송기사, lash 라이싱 }. 넣은 값 그대로 쓴다.
  function roroParts(o) {
    const q = Math.max(0, Number(o.qty) || 0);
    const m = roroModeOf(o.roroMode);
    const sp = roroSigSplit(o);
    if (o.roroLash != null) {
      return {
        sig: sp.total, sigU: sp.u, sigB: sp.b,
        drv: Math.max(0, Number(o.roroDrv) || 0),
        lash: Math.max(0, Number(o.roroLash) || 0)
      };
    }
    // 예전 형식 — 총 인원(qty) 하나로 저장돼 있던 오더를 세 값으로 환산한다.
    if (m && m.key === "equip") return { sig: sp.total, sigU: sp.u, sigB: sp.b, drv: Math.max(0, Number(o.roroDrv) || 0), lash: q };
    if (!m || m.key === "load" || m.key === "unload") {
      const sig = Math.min(sp.total, q);
      const sigU = Math.min(sp.u, sig);
      return { sig: sig, sigU: sigU, sigB: Math.max(0, Math.min(sp.b, sig - sigU)), drv: q - sig, lash: 0 };
    }
    return { sig: sp.total, sigU: sp.u, sigB: sp.b, drv: 0, lash: q };
  }

  const EXCL_ORDER = ["산재", "공상", "질병", "결근", "징계", "무단결근",
    "휴가", "근속휴가", "경조사", "퇴직여행", "해외휴가", "교육", "당직", "부당직", "외부당직"];
  const NONPAID = ["산재", "공상", "질병", "결근", "징계", "무단결근", "일반열외", "일반 열외"];
  const PAID = ["휴가", "근속휴가", "경조사", "퇴직여행", "해외휴가", "교육"];

  const S = {
    date: "", mode: "day",
    att: { ok: false, available_u: [], available_b: [], excluded: [] },
    orders: [], settings: { startU: 1, startB: 1, priorityU: [], priorityB: [], extraExclU: [], extraExclB: [], exclOverrides: [], shrink: false },
    config: { roroSigU: [], roroSigB: [], roroExclU: [], roroExclB: [], stevedores: [] }, types: [],
    editingId: null, result: null, saveTimer: null, saveState: "idle", loaded: false, draftSavedAt: "", hasConflict: false,
    hidePri: false, _timeWinch: {}, workerNote: "",
    exReason: "산재", exKind: "b"
  };

  const F = {
    id: null, time: "08:00", pier: "yyp", berth: "", ship: "", cargo: "", tonnage: "", stevedore: "",
    type: "discharge", typeName: "양하", qty: 1, withGp: true, gangU: 2, gangB: 6,
    unitU: 0, unitB: 0, mu: 0, mb: 0, roroSig: 3, roroSigU: 1, roroSigB: 2, roroU: -1, roroB: -1, roroDrv: 9, roroLash: 0, roroMode: "", roroJobs: 1, prev: false, priFirst: false, note: "",
    forkDetail: "", forkCombo: "1+1", bagItem: "",
    extras: []
  };

  // ── 도우미 ─────────────────────────────────────────────────
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const dot = (arr) => (arr && arr.length ? arr.join(".") : "");
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const numOr = (v, d) => { const n = Number(v); return (v == null || v === "" || isNaN(n) || n < 0) ? d : n; };
  const uid = () => "o" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const isRoro = (o) => o.type === "roro";
  const isFork = (o) => kindOf(o) === "fork";
  const isCustom = (o) => String(o.type || "").indexOf("c:") === 0;

  // 작업유형 → 엔진 종류(gang 갱·fork 지게차·coal 석탄·roro 차배·manual 육상·mid 중기일용·unit 1수×인원)
  function typeDef(key) { return BUILTIN_TYPES.find((x) => x.key === key) || null; }
  function kindOf(o) {
    const k = String((o && o.type) || "");
    if (k === "roro") return "roro";
    if (k === "coal") return "coal";
    if (k === "manual") return "manual";
    if (isForkType(k)) return "fork";
    const d = typeDef(k);
    if (d) return d.kind;
    return "unit";
  }
  function isGang(o) { return kindOf(o) === "gang"; }

  // 중기일용 — 세부사항 + 지게차 대수+추가일용 콤보(1+2 등)
  //  지게차 1대당 반원 2명 → 필요 반원 = (지게차 대수 × 2) + 추가일용
  const FORK_CREW = 2;
  const MID_FORK_MAX = 6;                    // 본선중기 칩 1대~6대
  const MID_YARD_COMBOS = ["1+1", "2+2", "3+3", "4+4"];   // 야적중기 대표
  const MID_COMBOS = ["1+0", "1+1", "1+2", "2+1", "2+2"]; // 그 밖의 세부

  function parseCombo(s) {
    const m = String(s == null ? "" : s).match(/(\d+)\s*\+\s*(\d+)/);
    if (m) return { fork: clamp(Number(m[1]) || 0, 0, 9), extra: clamp(Number(m[2]) || 0, 0, 30) };
    return { fork: 1, extra: 1 };
  }
  function comboText(o) { const c = parseCombo(o && o.forkCombo); return c.fork + "+" + c.extra; }

  // 한 줄 = {detail 세부, fork 지게차 대수, extra 추가일용, u 윈치(우), b 반원(반), bagItem BAG 품명}
  //  u·b 는 다른 작업처럼 직접 고른다. 세부·지게차·추가일용을 바꾸면 반원은 기본값(지게차×2+추가일용)으로 다시 채운다.
  function midDefaultB(fork, extra) {
    return Math.max(0, Number(fork) || 0) * FORK_CREW + Math.max(0, Number(extra) || 0);
  }
  function midNeedOfRow(r) { return Math.max(0, Number(r && r.b != null && r.b !== "" ? r.b : midDefaultB(r && r.fork, r && r.extra)) || 0); }
  function midWinchOfRow(r) { return Math.max(0, Number(r && r.u) || 0); }
  function midCrewOfRow(r) { return midWinchOfRow(r) + midNeedOfRow(r); }
  function normalizeMidRow(r) {
    const src = r || {};
    const fork = clamp(Number(src.fork) || 0, 0, 9);
    const extra = clamp(Number(src.extra) || 0, 0, 30);
    const hasB = src.b != null && src.b !== "" && !isNaN(Number(src.b));
    return {
      detail: String(src.detail != null ? src.detail : (src.forkDetail || "")).trim().slice(0, 20),
      fork: fork,
      extra: extra,
      u: clamp(Number(src.u) || 0, 0, 12),
      b: hasB ? clamp(Number(src.b), 0, 60) : midDefaultB(fork, extra),
      bagItem: String(src.bagItem || "").trim().slice(0, 20)
    };
  }
  function midRowsOf(o) {
    const arr = (o && Array.isArray(o.midRows)) ? o.midRows : [];
    if (arr.length) return arr.map(normalizeMidRow);
    const c = parseCombo(o && o.forkCombo);
    return [normalizeMidRow({
      detail: String((o && o.forkDetail) || ""),
      fork: c.fork, extra: c.extra,
      bagItem: String((o && o.bagItem) || "")
    })];
  }
  function midDetailLabel(r) {
    const d = String((r && r.detail) || "").trim();
    if (!d) return "중기일용";
    if (/^BAG/i.test(d)) {
      const item = String((r && r.bagItem) || "").trim();
      return (item ? "(" + item + ")" : "") + d;
    }
    return d;
  }
  // 본선중기 2대 / 야적중기 1+1 / (요소)BAG상차 1+1
  function midRowLabel(r) {
    const f = Math.max(0, Number(r && r.fork) || 0);
    const e = Math.max(0, Number(r && r.extra) || 0);
    const combo = (e === 0 && f > 0) ? (f + "대") : (f + "+" + e);
    return midDetailLabel(r) + " " + combo;
  }
  function midRowsLabel(rows) {
    const list = (rows || []).filter((r) => midCrewOfRow(r) > 0);
    const use = list.length ? list : (rows || []).slice(0, 1);
    return use.map(midRowLabel).join(" + ") || "중기일용";
  }
  function midLabel(o) { return midRowsLabel(midRowsOf(o)); }
  function midRowNote(r) {
    const f = Math.max(0, Number(r && r.fork) || 0);
    const e = Math.max(0, Number(r && r.extra) || 0);
    const u = midWinchOfRow(r), b = midNeedOfRow(r), dflt = midDefaultB(f, e);
    return midDetailLabel(r) + " → 우 " + u + " · 반 " + b + "명" +
      " (지게차 " + f + "대×" + FORK_CREW + " + 추가일용 " + e + " = 기본 반 " + dflt + ")";
  }
  function midTotalNote(rows) {
    let f = 0, e = 0, b = 0, u = 0;
    (rows || []).forEach((r) => {
      f += Math.max(0, Number(r.fork) || 0); e += Math.max(0, Number(r.extra) || 0);
      b += midNeedOfRow(r); u += midWinchOfRow(r);
    });
    return "합계 우 " + u + " · 반 " + b + "명 (지게차 " + f + "대 반 " + (f * FORK_CREW) +
      " + 추가일용 " + e + (u ? " + 윈치 " + u : "") + ")";
  }

  // 중기일용 한 줄 표기 — 윈치(우)·반원(반) 번호를 따로 보여 준다
  function midLineText(ln, showName) {
    const bits = [];
    if (ln.needU || (ln.u || []).length) bits.push("우 " + (dot(ln.u) || "-"));
    if (ln.need || (ln.b || []).length) bits.push("반 " + (dot(ln.b) || "-"));
    const nums = bits.join(" / ") + (ln.miss > 0 ? " (" + ln.miss + "명 모자람)" : "");
    return (showName ? (ln.notice || ln.name) + " " : "") + nums;
  }
  // 공지문 머리줄의 중기일용 표기 — '중기일용' 글자 대신 세부+'지1+1' (예: 펄프상차지1+1, 본선중기지2+1)
  function midNoticeText(r) {
    const f = Math.max(0, Number(r && r.fork) || 0);
    const e = Math.max(0, Number(r && r.extra) || 0);
    const combo = e > 0 ? (f + "+" + e) : (f ? (f + "대") : "");
    return midDetailLabel(r) + (combo ? "지" + combo : "");
  }
  function midNoticeLabel(o) {
    const rows = midRowsOf(o).filter((r) => midCrewOfRow(r) > 0);
    const use = rows.length ? rows : midRowsOf(o).slice(0, 1);
    return use.map(midNoticeText).join(" + ") || "중기일용";
  }
  function midLineHtml(ln, prefix) {
    return '<div class="unit mid"><span class="un">' + esc(prefix || "") + esc(ln.name) + "</span>" +
      ((ln.needU || (ln.u && ln.u.length)) ? '<span class="sep">우</span>' + numsHtml(ln.u || [], "u") : "") +
      ((ln.need || (ln.b && ln.b.length)) ? '<span class="sep">반</span>' + numsHtml(ln.b || [], "b") : "") +
      (ln.miss > 0 ? '<span class="miss">' + ln.miss + "명 모자람</span>" : "") + "</div>";
  }

  // 톤수 표기 — 숫자만 넣으면 1,500t 로
  function tonText(t) {
    const s = String(t == null ? "" : t).trim();
    if (!s) return "";
    const m = s.match(/^([\d,]+)\s*(?:t|T|톤)?$/);
    if (m) {
      const n = Number(m[1].replace(/,/g, ""));
      if (n > 0) return n.toLocaleString("en-US") + "t";
    }
    return s;
  }
  function cargoText(o) {
    const c = String((o && o.cargo) || "").trim();
    const t = tonText(o && o.tonnage);
    return (c || "") + (t ? (c ? " (" + t + ")" : t) : "");
  }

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
  // 조건에 맞는 번호 하나를 큐 순서대로 꺼낸다(맞지 않는 번호는 큐에 그대로 둔다).
  Queue.prototype.takeFirst = function (pred) {
    for (let i = this.i; i < this.seq.length; i++) {
      if (!pred || pred(this.seq[i])) { const n = this.seq[i]; this.seq.splice(i, 1); return n; }
    }
    return null;
  };
  Queue.prototype.takeWhere = function (k, pred) {
    const out = [];
    const want = Math.max(0, Number(k) || 0);
    while (out.length < want) { const n = this.takeFirst(pred); if (n == null) break; out.push(n); }
    return out;
  };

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
    const kind = kindOf(o);
    if (kind === "gang") return { count: q, u: Math.max(0, Number(o.gangU) || 0), b: Math.max(0, Number(o.gangB) || 0), hard: true, unit: "갱" };
    if (kind === "fork") {
      const t = typeDef(o.type);
      const crew = t ? t.crew : 1;
      return { count: q, u: 0, b: o.withGp ? crew : crew * 2, hard: true, unit: "대" };
    }
    if (kind === "coal") return { count: 1, u: 0, b: Math.max(0, Number(o.qty) || 10), hard: false, unit: "" };
    if (kind === "mid") {
      const rows = midRowsOf(o);
      let b = 0, u = 0;
      rows.forEach((r) => { b += midNeedOfRow(r); u += midWinchOfRow(r); });
      return { count: 1, u: u, b: b, hard: false, unit: "", midRows: rows };
    }
    if (kind === "manual") return { count: 1, u: Math.max(0, Number(o.mu) || 0), b: Math.max(0, Number(o.mb) || 0), hard: false, unit: "" };
    if (isCustom(o)) return { count: q, u: Math.max(0, Number(o.unitU) || 0), b: Math.max(0, Number(o.unitB) || 0), hard: true, unit: "수" };
    // 상차·입고·적출·일용·라이싱·선내일용 — 1묶음 우/반 인원
    return { count: 1, u: Math.max(0, Number(o.unitU) || 0), b: Math.max(0, Number(o.unitB) || 0), hard: false, unit: "" };
  }

  function needOf(o) {
    if (o.type === "roro") {
      const p = roroParts(o);
      return { u: 0, b: 0, total: p.sig + p.drv + p.lash };
    }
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
      forkDetail: ex.forkDetail || "",
      forkCombo: ex.forkCombo || "1+1",
      bagItem: ex.bagItem || "",
      midRows: (Array.isArray(ex.midRows) ? ex.midRows.map(normalizeMidRow) : []),
      extras: []
    });
  }
  function typeNameOf(key, fallback) {
    const d = typeDef(key);
    if (d) return d.name;
    const t = (S.types || []).find((x) => ("c:" + x.name) === key);
    return t ? t.name : (fallback || String(key || "").replace(/^c:/, ""));
  }
  function extraName(ex) {
    if (kindOf(ex) === "mid") return midLabel(ex);
    const nm = typeNameOf(ex.type, ex.typeName);
    const q = Number(ex.qty) || 1;
    const kind = kindOf(ex);
    const unit = kind === "gang" ? "갱" : (kind === "fork" ? "대" : "");
    return nm + (q > 1 ? (unit ? "×" + q : " ×" + q) : "");
  }
  function extraTypesList(curKey) {
    const out = BUILTIN_TYPES.filter((t) => t.kind !== "roro" && !t.legacy && t.key !== curKey)
      .map((t) => ({ key: t.key, name: t.name, kind: t.kind }));
    (S.types || []).forEach((t) => {
      if (("c:" + t.name) !== curKey) out.push({ key: "c:" + t.name, name: t.name, kind: "custom" });
    });
    return out;
  }

  // 차배 표기 — "차배 선적 1개조(15명)" · "소상(16명)" · "장비 라이싱 4명"
  function roroLabel(o) {
    const m = roroModeOf(o.roroMode);
    const p = roroParts(o);
    const total = p.sig + p.drv + p.lash;
    if (!m) return "차배 " + total + "명";
    if (m.key === "sosang") return "소상(" + total + "명)";
    if (m.key === "equip") return "장비 라이싱 " + total + "명";
    return m.name + " " + roroJobsOf(o) + "개조(" + total + "명)";
  }

  function needText(o) {
    let base;
    if (o.type === "roro") {
      const pr = roroParts(o);
      const bits = [roroLabel(o)];
      if (pr.sig) bits.push("신호수 " + pr.sig);
      if (pr.drv) bits.push("이송 " + pr.drv);
      if (pr.lash && pr.drv) bits.push("라이싱 " + pr.lash);
      base = bits.join(" · ");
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
    const kind = kindOf(o);
    if (kind === "gang") {
      const d = typeDef(o.type);
      const q = Math.max(1, Number(o.qty) || 1);
      if (!d || o.type === "gang") return "갱" + q;
      return d.name + " " + q + "갱";
    }
    if (kind === "mid") return midLabel(o);
    if (kind === "coal") return "석탄복포 " + (o.qty || 10) + "명";
    if (kind === "roro") return roroLabel(o);
    if (kind === "manual") return "육상 우" + (o.mu || 0) + "·반" + (o.mb || 0);
    if (kind === "fork") {
      const t = typeDef(o.type);
      return (t ? t.name : "지") + (o.qty > 1 ? "×" + o.qty : "") + (o.withGp ? "+GP" : "");
    }
    const nm = typeNameOf(o.type, o.typeName);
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
    if (ex.midLines && ex.midLines.length) {
      ex.midLines.forEach((ln) => {
        const bits = [];
        if (ln.needU || (ln.u || []).length) bits.push("우 " + (dot(ln.u) || "-"));
        if (ln.need || (ln.b || []).length) bits.push("반 " + (dot(ln.b) || "-"));
        out.push("＋ " + ln.name + " " + bits.join(" / ") + (ln.miss > 0 ? " (" + ln.miss + "명 모자람)" : ""));
      });
      return out;
    }
    if (ex.type === "coal") { out.push("＋ " + nm + " - " + (dot(ex.b) || "-")); return out; }
    if (ex.type === "gang" || kindOf(ex) === "gang") {
      ex.units.forEach((u) => {
        const w = dot(u.u), c = dot(u.b);
        const line = w && c ? w + " ~ " + c : (w ? "우 " + w : (c ? "~ " + c : "-"));
        out.push("＋ " + nm + " " + (ex.units.length > 1 ? u.no + "# " : "") + line);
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
  // 출근부(출결) 열외 + 직접 지정(extraExclU/B) + 화면에서 고친 덮어쓰기(exclOverrides status=""=해제)
  function effectiveExcluded() {
    const map = new Map();
    const K = (k, n) => k + ":" + n;
    (S.att.excluded || []).forEach((e) => {
      map.set(K(e.kind, e.num), {
        kind: e.kind, num: e.num, status: e.status || "열외",
        cls: e.cls || statusClassOf(e.status), ban: e.ban || "", src: "att"
      });
    });
    (S.settings.extraExclU || []).forEach((n) => {
      if (!map.has(K("u", n))) map.set(K("u", n), { kind: "u", num: n, status: "직접", cls: "other", src: "extra" });
    });
    (S.settings.extraExclB || []).forEach((n) => {
      if (!map.has(K("b", n))) map.set(K("b", n), { kind: "b", num: n, status: "직접", cls: "other", src: "extra" });
    });
    (S.settings.exclOverrides || []).forEach((o) => {
      const k = K(o.kind, o.num);
      if (!o.status) { map.delete(k); return; }
      const base = map.get(k);
      map.set(k, {
        kind: o.kind, num: o.num, status: o.status, cls: statusClassOf(o.status),
        ban: (base && base.ban) || "", src: "ovr"
      });
    });
    return Array.from(map.values());
  }
  function exclSets() {
    const exU = new Set(), exB = new Set();
    effectiveExcluded().forEach((e) => { (e.kind === "u" ? exU : exB).add(e.num); });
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
      if (g[kind].indexOf(num) < 0) g[kind].push(num);
    };
    effectiveExcluded().forEach((e) => push(e.status || "열외", e.kind, e.num, e.cls || statusClassOf(e.status)));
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

    // 🔥 미근무자 우선배치(힘든 작업) — 지정한 오더가 전일 미근무자(순위) 번호를 먼저 받는다.
    //  지정한 오더끼리는 기존 정렬(시작시간 → 거리) 순서, 지정한 오더가 없으면 예전과 똑같이 첫 오더부터.
    const priSeq = seq.filter(({ o }) => !!o.priFirst);
    const allocSeq = priSeq.length
      ? priSeq.concat(seq.filter(({ o }) => !o.priFirst))
      : seq;
    const byId = {};
    allocSeq.forEach(({ o }) => { byId[o.id] = allocOne(o, 0, qU, qB); });
    // 화면·공지문 순서는 거리순 그대로 두고, 배정은 위 순서대로 끝낸다.
    const rows = seq.map(({ o }, i) => { const row = byId[o.id]; row.rank = i + 1; return row; });

    // 차배열외자 — 선적·양하에 서지 못해 남은 사람을 그 차배 줄에 남긴다(그날 철야·익일 선번 대상).
    const exS = { u: new Set((S.config.roroExclU || []).map(Number)), b: new Set((S.config.roroExclB || []).map(Number)) };
    const usedU = new Set(), usedB = new Set();
    rows.forEach((r) => {
      (r.u || []).forEach((n) => usedU.add(n));
      (r.b || []).forEach((n) => usedB.add(n));
      (r.sigU || []).forEach((n) => usedU.add(n));
      (r.sigB || []).forEach((n) => usedB.add(n));
      (r.drvU || []).forEach((n) => usedU.add(n));
      (r.drvB || []).forEach((n) => usedB.add(n));
      (r.lashU || []).forEach((n) => usedU.add(n));
      (r.lashB || []).forEach((n) => usedB.add(n));
      (r.units || []).forEach((u) => { (u.u || []).forEach((n) => usedU.add(n)); (u.b || []).forEach((n) => usedB.add(n)); });
      (r.extras || []).forEach((x) => { (x.u || []).forEach((n) => usedU.add(n)); (x.b || []).forEach((n) => usedB.add(n)); });
    });
    const availUSet = new Set(availU), availBSet = new Set(availB);
    const leftExU = Array.from(exS.u).filter((n) => availUSet.has(n) && !usedU.has(n)).sort((a, b) => a - b);
    const leftExB = Array.from(exS.b).filter((n) => availBSet.has(n) && !usedB.has(n)).sort((a, b) => a - b);
    //  같은 사람들을 여러 줄에 되풀이하지 않도록, 차배 선적·양하 중 마지막 줄에만 적는다.
    let lastSigIdx = -1;
    rows.forEach((r, idx) => { if (r.o.type === "roro" && r.sigJob) lastSigIdx = idx; });
    if (lastSigIdx >= 0 && (leftExU.length || leftExB.length)) {
      const r = rows[lastSigIdx];
      // 뒤에 라이싱(차배 라이싱·소상·장비 라이싱) 작업이 없으면 이 사람들은 철야·익일 선번으로 넘긴다.
      const laterLash = rows.slice(lastSigIdx + 1).some((x) => x.o.type === "roro" && !x.sigJob);
      r.exclU = leftExU.slice(); r.exclB = leftExB.slice();
      r.exclCarry = !laterLash;
    }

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
      id: o.id, o: o, rank: rank, priFirst: !!(o && o.priFirst), u: [], b: [], units: [], sig: [], sigU: [], sigB: [], drvU: [], drvB: [],
      extras: [], gp: 0, shortU: 0, shortB: 0, cutU: 0, cutB: 0, need: needOf(o), sigGreen: 0
    };
  }

  function allocOne(o, rank, qU, qB) {
    const row = newRow(o, rank);
    const shrink = !!S.settings.shrink;

    if (o.type === "roro") { allocRoro(o, row, qU, qB, shrink); return row; }

    if (kindOf(o) === "mid") allocMidRowsInto(row, o, qU, qB, shrink, false);
    else allocSpecInto(row, o, o, qU, qB, shrink);
    (o.extras || []).forEach((ex) => {
      const so = mergeExtra(o, ex);
      if (kindOf(so) === "mid") allocMidRowsInto(row, so, qU, qB, shrink, true, ex);
      else allocSpecInto(row, o, so, qU, qB, shrink, ex);
    });
    return row;
  }

  // 중기일용 — 줄마다 차례로 윈치·반원 번호를 받아 줄별 번호 구간을 남긴다.
  function allocMidRowsInto(row, so, qU, qB, shrink, isExtra, extra) {
    const rows = midRowsOf(so);
    const lines = [];
    const allU = [], allB = [];
    let needU = 0, needB = 0, cutU = 0, cutB = 0, shortU = 0, shortB = 0;
    rows.forEach((r) => {
      const nu = midWinchOfRow(r), nb = midNeedOfRow(r);
      if (!nu && !nb) return;
      const numsU = nu ? qU.take(Math.min(nu, qU.avail())) : [];
      const numsB = nb ? qB.take(Math.min(nb, qB.avail())) : [];
      const missU = nu - numsU.length, missB = nb - numsB.length;
      needU += nu; needB += nb;
      numsU.forEach((n) => allU.push(n));
      numsB.forEach((n) => allB.push(n));
      if (missU + missB) {
        if (shrink) { cutU += missU; cutB += missB; }
        else { shortU += missU; shortB += missB; }
      }
      lines.push({ name: midRowLabel(r), notice: midNoticeText(r), need: nb, needU: nu, b: numsB, u: numsU, miss: missU + missB, missU: missU, missB: missB });
    });
    row.cutU += cutU; row.cutB += cutB; row.shortU += shortU; row.shortB += shortB;
    if (isExtra) {
      const first = rows[0] || {};
      row.extras.push({
        name: lines.length ? lines.map((l) => l.name).join(" + ") : "중기일용",
        type: so.type, typeName: so.typeName || "",
        forkDetail: first.detail || "", forkCombo: (Number(first.fork) || 0) + "+" + (Number(first.extra) || 0),
        bagItem: first.bagItem || "", midRows: rows, midLines: lines,
        u: allU, b: allB, units: [], gp: 0,
        need: { u: needU, b: needB },
        cutU: cutU, cutB: cutB, shortU: shortU, shortB: shortB
      });
      row.u = row.u.concat(allU);
      row.b = row.b.concat(allB);
    } else {
      row.midLines = lines;
      row.u = allU; row.b = allB;
      row.mainU = allU.slice(); row.mainB = allB.slice();
      row.gp = 0;
      row.need = { u: needU, b: needB, count: 1 };
    }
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
        forkDetail: extra.forkDetail || "", forkCombo: extra.forkCombo || "1+1", bagItem: extra.bagItem || "",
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

  // 차배열외자 — 차배 선적·양하에는 서지 않고 차배 라이싱·소상·장비 라이싱에만 선다.
  function roroExclSets() {
    const nums = (v) => (Array.isArray(v) ? v.map(Number).filter((n) => n > 0) : []);
    return { u: new Set(nums(S.config.roroExclU)), b: new Set(nums(S.config.roroExclB)) };
  }
  // 차를 싣고 내리는 작업(선적·양하)인지 — 세부 작업을 고르지 않은 예전 오더도 여기에 든다.
  function roroSigJob(m) { return !m || m.key === "load" || m.key === "unload"; }

  function allocRoro(o, row, qU, qB, shrink) {
    const parts = roroParts(o);
    row.parts = parts;
    const qmap = { u: qU, b: qB };

    // 차배열외자 — 차배 선적·양하에는 서지 않고 라이싱(차배 라이싱·소상·장비 라이싱)에만 선다.
    const ex = roroExclSets();
    const m = roroModeOf(o.roroMode);
    const sigJob = roroSigJob(m);
    const skip = sigJob ? ex : { u: new Set(), b: new Set() };
    const Green = { u: new Set(S.config.roroSigU || []), b: new Set(S.config.roroSigB || []) };
    row.sigJob = sigJob;

    // ① 신호수 — 오더 순위에서 마지막으로 배치된 번호의 '다음 번호'부터 차례로, 지정 신호수(초록)를 먼저.
    //    예) 우 8번까지 배치됐으면 그 뒤 번호(우 9번~)의 신호수를 신호수로 세운다.
    row.greenSet = {};
    row.sig = []; row.sigU = []; row.sigB = []; row.sigGreen = 0;
    [['u', parts.sigU], ['b', parts.sigB]].forEach((pair) => {
      const k = pair[0], want = Math.max(0, Number(pair[1]) || 0);
      if (!want) return;
      const q = qmap[k];
      const got = q.takeWhere(want, (n) => Green[k].has(n) && !skip[k].has(n));
      if (got.length < want) got.push.apply(got, q.takeWhere(want - got.length, (n) => !skip[k].has(n)));
      got.forEach((n) => {
        row.sig.push(n);
        (k === 'u' ? row.sigU : row.sigB).push(n);
        if (Green[k].has(n)) { row.greenSet[n] = true; row.sigGreen++; }
      });
    });

    // ② 이송기사 — 윈치 수·반원 수 지정(기본: 윈치 0, 반원 먼저 — 갱 작업 윈치 우선권 보호)
    const rest = parts.drv;
    const wantU = o.roroU >= 0 ? Math.min(o.roroU, rest) : 0;
    const wantB = o.roroB >= 0 ? Math.min(o.roroB, rest - wantU) : (rest - wantU);
    let du = qU.takeWhere(Math.min(wantU, qU.avail()), (n) => !skip.u.has(n));
    let db = qB.takeWhere(Math.min(wantB, qB.avail()), (n) => !skip.b.has(n));
    let left = rest - du.length - db.length;
    if (left > 0) {
      const more = qB.takeWhere(Math.min(left, qB.avail()), (n) => !skip.b.has(n));
      db = db.concat(more); left -= more.length;
      if (left > 0) { const m2 = qU.takeWhere(Math.min(left, qU.avail()), (n) => !skip.u.has(n)); du = du.concat(m2); left -= m2.length; }
    }
    row.drvU = du; row.drvB = db;

    // ③ 라이싱 인원 — 반원 먼저, 모자라면 윈치
    let lu = [], lb = [];
    let leftL = parts.lash;
    if (leftL > 0) {
      const wb = qB.take(Math.min(leftL, qB.avail()));
      lb = lb.concat(wb); leftL -= wb.length;
      if (leftL > 0) { const wu = qU.take(Math.min(leftL, qU.avail())); lu = lu.concat(wu); leftL -= wu.length; }
    }
    row.lashU = lu; row.lashB = lb;

    row.u = du.concat(lu);      // 신호수는 sig 에 따로 표시
    row.b = db.concat(lb);
    row.mainU = row.u.slice(); row.mainB = row.b.slice();
    row.total = parts.sig + parts.drv + parts.lash;
    const miss = left + leftL;
    if (miss > 0) {
      if (shrink) row.cutB += miss; else row.shortB += miss;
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

  // 그날 마지막으로 배치된 번호 (시작번호에서 순환해 나가는 순서 기준). 배치가 없으면 null.
  //  - 전일 미근무 우선 배정 번호는 순번 순환과 무관하므로 먼저 제외하고 본다.
  function lastPlacedNo(assigned, start, max, pri) {
    if (!assigned || !assigned.length) return null;
    const pos = {};
    for (let i = 0; i < max; i++) pos[((start - 1 + i) % max) + 1] = i;
    const priSet = new Set(pri || []);
    let last = -1, any = -1;
    assigned.forEach((n) => {
      const p = pos[n];
      if (p == null) return;
      if (p > any) any = p;
      if (!priSet.has(n) && p > last) last = p;
    });
    const use = last >= 0 ? last : any;
    if (use < 0) return null;
    return ((start - 1 + use) % max) + 1;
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
    const exSetU = new Set(effectiveExcluded().filter((e) => e.kind === "u").map((e) => e.num));
    const exSetB = new Set(effectiveExcluded().filter((e) => e.kind === "b").map((e) => e.num));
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
    const lastU = lastPlacedNo(usedU, S.settings.startU, U_MAX, S.settings.priorityU);
    const lastB = lastPlacedNo(usedB, S.settings.startB, B_MAX, S.settings.priorityB);
    return { keys, groups, exU, exB, reachU, reachB, lastU, lastB };
  }

  function buildNotice() {
    const r = S.result;
    if (!r) return "";
    const L = [];
    L.push("【연락소 " + (S.mode === "night" ? "철야" : "주간") + " 작업 오더】 " + fmtKo(S.date));
    L.push("");

    const nx = noticeExcl(r);
    const keys = nx.keys, groups = nx.groups, reachU = nx.reachU, reachB = nx.reachB;
    const exU = nx.exU, exB = nx.exB;
    // 첫 줄은 작업하는 인원의 시작번호 ~ 그날 마지막 배치번호. 열외 번호는 아래 사유별 줄에 따로 남긴다.
    L.push("우: " + (nx.lastU != null ? S.settings.startU + " ~ " + nx.lastU : "-"));
    L.push("반: " + (nx.lastB != null ? S.settings.startB + " ~ " + nx.lastB : "-"));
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
      const head = [o.time];
      if (o.stevedore) head.push(o.stevedore);
      head.push(o.berth ? p.label + " " + o.berth : p.label);
      if (o.ship) head.push(o.ship);
      const cg = cargoText(o);
      if (cg) head.push(cg);
      // 머리줄은 작업량(톤수)까지만 — 모선(갱)은 작업유형을 붙이지 않고, 중기일용은 '중기일용' 대신 세부+'지1+1'.
      const kd = kindOf(o);
      if (kd === "mid") head.push(midNoticeLabel(o));
      else if (kd !== "gang") head.push(typeLabel(o));
      if (o.prev) head.push("(전일 연속)");
      if (o.priFirst) head.push("(미근무자 우선)");
      L.push(head.join(" · "));

      if (kindOf(o) === "gang") {
        row.units.forEach((u) => {
          const w = dot(u.u), c = dot(u.b);
          const line = w && c ? w + " ~ " + c : (w ? "우 " + w : (c ? "~ " + c : "-"));
          L.push("  " + u.no + "# " + line);
        });
      } else if (isCustom(o) || kindOf(o) === "fork") {
        row.units.forEach((u) => {
          const bits = [];
          if (u.u.length) bits.push("우 " + dot(u.u));
          if (u.b.length) bits.push("반 " + dot(u.b));
          L.push("  " + u.no + "# " + (bits.join(" / ") || "-") + (o.withGp && isFork(o) ? " + GP" : ""));
        });
      } else if (kindOf(o) === "mid") {
        const multi = (row.midLines || []).length > 1;
        (row.midLines || []).forEach((ln) => L.push("  " + midLineText(ln, multi)));
      } else if (o.type === "coal") {
        L.push("  석탄 복포 - " + (dot(row.mainB || row.b) || "-"));
      } else if (o.type === "roro") {
        const segs = [];
        if (row.sig.length) {
          const sg = [];
          if (row.sigU.length) sg.push("우 " + dot(row.sigU));
          if (row.sigB.length) sg.push("반 " + dot(row.sigB));
          segs.push("신호수 " + sg.join(" "));
        }
        const drv = [];
        if (row.drvU.length) drv.push("우 " + dot(row.drvU));
        if (row.drvB.length) drv.push("반 " + dot(row.drvB));
        if (drv.length) segs.push("이송기사 " + drv.join(" "));
        const lash = [];
        if (row.lashU.length) lash.push("우 " + dot(row.lashU));
        if (row.lashB.length) lash.push("반 " + dot(row.lashB));
        if (lash.length) segs.push("라이싱 " + lash.join(" "));
        L.push("  " + (segs.join(" / ") || "-"));
        if ((row.exclU && row.exclU.length) || (row.exclB && row.exclB.length)) {
          const bits = [];
          if (row.exclB && row.exclB.length) bits.push("반 " + dot(row.exclB));
          if (row.exclU && row.exclU.length) bits.push("우 " + dot(row.exclU));
          L.push("  차배열외자 " + bits.join(" · ") + " — 선적·양하 제외");
          if (row.exclCarry) L.push("  ↳ 철야·익일 선번 작업");
        }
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
    const chip = (kind, n) => '<span class="num ex" title="' + (kind === "b" ? "반 " : "우 ") + n + '">' +
      (kind === "b" ? "반" : "우") + n + '<button type="button" class="exdel" data-exdel="' + kind + ":" + n + '" aria-label="열외 빼기">✕</button></span>';
    box.innerHTML = keys.map((k) => {
      const g = groups[k];
      const cls = g.cls || statusClassOf(k);
      const tag = cls === "nonpaid" ? "배치제외" : (cls === "paid" ? "유급" : "");
      const chips = (g.b || []).map((n) => chip("b", n)).concat((g.u || []).map((n) => chip("u", n)));
      return '<div class="excl-row"><span class="excl-st ' + cls + '">' + esc(k) +
        (tag ? '<em>' + tag + "</em>" : "") + "</span>" + chips.join("") + "</div>";
    }).join("");
  }

  // ── 열외 직접 지정 (내일 근무자·출근부에 없는 날) ───────────
  function exSet(kind, num, status) {
    if (kind === "u") S.settings.extraExclU = (S.settings.extraExclU || []).filter((n) => n !== num);
    else S.settings.extraExclB = (S.settings.extraExclB || []).filter((n) => n !== num);
    const ovr = (S.settings.exclOverrides || []).filter((o) => !(o.kind === kind && o.num === num));
    ovr.push({ kind: kind, num: num, status: status });
    S.settings.exclOverrides = ovr;
  }
  function exRemove(kind, num) {
    const attHas = (S.att.excluded || []).some((e) => e.kind === kind && e.num === num);
    if (kind === "u") S.settings.extraExclU = (S.settings.extraExclU || []).filter((n) => n !== num);
    else S.settings.extraExclB = (S.settings.extraExclB || []).filter((n) => n !== num);
    const ovr = (S.settings.exclOverrides || []).filter((o) => !(o.kind === kind && o.num === num));
    if (attHas) ovr.push({ kind: kind, num: num, status: "" });
    S.settings.exclOverrides = ovr;
  }
  function exToggle(kind, num) {
    const cur = effectiveExcluded().find((e) => e.kind === kind && e.num === num);
    if (cur && cur.status === S.exReason) exRemove(kind, num);
    else exSet(kind, num, S.exReason);
    renderAll();
    scheduleSave();
  }
  function exRestore(kind, num) {
    S.settings.exclOverrides = (S.settings.exclOverrides || []).filter((o) => !(o.kind === kind && o.num === num));
    renderAll();
    scheduleSave();
  }

  function renderExclEditor() {
    const rbox = $("exclReasons");
    if (!rbox) return;
    rbox.innerHTML = EXCL_ORDER.map((k) =>
      '<button type="button" data-exreason="' + esc(k) + '" class="' + (S.exReason === k ? "on" : "") + '">' + esc(k) + "</button>").join("");
    const kt = $("exclKindToggle");
    if (kt) {
      kt.innerHTML = '<button type="button" data-exkind="b" class="' + (S.exKind === "b" ? "on" : "") + '">반 1~89</button>' +
        '<button type="button" data-exkind="u" class="' + (S.exKind === "u" ? "on" : "") + '">우 1~21</button>';
    }
    const grid = $("exclGrid");
    if (grid) {
      const max = S.exKind === "u" ? U_MAX : B_MAX;
      const eff = {};
      effectiveExcluded().forEach((e) => { eff[e.kind + ":" + e.num] = e; });
      let html = "";
      for (let n = 1; n <= max; n++) {
        const e = eff[S.exKind + ":" + n];
        const cls = ["exnum"];
        if (e) cls.push("on", e.cls || "other");
        html += '<button type="button" data-exnum="' + n + '" class="' + cls.join(" ") + '" title="' + (e ? esc(e.status) : "출근") + '">' + n + "</button>";
      }
      grid.innerHTML = html;
    }
    const list = $("exclOverrideList");
    if (list) {
      const ovr = S.settings.exclOverrides || [];
      const saved = ovr.filter((o) => o.status);
      const cleared = ovr.filter((o) => !o.status);
      const chip = (o) => '<span class="pri-chip ovr ' + (o.status ? "" : "cleared") + '"><span class="nn">' +
        (o.kind === "u" ? "우" : "반") + o.num + "</span>" +
        (o.status ? '<em class="st">' + esc(o.status) + "</em>" : '<em class="st">출근</em>') +
        '<button type="button" data-exovr="' + o.kind + ":" + o.num + '" aria-label="되돌리기">' + (o.status ? "✕" : "↺") + "</button></span>";
      let html = "";
      if (saved.length) html += '<div class="ovr-row"><span class="ovr-k">직접 지정</span>' + saved.map(chip).join("") + "</div>";
      if (cleared.length) html += '<div class="ovr-row"><span class="ovr-k">출근 처리</span>' + cleared.map(chip).join("") + "</div>";
      if (!html) html = '<div class="note-mini" style="margin:0">직접 지정한 열외가 없습니다. 위 번호판에서 눌러 지정하세요.</div>';
      list.innerHTML = html;
    }
    const cnt = $("exclEditCount");
    if (cnt) {
      const n = (S.settings.exclOverrides || []).length;
      cnt.textContent = n ? n + "건 직접 지정" : "";
    }
  }

  // ── 하역사 칩 ─────────────────────────────────────────────
  function stevList() {
    const out = STEVEDORES.slice();
    (S.config.stevedores || []).forEach((s) => { if (s && out.indexOf(s) < 0) out.push(s); });
    return out;
  }
  function renderStevChips() {
    const box = $("stevChips");
    if (!box) return;
    const cur = String(F.stevedore || "").trim();
    box.innerHTML = stevList().map((s) =>
      '<button type="button" data-stev="' + esc(s) + '" class="' + (cur === s ? "on" : "") + '">' + esc(s) + "</button>").join("");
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

  // 번호판 종류 — 설정 탭의 차배 신호수·차배열외자, 오더 탭의 전일 미근무자 순위
  const PICK_CFG = {
    cfgu: { key: "roroSigU", max: U_MAX }, cfgb: { key: "roroSigB", max: B_MAX },
    exu: { key: "roroExclU", max: U_MAX }, exb: { key: "roroExclB", max: B_MAX }
  };

  function renderPicker(kind) {
    const grid = document.querySelector('.pgrid[data-grid="' + kind + '"]');
    if (!grid) return;
    const c = PICK_CFG[kind];
    const isU = kind === "u" || kind === "cfgu" || kind === "exu";
    const max = c ? c.max : (isU ? U_MAX : B_MAX);
    const sel = c ? (S.config[c.key] || []) : (kind === "u" ? S.settings.priorityU : S.settings.priorityB);
    const { exU, exB } = exclSets();
    const exNums = isU ? exU : exB;
    let html = "";
    for (let n = 1; n <= max; n++) {
      const on = sel.indexOf(n) >= 0;
      const dis = !c && exNums.has(n);   // 오늘 열외 번호는 우선권에서 고를 수 없다
      html += '<button type="button" data-n="' + n + '" class="' + (on ? "on" : "") + '"' + (dis ? " disabled" : "") + ">" + n + "</button>";
    }
    grid.innerHTML = html;
  }

  function typeChipsHtml() {
    const cur = F.type;
    let html = "";
    const curDef = typeDef(cur);
    if (curDef && curDef.legacy) {
      html += '<button type="button" data-type="' + esc(cur) + '" class="on">' + esc(curDef.name) + "</button>";
    }
    html += BUILTIN_TYPES.filter((t) => !t.legacy).map((t) =>
      '<button type="button" data-type="' + t.key + '" class="' + (cur === t.key ? "on" : "") + '">' + esc(t.name) + "</button>").join("");
    (S.types || []).forEach((t) => {
      const key = "c:" + t.name;
      html += '<button type="button" data-type="' + esc(key) + '" class="cust ' + (cur === key ? "on" : "") + '">' + esc(t.name) + "</button>";
    });
    html += '<button type="button" data-type="__new" class="new ' + (cur === "__new" ? "on" : "") + '">＋ 새 유형</button>';
    return html;
  }

  function stepperHtml(key, label, val, min, max, step, unit) {
    const stp = Math.max(1, Math.abs(Number(step) || 1));
    return '<div class="stp"><span class="stp-l">' + esc(label) + "</span>" +
      '<div class="stepper"><button type="button" data-step="' + key + '" data-d="-' + stp + '">−</button>' +
      '<input type="number" data-fkey="' + key + '" value="' + val + '" min="' + min + '" max="' + max + '">' +
      '<button type="button" data-step="' + key + '" data-d="' + stp + '">+</button></div>' +
      (unit ? '<span class="stp-u">' + unit + "</span>" : "") + "</div>";
  }

  // ── 중기일용 줄 편집기 (본선중기 한 줄 · 야적중기 한 줄 · 세부 각각 ＋) ──
  function midDefaultFor(detail) {
    const d = String(detail || "");
    const row = (fork, extra, bag) => ({ detail: d, fork: fork, extra: extra, u: 0, b: midDefaultB(fork, extra), bagItem: bag || "" });
    if (d === "본선중기") return row(1, 0);
    if (d === "야적중기" || MID_DETAILS.indexOf(d) >= 0) return row(1, 1);
    return row(1, 0);
  }
  function midArr(pfx) {
    if (!pfx) { if (!Array.isArray(F.midRows)) F.midRows = []; return F.midRows; }
    const x = (F.extras || [])[Number(String(pfx).replace(/^x/, ""))];
    if (!x) return null;
    if (!Array.isArray(x.midRows) || !x.midRows.length) x.midRows = midRowsOf(x);
    return x.midRows;
  }
  function midRender(pfx) { if (!pfx) renderTypeFields(); else renderExtras(); }

  function midSetDetail(pfx, i, detail) {
    const rows = midArr(pfx);
    const r = rows && rows[i];
    if (!r) return;
    if (detail === "__custom") {
      if (MID_DETAILS.indexOf(r.detail) >= 0) r.detail = "";
    } else {
      r.detail = r.detail === detail ? "" : detail;
      if (!/^BAG/i.test(r.detail)) r.bagItem = "";
    }
    midRender(pfx);
  }
  function midSetCombo(pfx, i, combo) {
    const rows = midArr(pfx);
    const r = rows && rows[i];
    if (!r) return;
    const c = parseCombo(combo);
    r.fork = c.fork; r.extra = c.extra;
    r.b = midDefaultB(r.fork, r.extra);          // 세부를 바꾸면 반원은 기본값으로 다시 채운다
    midRender(pfx);
  }
  function midStep(pfx, i, key, d) {
    const rows = midArr(pfx);
    const r = rows && rows[i];
    if (!r) return;
    if (key === "fork") { r.fork = clamp((Number(r.fork) || 0) + d, 0, 9); r.b = midDefaultB(r.fork, r.extra); }
    else if (key === "extra") { r.extra = clamp((Number(r.extra) || 0) + d, 0, 30); r.b = midDefaultB(r.fork, r.extra); }
    else if (key === "u") r.u = clamp((Number(r.u) || 0) + d, 0, 12);
    else if (key === "b") r.b = clamp((Number(r.b != null ? r.b : midDefaultB(r.fork, r.extra)) || 0) + d, 0, 60);
    midRender(pfx);
  }
  function refreshMidNotes(pfx) {
    const rows = midArr(pfx) || [];
    rows.forEach((r, i) => {
      const nm = document.getElementById("mname-" + pfx + "-" + i);
      if (nm) nm.textContent = midRowLabel(r);
      const nt = document.getElementById("mnote-" + pfx + "-" + i);
      if (nt) nt.textContent = midRowNote(r);
      ["u", "b"].forEach((k) => {
        const el = document.querySelector('[data-midf="' + pfx + "|" + i + "|" + k + '"]');
        if (el && document.activeElement !== el) el.value = (k === "u" ? midWinchOfRow(r) : midNeedOfRow(r));
      });
    });
    const tot = document.getElementById("midTotal-" + pfx);
    if (tot) tot.textContent = midTotalNote(rows);
    if (pfx) {
      const xi = Number(String(pfx).replace(/^x/, ""));
      const x = (F.extras || [])[xi];
      const rowEl = document.querySelector('.xrow[data-exrow="' + xi + '"] .xname');
      if (x && rowEl) rowEl.textContent = "＋ " + extraName(x);
      const nt = document.getElementById("exnote-" + xi);
      if (x && nt) nt.textContent = extraNote(x);
    }
  }

  function midComboChipsHtml(r, pfx, i) {
    const det = String(r.detail || "");
    const cur = (Number(r.fork) || 0) + "+" + (Number(r.extra) || 0);
    let chips = [];
    if (det === "본선중기") {
      for (let n = 1; n <= MID_FORK_MAX; n++) chips.push({ v: n + "+0", t: n + "대" });
    } else if (det === "야적중기") {
      chips = MID_YARD_COMBOS.map((c) => ({ v: c, t: c }));
    } else {
      chips = MID_COMBOS.map((c) => ({ v: c, t: c }));
    }
    return chips.map((c) =>
      '<button type="button" data-midcombo="' + pfx + "|" + i + "|" + c.v + '" class="' + (cur === c.v ? "on" : "") + '">' + c.t + "</button>").join("");
  }

  function midRowHtml(r, pfx, i) {
    const det = String(r.detail || "");
    const custom = (!!det && MID_DETAILS.indexOf(det) < 0) || !det;
    const isBag = /^BAG/i.test(det);
    const f = Math.max(0, Number(r.fork) || 0), e = Math.max(0, Number(r.extra) || 0);
    const u = midWinchOfRow(r), b = midNeedOfRow(r);
    const stp = (key, label, val, max) =>
      '<div class="stp"><span class="stp-l">' + esc(label) + '</span><div class="stepper">' +
        '<button type="button" data-midstep="' + pfx + "|" + i + "|" + key + '|-1">−</button>' +
        '<input type="number" inputmode="numeric" data-midf="' + pfx + "|" + i + "|" + key + '" value="' + val + '" min="0" max="' + max + '">' +
        '<button type="button" data-midstep="' + pfx + "|" + i + "|" + key + '|1">+</button></div></div>';
    return '<div class="mrow">' +
      '<div class="mh"><span class="mn">' + (i + 1) + "줄</span>" +
        '<span class="mt" id="mname-' + pfx + "-" + i + '">' + esc(midRowLabel(r)) + "</span>" +
        '<button type="button" class="xdel" data-middel="' + pfx + "|" + i + '" aria-label="줄 빼기">✕</button>' +
      "</div>" +
      '<div class="seg midchips">' +
        MID_DETAILS.map((d) => '<button type="button" data-midchip="' + pfx + "|" + i + "|" + d + '" class="' + (det === d ? "on" : "") + '">' + d + "</button>").join("") +
        '<button type="button" data-midchip="' + pfx + "|" + i + '|__custom" class="new ' + (custom ? "on" : "") + '">＋ 직접</button>' +
      "</div>" +
      (custom ? '<input type="text" data-midf="' + pfx + "|" + i + '|detail" value="' + esc(det) + '" placeholder="세부 직접 입력 (예: 벌크중기)" maxlength="20" style="margin-top:6px">' : "") +
      (isBag ? '<input type="text" data-midf="' + pfx + "|" + i + '|bagItem" value="' + esc(r.bagItem || "") + '" placeholder="품명 (예: 요소)" maxlength="20" style="margin-top:6px">' : "") +
      '<div class="msteps">' + stp("fork", "지게차", f, 9) + stp("extra", "추가일용", e, 30) + "</div>" +
      '<div class="msteps crew">' + stp("u", "윈치(우)", u, 12) + stp("b", "반원(반)", b, 60) + "</div>" +
      '<div class="seg mcombos">' + midComboChipsHtml(r, pfx, i) + "</div>" +
      '<div class="mnote" id="mnote-' + pfx + "-" + i + '">' + esc(midRowNote(r)) + "</div>" +
      "</div>";
  }

  function midRowsHtml(rows, pfx) {
    if (!rows || !rows.length) return '<div class="note-mini">아래 버튼으로 중기일용 줄을 추가하세요.</div>';
    return rows.map((r, i) => midRowHtml(r, pfx, i)).join("");
  }

  function midAddHtml(pfx) {
    return '<div class="seg midadd">' +
      MID_DETAILS.map((d) => '<button type="button" data-midadd="' + pfx + "|" + d + '">＋ ' + d + "</button>").join("") +
      '<button type="button" data-midadd="' + pfx + '|__custom" class="new">＋ 직접</button>' +
      "</div>";
  }

  function midBlockHtml(rows, pfx) {
    return '<div class="midrows">' + midRowsHtml(rows, pfx) + "</div>" + midAddHtml(pfx) +
      (pfx ? "" : '<div class="note-mini">윈치(우)·반원(반)은 다른 작업처럼 직접 고를 수 있습니다. 세부·지게차·추가일용을 바꾸면 반원은 기본값(지게차×2+추가일용)으로 다시 채워집니다.</div>') +
      '<div class="mnote total" id="midTotal-' + pfx + '">' + esc(midTotalNote(rows)) + "</div>";
  }

  function midFieldsHtml() {
    if (!Array.isArray(F.midRows)) F.midRows = [];
    return '<label class="lbl">중기일용 줄 <span class="hint2">지게차 1대 = 반원 2명 · 윈치·반원은 직접 조정 · 줄마다 따로 번호</span></label>' +
      midBlockHtml(F.midRows, "");
  }

  function renderTypeFields() {
    const box = $("typeFields");
    if (!box) return;
    const t = F.type;
    const kind = kindOf({ type: t });
    const nm = typeNameOf(t, F.typeName);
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
    if (kind === "gang") {
      html = '<div class="grid3">' +
        stepperHtml("qty", "갱 수", F.qty, 1, 6, 1, "갱") +
        stepperHtml("gangU", "갱당 윈치", F.gangU, 0, 6, 1, "우") +
        stepperHtml("gangB", "갱당 반원", F.gangB, 0, 20, 1, "반") +
        "</div>" +
        '<div class="note-mini">' + esc(nm) + " " + F.qty + "갱 = 우 " + (F.qty * F.gangU) + " · 반 " + (F.qty * F.gangB) + "명 (갱당 우" + F.gangU + "·반" + F.gangB + ")</div>";
    } else if (kind === "mid") {
      html = midFieldsHtml();
    } else if (kind === "fork") {
      const crew = forkCrew(t);
      html = stepperHtml("qty", "대수", F.qty, 1, 9, 1, "대") +
        '<label class="lbl" style="display:flex;align-items:center;gap:7px;font-weight:700;margin-top:8px">' +
          '<input type="checkbox" id="fGp"' + (F.withGp ? " checked" : "") + ' style="width:18px;height:18px;accent-color:#3B6EA5"> GP 함께 차출</label>' +
        '<div class="note-mini">' + (F.withGp
          ? "본조 반원 " + crew + " + GP " + crew + " = " + (crew * 2) + "명 (1대)"
          : "GP 없이 본조 반원 " + (crew * 2) + "명 (1대)") + "</div>";
    } else if (kind === "coal") {
      html = '<label class="lbl">투입 인원 (복포)</label><input type="number" data-fkey="qty" value="' + (F.qty || 10) + '" min="1" max="40">' +
        '<div class="note-mini">반원으로 채웁니다 · 인원이 모자라면 가용 한도까지</div>';
    } else if (kind === "roro") {
      const greens = greenList().length;
      const m = roroModeOf(F.roroMode);
      const jobs = Math.max(1, Number(F.roroJobs) || 1);
      const dflt = roroDefaults(F.roroMode, jobs);
      const sigUVal = numOr(F.roroSigU, dflt.sigU);
      const sigBVal = numOr(F.roroSigB, dflt.sigB);
      const sigVal = sigUVal + sigBVal;
      const drvVal = numOr(F.roroDrv, dflt.drv);
      const lashVal = numOr(F.roroLash, dflt.lash);
      const modeChips = RORO_MODES.map((x) =>
        '<button type="button" data-roromode="' + x.key + '" class="' + (F.roroMode === x.key ? "on" : "") + '">' +
        esc(x.name) + ' <span class="md-crew">' + (x.even ? "2~10" : x.crew + (x.jobs ? "/조" : "명")) + "</span></button>").join("");
      const jobChips = '<div class="seg jobchips">' +
        [1, 2].map((n) => '<button type="button" data-rorojobs="' + n + '" class="' + (jobs === n ? "on" : "") + '">' + n + "개조</button>").join("") + "</div>";
      let size = "";
      if (m && m.jobs) size += stepperHtml("roroJobs", "조 수", jobs, 1, 4, 1, "개조") + jobChips;
      if (m && m.even) {
        size += '<label class="lbl">라이싱 인원 (2명 단위)</label><div class="seg evenchips">' +
          [2, 4, 6, 8, 10].map((n) => '<button type="button" data-roroqty="' + n + '" class="' + (lashVal === n ? "on" : "") + '">' + n + "명</button>").join("") + "</div>";
      }
      size += '<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">' +
          stepperHtml("roroSigU", "신호수 우", sigUVal, 0, 20, 1, "명") +
          stepperHtml("roroSigB", "신호수 반", sigBVal, 0, 40, 1, "명") +
          stepperHtml("roroDrv", "이송기사", drvVal, 0, 40, 1, "명") +
          stepperHtml("roroLash", "라이싱", lashVal, 0, 60, (m && m.even ? 2 : 1), "명") +
        "</div>" +
        '<div class="note-mini" style="margin-top:2px">기본값 — ' + esc(roroDefaultText(m, jobs)) + " · 각 값을 0 이상으로 직접 고를 수 있습니다</div>";
      html = '<label class="lbl">차배 작업 <span class="hint2">선적 15 · 양하 14 · 라이싱 12 · 소상 16 (1개조) · 신호수 우·반·기사·라이싱 따로 입력</span></label>' +
        '<div class="seg roromodes">' + modeChips + "</div>" +
        '<div style="margin-top:9px">' + size + '</div>' +
        '<div class="note-mini" id="roroNote">' + esc(roroNoteText()) + "</div>" +
        '<div class="grid2" style="margin-top:8px">' +
          '<div><label class="lbl">투입 원치(우)</label><input type="number" data-fkey="roroU" value="' + F.roroU + '" min="-1" max="21" placeholder="-1=자동"></div>' +
          '<div><label class="lbl">투입 반원(반)</label><input type="number" data-fkey="roroB" value="' + F.roroB + '" min="-1" max="89" placeholder="-1=자동"></div>' +
        "</div>" +
        '<div class="note-mini"><b>신호수</b>는 <b>오더 순위에서 마지막으로 배치된 번호의 다음 번호부터</b> 차례로, 저장한 <b>차배 신호수(초록 ' + greens + '명)</b>를 먼저 세웁니다(우/반 따로). 남은 이송기사·라이싱은 반원에서 차례로 채우고, 모자라면 원치에서 뺍니다. <b>차배열외자</b>(설정 탭)는 선적·양하에는 서지 않고 라이싱에만 섭니다.</div>';
    } else if (kind === "manual") {
      html = '<div class="grid2">' +
        '<div><label class="lbl">우 인원</label><input type="number" data-fkey="mu" value="' + F.mu + '" min="0" max="21"></div>' +
        '<div><label class="lbl">반 인원</label><input type="number" data-fkey="mb" value="' + F.mb + '" min="0" max="89"></div>' +
        "</div>";
    } else if (isCustom({ type: t })) {
      html = '<div class="grid3">' +
        stepperHtml("qty", "수량", F.qty, 1, 9, 1, "수") +
        stepperHtml("unitU", "1수 윈치", F.unitU, 0, 10, 1, "우") +
        stepperHtml("unitB", "1수 반원", F.unitB, 0, 30, 1, "반") +
        "</div>" +
        '<div class="note-mini">' + F.qty + "수 = 우 " + (F.qty * F.unitU) + " · 반 " + (F.qty * F.unitB) + "명</div>";
    } else {
      // 상차·입고·적출·일용·라이싱·선내일용 — 윈치/반원 인원만 정하면 된다
      html = '<div class="grid3">' +
        stepperHtml("unitU", "윈치(우)", F.unitU, 0, 10, 1, "명") +
        stepperHtml("unitB", "반원(반)", F.unitB, 0, 30, 1, "명") +
        "</div>" +
        '<div class="note-mini">' + esc(nm) + " = 우 " + (Number(F.unitU) || 0) + " · 반 " + (Number(F.unitB) || 0) + "명</div>";
    }
    box.innerHTML = html;
  }

  // 세부 작업 기본값 안내 — "차배 선적 1개조 신호수 3 + 이송기사 12 + 라이싱 0"
  function roroDefaultText(m, jobs) {
    const d = roroDefaults(m ? m.key : "", jobs);
    const nm = m ? m.name : "차배";
    const jt = (m && m.jobs) ? " " + Math.max(1, Number(jobs) || 1) + "개조" : "";
    return nm + jt + " 신호수 우" + d.sigU + "·반" + d.sigB + " + 이송기사 " + d.drv + " + 라이싱 " + d.lash;
  }

  function roroNoteText() {
    const m = roroModeOf(F.roroMode);
    const jobs = Math.max(1, Number(F.roroJobs) || 1);
    const d = roroDefaults(F.roroMode, jobs);
    const sigU = numOr(F.roroSigU, d.sigU), sigB = numOr(F.roroSigB, d.sigB);
    const sig = sigU + sigB;
    const drv = numOr(F.roroDrv, d.drv), lash = numOr(F.roroLash, d.lash);
    const total = sig + drv + lash;
    const nm = !m ? "차배" : (m.jobs ? m.name + " " + jobs + "개조" : m.name);
    if (!sig && !drv && !lash) return nm + " — 인원이 비어 있습니다(신호수·이송기사·라이싱 중 하나 이상 넣어 주세요)";
    return nm + " — 신호수 우 " + sigU + "·반 " + sigB + " + 이송기사 " + drv + " + 라이싱 " + lash + " = 총 " + total + "명";
  }

  function isForkType(t) { return t === "fork1" || t === "fork11" || t === "fork22"; }
  function forkCrew(t) {
    const b = typeDef(t);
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
    const txt = (k, label, val, ph, w) =>
      '<label class="exf"><span>' + esc(label) + "</span>" +
      '<input type="text" data-exf="' + i + ":" + k + '" value="' + esc(val || "") + '" placeholder="' + esc(ph || "") +
      '"' + (w ? ' style="width:' + w + 'px"' : "") + "></label>";
    let fields = "";
    let midBlock = "";
    const kind = kindOf(x);
    if (kind === "gang") {
      fields = num("qty", "갱 수", x.qty, 1, 6, "갱") + num("gangU", "갱당 윈치", x.gangU, 0, 6, "우") + num("gangB", "갱당 반원", x.gangB, 0, 20, "반");
    } else if (kind === "mid") {
      const rows = (Array.isArray(x.midRows) && x.midRows.length) ? x.midRows : (x.midRows = midRowsOf(x));
      midBlock = midBlockHtml(rows, "x" + i);
    } else if (kind === "fork") {
      fields = num("qty", "대수", x.qty, 1, 9, "대") +
        '<label class="exf chk"><input type="checkbox" data-exf="' + i + ':withGp"' + (x.withGp !== false ? " checked" : "") + "><span>GP 포함</span></label>";
    } else if (kind === "coal") {
      fields = num("qty", "인원", x.qty, 1, 40, "명");
    } else if (kind === "manual") {
      fields = num("mu", "우", x.mu, 0, 21, "명") + num("mb", "반", x.mb, 0, 89, "명");
    } else if (isCustom(x)) {
      fields = num("qty", "수량", x.qty, 1, 9, "수") + num("unitU", "1수 윈치", x.unitU, 0, 10, "우") + num("unitB", "1수 반원", x.unitB, 0, 30, "반");
    } else {
      fields = num("unitU", "우", x.unitU, 0, 10, "명") + num("unitB", "반", x.unitB, 0, 30, "명");
    }
    return '<div class="xrow" data-exrow="' + i + '">' +
      '<div class="xh"><span class="xname">＋ ' + esc(extraName(x)) + "</span>" +
        '<button type="button" class="xdel" data-extdel="' + i + '" aria-label="빼기">✕</button></div>' +
      '<div class="xf">' + fields + "</div>" +
      midBlock +
      (kind === "mid" ? "" : '<div class="xnote" id="exnote-' + i + '">' + esc(extraNote(x)) + "</div>") + "</div>";
  }

  function extraNote(x) {
    const kind = kindOf(x);
    if (kind === "coal") return "석탄 복포 — 반원으로 " + (Number(x.qty) || 0) + "명 충원 (가용 한도까지)";
    if (kind === "mid") {
      const rows = midRowsOf(x);
      return midRowsLabel(rows) + " — " + midTotalNote(rows);
    }
    const s = specOf(mergeExtra({ time: "08:00" }, x));
    const bits = [];
    if (s.u) bits.push("우 " + s.u * s.count);
    if (s.b) bits.push("반 " + s.b * s.count);
    return extraName(x) + " = " + (bits.length ? bits.join(" · ") : "인원 미지정");
  }

  function addExtra(key) {
    const t = (S.types || []).find((x) => "c:" + x.name === key);
    const b = typeDef(key);
    const kind = kindOf({ type: key });
    const ex = {
      type: key,
      typeName: t ? t.name : (b ? b.name : String(key).replace(/^c:/, "")),
      qty: 1, gangU: 2, gangB: 6,
      unitU: t ? Number(t.u) || 0 : (b && b.u ? Number(b.u) : 0),
      unitB: t ? Number(t.b) || 0 : (b && b.b ? Number(b.b) : 0),
      withGp: true, mu: 0, mb: 0,
      forkDetail: "", forkCombo: "1+1", bagItem: ""
    };
    if (kind === "coal") ex.qty = 10;
    if (kind === "manual") { ex.mu = 0; ex.mb = 4; }
    if (kind === "gang") { ex.gangU = 2; ex.gangB = 6; }
    if (kind === "mid") {
      ex.midRows = [midDefaultFor("본선중기")];
      ex.forkDetail = "본선중기"; ex.forkCombo = "1+0"; ex.bagItem = "";
    }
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

  // 시작시간 직접 입력 — 24시간 기준. 숫자만 쳐도 HH:MM 으로 읽는다 (1830 → 18:30, 630 → 06:30, 9 → 09:00)
  const TIME24_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;

  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  function parseTimeTyped(raw) {
    const d = String(raw == null ? "" : raw).replace(/[^0-9]/g, "");
    if (!d) return "";
    let h, m;
    if (d.length <= 2) { h = Number(d); m = 0; }
    else if (d.length === 3) {
      h = Number(d.slice(0, 1)); m = Number(d.slice(1, 3));
      if (m > 59) { h = Number(d.slice(0, 2)); m = Number(d.slice(2, 3)) * 10; }
    } else {
      h = Number(d.slice(0, 2)); m = Number(d.slice(2, 4));
    }
    if (!(h >= 0 && h <= 23) || !(m >= 0 && m <= 59)) return "";
    return pad2(h) + ":" + pad2(m);
  }

  function timeHuman(t) {
    const mm = /^([0-9]{1,2}):([0-9]{2})$/.exec(String(t || ""));
    if (!mm) return "";
    const h = Number(mm[1]), mi = Number(mm[2]);
    if (h > 23 || mi > 59) return "";
    return (h < 12 ? "오전 " : "오후 ") + (h % 12 === 0 ? 12 : h % 12) + ":" + pad2(mi);
  }

  function currentTimeValue() {
    const el = $("fTime");
    const typed = el ? String(el.value || "") : "";
    return parseTimeTyped(typed) || (TIME24_RE.test(F.time || "") ? F.time : "") || "08:00";
  }

  function syncTimePreview() {
    const el = $("fTime"), pv = $("timePreview");
    if (!pv) return;
    const typed = el ? String(el.value || "").trim() : "";
    const t = parseTimeTyped(typed);
    const bad = !t;
    const box = el && el.classList ? el : null;
    if (box) box.classList.toggle("bad", bad && !!typed);
    pv.classList.toggle("bad", bad);
    if (!typed) pv.textContent = "시간 없음";
    else if (bad) pv.textContent = "00:00 ~ 23:59";
    else pv.textContent = timeHuman(t);
  }

  function renderTimeChips() {
    document.querySelectorAll("#timeChips button").forEach((b) => {
      b.classList.toggle("on", b.dataset.time === F.time);
    });
    syncTimePreview();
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
            (o.stevedore ? '<span class="stev">' + esc(o.stevedore) + "</span>" : "") +
            '<span class="pier ' + p.cls + '">' + esc(p.label) + "</span>" +
            (o.berth ? '<span class="chip-type">' + esc(o.berth) + "</span>" : "") +
            '<span class="chip-type">' + esc(typeLabel(o)) + "</span>" +
            (o.prev ? '<span class="badge-prev">전일 연속</span>' : "") +
            (o.priFirst ? '<span class="badge-pri">🔥 미근무자 우선</span>' : "") +
            (o.type === "roro" && roroParts(o).sig > 0 ? '<span class="badge-sig">초록 신호수</span>' : "") + "</div>" +
          '<div class="l2">' + esc([o.ship, cargoText(o)].filter(Boolean).join(" ") || "모선·화물 미입력") +
            " · " + esc(needText(o)) + "</div>" +
        "</div>" +
        '<div class="tools">' +
          '<button class="icon-btn' + (o.priFirst ? " pri" : "") + '" data-act="pri" title="미근무자 우선배치" aria-pressed="' + (o.priFirst ? "true" : "false") + '">🔥</button>' +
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
      if (ex.midLines && ex.midLines.length) {
        return ex.midLines.map((ln) => midLineHtml(ln, "＋")).join("");
      }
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

    if (kindOf(o) === "mid") {
      body = '<div class="units">' + (row.midLines || []).map((ln) => midLineHtml(ln, "")).join("") + "</div>";
    } else if (kindOf(o) === "gang" || kindOf(o) === "fork" || isCustom(o)) {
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
      let body2 = row.sig.length
        ? '<div class="gline"><span class="k">신호수</span><div class="v nums">' + row.sig.map((n) => {
            const green = (row.greenSet && row.greenSet[n]) ? true : false;
            return '<span class="num u' + (green ? " sig" : "") + '">' + n + "</span>";
          }).join("") + '<span class="chip-type">초록 ' + (row.sigGreen || 0) + "명</span></div></div>"
        : "";   // 신호수 0(라이싱·소상 기본)이면 줄을 비운다
      if (row.drvU.length || row.drvB.length) {
        body2 += '<div class="gline"><span class="k">이송</span><div class="v nums">' +
          (row.drvU.length ? '<span class="sep">우</span>' + numsHtml(row.drvU, "u") : "") +
          (row.drvB.length ? '<span class="sep">반</span>' + numsHtml(row.drvB, "b") : "") + "</div></div>";
      }
      if (row.lashU.length || row.lashB.length) {
        body2 += '<div class="gline"><span class="k">라이싱</span><div class="v nums">' +
          (row.lashU.length ? '<span class="sep">우</span>' + numsHtml(row.lashU, "u") : "") +
          (row.lashB.length ? '<span class="sep">반</span>' + numsHtml(row.lashB, "b") : "") + "</div></div>";
      }
      body = row.sig.length || row.drvU.length || row.drvB.length || row.lashU.length || row.lashB.length
        ? body2 : '<div class="gline"><span class="k">인원</span><div class="v nums"><span class="num dim">없음</span></div></div>';
      if ((row.exclU && row.exclU.length) || (row.exclB && row.exclB.length)) {
        body += '<div class="gline"><span class="k">차배열외자</span><div class="v nums">' +
          (row.exclU && row.exclU.length ? '<span class="sep">우</span>' + numsHtml(row.exclU, "u") : "") +
          (row.exclB && row.exclB.length ? '<span class="sep">반</span>' + numsHtml(row.exclB, "b") : "") +
          (row.exclCarry ? '<span class="chip-type">철야·익일 선번</span>' : '<span class="chip-type">라이싱에서</span>') +
          "</div></div>";
      }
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
      (o.stevedore ? '<span class="chip-type stev">' + esc(o.stevedore) + "</span>" : "") +
      '<span class="pier ' + p.cls + '">' + esc(p.label) + "</span>" +
      (o.berth ? '<span class="berth">' + esc(o.berth) + "</span>" : "") +
      '<span class="ship">' + esc([o.ship, cargoText(o)].filter(Boolean).join(" ") || p.full) + "</span>" +
      (o.prev ? '<span class="badge-prev">전일 연속</span>' : "") +
      (o.priFirst ? '<span class="badge-pri">🔥 미근무자 우선</span>' : "") +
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
        ? "신호수" + (row.sigU.length ? " 우 " + dot(row.sigU) : "") + (row.sigB.length ? " 반 " + dot(row.sigB) : "") +
          (row.drvU.length ? " / 이송 우 " + dot(row.drvU) : "") + (row.drvB.length ? " / 반 " + dot(row.drvB) : "")
        : kindOf(o) === "mid"
          ? (row.midLines || []).map((ln) => midLineText(ln)).join(" / ")
          : (row.mainU || row.u).length ? "우 " + dot(row.mainU || row.u) + (((row.mainB || row.b).length) ? " / 반 " + dot(row.mainB || row.b) : "")
            : (((row.mainB || row.b).length) ? "반 " + dot(row.mainB || row.b) : "");
      const exTxt = (row.extras || []).map((ex) => {
        if (ex.midLines && ex.midLines.length) {
          return ex.midLines.map((ln) => "＋" + midLineText(ln)).join(" / ");
        }
        const bits = [];
        if (ex.u.length) bits.push("우 " + dot(ex.u));
        if (ex.b.length) bits.push("반 " + dot(ex.b));
        return "＋" + ex.name + " " + (bits.join(" / ") || "-");
      }).join(" / ");
      const placedAll = placed + (exTxt ? " / " + exTxt : "");
      return "<tr><td>" + esc(o.time) + "</td><td>" + esc(o.stevedore || "") + "</td><td>" +
        esc(p.label + (o.berth ? " " + o.berth : "")) + "</td><td>" +
        esc([o.ship, cargoText(o)].filter(Boolean).join(" ")) + "</td><td>" +
        esc(kindOf(o) === "mid" ? midNoticeLabel(o) : typeLabel(o)) + (o.priFirst ? " · 미근무자 우선" : "") + "</td><td>" +
        esc(placedAll + (row.cutU || row.cutB ? " (축소)" : "") + (row.shortU || row.shortB ? " ⚠부족" : "")) +
        "</td></tr>";
    }).join("");
    const nx = noticeExcl(r);
    $("printArea").innerHTML =
      "<h2>연락소 " + (S.mode === "night" ? "철야" : "주간") + " 작업 오더 — " + esc(fmtKo(S.date)) + "</h2>" +
      '<div class="p-head">우: ' + (nx.lastU != null ? S.settings.startU + " ~ " + nx.lastU : "-") +
      " &nbsp;&nbsp;&nbsp; 반: " + (nx.lastB != null ? S.settings.startB + " ~ " + nx.lastB : "-") + "</div>" +
      '<h3>배치표</h3><table><colgroup><col style="width:8%"><col style="width:10%"><col style="width:13%"><col style="width:17%"><col style="width:12%"><col style="width:40%"></colgroup>' +
      "<thead><tr><th>시간</th><th>하역사</th><th>부두·선석</th><th>모선·화물</th><th>작업</th><th>배치 번호</th></tr></thead><tbody>" + rows + "</tbody></table>" +
      "<h3>공지문</h3><pre>" + esc(buildNotice()) + "</pre>" +
      '<h3>익일 우선권 대상 (미배치)</h3><div class="small">우: ' + (dot(r.unU) || "없음") + "<br>반: " + (dot(r.unB) || "없음") + "</div>";
  }

  function renderConfig() {
    const cfg = S.config || { roroSigU: [], roroSigB: [] };
    const box = $("roroCfg");
    if (!box) return;
    const chip = (k, n, del) => '<span class="pri-chip ' + k + '"><span class="nn">' + (k === "u" ? "우" : "반") + n + "</span>" +
      '<button type="button" data-' + (del || "cfgdel") + '="' + k + ":" + n + '" aria-label="빼기">✕</button></span>';
    const listU = (cfg.roroSigU || []).map((n) => chip("u", n)).join("");
    const listB = (cfg.roroSigB || []).map((n) => chip("b", n)).join("");
    box.innerHTML = '<div class="cfglabel">우(윈치) 신호수 <b>' + (cfg.roroSigU || []).length + "</b>명</div>" +
      '<div class="nums" id="roroCfgU">' + (listU || '<span class="note-mini" style="margin:0">없음</span>') + "</div>" +
      '<div class="cfglabel" style="margin-top:8px">반(반원) 신호수 <b>' + (cfg.roroSigB || []).length + "</b>명</div>" +
      '<div class="nums" id="roroCfgB">' + (listB || '<span class="note-mini" style="margin:0">없음</span>') + "</div>";
    const exBox = $("roroExCfg");
    if (exBox) {
      const eU = (cfg.roroExclU || []).map((n) => chip("u", n, "roroexdel")).join("");
      const eB = (cfg.roroExclB || []).map((n) => chip("b", n, "roroexdel")).join("");
      exBox.innerHTML = '<div class="cfglabel">차배열외자 우(원치) <b>' + (cfg.roroExclU || []).length + "</b>명</div>" +
        '<div class="nums" id="roroExCfgU">' + (eU || '<span class="note-mini" style="margin:0">없음</span>') + "</div>" +
        '<div class="cfglabel" style="margin-top:8px">차배열외자 반(반원) <b>' + (cfg.roroExclB || []).length + "</b>명</div>" +
        '<div class="nums" id="roroExCfgB">' + (eB || '<span class="note-mini" style="margin:0">없음</span>') + "</div>";
    }
    const chk = $("shrinkToggle");
    if (chk) chk.checked = !!S.settings.shrink;
  }

  function renderAll() {
    S.result = computeResult();
    renderStats();
    renderExcl();
    renderExclEditor();
    renderStevChips();
    renderPriChips();
    renderOrderList();
    renderResult();
    renderNotice();
    renderPrint();
    renderConfig();
  }

  // ── 저장 ──────────────────────────────────────────────────
  // 웹 버전은 '임시저장(이 브라우저) → ✅ 최종저장(구글 시트로 공유)' 두 단계다.
  //  여러 사람이 같은 오더판을 열어도 서로 덮어쓰지 않고, 최종저장을 누른 사람의 내용만 시트로 간다.
  const DRAFT = typeof HOST.savePlanDraft === "function";
  function hmNow() {
    const t = new Date();
    return String(t.getHours()).padStart(2, "0") + ":" + String(t.getMinutes()).padStart(2, "0");
  }
  function setSaveState(kind, text) {
    S.saveState = kind;
    const el = $("saveState");
    if (!el) return;
    el.textContent = text;
    el.className = "save-state" + (kind === "err" ? " err" : kind === "draft" ? " draft" : "");
  }
  function scheduleSave() {
    clearTimeout(S.saveTimer);
    setSaveState("saving", DRAFT ? "임시저장 중…" : "저장 중…");
    S.saveTimer = setTimeout(() => { S.saveTimer = null; if (DRAFT) saveDraft(false); else saveNow(); }, 700);
  }
  // 화면을 닫기 전·날짜/모드를 바꾸기 전 — 웹은 임시저장, 미니앱은 지금처럼 저장
  function persistLocal() { return DRAFT ? saveDraft(false) : saveNow(); }
  async function saveDraft(explicit) {
    if (!DRAFT) return saveNow(explicit);
    clearTimeout(S.saveTimer);
    S.saveTimer = null;
    try {
      const res = await HOST.savePlanDraft(S.date, S.mode, S.orders, S.settings, S.workerNote);
      if (res === false) throw new Error("draft");
      S.draftSavedAt = hmNow();
      setSaveState("draft", (explicit ? "💾 임시저장 " : "임시저장 ") + S.draftSavedAt + " · 이 브라우저");
      renderDraftBar();
      if (explicit) toast("💾 임시저장 " + S.draftSavedAt + " — 이 브라우저에만 남습니다 (✅ 최종저장 전)");
      return true;
    } catch (e) {
      setSaveState("err", "임시저장 안 됨 · 다시 시도");
      toast("임시저장하지 못했습니다 — 다시 눌러 주세요");
      return false;
    }
  }
  async function saveNow(explicit) {
    clearTimeout(S.saveTimer);
    S.saveTimer = null;
    try {
      const res = await HOST.savePlan(S.date, S.mode, S.orders, S.settings, S.workerNote);
      if (res === false) throw new Error("save");
      const hm = hmNow();
      S.draftSavedAt = "";
      S.hasConflict = false;
      setSaveState("ok", (DRAFT ? (explicit ? "✅ 최종저장 " : "최종저장 ") : (explicit ? "✔ 저장 완료 " : "저장됨 ")) + hm);
      if (explicit) toast(DRAFT ? ("✅ 최종저장 " + hm + " — 오더판을 함께 쓰는 모두에게 공유됩니다") : ("✔ 저장 완료 " + hm + " — 폰·웹에 저장했습니다"));
      renderDraftBar();
      return true;
    } catch (e) {
      setSaveState("err", "저장 안 됨 · 다시 시도");
      toast("저장하지 못했습니다 — 다시 눌러 주세요");
      return false;
    }
  }
  function renderDraftBar() {
    const box = $("draftInfo");
    if (!box) return;
    const bits = ["오더 " + S.orders.length + "건"];
    if (S.hasConflict) {
      box.innerHTML = '<span class="draft-warn">⚠ 다른 사람이 최종저장한 오더가 더 최근입니다 — 아래 <b>시트에서 불러오기</b>를 누르면 그 내용으로 바뀝니다.</span>';
      return;
    }
    if (S.draftSavedAt) bits.push("임시저장 " + S.draftSavedAt + " · 이 브라우저에만");
    else bits.push("아직 임시저장 전");
    box.innerHTML = '<span class="draft-ok">' + esc(bits.join(" · ")) + "</span>" +
      '<span class="draft-sub">✅ 최종저장을 눌러야 시트로 가서 함께 보입니다.</span>';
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
    const exUEl = $("exU"), exBEl = $("exB");
    if (exUEl) exUEl.value = dot(S.settings.extraExclU || []);
    if (exBEl) exBEl.value = dot(S.settings.extraExclB || []);
    renderExclEditor();
    const badge = $("dbBadge");
    if (S.att.ok) {
      badge.textContent = "출결 연동 · 열외 " + (S.att.excluded.length) + "명";
      badge.className = "top-badge ok";
    } else {
      badge.textContent = "출결 수동 입력";
      badge.className = "top-badge warn";
    }
    renderAll();
    if (payload.conflict) {
      S.hasConflict = true;
      toast("다른 사람이 최종저장한 오더가 더 최근입니다 — [시트에서 불러오기]로 받아 주세요");
    } else {
      S.hasConflict = false;
    }
    if (plan.draft) {
      S.draftSavedAt = plan.at ? (function () { const t = new Date(plan.at); return String(t.getHours()).padStart(2, "0") + ":" + String(t.getMinutes()).padStart(2, "0"); })() : "";
      setSaveState("draft", "임시저장 " + (S.draftSavedAt || "") + " · 이 브라우저");
    } else {
      // 최종저장본(또는 시트에서 불러온 것)으로 바뀌었으면 남아 있던 임시저장 시각을 지운다
      S.draftSavedAt = "";
      if (plan.updated_at && !plan.updated_atAlt) setSaveState("ok", (DRAFT ? "최종저장본 " : "저장본 ") + String(plan.updated_at).slice(11, 16));
      else setSaveState("idle", "");
    }
    renderDraftBar();
    return true;
  }

  function defaultSettings() {
    return { startU: 1, startB: 1, priorityU: [], priorityB: [], extraExclU: [], extraExclB: [], exclOverrides: [], shrink: false };
  }

  function normalizeOrder(o) {
    const t = String(o.type || "gang");
    const kind = kindOf({ type: t });
    const td = typeDef(t);
    const extras = (Array.isArray(o.extras) ? o.extras : []).slice(0, 6).map((x) => {
      const xt = String((x && x.type) || "");
      const xd = typeDef(xt);
      return {
        type: xt,
        typeName: (x && x.typeName) || "",
        qty: Number(x && x.qty) || 1,
        gangU: x && x.gangU != null ? Number(x.gangU) : 2,
        gangB: x && x.gangB != null ? Number(x.gangB) : 6,
        unitU: Number(x && x.unitU) || (xd && xd.u ? xd.u : 0),
        unitB: Number(x && x.unitB) || (xd && xd.b ? xd.b : 0),
        withGp: !x || x.withGp !== false,
        mu: Number(x && x.mu) || 0,
        mb: Number(x && x.mb) || 0,
        forkDetail: (x && x.forkDetail) || "",
        forkCombo: (x && x.forkCombo) || "1+1",
        bagItem: (x && x.bagItem) || "",
        midRows: (function () {
          const rows = (x && Array.isArray(x.midRows)) ? x.midRows.map(normalizeMidRow) : [];
          if (rows.length) return rows.slice(0, 8);
          return (kindOf({ type: xt }) === "mid") ? midRowsOf(x || {}).slice(0, 8) : [];
        })()
      };
    }).filter((x) => x.type && x.type !== "roro");
    const unitU = Number(o.unitU) || (td && td.u ? td.u : 0);
    const unitB = Number(o.unitB) || (td && td.b ? td.b : 0);
    const midRows = (function () {
      const rows = Array.isArray(o.midRows) ? o.midRows.map(normalizeMidRow) : [];
      if (rows.length) return rows.slice(0, 8);
      return (kind === "mid") ? midRowsOf(o).slice(0, 8) : [];
    })();
    const mid0 = midRows[0] || null;
    return {
      id: o.id || uid(),
      time: o.time || "08:00",
      pier: PIER[o.pier] ? o.pier : "custom",
      berth: o.berth || "",
      ship: o.ship || "",
      cargo: o.cargo || "",
      tonnage: String(o.tonnage == null ? "" : o.tonnage).slice(0, 20),
      stevedore: String(o.stevedore == null ? "" : o.stevedore).slice(0, 20),
      type: t,
      typeName: o.typeName || (td ? td.name : ""),
      qty: Number(o.qty) || (kind === "coal" ? 10 : kind === "roro" ? 12 : 1),
      withGp: o.withGp !== false,
      gangU: o.gangU == null ? 2 : Number(o.gangU),
      gangB: o.gangB == null ? 6 : Number(o.gangB),
      unitU: unitU,
      unitB: unitB,
      mu: Number(o.mu) || 0,
      mb: Number(o.mb) || 0,
      roroMode: (kind === "roro" && roroModeOf(o.roroMode)) ? o.roroMode : "",
      roroJobs: Math.max(1, Number(o.roroJobs) || 1),
      roroDrv: Math.max(0, Number(o.roroDrv) || 0),
      roroLash: o.roroLash == null ? null : Math.max(0, Number(o.roroLash) || 0),
      roroSig: o.roroSig == null ? -1 : Number(o.roroSig),
      roroSigU: o.roroSigU == null ? -1 : Number(o.roroSigU),
      roroSigB: o.roroSigB == null ? -1 : Number(o.roroSigB),
      roroU: o.roroU == null ? -1 : Number(o.roroU),
      roroB: o.roroB == null ? -1 : Number(o.roroB),
      forkDetail: mid0 ? mid0.detail : String(o.forkDetail == null ? "" : o.forkDetail).slice(0, 20),
      forkCombo: mid0 ? (mid0.fork + "+" + mid0.extra) : (function () { const c = parseCombo(o.forkCombo); return c.fork + "+" + c.extra; })(),
      bagItem: mid0 ? mid0.bagItem : String(o.bagItem == null ? "" : o.bagItem).slice(0, 20),
      midRows: midRows,
      prev: !!o.prev,
      priFirst: !!o.priFirst,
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
  // 차배 세 값을 세부 작업 기본값으로 채운다(세부 작업·조 수를 바꿀 때)
  function fillRoroDefaults() {
    const d = roroDefaults(F.roroMode, F.roroJobs);
    F.roroSigU = d.sigU; F.roroSigB = d.sigB; F.roroSig = d.sig;
    F.roroDrv = d.drv; F.roroLash = d.lash;
    F.qty = d.sig + d.drv + d.lash;
  }

  function resetForm(keepType) {
    S.editingId = null;
    F.id = null;
    F.berth = ""; F.ship = ""; F.cargo = ""; F.tonnage = ""; F.stevedore = ""; F.note = "";
    F.prev = false;
    F.priFirst = false;
    F.qty = 1; F.withGp = true; F.gangU = 2; F.gangB = 6;
    F.mu = 0; F.mb = 0; F.roroSig = 3; F.roroSigU = 1; F.roroSigB = 2; F.roroU = -1; F.roroB = -1;
    if (kindOf({ type: F.type }) === "roro") { F.roroJobs = 1; fillRoroDefaults(); }
    F.extras = [];
    F.midRows = (kindOf({ type: F.type }) === "mid") ? [midDefaultFor("본선중기")] : [];
    F.forkDetail = ""; F.forkCombo = "1+1"; F.bagItem = "";
    if (!keepType) selectType(F.type);
    $("fBerth").value = ""; $("fShip").value = ""; $("fCargo").value = ""; $("fNote").value = "";
    $("fTonnage").value = ""; $("fStevedore").value = "";
    $("fPrev").checked = false;
    $("fPriFirst").checked = false;
    renderStevChips();
    renderFormTitle();
    renderTypeFields();
    renderExtras();
    renderBerthChips();
  }

  function selectType(key) {
    const prevType = F.type;
    F.type = key;
    if (key === "__new") { renderTypeFields(); renderTypeChips(); return; }
    const kind = kindOf({ type: key });
    const d = typeDef(key);
    F.typeName = d ? d.name : F.typeName;
    if (kind === "gang") {
      if (!d || key === "gang") F.typeName = "갱 작업";
      if (!F.qty) F.qty = 1;
      if (F.gangU == null) F.gangU = 2;
      if (F.gangB == null) F.gangB = 6;
    } else if (kind === "mid") {
      F.typeName = "중기일용";
      F.qty = 1;
      if (!Array.isArray(F.midRows) || !F.midRows.length) F.midRows = [midDefaultFor("본선중기")];
    } else if (kind === "fork") {
      F.qty = F.qty || 1;
    } else if (kind === "coal") {
      F.typeName = "석탄 복포";
      if (!F.qty || F.qty < 2) F.qty = 10;
    } else if (kind === "roro") {
      F.typeName = "차배 RORO";
      if (prevType !== key) { F.roroJobs = 1; fillRoroDefaults(); }
      else if (!F.qty) fillRoroDefaults();
    } else if (kind === "manual") {
      F.typeName = "육상·일용";
    } else if (isCustom({ type: key })) {
      const t = (S.types || []).find((x) => "c:" + x.name === key);
      if (t) { F.typeName = t.name; F.unitU = t.u; F.unitB = t.b; F.qty = F.qty || 1; }
    } else {
      F.qty = 1;
      F.unitU = d && d.u ? d.u : 0;
      F.unitB = d && d.b ? d.b : 0;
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
    F.tonnage = o.tonnage || ""; F.stevedore = o.stevedore || "";
    F.type = o.type; F.typeName = o.typeName; F.qty = o.qty; F.withGp = o.withGp;
    F.gangU = o.gangU; F.gangB = o.gangB; F.unitU = o.unitU; F.unitB = o.unitB;
    F.mu = o.mu; F.mb = o.mb; F.roroU = o.roroU; F.roroB = o.roroB;
    F.roroMode = o.roroMode || ""; F.roroJobs = Math.max(1, Number(o.roroJobs) || 1);
    if (kindOf(o) === "roro") {
      const rp = roroParts(o);   // 예전 형식(qty·총 신호수 하나)도 우/반으로 펼쳐서 연다
      F.roroSigU = rp.sigU; F.roroSigB = rp.sigB; F.roroSig = rp.sig;
      F.roroDrv = rp.drv; F.roroLash = rp.lash;
      F.qty = rp.sig + rp.drv + rp.lash;
    } else {
      F.roroSigU = 1; F.roroSigB = 2; F.roroSig = 3; F.roroDrv = 9; F.roroLash = 0;
    }
    F.forkDetail = o.forkDetail || "";
    F.forkCombo = o.forkCombo || "1+1";
    F.bagItem = o.bagItem || "";
    F.midRows = (kindOf(o) === "mid") ? midRowsOf(o) : [];
    F.prev = o.prev; F.note = o.note;
    F.priFirst = !!o.priFirst;
    F.extras = (o.extras || []).map((x) => Object.assign({}, x));
    $("fTime").value = o.time;
    $("fPier").value = o.pier;
    $("fBerth").value = o.berth;
    $("fShip").value = o.ship;
    $("fCargo").value = o.cargo;
    $("fTonnage").value = o.tonnage || "";
    $("fStevedore").value = o.stevedore || "";
    $("fNote").value = o.note;
    $("fPrev").checked = !!o.prev;
    $("fPriFirst").checked = !!o.priFirst;
    renderStevChips();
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
    const t = currentTimeValue();
    const tEl = $("fTime");
    if (tEl) { tEl.value = t; tEl.classList.remove("bad"); }
    const midRows = (kindOf({ type: F.type }) === "mid") ? (F.midRows || []).map(normalizeMidRow) : [];
    const mid0 = midRows[0] || null;
    const isRoroK = kindOf({ type: F.type }) === "roro";
    const rd = roroDefaults(F.roroMode, F.roroJobs);
    const rSigU = isRoroK ? numOr(F.roroSigU, rd.sigU) : 0;
    const rSigB = isRoroK ? numOr(F.roroSigB, rd.sigB) : 0;
    const rSig = rSigU + rSigB;
    const rDrv = isRoroK ? numOr(F.roroDrv, rd.drv) : 0;
    const rLash = isRoroK ? numOr(F.roroLash, rd.lash) : 0;
    const o = {
      id: S.editingId || uid(),
      time: t,
      pier: $("fPier").value,
      berth: $("fBerth").value.trim(),
      ship: $("fShip").value.trim(),
      cargo: $("fCargo").value.trim(),
      tonnage: $("fTonnage").value.trim(),
      stevedore: $("fStevedore").value.trim(),
      type: F.type === "__new" ? "gang" : F.type,
      typeName: F.typeName,
      qty: isRoroK ? (rSig + rDrv + rLash) : (Number(F.qty) || 0),
      withGp: !!F.withGp,
      gangU: Number(F.gangU) || 0,
      gangB: Number(F.gangB) || 0,
      unitU: Number(F.unitU) || 0,
      unitB: Number(F.unitB) || 0,
      mu: Number(F.mu) || 0,
      mb: Number(F.mb) || 0,
      roroSig: rSig,
      roroSigU: isRoroK ? rSigU : -1,
      roroSigB: isRoroK ? rSigB : -1,
      roroU: Number(F.roroU),
      roroB: Number(F.roroB),
      roroMode: isRoroK ? String(F.roroMode || "") : "",
      roroJobs: Math.max(1, Number(F.roroJobs) || 1),
      roroDrv: rDrv,
      roroLash: rLash,
      forkDetail: mid0 ? mid0.detail : String(F.forkDetail || "").trim(),
      forkCombo: mid0 ? (mid0.fork + "+" + mid0.extra) : comboText(F),
      bagItem: mid0 ? mid0.bagItem : String(F.bagItem || "").trim(),
      midRows: midRows,
      prev: !!$("fPrev").checked,
      priFirst: !!$("fPriFirst").checked,
      note: $("fNote").value.trim(),
      extras: (F.extras || []).map((x) => Object.assign({}, x))
    };
    if (isNaN(o.roroSig)) o.roroSig = 0;
    if (isNaN(o.roroU)) o.roroU = -1;
    if (isNaN(o.roroB)) o.roroB = -1;
    return o;
  }

  function submitOrder() {
    const o = collectForm();
    if (F.type === "__new") { toast("작업유형을 먼저 저장하거나 골라 주세요"); return; }
    const kind = kindOf(o);
    if (kind === "manual" && !o.mu && !o.mb) { toast("우/반 인원을 적어 주세요"); return; }
    if (kind === "unit" && !isCustom(o) && !o.unitU && !o.unitB) { toast("우/반 인원을 적어 주세요"); return; }
    if (kind === "coal" && !o.qty) { toast("복포 인원을 적어 주세요"); return; }
    if (kind === "mid" && !(o.midRows || []).some((r) => midCrewOfRow(r) > 0)) { toast("중기일용 줄에 윈치·반원 인원을 넣어 주세요"); return; }
    if (kind === "gang" && !o.qty) o.qty = 1;
    if (kind === "roro" && !o.qty) { toast("차배 인원을 넣어 주세요 — 신호수·이송기사·라이싱 중 하나 이상"); return; }
    if (kind !== "gang" && kind !== "coal" && kind !== "roro") o.qty = kind === "unit" && !isCustom(o) ? 1 : (o.qty || 1);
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
        await persistLocal();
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
        if (key === "roroJobs") {
          F.roroJobs = v;
          fillRoroDefaults();
          renderTypeFields();
          return;
        }
        F[key] = v;
        renderTypeFields();
        return;
      }
      const sv = ev.target.closest("[data-stev]");
      if (sv) {
        F.stevedore = F.stevedore === sv.dataset.stev ? "" : sv.dataset.stev;
        const inp = $("fStevedore");
        if (inp) inp.value = F.stevedore;
        renderStevChips();
        return;
      }
      if (ev.target.closest("#btnSaveStev")) {
        const v = String($("fStevedore").value || "").trim();
        if (!v) { toast("저장할 하역사 이름을 적어 주세요"); return; }
        const list = (S.config.stevedores || []).slice();
        if (list.indexOf(v) < 0) list.push(v);
        S.config.stevedores = list;
        F.stevedore = v;
        HOST.saveConfig(S.config).then((c) => { if (c) S.config = c; renderStevChips(); })
          .catch(() => toast("하역사 저장에 실패했습니다"));
        renderStevChips();
        toast("하역사 '" + v + "'을 저장했습니다");
        return;
      }
      // ── 중기일용 줄 ──
      const mc = ev.target.closest("[data-midchip]");
      if (mc) {
        const p = mc.dataset.midchip.split("|");
        midSetDetail(p[0], Number(p[1]), p[2]);
        return;
      }
      const ma = ev.target.closest("[data-midadd]");
      if (ma) {
        const p = ma.dataset.midadd.split("|");
        const rows = midArr(p[0]);
        if (rows) { rows.push(midDefaultFor(p[1] === "__custom" ? "" : p[1])); midRender(p[0]); }
        return;
      }
      const mdl = ev.target.closest("[data-middel]");
      if (mdl) {
        const p = mdl.dataset.middel.split("|");
        const rows = midArr(p[0]);
        if (rows) { rows.splice(Number(p[1]), 1); midRender(p[0]); }
        return;
      }
      const mcb = ev.target.closest("[data-midcombo]");
      if (mcb) {
        const p = mcb.dataset.midcombo.split("|");
        midSetCombo(p[0], Number(p[1]), p[2]);
        return;
      }
      const mst = ev.target.closest("[data-midstep]");
      if (mst) {
        const p = mst.dataset.midstep.split("|");
        midStep(p[0], Number(p[1]), p[2], Number(p[3]));
        return;
      }
      const er = ev.target.closest("[data-exreason]");
      if (er) { S.exReason = er.dataset.exreason; renderExclEditor(); return; }
      const ek = ev.target.closest("[data-exkind]");
      if (ek) { S.exKind = ek.dataset.exkind === "u" ? "u" : "b"; renderExclEditor(); return; }
      const en = ev.target.closest("[data-exnum]");
      if (en) { exToggle(S.exKind, Number(en.dataset.exnum)); return; }
      const exd = ev.target.closest("[data-exdel]");
      if (exd) {
        const pp = exd.dataset.exdel.split(":");
        exRemove(pp[0], Number(pp[1]));
        renderAll(); scheduleSave();
        toast("열외에서 뺐습니다 — 출근으로 처리됩니다");
        return;
      }
      const eov = ev.target.closest("[data-exovr]");
      if (eov) {
        const pp = eov.dataset.exovr.split(":");
        exRestore(pp[0], Number(pp[1]));
        return;
      }
      if (ev.target.closest("#btnExclQuick")) {
        const nums = parseNums($("exclQuick").value, S.exKind === "u" ? U_MAX : B_MAX);
        if (!nums.length) { toast("번호를 적어 주세요"); return; }
        nums.forEach((n) => exSet(S.exKind, n, S.exReason));
        $("exclQuick").value = "";
        renderAll(); scheduleSave();
        toast(nums.length + "명을 '" + S.exReason + "' 열외로 지정했습니다");
        return;
      }
      if (ev.target.closest("#btnExclReset")) {
        if (!(S.settings.exclOverrides || []).length) { toast("직접 지정한 열외가 없습니다"); return; }
        S.settings.exclOverrides = [];
        renderAll(); scheduleSave();
        toast("직접 지정을 모두 지웠습니다");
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
      const rexd = ev.target.closest("[data-roroexdel]");
      if (rexd) {
        const [k, ns] = rexd.dataset.roroexdel.split(":");
        const n = Number(ns);
        const key = k === "u" ? "roroExclU" : "roroExclB";
        S.config[key] = (S.config[key] || []).filter((x) => x !== n);
        HOST.saveConfig(S.config).then((c) => { if (c) S.config = c; renderConfig(); renderPicker(k === "u" ? "exu" : "exb"); renderAll(); });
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
      const rm = ev.target.closest("[data-roromode]");
      if (rm) {
        const key = rm.dataset.roromode;
        F.roroMode = key === "" ? "" : key;
        F.roroJobs = 1;
        F.roroDrv = 0;
        fillRoroDefaults();
        renderTypeFields();
        return;
      }
      const rj = ev.target.closest("[data-rorojobs]");
      if (rj) {
        const n = Math.max(1, Number(rj.dataset.rorojobs) || 1);
        F.roroJobs = n;
        fillRoroDefaults();
        renderTypeFields();
        return;
      }
      const rq = ev.target.closest("[data-roroqty]");
      if (rq) {
        const n = Number(rq.dataset.roroqty) || 2;
        F.roroLash = n;
        F.qty = numOr(F.roroSig, 0) + numOr(F.roroDrv, 0) + n;
        renderTypeFields();
        return;
      }
      const pk = ev.target.closest("[data-picker]");
      if (pk) {
        const kind = pk.dataset.picker;
        const boxId = kind === "u" ? "pickerU" : kind === "b" ? "pickerB"
          : kind === "cfgu" ? "pickerCfgU" : kind === "cfgb" ? "pickerCfgB"
            : kind === "exu" ? "pickerExU" : "pickerExB";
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
        if (kind === "cfgu" || kind === "cfgb" || kind === "exu" || kind === "exb") {
          const key = kind === "cfgu" ? "roroSigU" : kind === "cfgb" ? "roroSigB" : kind === "exu" ? "roroExclU" : "roroExclB";
          const arr = (S.config[key] || []).slice();
          const i = arr.indexOf(n);
          if (i >= 0) arr.splice(i, 1); else arr.push(n);
          S.config[key] = arr;
          HOST.saveConfig(S.config).then((c) => { if (c) S.config = c; renderPicker(kind); renderConfig(); renderAll(); })
            .catch(() => toast("명단을 저장하지 못했습니다"));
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
        else if (act === "pri") {
          const o = S.orders.find((x) => x.id === id);
          if (!o) return;
          o.priFirst = !o.priFirst;
          if (S.editingId === id) F.priFirst = o.priFirst === true;
          renderAll(); scheduleSave();
          toast(o.priFirst ? "🔥 미근무자 우선배치로 지정했습니다 — 이 오더부터 전일 미근무자를 넣습니다" : "미근무자 우선배치를 해제했습니다");
        }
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
          const TK = { forkDetail: 1, forkCombo: 1, bagItem: 1 };
          if (TK[k]) x[k] = String(el.value || "").slice(0, 30);
          else if (el.type === "checkbox") x[k] = el.checked;
          else x[k] = clamp(Number(el.value) || 0, 0, 99);
          const n = document.getElementById("exnote-" + parts[0]);
          if (n) n.textContent = extraNote(x);
          const row = el.closest(".xrow");
          const nm = row ? row.querySelector(".xname") : null;
          if (nm) nm.textContent = "＋ " + extraName(x);
        }
        return;
      }
      if (el.dataset && el.dataset.midf) {
        const p = el.dataset.midf.split("|");
        const rows = midArr(p[0]);
        const r = rows && rows[Number(p[1])];
        if (!r) return;
        const k = p[2];
        if (k === "fork") { r.fork = clamp(Number(el.value) || 0, 0, 9); r.b = midDefaultB(r.fork, r.extra); }
        else if (k === "extra") { r.extra = clamp(Number(el.value) || 0, 0, 30); r.b = midDefaultB(r.fork, r.extra); }
        else if (k === "u") r.u = clamp(Number(el.value) || 0, 0, 12);
        else if (k === "b") r.b = clamp(Number(el.value) || 0, 0, 60);
        else r[k] = String(el.value || "").slice(0, 20);
        refreshMidNotes(p[0]);
        return;
      }
      if (el.dataset && el.dataset.fkey) {
        const k = el.dataset.fkey;
        const v = el.value === "" ? 0 : Number(el.value);
        F[k] = isNaN(v) ? 0 : v;
        const note = document.querySelector("#typeFields .note-mini");
        if (note) {
          const t = F.type;
          const kd = kindOf({ type: t });
          if (kd === "gang") note.textContent = typeNameOf(t, F.typeName) + " " + F.qty + "갱 = 우 " + (F.qty * F.gangU) + " · 반 " + (F.qty * F.gangB) + "명 (갱당 우" + F.gangU + "·반" + F.gangB + ")";
          else if (isCustom({ type: t })) note.textContent = F.qty + "수 = 우 " + (F.qty * F.unitU) + " · 반 " + (F.qty * F.unitB) + "명";
          else if (kd === "unit") note.textContent = typeNameOf(t, F.typeName) + " = 우 " + (Number(F.unitU) || 0) + " · 반 " + (Number(F.unitB) || 0) + "명";
          else if (kd === "roro") { const rn = $("roroNote"); if (rn) rn.textContent = roroNoteText(); }
        }
        return;
      }
      if (el.id === "fTime") {
        const t = parseTimeTyped(el.value);
        if (t) F.time = t;
        renderTimeChips();
        return;
      }
      if (el.id === "fStevedore") { F.stevedore = String(el.value || "").slice(0, 20); renderStevChips(); return; }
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
      else if (el.id === "fPriFirst") { F.priFirst = el.checked; }
      else if (el.id === "fPier") {
        F.pier = el.value;
        F.berth = "";
        $("fBerth").value = "";
        renderBerthChips();
      }
      else if (el.id === "fTime") {
        const t = parseTimeTyped(el.value);
        if (t) { F.time = t; el.value = t; }
        else if (String(el.value || "").trim()) { el.value = F.time; toast("시간은 00:00 ~ 23:59 로 넣어 주세요"); }
        else { el.value = F.time; }
        renderTimeChips();
      }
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
        normalizeOrder({ time: "08:00", pier: "yyp", berth: "1선석", ship: "한진부산", cargo: "PTA", tonnage: "1500", stevedore: "세화", type: "discharge", qty: 1, prev: true }),
        normalizeOrder({ time: "08:00", pier: "main", berth: "3P", ship: "", cargo: "야적", type: "mid",
          midRows: [{ detail: "야적중기", fork: 1, extra: 2 }, { detail: "본선중기", fork: 2, extra: 0 }],
          forkDetail: "야적중기", forkCombo: "1+2" }),
        normalizeOrder({ time: "13:00", pier: "roro", ship: "글로리스", cargo: "자동차", type: "roro", roroMode: "load", roroJobs: 1, qty: 15 })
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

    $("saveState").addEventListener("click", () => { if (S.saveState === "err") (DRAFT ? saveDraft(true) : saveNow(true)); });
    ["btnSave", "btnSave2", "btnSave3", "btnFinal3"].forEach((id) => {
      const b = $(id);
      if (b) b.addEventListener("click", () => saveNow(true));
    });
    ["btnDraft", "btnDraft2", "btnDraft3"].forEach((id) => {
      const b = $(id);
      if (b) b.addEventListener("click", () => saveDraft(true));
    });
    const dpull = $("btnDraftPull");
    if (dpull) dpull.addEventListener("click", () => loadDate(S.date, S.mode, true));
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
    // 웹 버전만 '임시저장 → 최종저장' 두 단계를 쓴다(미니앱은 지금처럼 저장 하나).
    const draftBtn = $("btnDraft"), draftBtn2 = $("btnDraft2"), draftCard = $("draftCard");
    if (DRAFT) {
      if (draftBtn) draftBtn.hidden = false;
      if (draftBtn2) draftBtn2.hidden = false;
      if (draftCard) draftCard.hidden = false;
      const b1 = $("btnSave"); if (b1) { b1.textContent = "✅ 최종저장"; b1.classList.add("final"); }
      const b2 = $("btnSave2"); if (b2) b2.textContent = "✅ 최종저장하고 확인";
      const b3 = $("btnSave3"); if (b3) b3.textContent = "✅ 최종저장";
    }
    bindEvents();
    renderTypeChips();
    selectType("discharge");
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
      <button type="button" class="btn sm savebtn ghostw" id="btnDraft" hidden>💾 임시저장</button>
      <button type="button" class="btn sm savebtn" id="btnSave">💾 저장</button>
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
      <div class="card" id="draftCard" hidden>
        <div class="card-title">임시오더 <span class="hint">이 브라우저에만 저장 · 최종저장 전</span></div>
        <div class="draftline" id="draftInfo"></div>
        <div class="row" style="margin-top:8px">
          <button type="button" class="btn sm grow" id="btnDraft3">💾 임시저장</button>
          <button type="button" class="btn sm primary grow" id="btnFinal3">✅ 최종저장</button>
        </div>
        <div class="row" style="margin-top:6px">
          <button type="button" class="btn sm ghost grow" id="btnDraftPull">🔄 시트에서 불러오기</button>
        </div>
        <div class="note-mini">여러 사람이 같은 오더판을 열어도 서로 덮어쓰지 않도록, 고치는 동안은 <b>이 브라우저</b>에만 임시저장됩니다. <b>✅ 최종저장</b>을 누른 내용만 구글 시트로 가서 함께 보입니다.</div>
      </div>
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
          <div class="note-mini">산재·공상·질병·결근(비유급)은 배치 번호에서 완전히 빠집니다. 휴가·교육 등 유급 열외도 배치에서는 빠집니다. 번호 옆 ✕를 누르면 바로 뺍니다.</div>

          <details class="excl-edit" id="exclEdit" open>
            <summary>열외 번호 직접 지정·수정 <span class="hint2" id="exclEditCount"></span></summary>
            <div class="note-mini" style="margin-top:6px">사유를 고르고 번호를 누르면 열외로 들어갑니다. 내일 날짜처럼 출근부에 없는 날도 여기서 지정하세요.</div>
            <div class="seg reasons" id="exclReasons"></div>
            <div class="seg" id="exclKindToggle" style="margin-top:7px"></div>
            <div class="exgrid" id="exclGrid"></div>
            <div class="row" style="margin-top:7px">
              <input type="text" id="exclQuick" class="grow" placeholder="빠른 입력 예: 7,19,34" inputmode="numeric" />
              <button type="button" class="btn sm" id="btnExclQuick">추가</button>
            </div>
            <div id="exclOverrideList" style="margin-top:7px"></div>
            <div class="row" style="margin-top:8px">
              <button type="button" class="btn sm ghost" id="btnExclReset">직접 지정 모두 지우기</button>
            </div>
          </details>
        </div>

        <div class="row" style="margin-top:10px">
          <button type="button" class="btn grow" id="btnDraft2" hidden>💾 임시저장</button>
          <button type="button" class="btn primary grow" id="btnSave2">💾 저장하고 확인</button>
        </div>
        <div class="note-mini" id="saveHint">저장하면 폰(미니앱)과 웹이 같은 내용을 씁니다. 상단 <b>✔ 저장 완료</b> 표시로 확인하세요.</div>
      </div>

      <div class="card">
        <div class="card-title" id="formTitle">오더 추가</div>

        <div class="field">
          <label class="lbl" for="fTime">시작시간 <span class="hint2">24시간 기준 · 숫자만 쳐도 됩니다</span></label>
          <div class="seg timechips" id="timeChips">
            <button type="button" data-time="06:00">06:00</button>
            <button type="button" data-time="07:00">07:00</button>
            <button type="button" data-time="08:00">08:00</button>
            <button type="button" data-time="09:00">09:00</button>
            <button type="button" data-time="10:00">10:00</button>
            <button type="button" data-time="13:00">13:00</button>
            <button type="button" data-time="15:00">15:00</button>
            <button type="button" data-time="17:00">17:00</button>
            <button type="button" data-time="18:00">18:00</button>
            <button type="button" data-time="19:00">19:00</button>
            <button type="button" data-time="21:00">21:00</button>
          </div>
          <div class="timerow">
            <input type="text" id="fTime" class="timebox" value="08:00" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="예: 1830" aria-label="시작시간 직접 입력 (24시간)" />
            <span class="timepreview" id="timePreview">오전 8:00</span>
          </div>
          <div class="note-mini" id="timeHint"><b>1830</b>처럼 숫자만 쳐도 <b>18:30</b>으로 맞춰집니다. <b>630</b> → 06:30 · <b>9</b> → 09:00 · <b>06:30</b> 그대로 입력도 됩니다.</div>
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
          <label class="lbl" for="fShip">모선명</label>
          <input type="text" id="fShip" placeholder="예: 한진부산" />
        </div>

        <div class="field">
          <div class="grid2">
            <div>
              <label class="lbl" for="fCargo">화물명</label>
              <input type="text" id="fCargo" placeholder="예: PTA" />
            </div>
            <div>
              <label class="lbl" for="fTonnage">톤수</label>
              <input type="text" id="fTonnage" placeholder="예: 1,500" inputmode="numeric" />
            </div>
          </div>
        </div>

        <div class="field">
          <label class="lbl" for="fStevedore">하역사 <span class="hint2">칩을 누르거나 직접 입력해 저장</span></label>
          <div class="pri-input">
            <input type="text" id="fStevedore" placeholder="예: 세화" maxlength="20" />
            <button type="button" class="btn sm" id="btnSaveStev">＋ 저장</button>
          </div>
          <div class="seg" id="stevChips" style="margin-top:6px"></div>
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
          <label class="lbl" style="display:flex;align-items:center;gap:8px;font-weight:800;color:var(--text)">
            <input type="checkbox" id="fPriFirst" style="width:18px;height:18px;accent-color:#B4232F">
            🔥 미근무자 우선배치 (힘든 작업)
          </label>
          <div class="note-mini">전일 미근무자(설정 탭 순위) 번호를 <b>이 오더에 먼저</b> 넣습니다. 여러 오더를 지정하면 시간·거리 순으로 차례로 채우고, 남는 인원은 다음 오더로 이어집니다. 지정한 오더가 없으면 지금처럼 첫 오더부터 배정합니다.</div>
        </div>

        <div class="field">
          <label class="lbl" for="fNote">비고 (선택)</label>
          <input type="text" id="fNote" placeholder="특이사항" />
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
            <li>전일 미근무자는 <b>정한 순위(1순위·2순위…)</b> 차례로 먼저 배치하고, 그 뒤 오늘 시작번호부터 순환합니다. 🔥 <b>미근무자 우선배치</b>로 지정한 오더가 있으면 그 오더들이 먼저 그 순위 인원을 받습니다(여러 개면 시간·거리순, 남는 인원은 다음 오더로 이어짐).</li>
            <li><b>산재·공상·질병·결근</b>(임금 빠지는 열외)은 배치 번호에서 완전히 빠집니다. 휴가·교육 등 유급 열외도 배치에서는 빠집니다.</li>
            <li>갱은 <b>갱마다 윈치(우)·반원(반) 수를 따로</b> 정합니다. 기본 갱당 우2·반6(아래 5명).</li>
            <li><b>윈치(우)는 갱 작업에 먼저</b> 배치됩니다 — 같은 시간대면 차배(RORO)는 갱·지 작업 다음에 채웁니다.</li>
            <li>6부두 차배는 <b>초록색 신호수</b>가 먼저 서고, 남은 인원이 이송기사가 됩니다(투입 원치·반원 수 조정 가능). <b>신호수는 오더 순위에서 마지막으로 배치된 번호의 다음 번호부터</b> 차례로 서고(예: 우 8번까지 배치됨 → 우 9번 뒤 번호 신호수), 신호수도 <b>우(원치)·반(반원)을 따로</b> 정합니다.</li>
            <li><b>차배열외자</b>(설정 탭)는 <b>선적·양하에는 서지 않고 라이싱에만</b> 섭니다. 그날 차배 작업이 마지막 순위면 이 사람들은 철야·익일 선번으로 넘깁니다.</li>
            <li><b>중기일용</b>은 <b>지게차 1대당 반원 2명</b>이 기본입니다(기본 반원 = 지게차 대수×2 + 추가일용). 본선중기(1대~6대)·야적중기(1+1~4+4)·펄프·BAG 등 세부를 <b>줄마다 따로 ＋</b>해 한 오더에 여러 줄을 담고, 줄별로 번호를 배정합니다. 줄마다 <b>윈치(우)·반원(반)을 직접</b> 고를 수 있어 다른 작업처럼 윈치를 넣을 수 있습니다.</li>
            <li><b>오늘 열외</b>는 출근부와 상관없이 번호를 직접 지정·수정·해제할 수 있습니다(내일 근무자도 가능).</li>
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
          <button class="btn sm" id="btnSave3">💾 저장</button>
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

      <div class="card">
        <div class="card-title">차배열외자 <span class="hint">선적·양하 제외 · 라이싱 가능</span></div>
        <div id="roroExCfg"></div>
        <div class="note-mini" style="margin-top:8px">차배열외자는 <b>차배 선적·양하에는 서지 않고</b>, <b>차배 라이싱·소상·장비 라이싱에만</b> 섭니다. 그날 차배 RORO 작업이 마지막 순위면 이 사람들은 배치에서 빠져 <b>그날 철야나 다음날 선번</b>에서 작업합니다(공지문에 철야·익일 선번 대상으로 적힙니다).</div>
        <div class="row" style="margin-top:8px">
          <button type="button" class="btn sm" data-picker="exu">우 번호판</button>
          <button type="button" class="btn sm" data-picker="exb">반 번호판</button>
        </div>
        <div class="picker" id="pickerExU"><div class="pgrid" data-grid="exu"></div></div>
        <div class="picker" id="pickerExB"><div class="pgrid" data-grid="exb"></div></div>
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
  .seg.timechips{gap:4px}
  .seg.timechips button{font-size:12px;padding:7px 9px;min-width:52px}
  .seg.roromodes{gap:5px;margin-top:6px}
  .seg.roromodes button{font-size:12px;padding:7px 9px}
  .seg.roromodes .md-crew{font-size:10.5px;font-weight:700;opacity:.68;margin-left:1px}
  .seg.jobchips{margin-top:6px}
  .seg.jobchips button{min-width:64px}
  .seg.evenchips{margin-top:6px}
  .seg.evenchips button{min-width:48px}
  .timerow{display:flex;align-items:center;gap:8px;margin-top:7px}
  .timebox{flex:0 1 132px;text-align:center;font-size:17px;font-weight:800;letter-spacing:.6px}
  .timebox.bad{border-color:var(--red);color:var(--red)}
  .timepreview{font-size:12.5px;font-weight:700;color:var(--muted)}
  .timepreview.bad{color:var(--red)}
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
  .icon-btn.pri{color:#fff;background:var(--red);border-color:var(--red)}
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
  .badge-pri{font-size:10px;font-weight:800;color:#fff;background:var(--red);padding:2px 7px;border-radius:999px;white-space:nowrap}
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
  .save-state.draft{color:var(--amber)}
  .draftline{display:flex;flex-direction:column;gap:3px;font-size:12px;font-weight:700}
  .draft-ok{color:var(--ok)}
  .draft-warn{color:var(--amber);line-height:1.5}
  .draft-sub{font-size:11px;font-weight:600;color:var(--muted)}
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
  .unit.mid .un{min-width:0;max-width:46%;white-space:normal;line-height:1.35}
  .midrows{display:flex;flex-direction:column;gap:6px}
  .mrow{border:1px dashed var(--border);border-radius:10px;padding:8px 9px;background:var(--surface-2);min-width:0}
  .mh{display:flex;align-items:center;gap:6px;min-width:0}
  .mh .mn{font-size:10px;font-weight:800;color:var(--muted);flex:0 0 auto}
  .mh .mt{flex:1;min-width:0;font-size:12.5px;font-weight:800;color:var(--blue);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .mh .xdel{margin-left:auto}
  .midchips{margin-top:6px}
  .midchips button{font-size:11px;padding:5px 8px}
  .msteps{display:flex;flex-direction:column;gap:6px;margin-top:6px}
  .msteps .stp-l{flex:0 0 58px}
  .mcombos{margin-top:6px}
  .mcombos button{font-size:11px;padding:4px 9px;font-weight:800}
  .mnote{font-size:10.5px;font-weight:700;color:var(--muted);margin-top:5px;line-height:1.55}
  .mnote.total{font-size:11px;color:var(--text);margin-top:7px}
  .midadd{margin-top:7px}
  .midadd button{font-size:11px;padding:5px 9px;border-style:dashed;color:var(--blue);background:transparent}
  .notefield{margin-bottom:10px}
  #workerNote{min-height:74px;resize:vertical;line-height:1.5;font-size:13px}
  .savebtn{white-space:nowrap;font-size:12px;padding:6px 11px;border-radius:9px;background:#fff;color:#1E3A5F;border-color:rgba(255,255,255,.55)}
  .savebtn.final{background:#0F7A4D;border-color:#0F7A4D;color:#fff}
  .savebtn.ghostw{background:rgba(255,255,255,.18);color:#fff;border-color:rgba(255,255,255,.5)}
  .excl-edit{margin-top:9px;border-top:1px dashed var(--line);padding-top:8px}
  .excl-edit summary{font-size:11.5px;font-weight:800;color:var(--muted);cursor:pointer}
  .seg.reasons{margin-top:6px}
  .seg.reasons button{font-size:11px;padding:5px 8px}
  .exgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(32px,1fr));gap:3px;margin-top:7px;max-height:208px;overflow:auto;padding:2px}
  .exgrid .exnum{font-family:inherit;font-size:11.5px;font-weight:800;padding:6px 0;border-radius:7px;
    border:1px solid var(--border);background:var(--card);color:var(--text);cursor:pointer}
  .exgrid .exnum.on{background:var(--red-bg);border-color:var(--red);color:var(--red)}
  .exgrid .exnum.on.paid{background:var(--amber-bg);border-color:var(--amber);color:var(--amber)}
  .exgrid .exnum.on.other{background:var(--surface-2);border-color:var(--muted);color:var(--text)}
  .exdel{border:none;background:transparent;color:inherit;font-size:9px;font-weight:800;margin-left:3px;
    padding:0 1px;cursor:pointer;opacity:.72;font-family:inherit;line-height:1}
  .ovr-row{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-top:4px}
  .ovr-k{font-size:10.5px;font-weight:800;color:var(--muted);min-width:44px}
  .pri-chip.ovr .st{font-style:normal;font-size:10px;font-weight:700;color:var(--muted)}
  .pri-chip.ovr.cleared{background:var(--green-bg);border-color:var(--green)}
  .pri-chip.ovr.cleared .st{color:var(--green)}
  .chip-type.stev{color:var(--yyp);background:var(--yyp-bg);border-color:var(--yyp-bg);font-weight:800}
  .oitem .l2 .stev{font-weight:800;color:var(--yyp)}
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
    save: function () { return saveNow(); },
    // 화면을 거치지 않는 검사용 — 오더·출결·설정을 넣고 배치·공지문을 바로 돌려준다
    apply: function (list) { S.orders = (list || []).map(normalizeOrder); S.result = computeResult(); return S.result; },
    setAtt: function (a) { S.att = a || S.att; S.result = computeResult(); return S.result; },
    setConfig: function (c) { S.config = Object.assign({}, S.config, c || {}); S.result = computeResult(); return S.result; },
    notice: function () { S.result = computeResult(); return buildNotice(); },
    parts: function () { return roroParts; }
  };
})();
