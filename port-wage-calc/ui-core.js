/* ══════════════════════════════════════════════════════════════════
   임금·명세서 화면 — 미니앱과 웹버전이 함께 쓰는 코어
   (탭 1 하역사별 계산 · 탭 2 일별 임금계산 · 탭 3 입력내역·수정)
   ══════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var E = window.WE;

  /* ── 조합원 명부 (117명, 명부 순서 = 이 순서) ──────────────── */
  var ROSTER = [
    { ban: "1반", leader: "이현우", winch: [[1,"김구태"],[2,"남창모"],[3,"곽일권"],[4,"이성일"],[5,"강동원"]], driver: [[1,"박준영"],[2,"우용석"],[3,"유재관"],[4,"김영훈"],[5,"김다위"],[6,"안종영"],[7,"안재경"],[8,"김대엽"],[9,"양승호"],[10,"허성우"],[11,"황영호"],[12,"최성우"],[13,"김정훈"],[14,"이효형"],[15,"최상수"],[16,"석남우"],[17,"도건학"]], exec: [] },
    { ban: "2반", leader: "이상진", winch: [[6,"지상락"],[7,"김홍기"],[8,"임장평"],[9,"김필광"]], driver: [[18,"정찬훈"],[19,"정홍교"],[20,"김기만"],[21,"고윤동"],[22,"한희성"],[23,"최수빈"],[24,"김상만"],[25,"이상화"],[26,"김재도"],[27,"김한종"],[28,"한조웅"],[29,"김종학"],[30,"이태형"],[31,"이석우"],[32,"장재호"],[33,"이영춘"],[34,"편승화"]], exec: [] },
    { ban: "3반", leader: "이영식", winch: [[10,"이대근"],[11,"이상곤"],[12,"김한수"],[13,"김동훈"]], driver: [[35,"유원근"],[36,"이은기"],[37,"조진욱"],[38,"차성훈"],[39,"이충기"],[40,"박정식"],[41,"김성덕"],[42,"이주승"],[43,"이동경"],[44,"김정수"],[45,"하용근"],[46,"채수혁"],[47,"한형록"],[48,"신용주"],[49,"임채식"],[50,"김종협"],[51,"남영관"],[52,"정영진"]], exec: [["총무","서성영"]] },
    { ban: "4반", leader: "박종철", winch: [[14,"신석호"],[15,"김도완"],[16,"김봉춘"],[17,"한경칠"]], driver: [[53,"김성규"],[54,"권용환"],[55,"김진성"],[56,"양동민"],[57,"이상철"],[58,"차승훈"],[59,"오흥만"],[60,"정병길"],[61,"박진우"],[62,"서승완"],[63,"사공순"],[64,"최명환"],[65,"김성완"],[66,"김영일"],[67,"김락경"],[68,"김세종"],[69,"박기석"],[70,"이강용"],[71,"전진성"]], exec: [["소장","윤정민"]] },
    { ban: "5반", leader: "조병창", winch: [[18,"김지완"],[19,"이상호"],[20,"김경섭"],[21,"이영걸"]], driver: [[72,"강진형"],[73,"정용활"],[74,"송상흔"],[75,"박원기"],[76,"전순우"],[77,"최만호"],[78,"송현섭"],[79,"김현수"],[80,"김정환"],[81,"이지철"],[82,"김종문"],[83,"신상진"],[84,"이강민"],[85,"정유동"],[86,"우정석"],[87,"유대산"],[88,"이찬호"],[89,"이장걸"]], exec: [] }
  ];
  var MEMBERS = (function () {
    var out = [];
    ROSTER.forEach(function (b) {
      out.push({ id: b.ban + "-연락원", ban: b.ban, label: "연락원", name: b.leader });
      b.winch.forEach(function (w) { out.push({ id: "우-" + w[0], ban: b.ban, label: "우" + w[0], name: w[1] }); });
      b.driver.forEach(function (d) { out.push({ id: "반-" + d[0], ban: b.ban, label: "반" + d[0], name: d[1] }); });
      b.exec.forEach(function (e) { out.push({ id: "임원-" + e[0], ban: b.ban, label: e[0], name: e[1] }); });
    });
    out.forEach(function (m, i) { m.order = i; });
    return out;
  })();
  var MEM_INDEX = {};
  MEMBERS.forEach(function (m) { MEM_INDEX[m.id] = m; });

  var TABS = [
    { id: "calc", label: "1. 하역사별 계산" },
    { id: "day", label: "2. 일별 임금계산" },
    { id: "entries", label: "3. 입력내역·수정" },
    { id: "slip", label: "4. 월급명세서" },
    { id: "month", label: "5. 월별 임금" },
    { id: "retro", label: "6. 연말소급" },
    { id: "vessel", label: "7. 모선 보고서" },
    { id: "att", label: "8. 출근·공수" },
    { id: "price", label: "9. 단가표" }
  ];
  var REASONS = ["출근", "당직", "부당직", "외부당직", "해외휴가", "휴가", "근속휴가", "경조사", "퇴직여행", "교육", "산재", "공상", "질병", "결근", "징계"];
  var PAY_STATUS = ["출근", "당직", "부당직", "외부당직", "해외휴가", "휴가", "근속휴가", "경조사", "퇴직여행", "교육"];
  var ABSENT_STATUS = ["결근", "산재", "공상", "질병", "징계", "열외"];
  var KIND_ORDER = ["both", "ship", "shore", "ud", "uu", "in", "load", "pick", "pack"];
  var SURCH = [
    { k: "night", label: "야간 +50%", p: 50 }, { k: "deep", label: "심야 +60%", p: 60 },
    { k: "hol", label: "휴일 +50%", p: 50 }, { k: "rain", label: "우천 +50%", p: 50 },
    { k: "heatwave", label: "폭염 +50%", p: 50 }, { k: "heat", label: "혹서 +10%", p: 10 },
    { k: "cold", label: "혹한 +10%", p: 10 }, { k: "struct", label: "구조 +9%", p: 9 }
  ];

  /* ── 작은 도구 ────────────────────────────────────────────── */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  var esc = E.esc, won = E.won, qty = E.qty, num = E.num;
  function fmtWon(v) { return won(v) + "원"; }
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function getPath(o, p) {
    var a = p.split("."), cur = o;
    for (var i = 0; i < a.length; i++) { if (cur == null) return undefined; cur = cur[a[i]]; }
    return cur;
  }
  function setPath(o, p, v) {
    var a = p.split("."), cur = o;
    for (var i = 0; i < a.length - 1; i++) { if (cur[a[i]] == null || typeof cur[a[i]] !== "object") cur[a[i]] = {}; cur = cur[a[i]]; }
    cur[a[a.length - 1]] = v;
  }
  function toast(msg) {
    var t = $("#toast"); if (!t) return;
    t.textContent = msg; t.classList.add("on");
    clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove("on"); }, 1900);
  }
  function busy(on, msg) {
    var b = $("#syncBadge");
    if (b && msg) b.textContent = msg;
    if (b) b.classList.toggle("err", false);
  }

  /* ── 상태 ─────────────────────────────────────────────────── */
  var S = {
    adapter: null, mode: "app", date: today(), ym: today().slice(0, 7), tab: "calc",
    state: null, report: null, month: null,
    entries: [], ef: { stev: "", q: "" },
    form: null, editingId: null, dirty: false,
    sel: { ban: "3반", reason: "산재", gongsuReason: "출근", monthMember: "", bulkDay: {}, pickMember: "" },
    renderers: {}, settings: {}, birth: {}
  };

  function roster() {
    return MEMBERS.map(function (m) {
      return { id: m.id, ban: m.ban, label: m.label, name: m.name, order: m.order, birth: S.birth[m.id] || "" };
    });
  }
  function memberName(id) { return (MEM_INDEX[id] || {}).name || id; }
  function memberLabel(id) {
    var m = MEM_INDEX[id]; if (!m) return id;
    return m.ban + " " + m.label + " " + m.name;
  }

  /* ── 불러오기 ─────────────────────────────────────────────── */
  async function load(force) {
    if (!S.adapter) return;
    busy(true, "불러오는 중…");
    try {
      var st = await S.adapter.load(S.date, force);
      if (st) {
        S.state = st;
        if (st.work_date && !S.datePinned) S.date = st.work_date;
        S.entries = st.wage_items || st.entries || [];
        S.settings = st.settings || {};
        S.birth = S.settings.roster_birth || st.roster_birth || {};
        if (S.settings.default_wage) S.defaultWage = num(S.settings.default_wage);
      }
      S.ym = S.date.slice(0, 7);
      await loadReport(force);
      syncHead();
      renderTab();
      setSync(true, "서버 연결됨");
    } catch (err) {
      setSync(false, "불러오기 실패: " + (err && err.message ? err.message : ""));
    }
  }
  async function loadReport(force) {
    var from = S.ym + "-01", to = S.ym + "-31";
    var rep = await S.adapter.report(from, to, force);
    S.report = rep || { items: [], attendance: [], periods: [], gongsu: [], deductions: {}, stew_deductions: {}, stevedore_names: [] };
    S.report.stevedore_names = stevNames();
    S.month = E.monthReport({
      items: S.report.items, attendance: S.report.attendance, periods: S.report.periods,
      roster: roster(), birth: S.birth, deductions: S.report.deductions || {},
      stewDed: S.report.stew_deductions || {}
    }, S.ym);
  }
  function setSync(ok, msg) {
    var b = $("#syncBadge"); if (!b) return;
    b.textContent = msg || (ok ? "서버 연결됨" : "오프라인");
    b.classList.toggle("ok", !!ok);
    b.classList.toggle("err", !ok);
  }
  function syncHead() {
    var d = $("#workDate"); if (d) d.value = S.date;
    var m = $("#monthPick"); if (m) m.value = S.ym;
  }

  /* ── 탭 · KPI ─────────────────────────────────────────────── */
  function renderTabs() {
    var nav = $("#tabs");
    nav.innerHTML = TABS.map(function (t) {
      return '<button class="' + (S.tab === t.id ? "on" : "") + '" onclick="WUI.tab(\'' + t.id + '\')">' + t.label + "</button>";
    }).join("");
  }
  function setTab(id) {
    if (S.dirty) {
      askConfirm("저장하지 않은 입력이 있습니다. 이동할까요?", "이동").then(function (ok) { if (ok) doTab(id); });
      return;
    }
    doTab(id);
  }
  function doTab(id) {
    S.tab = id; S.dirty = false;
    $$(".tabpane").forEach(function (p) { p.classList.add("hide"); });
    var el = $("#tab-" + id); if (el) el.classList.remove("hide");
    renderTabs(); renderTab();
    try { window.scrollTo(0, 0); } catch (e) {}
  }
  /* 확인창 — 미니앱 화면에는 브라우저 확인 대화상자가 없어서 페이지 안에 만든다 */
  function askConfirm(message, okLabel) {
    return new Promise(function (resolve) {
      openModal('<div class="sheet"><h3>확인</h3><p class="note" style="white-space:pre-line;font-size:15px">' + esc(message) + '</p>' +
        '<div class="btnrow" style="justify-content:flex-end"><button class="btn pri" id="cfmOk">' + esc(okLabel || "확인") + '</button>' +
        '<button class="btn ghost" id="cfmNo">취소</button></div></div>');
      var ok = document.getElementById("cfmOk"), no = document.getElementById("cfmNo");
      function done(v) { closeModal(); resolve(v); }
      if (ok) ok.onclick = function () { done(true); };
      if (no) no.onclick = function () { done(false); };
      var ov = document.querySelector(".overlay");
      if (ov) ov.addEventListener("click", function (e) { if (e.target === ov) done(false); });
    });
  }
  function renderTab() {
    renderTabs(); renderKpis(); renderDataLists();
    var fn = S.renderers[S.tab];
    var host = $("#tab-" + S.tab);
    if (fn && host) host.innerHTML = fn();
    if (S.afterRender) { var f = S.afterRender; S.afterRender = null; f(); }
  }
  /* 자동완성 목록 — 하역사·품목·위치·모선·라이싱 업체 */
  function renderDataLists() {
    var host = $("#dlHost"); if (!host) return;
    function dl(id, arr) {
      return '<datalist id="' + id + '">' + arr.filter(Boolean).map(function (v) { return '<option value="' + esc(v) + '"></option>'; }).join("") + "</datalist>";
    }
    var places = ((S.settings.inbound_places || {}).inside || []).slice();
    var vessels = ((S.state && S.state.vessel_names) || []).slice();
    (((S.report && S.report.items) || [])).forEach(function (it) {
      if (it.location && places.indexOf(it.location) < 0) places.push(it.location);
      if (it.vessel && vessels.indexOf(it.vessel) < 0) vessels.push(it.vessel);
    });
    var itemNames = prices().map(function (p) { return p.name; });
    (((S.report && S.report.items) || [])).forEach(function (it) {
      if (it.item_name && itemNames.indexOf(it.item_name) < 0) itemNames.push(it.item_name);
    });
    host.innerHTML = dl("stevList", stevNames()) + dl("itemList", itemNames) +
      dl("placeList", places) + dl("vesselList", vessels) +
      dl("riceVendorList", (S.state && S.state.rice_vendors) || S.settings.rice_vendors || []);
  }
  function renderKpis() {
    var host = $("#kpis"); if (!host) return;
    var day = dayTotals();
    var tiles = [
      { lbl: "당일 본돈", val: fmtWon(day.amount), primary: true },
      { lbl: "1인 배분", val: day.per ? fmtWon(day.per) : "0원" },
      { lbl: "배분 인원", val: (day.pay_count || 0) + "명" },
      { lbl: "이번 달 누적", val: fmtWon(monthAmount()) }
    ];
    host.innerHTML = tiles.map(function (t) {
      return '<div class="stat' + (t.primary ? " primary" : "") + '"><div class="lbl">' + t.lbl + '</div><div class="val">' + t.val + "</div></div>";
    }).join("");
  }
  function itemsOf(date) {
    return (S.report && S.report.items || []).filter(function (it) { return it.work_date === (date || S.date); });
  }
  function monthItems() {
    return ((S.report && S.report.items) || []).filter(function (it) { return it.work_date.slice(0, 7) === S.ym; });
  }
  function dayTotals() {
    var list = itemsOf(S.date);
    var total = list.reduce(function (s, it) { return s + Math.round(num(it.amount)); }, 0);
    var pay = payMembersOf(S.date);
    var d = E.distribute(total, pay, { absent: (S.month && S.month.absent) || {}, birth: S.birth, order: orderMap() });
    return { amount: total, count: list.length, per: d.per, rest: d.rest, rem_member: d.member, rem_reason: d.reason, pay_count: pay.length };
  }
  function monthAmount() {
    return monthItems().reduce(function (s, it) { return s + Math.round(num(it.amount)); }, 0);
  }
  function orderMap() { var o = {}; MEMBERS.forEach(function (m) { o[m.id] = m.order; }); return o; }
  function statusMapFor(date) {
    var st = {};
    ((S.report && S.report.periods) || []).forEach(function (p) {
      if (p.start_date <= date && p.end_date >= date) st[p.member_id] = p.status;
    });
    ((S.report && S.report.attendance) || []).forEach(function (a) {
      if (a.work_date === date) st[a.member_id] = a.status;
    });
    return st;
  }
  function payMembersOf(date) {
    var st = statusMapFor(date);
    var out = MEMBERS.filter(function (m) { return PAY_STATUS.indexOf(st[m.id] || "출근") >= 0; }).map(function (m) { return m.id; });
    return out.length ? out : MEMBERS.map(function (m) { return m.id; });
  }
  function stevNames() {
    var out = [];
    function add(n) { n = String(n || "").trim(); if (n && out.indexOf(n) < 0) out.push(n); }
    ((S.report && S.report.stevedore_names) || []).forEach(add);
    ((S.state && S.state.stevedore_names) || []).forEach(add);
    (((S.report && S.report.items) || [])).forEach(function (it) { add(it.stevedore); });
    Object.keys((S.state && S.state.stevedores) || {}).forEach(add);
    if (S.settings && Array.isArray(S.settings.stevedore_list)) S.settings.stevedore_list.forEach(add);
    return out;
  }
  function prices() {
    return (S.state && (S.state.prices || (S.state.settings || {}).prices)) || S.settings.prices || [];
  }
  function priceOf(name) {
    var list = prices();
    for (var i = 0; i < list.length; i++) if (String(list[i].name) === String(name)) return list[i];
    return null;
  }
  function stevOverride(stev, itemName) {
    var ov = S.settings.stev_overrides || {};
    var a = ov[stev] || {};
    return a[itemName] || null;
  }
  /* 작업구분 → 단가칸 */
  function rateFor(price, kind) {
    if (!price) return 0;
    var e = price.etc || {};
    var v = function (x) { return x === null || x === undefined ? 0 : num(x); };
    if (kind === "both") return v(price.ship) + (v(price.shore) || v(price.ud) || v(price.uu));
    if (kind === "ship") return v(price.ship);
    if (kind === "shore") return v(price.shore) || v(price.ud) || v(price.uu);
    if (kind === "ud") return v(price.ud);
    if (kind === "uu") return v(price.uu);
    if (kind === "in") return v(price.inbound);
    if (kind === "load") return v(e.out) || v(price.load);
    if (kind === "pick") return v(e.pick);
    if (kind === "pack") return v(e.pack);
    return 0;
  }

  /* ══════════════════════════════════════════════════════════
     탭 1. 하역사별 계산 (명세 4장)
     ══════════════════════════════════════════════════════════ */
  function renderCalc() {
    var items = monthItems();
    var sheets = E.stevedoreSheets(items, stevNames());
    var grand = items.reduce(function (s, it) { return s + Math.round(num(it.amount)); }, 0);
    var sheetSum = sheets.reduce(function (s, x) { return s + x.monthTotal; }, 0);
    var out = [];
    out.push('<div class="card"><div class="card-title">🏗 하역사별 계산시트 <span class="sub">' + S.ym + '</span></div>');
    out.push('<div class="btnrow no-print"><button class="btn sm ghost" onclick="WUI.printCalc()">🖨 인쇄</button>' +
      '<button class="btn sm ghost" onclick="WUI.csvCalc()">⬇ CSV</button></div>');
    out.push('<div class="note">하역사를 추가하면 그 하역사의 계산시트가 자동으로 생깁니다. 카드마다 일별 금액 → 월별 합계 → 전체 합계 순서입니다. ' +
      '전체 합계는 모든 하역사 계산시트 합계와 같아야 합니다.</div>');
    out.push('<div class="subpanel"><b>전체 합계 ' + fmtWon(grand) + '</b> · 계산시트 합계 ' + fmtWon(sheetSum) +
      (grand === sheetSum ? ' <span class="badge ok">일치</span>' : ' <span class="badge warn">불일치</span>') + "</div>");
    out.push("</div>");

    if (!sheets.length) out.push('<div class="card"><div class="empty">이 달에 입력된 작업이 없습니다.</div></div>');
    sheets.forEach(function (s, idx) {
      var rows = s.dayList.map(function (d) {
        return "<tr><td>" + d.date + "</td><td class='n'>" + d.count + "</td><td class='n'>" + qty(d.tonnage) +
          "</td><td class='n'>" + won(d.amount) + "</td></tr>";
      }).join("");
      out.push('<div class="card"><div class="card-title">' + (idx + 1) + ". " + esc(s.name || "(하역사 없음)") +
        ' <span class="sub">' + s.count + "건</span></div>");
      out.push('<div class="tblwrap"><table><thead><tr><th>날짜</th><th class="n">건수</th><th class="n">물량(톤)</th><th class="n">일별 금액</th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="4" class="empty">내역 없음</td></tr>') + "</tbody>");
      out.push('<tfoot><tr class="total"><td>월별 합계</td><td class="n">' + s.count + '</td><td class="n">' + qty(s.tonnage) +
        '</td><td class="n">' + won(s.monthTotal) + "</td></tr>");
      out.push('<tr class="total"><td>전체 합계</td><td class="n"></td><td class="n"></td><td class="n">' + won(s.grandTotal) + "</td></tr></tfoot></table></div>");
      out.push("</div>");
    });
    return out.join("");
  }

  /* ══════════════════════════════════════════════════════════
     탭 2. 일별 임금계산
     ══════════════════════════════════════════════════════════ */
  function blankForm(mode) {
    return {
      id: null, uid: "", date: S.date, stevedore: "", location: "", vessel: "", vessel_class: "unknown",
      work_mode: mode || "bulk", work_kind: "both", item_code: "", item_name: "", memo: "",
      tonnage: "", unit_price: "", shore_on: false, shore_link: true, shore_ton: "", shore_rate: "",
      dust_on: false, dust_ton: "", hard_on: false, hard_ton: "",
      night_on: false, night_ton: "", deep_on: false, deep_ton: "", hol_on: false, hol_ton: "",
      rain_on: false, rain_ton: "", heatwave_on: false, heatwave_ton: "", heat_on: false, heat_ton: "",
      cold_on: false, cold_ton: "", struct_on: false, struct_ton: "",
      load_on: false, load_ton: "", load_rate: "", load_night: "", load_deep: "", load_hol: "",
      in_on: false, in_ton: "", in_rate: "", in_night: "", in_deep: "", in_hol: "", inbound_place: "",
      manual_amount: "", rate_manual: false,
      pipe: { bd_rate: "", pcs_rate: "", rows: [{ weight: 0, bd_ship: "", bd_shore: "", pcs_ship: "", pcs_shore: "", night_ship: "", night_shore: "", deep_ship: "", deep_shore: "" }] },
      daeju: { kind: "열연", ship_rate: "", direct_rate: "", weight_rate: "", holiday_pct: "", rain_ton: "" },
      midi: { rows: [{ role: "장비", name: "", qty: "", rate: "" }], rain_on: false },
      vehicle: { qty: "1", rate: "", roro_work: "", unit: "RT", surch: {} },
      grade: { kind: "rice", vendor: "", qty: "", rate: "", rank_pay: false },
      labor: { workers: "1", wage: String(S.defaultWage || 100560), day: "8", night: "", deep: "", hol: "" },
      extra_of: ""
    };
  }

  function renderDay() {
    if (!S.form) S.form = blankForm("bulk");
    var F = S.form;
    var out = [];
    out.push('<div class="card no-print"><div class="card-title">🎫 오늘 작업 입력 <span class="sub">' + S.date +
      (S.editingId ? " · 수정 중 #" + S.editingId : "") + "</span></div>");
    out.push('<div class="btnrow" style="margin:0 0 8px"><button class="btn sm acc" onclick="WUI.openBulkMonth()">📅 월별 일별 일괄 입력 (사료·석탄 상차)</button>' +
      (S.editingId ? '<button class="btn sm danger" onclick="WUI.cancelEdit()">수정 취소</button>' : "") + "</div>");
    out.push(renderModeSeg());
    out.push(renderFormHead());
    if (F.work_mode === "bulk") out.push(renderBulkForm());
    else if (F.work_mode === "pipe") out.push(renderPipeForm());
    else if (F.work_mode === "daeju") out.push(renderDaejuForm());
    else if (F.work_mode === "midi") out.push(renderMidiForm());
    else if (F.work_mode === "vehicle" || F.work_mode === "equip") out.push(renderVehicleForm());
    else if (F.work_mode === "grade") out.push(renderGradeForm());
    else if (F.work_mode === "labor") out.push(renderLaborForm());
    out.push('<label class="fld">메모 (선택)</label><input data-f="memo" value="' + esc(F.memo) + '" placeholder="예) 지1+1, 우천 작업">');
    out.push('<div class="preview" id="preview"></div>');
    out.push('<div class="btnrow"><button class="btn pri" onclick="WUI.saveForm()">' +
      (S.editingId ? "💾 수정 저장" : "이 작업 추가") + "</button>" +
      '<button class="btn ghost" onclick="WUI.resetForm()">비우기</button></div></div>');

    /* 당일 입력 목록 */
    var list = itemsOf(S.date);
    out.push('<div class="card"><div class="card-title">📋 ' + S.date + ' 입력 내역 <span class="sub">' + list.length + "건</span></div>");
    out.push(renderDayItems(list));
    out.push(renderDaySummary());
    out.push("</div>");
    out.push(renderVesselSums(list));
    S.afterRender = function () { bindInputs(); updatePreview(); };
    return out.join("");
  }

  function renderModeSeg() {
    var modes = [["bulk", "물량"], ["pipe", "파이프"], ["daeju", "대주코일"], ["vehicle", "차량·장비"], ["midi", "중기일용"], ["grade", "라이싱·직급분"], ["labor", "일용"]];
    return '<div class="chips">' + modes.map(function (m) {
      return '<button class="chip ' + (S.form.work_mode === m[0] ? "on" : "") + '" onclick="WUI.setMode(\'' + m[0] + '\')">' + m[1] + "</button>";
    }).join("") + "</div>";
  }

  function renderFormHead() {
    var F = S.form;
    var vc = [["discharge", "양하"], ["load", "선적"], ["unknown", "미분류"]];
    return '<div class="grid2">' +
      '<div><label class="fld">날짜</label><input type="date" data-f="date" value="' + esc(F.date) + '"></div>' +
      '<div><label class="fld">하역사</label><input data-f="stevedore" list="stevList" value="' + esc(F.stevedore) + '" placeholder="예) 통운"></div>' +
      '<div><label class="fld">작업위치</label><input data-f="location" list="placeList" value="' + esc(F.location) + '" placeholder="예) 2부두 / 22P"></div>' +
      '<div><label class="fld">모선명</label><input data-f="vessel" list="vesselList" value="' + esc(F.vessel) + '" placeholder="모선 작업이면 입력"></div>' +
      '</div><label class="fld">모선 분류 <span class="unit">기본값 미분류 — 분류한 것만 양하·선적으로 집계</span></label>' +
      '<div class="chips">' + vc.map(function (v) {
        return '<button class="chip ' + (F.vessel_class === v[0] ? "on" : "") + '" onclick="WUI.setClass(\'' + v[0] + '\')">' + v[1] + "</button>";
      }).join("") + "</div>" +
      (F.extra_of ? '<div class="note">이 줄은 추가작업입니다(본작업 ' + esc(F.extra_of) + "). 줄마다 하역사를 따로 집계합니다.</div>" : "");
  }

  function renderBulkForm() {
    var F = S.form;
    var o = [];
    o.push('<label class="fld">작업구분</label><div class="chips">' + KIND_ORDER.map(function (k) {
      return '<button class="chip ' + (F.work_kind === k ? "on" : "") + '" onclick="WUI.setKind(\'' + k + '\')">' + E.KIND_TXT[k] + "</button>";
    }).join("") + "</div>");
    o.push('<label class="fld">품목</label><input data-f="item_name" list="itemList" value="' + esc(F.item_name) +
      '" placeholder="예) 소금 · 새 품목은 직접 입력" onchange="WUI.itemChanged()">');
    if (F.price_note) o.push('<div class="note">' + esc(F.price_note) + "</div>");
    o.push('<div class="grid2"><div><label class="fld">작업 물량 (톤)</label><input class="num" inputmode="decimal" data-f="tonnage" value="' + esc(F.tonnage) + '"></div>' +
      '<div><label class="fld">단가 (원/톤) ' + (F.rate_manual ? '<span class="badge warn">직접 수정</span>' : "") + '</label><input class="num" inputmode="decimal" data-f="unit_price" value="' + esc(F.unit_price) + '"></div></div>');
    /* 선내·선측 */
    o.push('<label class="fld">선내·선측 <span class="unit">선측을 켜면 선내 톤수가 따라갑니다</span></label><div class="chips">' +
      '<button class="chip ' + (F.shore_on ? "on" : "") + '" onclick="WUI.toggle(\'shore_on\')">선측 함께 계산</button>' +
      (F.shore_on ? '<button class="chip ' + (F.shore_link ? "on" : "") + '" onclick="WUI.toggle(\'shore_link\')">' + (F.shore_link ? "톤수 연동 중" : "연동 해제됨 — 다시 연동") + "</button>" : "") + "</div>");
    if (F.shore_on) {
      o.push('<div class="grid2"><div><label class="fld">선측 톤수</label><input class="num" inputmode="decimal" ' +
        (F.shore_link ? 'readonly value="' + esc(num(F.tonnage)) + '"' : 'data-f="shore_ton" value="' + esc(F.shore_ton) + '"') + "></div>" +
        '<div><label class="fld">선측 단가 (원/톤)</label><input class="num" inputmode="decimal" data-f="shore_rate" value="' + esc(F.shore_rate) + '"></div></div>');
    }
    /* 분진·난작업 */
    o.push('<label class="fld">분진·난작업 <span class="unit">선내만 적용 (분진 20% · 난작업 30%)</span></label><div class="chips">' +
      '<button class="chip ' + (F.dust_on ? "on" : "") + '" onclick="WUI.toggle(\'dust_on\')">분진 +20%</button>' +
      '<button class="chip ' + (F.hard_on ? "on" : "") + '" onclick="WUI.toggle(\'hard_on\')">난작업 +30%</button></div>' +
      (F.dust_on || F.hard_on ? '<div class="grid2">' +
        (F.dust_on ? '<div><label class="fld">분진 적용 톤수</label><input class="num" inputmode="decimal" data-f="dust_ton" value="' + esc(F.dust_ton) + '"></div>' : "") +
        (F.hard_on ? '<div><label class="fld">난작업 적용 톤수</label><input class="num" inputmode="decimal" data-f="hard_ton" value="' + esc(F.hard_ton) + '"></div>' : "") + "</div>" : ""));
    /* 할증 */
    o.push('<label class="fld">할증 <span class="unit">켠 할증마다 그 할증이 붙는 톤수</span></label><div class="chips">' +
      SURCH.map(function (s) {
        return '<button class="chip ' + (F[s.k + "_on"] ? "on" : "") + '" onclick="WUI.toggle(\'' + s.k + '_on\')">' + s.label + "</button>";
      }).join("") + "</div>");
    var open = SURCH.filter(function (s) { return F[s.k + "_on"]; });
    if (open.length) {
      o.push('<div class="grid2">' + open.map(function (s) {
        return '<div><label class="fld">' + s.label + ' 적용 톤수</label><input class="num" inputmode="decimal" data-f="' + s.k + '_ton" value="' + esc(F[s.k + "_ton"]) + '"></div>';
      }).join("") + "</div>");
    }
    /* 상차 */
    o.push('<label class="fld">상차·입고 <span class="unit">출고 없음 · 상차와 입고만 있습니다</span></label><div class="chips">' +
      '<button class="chip ' + (F.load_on ? "on" : "") + '" onclick="WUI.toggle(\'load_on\')">상차</button>' +
      '<button class="chip ' + (F.in_on ? "on" : "") + '" onclick="WUI.toggle(\'in_on\')">입고</button></div>');
    if (F.load_on) {
      o.push('<div class="subpanel"><b>상차</b><div class="grid2">' +
        '<div><label class="fld">상차 톤수</label><input class="num" inputmode="decimal" data-f="load_ton" value="' + esc(F.load_ton) + '"></div>' +
        '<div><label class="fld">상차 단가 (원/톤)</label><input class="num" inputmode="decimal" data-f="load_rate" value="' + esc(F.load_rate) + '"></div>' +
        '<div><label class="fld">야간 톤수 +50%</label><input class="num" inputmode="decimal" data-f="load_night" value="' + esc(F.load_night) + '"></div>' +
        '<div><label class="fld">심야 톤수 +60%</label><input class="num" inputmode="decimal" data-f="load_deep" value="' + esc(F.load_deep) + '"></div>' +
        '<div><label class="fld">휴일 톤수 +50% <span class="unit">야간·심야와 겹쳐도 됨</span></label><input class="num" inputmode="decimal" data-f="load_hol" value="' + esc(F.load_hol) + '"></div>' +
        "</div></div>");
    }
    if (F.in_on) {
      var cls = E.inboundClass(F.inbound_place);
      o.push('<div class="subpanel"><b>입고</b> ' + (cls === "exclude" ? '<span class="badge warn">롯데·팜한농 — 합계 제외</span>' : cls === "outside" ? '<span class="badge warn">울산 외 — 0원</span>' : '<span class="badge ok">울산 내 — 포함</span>') +
        '<div class="grid2">' +
        '<div><label class="fld">입고 톤수</label><input class="num" inputmode="decimal" data-f="in_ton" value="' + esc(F.in_ton) + '"></div>' +
        '<div><label class="fld">입고 단가 (원/톤)</label><input class="num" inputmode="decimal" data-f="in_rate" value="' + esc(F.in_rate) + '"></div>' +
        '<div><label class="fld">야간 톤수 +50%</label><input class="num" inputmode="decimal" data-f="in_night" value="' + esc(F.in_night) + '"></div>' +
        '<div><label class="fld">심야 톤수 +60%</label><input class="num" inputmode="decimal" data-f="in_deep" value="' + esc(F.in_deep) + '"></div>' +
        '<div><label class="fld">휴일 톤수 +50%</label><input class="num" inputmode="decimal" data-f="in_hol" value="' + esc(F.in_hol) + '"></div>' +
        '<div><label class="fld">입고장</label><input data-f="inbound_place" list="placeList" value="' + esc(F.inbound_place) + '" placeholder="예) 울산 내 / 롯데 / 울산 외"></div>' +
        "</div></div>");
    }
    o.push('<label class="fld">금액 직접 입력 (선택) <span class="unit">정산표 금액을 그대로 쓸 때</span></label>' +
      '<input class="num" inputmode="decimal" data-f="manual_amount" value="' + esc(F.manual_amount) + '" placeholder="0">');
    return o.join("");
  }

  function renderPipeForm() {
    var F = S.form, P = F.pipe;
    var o = [];
    o.push('<div class="grid2"><div><label class="fld">BD 선내 단가 (원/BD)</label><input class="num" inputmode="decimal" data-f="pipe.bd_rate" value="' + esc(P.bd_rate) + '"></div>' +
      '<div><label class="fld">PCS 선내 단가 (원/PCS)</label><input class="num" inputmode="decimal" data-f="pipe.pcs_rate" value="' + esc(P.pcs_rate) + '"></div></div>');
    o.push('<div class="note">육상단가 = 입력한 선내단가의 90%. 중량할증·선적할증은 선내에만, 야간·심야는 선내·육상 모두.</div>');
    o.push('<label class="fld">무게별 행 <span class="unit">행마다 선내·육상, 야간·심야를 나눠 입력</span></label>');
    P.rows.forEach(function (r, i) {
      o.push('<div class="subpanel"><div class="card-title" style="margin:0 0 4px">' + (i + 1) + "행" +
        (P.rows.length > 1 ? ' <button class="btn sm danger" onclick="WUI.pipeRowDel(' + i + ')">삭제</button>' : "") + "</div>");
      o.push('<label class="fld">중량할증</label><div class="chips">' +
        [0, 20, 30, 50, 70, 100].map(function (w) {
          return '<button class="chip ' + (num(r.weight) === w ? "on" : "") + '" onclick="WUI.pipeWeight(' + i + "," + w + ')">' + (w ? w + "%" : "없음") + "</button>";
        }).join("") + "</div>");
      o.push('<div class="grid2">' +
        '<div><label class="fld">BD 선내 개수</label><input class="num" inputmode="decimal" data-f="pipe.rows.' + i + '.bd_ship" value="' + esc(r.bd_ship) + '"></div>' +
        '<div><label class="fld">BD 육상 개수</label><input class="num" inputmode="decimal" data-f="pipe.rows.' + i + '.bd_shore" value="' + esc(r.bd_shore) + '"></div>' +
        '<div><label class="fld">PCS 선내 개수</label><input class="num" inputmode="decimal" data-f="pipe.rows.' + i + '.pcs_ship" value="' + esc(r.pcs_ship) + '"></div>' +
        '<div><label class="fld">PCS 육상 개수</label><input class="num" inputmode="decimal" data-f="pipe.rows.' + i + '.pcs_shore" value="' + esc(r.pcs_shore) + '"></div>' +
        '<div><label class="fld">야간 선내 개수 +50%</label><input class="num" inputmode="decimal" data-f="pipe.rows.' + i + '.night_ship" value="' + esc(r.night_ship) + '"></div>' +
        '<div><label class="fld">야간 육상 개수 +50%</label><input class="num" inputmode="decimal" data-f="pipe.rows.' + i + '.night_shore" value="' + esc(r.night_shore) + '"></div>' +
        '<div><label class="fld">심야 선내 개수 +60%</label><input class="num" inputmode="decimal" data-f="pipe.rows.' + i + '.deep_ship" value="' + esc(r.deep_ship) + '"></div>' +
        '<div><label class="fld">심야 육상 개수 +60%</label><input class="num" inputmode="decimal" data-f="pipe.rows.' + i + '.deep_shore" value="' + esc(r.deep_shore) + '"></div>' +
        "</div></div>");
    });
    o.push('<div class="btnrow"><button class="btn sm ghost" onclick="WUI.pipeRowAdd()">＋ 행 추가</button></div>');
    o.push('<label class="fld">기상·주말 할증 <span class="unit">선내·육상 모두</span></label><div class="chips">' +
      [["rain", "우천 +50%"], ["heatwave", "폭염 +50%"], ["searing", "혹서 +10%"], ["cold", "혹한 +10%"], ["holiday", "주말·휴일 +50%"]].map(function (w) {
        return '<button class="chip ' + (num((P.weather || {})[w[0]]) ? "on" : "") + '" onclick="WUI.pipeWx(\'' + w[0] + '\')">' + w[1] + "</button>";
      }).join("") + "</div>");
    o.push('<div class="grid2"><div><label class="fld">선적할증 (%)</label><input class="num" inputmode="decimal" data-f="pipe.loading_pct" value="' + esc(P.loading_pct === undefined ? "" : P.loading_pct) + '" placeholder="8"></div>' +
      '<div><label class="fld">육상 비율 (%)</label><input class="num" inputmode="decimal" data-f="pipe.shore_ratio" value="' + esc(P.shore_ratio === undefined ? "" : P.shore_ratio) + '" placeholder="90"></div></div>');
    return o.join("");
  }

  function renderDaejuForm() {
    var F = S.form, D = F.daeju;
    var def = (S.settings.daeju_prices || {})[D.kind] || {};
    var o = [];
    o.push('<label class="fld">종류</label><div class="chips">' +
      ["열연", "냉연"].map(function (k) {
        return '<button class="chip ' + (D.kind === k ? "on" : "") + '" onclick="WUI.daejuKind(\'' + k + '\')">' + k + "</button>";
      }).join("") + "</div>");
    o.push('<label class="fld">작업 물량 (톤)</label><input class="num" inputmode="decimal" data-f="tonnage" value="' + esc(F.tonnage) + '">');
    o.push('<div class="grid3">' +
      '<div><label class="fld">선내 단가</label><input class="num" inputmode="decimal" data-f="daeju.ship_rate" value="' + esc(D.ship_rate !== "" ? D.ship_rate : (def.ship || "")) + '"></div>' +
      '<div><label class="fld">직상차 단가</label><input class="num" inputmode="decimal" data-f="daeju.direct_rate" value="' + esc(D.direct_rate !== "" ? D.direct_rate : (def.direct || "")) + '"></div>' +
      '<div><label class="fld">중량할증 단가</label><input class="num" inputmode="decimal" data-f="daeju.weight_rate" value="' + esc(D.weight_rate !== "" ? D.weight_rate : (def.weight || "")) + '"></div></div>');
    o.push('<div class="grid2"><div><label class="fld">공휴 적용 톤수</label><input class="num" inputmode="decimal" data-f="hol_ton" value="' + esc(F.hol_ton) + '"></div>' +
      '<div><label class="fld">공휴할증률 (%)</label><input class="num" inputmode="decimal" data-f="daeju.holiday_pct" value="' + esc(D.holiday_pct !== "" ? D.holiday_pct : ((S.settings.daeju_prices || {}).holiday_pct || "")) + '" placeholder="50"></div></div>');
    o.push('<div class="note">공휴할증은 <b>선내+직상차</b> 단가만 기준이고 중량할증은 빠집니다. 야간·심야는 합계단가(선내+직상차+중량할증) 기준입니다. 직상차가 기본금액에 들어 있어 상차 칩은 쓰지 않습니다.</div>');
    o.push('<label class="fld">야간·심야 적용 톤수</label><div class="grid2">' +
      '<div><label class="fld">야간 +50%</label><input class="num" inputmode="decimal" data-f="night_ton" value="' + esc(F.night_ton) + '"></div>' +
      '<div><label class="fld">심야 +60%</label><input class="num" inputmode="decimal" data-f="deep_ton" value="' + esc(F.deep_ton) + '"></div></div>');
    return o.join("");
  }

  function renderMidiForm() {
    var F = S.form, M = F.midi;
    var o = [];
    o.push('<div class="note">장비 인원 + 연락원(선택) + 추가 일용 인원. 미리보기에 인원 구성이 그대로 나옵니다.</div>');
    M.rows.forEach(function (r, i) {
      o.push('<div class="subpanel"><div class="card-title" style="margin:0">' + (i + 1) + "줄 " +
        (M.rows.length > 1 ? '<button class="btn sm danger" onclick="WUI.midiRowDel(' + i + ')">삭제</button>' : "") + "</div>");
      o.push('<label class="fld">구분</label><div class="chips">' +
        ["장비", "일용", "연락원"].map(function (k) {
          return '<button class="chip ' + (r.role === k ? "on" : "") + '" onclick="WUI.midiRole(' + i + ",'" + k + "')\">" + k + "</button>";
        }).join("") + "</div>");
      o.push('<div class="grid3">' +
        '<div><label class="fld">이름</label><input data-f="midi.rows.' + i + '.name" value="' + esc(r.name) + '" placeholder="예) 지게차"></div>' +
        '<div><label class="fld">수량</label><input class="num" inputmode="decimal" data-f="midi.rows.' + i + '.qty" value="' + esc(r.qty) + '"></div>' +
        '<div><label class="fld">단가</label><input class="num" inputmode="decimal" data-f="midi.rows.' + i + '.rate" value="' + esc(r.rate) + '"></div></div></div>');
    });
    o.push('<div class="btnrow"><button class="btn sm ghost" onclick="WUI.midiRowAdd()">＋ 줄 추가</button>' +
      '<button class="btn sm ghost" onclick="WUI.midiPreset()">선내일용 4항목 채우기</button></div>');
    o.push('<label class="fld">할증</label><div class="chips">' +
      '<button class="chip ' + (M.rain_on ? "on" : "") + '" onclick="WUI.toggle(\'midi.rain_on\')">우천 +50%</button></div>');
    return o.join("");
  }

  function renderVehicleForm() {
    var F = S.form, V = F.vehicle;
    var works = ["차량선적", "차량양하", "장비선적", "장비양하", "차량라이싱", "소상", "장비라이싱"];
    var o = [];
    o.push('<label class="fld">차배 RORO 작업</label><div class="chips">' + works.map(function (w) {
      return '<button class="chip ' + (V.roro_work === w ? "on" : "") + '" onclick="WUI.roro(\'' + w + '\')">' + w + "</button>";
    }).join("") + "</div>");
    o.push('<div class="grid2"><div><label class="fld">RT (대수)</label><input class="num" inputmode="decimal" data-f="vehicle.qty" value="' + esc(V.qty) + '"></div>' +
      '<div><label class="fld">단가 (원/RT)</label><input class="num" inputmode="decimal" data-f="vehicle.rate" value="' + esc(V.rate) + '"></div></div>');
    o.push('<label class="fld">할증 <span class="unit">기본금액에 각각 더함</span></label><div class="chips">' +
      [["night", "야간 +50%"], ["deep", "심야 +60%"], ["holiday", "휴일 +50%"], ["rain", "우천 +50%"], ["heatwave", "폭염 +50%"]].map(function (s) {
        return '<button class="chip ' + (num((V.surch || {})[s[0]]) ? "on" : "") + '" onclick="WUI.vehSurch(\'' + s[0] + '\')">' + s[1] + "</button>";
      }).join("") + "</div>");
    return o.join("");
  }

  function renderGradeForm() {
    var F = S.form, G = F.grade;
    var vendors = (S.state && S.state.rice_vendors) || S.settings.rice_vendors || ["삼양", "아람", "삼양산업", "태광"];
    var o = [];
    o.push('<label class="fld">업체</label><input data-f="grade.vendor" list="riceVendorList" value="' + esc(G.vendor) + '" placeholder="라이싱 업체">');
    o.push('<div class="grid2"><div><label class="fld">수량</label><input class="num" inputmode="decimal" data-f="grade.qty" value="' + esc(G.qty) + '"></div>' +
      '<div><label class="fld">단가</label><input class="num" inputmode="decimal" data-f="grade.rate" value="' + esc(G.rate) + '"></div></div>');
    o.push('<label class="fld">구분</label><div class="chips">' +
      '<button class="chip ' + (G.rank_pay ? "on orange" : "") + '" onclick="WUI.toggle(\'grade.rank_pay\')">직급분으로 지급하는 업체</button></div>');
    o.push('<div class="note">직급분 업체는 직급분만 따로 집계하고 일반 라이싱과 섞지 않습니다.</div>');
    return o.join("");
  }

  function renderLaborForm() {
    var F = S.form, L = F.labor;
    return '<div class="grid2"><div><label class="fld">인원 (명)</label><input class="num" inputmode="numeric" data-f="labor.workers" value="' + esc(L.workers) + '"></div>' +
      '<div><label class="fld">1일 일당 (원)</label><input class="num" inputmode="decimal" data-f="labor.wage" value="' + esc(L.wage) + '"></div></div>' +
      '<label class="fld">시간 <span class="unit">8시간 = 일당 100%</span></label><div class="grid2">' +
      '<div><label class="fld">주간</label><input class="num" inputmode="decimal" data-f="labor.day" value="' + esc(L.day) + '"></div>' +
      '<div><label class="fld">야간 ×1.5</label><input class="num" inputmode="decimal" data-f="labor.night" value="' + esc(L.night) + '"></div>' +
      '<div><label class="fld">심야 ×1.6</label><input class="num" inputmode="decimal" data-f="labor.deep" value="' + esc(L.deep) + '"></div>' +
      '<div><label class="fld">휴일 ×0.5</label><input class="num" inputmode="decimal" data-f="labor.hol" value="' + esc(L.hol) + '"></div></div>';
  }

  /* 폼 → 품목 */
  function itemFromForm() {
    var F = S.form;
    var meta = { vessel_class: F.vessel_class, extra_of: F.extra_of || "" };
    var it = {
      work_mode: F.work_mode, work_kind: F.work_kind, item_name: F.item_name, item_code: F.item_code,
      tonnage: num(F.tonnage), unit_price: num(F.unit_price),
      night_ton: 0, midnight_ton: 0, holiday_ton: 0, heat_ton: 0, workers: 0, daily_rate: 0,
      hours: {}, meta: meta, memo: F.memo
    };
    if (F.work_mode === "bulk") {
      meta.shore_on = !!F.shore_on; meta.shore_link = !!F.shore_link;
      meta.shore_ton = F.shore_on && !F.shore_link ? num(F.shore_ton) : 0;
      meta.shore_rate = num(F.shore_rate);
      meta.dust_ton = F.dust_on ? num(F.dust_ton) : 0;
      meta.hard_ton = F.hard_on ? num(F.hard_ton) : 0;
      it.night_ton = F.night_on ? num(F.night_ton) : 0;
      it.midnight_ton = F.deep_on ? num(F.deep_ton) : 0;
      it.holiday_ton = F.hol_on ? num(F.hol_ton) : 0;
      meta.rain_ton = F.rain_on ? num(F.rain_ton) : 0;
      meta.heatwave_ton = F.heatwave_on ? num(F.heatwave_ton) : 0;
      it.heat_ton = F.heat_on ? num(F.heat_ton) : 0;
      meta.cold_ton = F.cold_on ? num(F.cold_ton) : 0;
      meta.struct_ton = F.struct_on ? num(F.struct_ton) : 0;
      meta.load_on = !!F.load_on;
      meta.load_ton = num(F.load_ton); meta.load_rate = num(F.load_rate);
      meta.load_night = num(F.load_night); meta.load_deep = num(F.load_deep); meta.load_hol = num(F.load_hol);
      meta.in_on = !!F.in_on;
      meta.in_ton = num(F.in_ton); meta.in_rate = num(F.in_rate);
      meta.in_night = num(F.in_night); meta.in_deep = num(F.in_deep); meta.in_hol = num(F.in_hol);
      meta.inbound_place = F.inbound_place;
      meta.manual_amount = num(F.manual_amount);
    } else if (F.work_mode === "pipe") {
      var P = F.pipe;
      meta.bd_ship_rate = num(P.bd_rate); meta.pcs_ship_rate = num(P.pcs_rate);
      meta.loading_pct = num(P.loading_pct); meta.shore_ratio = num(P.shore_ratio);
      meta.rows = (P.rows || []).map(function (r) {
        return { weight: num(r.weight), bd_ship: num(r.bd_ship), bd_shore: num(r.bd_shore), pcs_ship: num(r.pcs_ship), pcs_shore: num(r.pcs_shore),
          night_ship: num(r.night_ship), night_shore: num(r.night_shore), deep_ship: num(r.deep_ship), deep_shore: num(r.deep_shore) };
      });
      meta.weather = P.weather || {};
      meta.weight_pct = num((P.rows[0] || {}).weight);
      it.item_name = F.item_name || "파이프 작업";
    } else if (F.work_mode === "daeju") {
      var D = F.daeju;
      meta.daeju_kind = D.kind;
      meta.ship_rate = num(D.ship_rate); meta.direct_rate = num(D.direct_rate); meta.weight_rate = num(D.weight_rate);
      meta.holiday_pct = D.holiday_pct === "" ? undefined : num(D.holiday_pct);
      it.holiday_ton = num(F.hol_ton);
      it.night_ton = F.night_on ? num(F.night_ton) : num(F.night_ton);
      it.midnight_ton = num(F.deep_ton);
      it.item_name = F.item_name || ("대주코일 " + D.kind);
    } else if (F.work_mode === "midi") {
      var M = F.midi;
      meta.rows = (M.rows || []).map(function (r) { return { role: r.role, name: r.name, qty: num(r.qty), rate: num(r.rate) }; });
      meta.rain_on = !!M.rain_on;
      it.item_name = F.item_name || "중기일용";
    } else if (F.work_mode === "vehicle" || F.work_mode === "equip") {
      meta.qty = num(F.vehicle.qty); meta.rate = num(F.vehicle.rate);
      meta.roro_work = F.vehicle.roro_work; meta.unit = "RT";
      meta.surch = F.vehicle.surch || {};
      it.item_name = F.item_name || F.vehicle.roro_work || "차량·장비";
    } else if (F.work_mode === "grade") {
      meta.grade_kind = "rice"; meta.vendor = F.grade.vendor;
      meta.qty = num(F.grade.qty); meta.rate = num(F.grade.rate); meta.rank_pay = !!F.grade.rank_pay;
      it.item_name = F.item_name || ("라이싱 " + (F.grade.vendor || ""));
    } else if (F.work_mode === "labor") {
      it.workers = num(F.labor.workers); it.daily_rate = num(F.labor.wage);
      it.hours = { day: num(F.labor.day), night: num(F.labor.night), deep: num(F.labor.deep), hol: num(F.labor.hol) };
      it.item_name = F.item_name || "일용";
    }
    return it;
  }

  function updatePreview() {
    var host = $("#preview"); if (!host) return;
    var it = itemFromForm();
    var r = E.calcItem(it);
    var rows = r.parts.map(function (p) {
      return '<div class="row' + (p.exclude ? " exc" : "") + '"><span>' + esc(p.label) + (p.exclude ? ' <span class="badge warn">제외</span>' : "") +
        '</span><b>' + won(p.amount) + "</b></div>";
    }).join("") || '<div class="row"><span>계산 내역 없음</span><b>0</b></div>';
    var cls = r.excluded > 0 ? "neg" : "ok";
    host.innerHTML = rows +
      '<div class="row sum"><span>합계 (포함액)</span><span class="v">' + fmtWon(r.included) + "</span></div>" +
      (r.excluded > 0 ? '<div class="row sum neg"><span>제외액</span><span class="v">' + fmtWon(r.excluded) + "</span></div>" : "") +
      (r.errors.length ? '<div class="err">' + r.errors.map(esc).join("<br>") + "</div>" : "") +
      (r.warnings.length ? '<div class="warn">' + r.warnings.map(esc).join("<br>") + "</div>" : "");
  }

  function bindInputs() {
    var host = $("#tab-day");
    if (!host) return;
    $$("[data-f]", host).forEach(function (el) {
      if (el._b) return;
      el._b = true;
      el.addEventListener("input", function () {
        setPath(S.form, el.dataset.f, el.value);
        if (el.dataset.f === "load_rate") S.form.load_rate_manual = true;
        if (el.dataset.f === "in_rate") S.form.in_rate_manual = true;
        if (el.dataset.f === "unit_price") S.form.rate_manual = true;
        S.dirty = true; updatePreview();
      });
      el.addEventListener("change", function () { setPath(S.form, el.dataset.f, el.value); updatePreview(); });
    });
  }

  async function saveForm() {
    var it = itemFromForm();
    var r = E.calcItem(it);
    if (r.errors.length) { toast(r.errors[0]); return; }
    if (r.warnings.length) {
      var okw = await askConfirm(r.warnings.join("\n") + "\n\n이대로 저장할까요?", "저장");
      if (!okw) return;
    }
    if (!it.item_name) { toast("품목을 입력해 주세요."); return; }
    it.date = S.form.date || S.date;
    it.stevedore = S.form.stevedore;
    it.location = S.form.location;
    it.vessel = S.form.vessel;
    it.amount = r.included;
    if (S.form.manual_amount && num(S.form.manual_amount) > 0) it.amount = num(S.form.manual_amount);
    var payload = { date: it.date, item: it, pay_members: payMembersOf(it.date) };
    try {
      var res = S.editingId ? await S.adapter.saveItem(payload, S.editingId) : await S.adapter.saveItem(payload, null);
      if (res && res.ok === false) { toast(res.message || "저장하지 못했습니다."); return; }
      toast(S.editingId ? "수정했습니다." : "추가했습니다. " + won(it.amount) + "원");
      var keep = { stevedore: S.form.stevedore, vessel: S.form.vessel, date: it.date };
      S.form = blankForm(S.form.work_mode);
      Object.keys(keep).forEach(function (k) { S.form[k] = keep[k]; });
      S.editingId = null; S.dirty = false;
      await load(false);
    } catch (err) { toast("저장 실패: " + (err && err.message ? err.message : "")); }
  }

  function renderDayItems(list) {
    if (!list.length) return '<div class="empty">아직 입력한 작업이 없습니다.</div>';
    var rows = list.map(function (it) {
      var cls = it.meta && it.meta.vessel_class;
      var badge = cls === "discharge" ? '<span class="badge dis">양하</span>' : cls === "load" ? '<span class="badge load">선적</span>' : '<span class="badge unk">미분류</span>';
      var extra = it.meta && it.meta.extra_of ? '<span class="badge warn">추가</span>' : "";
      return "<tr><td>" + esc(it.stevedore || "-") + "</td><td>" + esc(it.item_name) + extra + "</td>" +
        "<td>" + (it.vessel ? esc(it.vessel) + " " + badge : badge) + "</td>" +
        "<td class='n'>" + won(it.amount) + "</td>" +
        '<td class="no-print"><button class="btn sm ghost" onclick="WUI.editItem(&quot;' + esc(it.id) + '&quot;)">수정</button> ' +
        '<button class="btn sm ghost" onclick="WUI.addExtra(&quot;' + esc(it.id) + '&quot;)" title="같은 모선·같은 날짜에 추가작업 줄">＋추가줄</button> ' +
        '<button class="btn sm danger" onclick="WUI.delItem(&quot;' + esc(it.id) + '&quot;)">삭제</button></td></tr>';
    }).join("");
    return '<div class="tblwrap"><table><thead><tr><th>하역사</th><th>품목</th><th>모선</th><th class="n">금액</th><th class="no-print"></th></tr></thead><tbody>' +
      rows + "</tbody></table></div>";
  }

  function renderDaySummary() {
    var t = dayTotals();
    return '<div class="subpanel"><div class="preview" style="margin:0">' +
      '<div class="row"><span>당일 총액</span><b>' + fmtWon(t.amount) + "</b></div>" +
      '<div class="row"><span>배분 인원</span><b>' + t.pay_count + "명</b></div>" +
      '<div class="row"><span>1인 배분 (원 단위 절사)</span><b>' + fmtWon(t.per) + "</b></div>" +
      (t.rest > 0 ? '<div class="row"><span>나머지 ' + won(t.rest) + "원 → " + esc(memberName(t.rem_member)) + " (" + esc(t.rem_reason) + ")</span><b>" + fmtWon(t.rest) + "</b></div>" : "") +
      "</div></div>";
  }

  function renderVesselSums(list) {
    var groups = {};
    list.forEach(function (it) {
      var v = String(it.vessel || "").trim();
      if (!v) return;
      if (!groups[v]) groups[v] = { v: v, amount: 0, ton: 0, count: 0 };
      groups[v].amount += Math.round(num(it.amount));
      groups[v].ton += num(it.tonnage);
      groups[v].count += 1;
    });
    var keys = Object.keys(groups);
    if (!keys.length) return "";
    return '<div class="card"><div class="card-title">🚢 모선별 합산 <span class="sub">' + S.date + "</span></div>" +
      '<div class="tblwrap"><table><thead><tr><th>모선</th><th class="n">건수</th><th class="n">물량(톤)</th><th class="n">금액</th></tr></thead><tbody>' +
      keys.map(function (k) {
        var g = groups[k];
        return "<tr><td>" + esc(g.v) + "</td><td class='n'>" + g.count + "</td><td class='n'>" + qty(g.ton) + "</td><td class='n'>" + won(g.amount) + "</td></tr>";
      }).join("") + "</tbody></table></div></div>";
  }

  function editItem(id) {
    var it = ((S.report && S.report.items) || []).filter(function (x) { return String(x.id) === String(id); })[0];
    if (!it) return;
    S.form = formFromItem(it);
    S.editingId = id;
    setTab("day");
    S.afterRender = function () { bindInputs(); updatePreview(); };
    renderTab();
  }
  function formFromItem(it) {
    var F = blankForm(it.work_mode);
    var m = it.meta || {};
    F.id = it.id; F.uid = it.uid; F.date = it.work_date; F.stevedore = it.stevedore || "";
    F.location = it.location || ""; F.vessel = it.vessel || "";
    F.vessel_class = m.vessel_class || "unknown";
    F.item_name = it.item_name || ""; F.item_code = it.item_code || ""; F.memo = it.memo || "";
    F.work_kind = it.work_kind || "both";
    F.tonnage = it.tonnage || ""; F.unit_price = it.unit_price || "";
    F.rate_manual = true;
    F.extra_of = m.extra_of || "";
    if (it.work_mode === "bulk") {
      F.shore_on = !!m.shore_on; F.shore_link = m.shore_link !== false;
      F.shore_ton = m.shore_ton || ""; F.shore_rate = m.shore_rate || "";
      F.dust_on = num(m.dust_ton) > 0; F.dust_ton = m.dust_ton || "";
      F.hard_on = num(m.hard_ton) > 0; F.hard_ton = m.hard_ton || "";
      F.night_on = num(it.night_ton) > 0; F.night_ton = it.night_ton || "";
      F.deep_on = num(it.midnight_ton) > 0; F.deep_ton = it.midnight_ton || "";
      F.hol_on = num(it.holiday_ton) > 0; F.hol_ton = it.holiday_ton || "";
      F.rain_on = num(m.rain_ton) > 0; F.rain_ton = m.rain_ton || "";
      F.heatwave_on = num(m.heatwave_ton) > 0 || !!m.heatwave; F.heatwave_ton = m.heatwave_ton || "";
      F.heat_on = num(it.heat_ton) > 0; F.heat_ton = it.heat_ton || "";
      F.cold_on = num(m.cold_ton) > 0 || !!m.cold; F.cold_ton = m.cold_ton || "";
      F.struct_on = num(m.struct_ton) > 0 || !!m.struct; F.struct_ton = m.struct_ton || "";
      F.load_on = !!m.load_on; F.load_ton = m.load_ton || ""; F.load_rate = m.load_rate || "";
      F.load_night = m.load_night || ""; F.load_deep = m.load_deep || ""; F.load_hol = m.load_hol || "";
      F.in_on = !!m.in_on; F.in_ton = m.in_ton || ""; F.in_rate = m.in_rate || "";
      F.in_night = m.in_night || ""; F.in_deep = m.in_deep || ""; F.in_hol = m.in_hol || "";
      F.inbound_place = m.inbound_place || "";
      F.manual_amount = m.manual_amount || "";
    } else if (it.work_mode === "pipe") {
      F.pipe.bd_rate = m.bd_ship_rate || ""; F.pipe.pcs_rate = m.pcs_ship_rate || "";
      F.pipe.loading_pct = m.loading_pct; F.pipe.shore_ratio = m.shore_ratio;
      F.pipe.weather = m.weather || {};
      if (Array.isArray(m.rows) && m.rows.length) {
        F.pipe.rows = m.rows.map(function (r) {
          return { weight: r.weight || 0, bd_ship: r.bd_ship || "", bd_shore: r.bd_shore || "", pcs_ship: r.pcs_ship || "",
            pcs_shore: r.pcs_shore || "", night_ship: r.night_ship || "", night_shore: r.night_shore || "",
            deep_ship: r.deep_ship || "", deep_shore: r.deep_shore || "" };
        });
      } else {
        F.pipe.rows = [{ weight: m.weight_pct || 0, bd_ship: m.bd_ship_qty || "", bd_shore: m.bd_shore_qty || "",
          pcs_ship: m.pcs_ship_qty || "", pcs_shore: m.pcs_shore_qty || "", night_ship: "", night_shore: "", deep_ship: "", deep_shore: "" }];
      }
    } else if (it.work_mode === "daeju") {
      F.daeju.kind = m.daeju_kind || "열연";
      F.daeju.ship_rate = m.ship_rate || ""; F.daeju.direct_rate = m.direct_rate || "";
      F.daeju.weight_rate = m.weight_rate || ""; F.daeju.holiday_pct = m.holiday_pct === undefined ? "" : m.holiday_pct;
      F.hol_ton = it.holiday_ton || ""; F.night_ton = it.night_ton || ""; F.deep_ton = it.midnight_ton || "";
    } else if (it.work_mode === "midi") {
      if (Array.isArray(m.rows) && m.rows.length) F.midi.rows = m.rows.map(function (r) { return { role: r.role || "장비", name: r.name || "", qty: r.qty || "", rate: r.rate || "" }; });
      F.midi.rain_on = !!m.rain_on;
    } else if (it.work_mode === "vehicle" || it.work_mode === "equip") {
      F.vehicle.qty = m.qty || ""; F.vehicle.rate = m.rate || ""; F.vehicle.roro_work = m.roro_work || "";
      F.vehicle.surch = m.surch || {};
    } else if (it.work_mode === "grade") {
      F.grade.vendor = m.vendor || ""; F.grade.qty = m.qty || ""; F.grade.rate = m.rate || ""; F.grade.rank_pay = !!m.rank_pay;
    } else if (it.work_mode === "labor") {
      F.labor.workers = it.workers || ""; F.labor.wage = it.daily_rate || "";
      F.labor.day = (it.hours || {}).day || ""; F.labor.night = (it.hours || {}).night || "";
      F.labor.deep = (it.hours || {}).deep || ""; F.labor.hol = (it.hours || {}).hol || "";
    }
    return F;
  }

  /* ══════════════════════════════════════════════════════════
     탭 3. 입력내역·수정 (명세 4·12.2장)
     ══════════════════════════════════════════════════════════ */
  function renderEntries() {
    var names = stevNames();
    var list = monthItems().slice().sort(function (a, b) { return a.work_date === b.work_date ? a.id - b.id : (a.work_date < b.work_date ? 1 : -1); });
    if (S.ef.stev) list = list.filter(function (it) { return (it.stevedore || "") === S.ef.stev; });
    if (S.ef.q) {
      var q = S.ef.q.toLowerCase();
      list = list.filter(function (it) {
        return [it.item_name, it.location, it.stevedore, it.vessel, it.memo].join(" ").toLowerCase().indexOf(q) >= 0;
      });
    }
    var included = 0, excluded = 0, tonnage = 0;
    list.forEach(function (it) {
      included += Math.round(num(it.amount));
      tonnage += num(it.tonnage);
      var r = E.calcItem(it);
      excluded += r.excluded;
    });
    var rows = list.map(function (it) {
      var r = E.calcItem(it);
      var m = it.meta || {};
      var vbadge = E.vesselClass(it) === "discharge" ? '<span class="badge dis">양하</span>' : E.vesselClass(it) === "load" ? '<span class="badge load">선적</span>' : '<span class="badge unk">미분류</span>';
      var qtyTxt = r.qty_label || "";
      return "<tr><td>" + it.work_date.slice(5) + "</td><td>" + esc(it.stevedore || "-") + "</td><td>" + esc(it.item_name) +
        (m.extra_of ? ' <span class="badge warn">추가</span>' : "") + "</td><td>" + qtyTxt + "</td><td class='n'>" + won(it.amount) + "</td>" +
        "<td class='n'>" + (r.excluded ? won(r.excluded) : "-") + "</td><td>" + (it.vessel ? esc(it.vessel) : "-") + " " + vbadge + "</td>" +
        '<td class="no-print"><button class="btn sm ghost" onclick="WUI.editItem(&quot;' + esc(it.id) + '&quot;)">수정</button> <button class="btn sm danger" onclick="WUI.delItem(&quot;' + esc(it.id) + '&quot;)">삭제</button></td></tr>';
    }).join("");
    return '<div class="card"><div class="card-title">📄 입력내역·수정 <span class="sub">' + S.ym + " · " + list.length + "건</span></div>" +
      '<div class="grid2 no-print"><div><label class="fld">하역사 필터</label><select onchange="WUI.setEF(\'stev\',this.value)"><option value="">전체</option>' +
      names.map(function (n) { return '<option ' + (S.ef.stev === n ? "selected" : "") + ' value="' + esc(n) + '">' + esc(n) + "</option>"; }).join("") + "</select></div>" +
      '<div><label class="fld">검색</label><input value="' + esc(S.ef.q) + '" placeholder="품목·위치·모선·메모" oninput="WUI.setEF(\'q\',this.value)"></div></div>' +
      '<div class="btnrow no-print"><button class="btn sm ghost" onclick="WUI.printEntries()">🖨 인쇄</button>' +
      '<button class="btn sm ghost" onclick="WUI.csvEntries()">⬇ CSV</button>' +
      (S.mode === "app" ? '<button class="btn sm ghost" onclick="WUI.xlsxEntries()">📊 엑셀</button>' : "") + "</div>" +
      '<div class="tblwrap"><table><thead><tr><th>날짜</th><th>하역사</th><th>품목</th><th>수량</th><th class="n">포함액</th><th class="n">제외액</th><th>모선</th><th class="no-print"></th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="8" class="empty">내역이 없습니다.</td></tr>') +
      "</tbody><tfoot><tr class='total'><td colspan='3'>합계</td><td>" + qty(tonnage) + "톤</td><td class='n'>" + won(included) + "</td><td class='n'>" + won(excluded) + "</td><td colspan='2'></td></tr></tfoot></table></div>" +
      '<div class="note">포함액과 제외액을 나눠 표시합니다. 롯데·팜한농 입고비는 제외액 열에 들어가고 합계에 섞이지 않습니다.</div></div>';
  }

  /* ══════════════════════════════════════════════════════════
     월별 일괄 입력 (명세 4장) — 전부 저장 또는 전부 취소
     ══════════════════════════════════════════════════════════ */
  function openBulkMonth() {
    var names = stevNames();
    var html = '<div class="sheet"><h3>📅 월별 일별 일괄 입력</h3>' +
      '<div class="note">한 달 작업량을 날짜별로 한 번에 넣습니다. 물량(톤)을 넣으면 단가로 계산하고, 금액을 직접 적으면 그 금액 그대로 저장합니다.<br>' +
      '전부 저장되거나 전부 저장되지 않습니다. 저장 전에 확인을 받습니다.</div>' +
      '<div class="grid2"><div><label class="fld">대상 월</label><input type="month" id="bmYm" value="' + S.ym + '"></div>' +
      '<div><label class="fld">품목</label><input id="bmName" list="itemList" value="" placeholder="예) 사료부원료(사료)"></div>' +
      '<div><label class="fld">적용 단가 (원/톤)</label><input class="num" id="bmRate" inputmode="decimal" value=""></div>' +
      '<div><label class="fld">하역사 <span class="unit">목록에서 고르기</span></label><input list="stevList" id="bmStev" value=""></div>' +
      '<div><label class="fld">작업위치</label><input id="bmLoc" list="placeList" value=""></div>' +
      '<div><label class="fld">작업구분</label><select id="bmKind">' + KIND_ORDER.map(function (k) {
        return '<option value="' + k + '"' + (k === "load" ? " selected" : "") + ">" + E.KIND_TXT[k] + "</option>";
      }).join("") + "</select></div></div>" +
      '<div id="bmGrid" class="tblwrap"></div>' +
      '<div id="bmSum" class="preview"></div>' +
      '<div class="btnrow"><button class="btn pri" onclick="WUI.saveBulkMonth()">💾 한 달 내역 일괄 저장</button>' +
      '<button class="btn ghost" onclick="WUI.closeModal()">닫기</button></div></div>';
    openModal(html);
    renderBulkGrid();
    S.sel.bmFilter = { ym: document.getElementById("bmYm").value, name: "", stev: "", kind: "load" };
    ["bmYm", "bmName", "bmStev", "bmKind"].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener("change", function () { WUI.bulkFilterChanged(); });
    });
    ["bmRate"].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener("input", renderBulkSum);
    });
  }
  function bulkState() { return S.sel.bulkDay || (S.sel.bulkDay = {}); }
  function renderBulkGrid() {
    var host = document.getElementById("bmGrid"); if (!host) return;
    var ym = document.getElementById("bmYm").value || S.ym;
    var st = bulkState();
    var dates = E.monthDates(ym);
    var rows = dates.map(function (d) {
      var v = st[d] || {};
      return "<tr><td>" + d.slice(8) + "일</td><td><input class='num' data-bd='" + d + "' data-k='ton' value='" + esc(v.ton || "") + "' inputmode='decimal'></td>" +
        "<td><input class='num' data-bd='" + d + "' data-k='amount' value='" + esc(v.amount || "") + "' inputmode='decimal'></td></tr>";
    }).join("");
    host.innerHTML = "<table><thead><tr><th>날짜</th><th class='n'>물량(톤)</th><th class='n'>금액 직접</th></tr></thead><tbody>" + rows + "</tbody></table>";
    $$("[data-bd]", host).forEach(function (el) {
      el.addEventListener("input", function () {
        var d = el.dataset.bd, k = el.dataset.k;
        var o = st[d] || (st[d] = {});
        o[k] = el.value;
        if (k === "ton" && el.value) o.manual = false;
        if (k === "amount" && el.value) o.manual = true;
        renderBulkSum();
      });
    });
    renderBulkSum();
  }
  function renderBulkSum() {
    var host = document.getElementById("bmSum"); if (!host) return;
    var rate = num((document.getElementById("bmRate") || {}).value);
    var st = bulkState(), ton = 0, amt = 0, days = 0;
    Object.keys(st).forEach(function (d) {
      var v = st[d] || {};
      var t = num(v.ton), a = num(v.amount);
      if (t > 0 || a > 0) days++;
      ton += t;
      amt += v.manual && a > 0 ? a : Math.round(t * rate);
    });
    host.innerHTML = '<div class="row"><span>입력한 날</span><b>' + days + "일</b></div>" +
      '<div class="row"><span>물량 합계</span><b>' + qty(ton) + "톤</b></div>" +
      '<div class="row sum"><span>금액 합계</span><span class="v">' + fmtWon(amt) + "</span></div>";
  }
  async function bulkFilterChanged() {
    var st = bulkState();
    var has = Object.keys(st).some(function (d) { return num(st[d].ton) > 0 || num(st[d].amount) > 0; });
    var f = S.sel.bmFilter || {};
    if (has) {
      var ok = await askConfirm("월·품목·하역사를 바꾸면 지금 입력한 값이 사라집니다. 바꿀까요?", "바꾸기");
      if (!ok) {
        document.getElementById("bmYm").value = f.ym || S.ym;
        document.getElementById("bmName").value = f.name || "";
        document.getElementById("bmStev").value = f.stev || "";
        document.getElementById("bmKind").value = f.kind || "load";
        return;
      }
      S.sel.bulkDay = {};
    }
    S.sel.bmFilter = {
      ym: document.getElementById("bmYm").value,
      name: document.getElementById("bmName").value,
      stev: document.getElementById("bmStev").value,
      kind: document.getElementById("bmKind").value
    };
    renderBulkGrid();
  }

  async function saveBulkMonth() {
    var ym = document.getElementById("bmYm").value;
    var name = document.getElementById("bmName").value.trim();
    var stev = document.getElementById("bmStev").value;
    var rate = num(document.getElementById("bmRate").value);
    var loc = document.getElementById("bmLoc").value;
    var kind = document.getElementById("bmKind").value;
    if (!name) { toast("품목을 입력해 주세요."); return; }
    if (!stev) { toast("하역사를 기존 목록에서 골라 주세요."); return; }
    if (stevNames().indexOf(stev) < 0) { toast("기존 하역사 목록에 없는 이름입니다."); return; }
    var st = bulkState(), days = [], bad = 0;
    E.monthDates(ym).forEach(function (d) {
      var v = st[d] || {};
      var t = num(v.ton), a = num(v.amount);
      if (!t && !a) return;
      if (t > 0 && rate <= 0 && !(v.manual && a > 0)) bad++;
      days.push({ date: d, tonnage: t, amount: v.manual ? a : Math.round(t * rate), manual: !!v.manual });
    });
    if (bad) { toast("단가가 없는 날이 있습니다. 단가를 입력해 주세요."); return; }
    if (!days.length) { toast("입력한 날이 없습니다."); return; }
    /* 이미 그 날 그 품목·하역사에 선측·상차·입고·모선이 붙은 항목이 있으면
       일괄 입력이 그것을 조용히 덮어쓴다 — 먼저 확인을 받는다(명세 7.1) */
    var risky = [];
    days.forEach(function (d) {
      ((S.report && S.report.items) || []).forEach(function (it) {
        if (it.work_date !== d.date || it.item_name !== name || (it.stevedore || "") !== stev) return;
        var m = it.meta || {};
        if (m.shore_on || m.load_on || m.in_on || num(m.dust_ton) || num(m.hard_ton) || it.vessel ||
            num(it.night_ton) || num(it.midnight_ton) || num(it.holiday_ton)) risky.push(d.date);
      });
    });
    if (risky.length) {
      var okr = await askConfirm(risky.length + "일(" + risky.slice(0, 5).join(", ") + (risky.length > 5 ? " 외" : "") +
        ")에 선측·상차·입고·모선·할증이 붙은 기존 항목이 있습니다.\n일괄 입력으로 저장하면 그 구성이 사라집니다.", "덮어쓰기");
      if (!okr) return;
    }
    var total = days.reduce(function (s, d) { return s + d.amount; }, 0);
    var go = await askConfirm(days.length + "일치를 저장합니다.\n합계 " + won(total) + "원\n\n한 번에 저장하고, 하나라도 실패하면 아무것도 저장하지 않습니다.", "저장");
    if (!go) return;
    try {
      var res = await S.adapter.bulkMonth({ ym: ym, item_name: name, stevedore: stev, location: loc, work_kind: kind, unit_price: rate, days: days, view_date: S.date });
      if (res && res.ok === false) { toast(res.message || res.error || "저장하지 못했습니다."); return; }
      toast(days.length + "일치를 저장했습니다.");
      S.sel.bulkDay = {};
      closeModal();
      await load(false);
    } catch (e) { toast("저장 실패"); }
  }

  /* ── 삭제 · 모달 ─────────────────────────────────────────── */
  async function delItem(id) {
    if (!(await askConfirm("이 작업을 삭제할까요?", "삭제"))) return;
    try { await S.adapter.deleteItem(id); toast("삭제했습니다."); await load(false); } catch (e) { toast("삭제 실패"); }
  }
  function openModal(html) {
    $("#modalHost").innerHTML = '<div class="overlay" onclick="if(event.target===this)WUI.closeModal()">' + html + "</div>";
  }
  function closeModal() { $("#modalHost").innerHTML = ""; }

  /* ── 인쇄 · CSV ─────────────────────────────────────────── */
  function printDoc(title, sub, body) {
    var pa = $("#printArea");
    pa.innerHTML = '<div class="printdoc"><h2>' + esc(title) + '</h2><div class="meta">' + esc(sub) + "</div>" + body + "</div>";
    document.body.classList.add("printing");
    window.print();
    setTimeout(function () { document.body.classList.remove("printing"); }, 500);
  }
  function printCalc() {
    var sheets = E.stevedoreSheets(monthItems(), stevNames());
    var body = sheets.map(function (s) {
      return "<h3>" + esc(s.name) + "</h3><table><thead><tr><th>날짜</th><th class='n'>건수</th><th class='n'>물량</th><th class='n'>금액</th></tr></thead><tbody>" +
        s.dayList.map(function (d) { return "<tr><td>" + d.date + "</td><td class='n'>" + d.count + "</td><td class='n'>" + qty(d.tonnage) + "</td><td class='n'>" + won(d.amount) + "</td></tr>"; }).join("") +
        "</tbody><tfoot><tr><td>합계</td><td class='n'>" + s.count + "</td><td class='n'>" + qty(s.tonnage) + "</td><td class='n'>" + won(s.monthTotal) + "</td></tr></tfoot></table>";
    }).join("");
    printDoc("하역사별 계산", S.ym, body);
  }
  function csvCalc() {
    var rows = [];
    E.stevedoreSheets(monthItems(), stevNames()).forEach(function (s) {
      s.dayList.forEach(function (d) { rows.push([s.name, d.date, d.count, d.tonnage, d.amount]); });
      rows.push([s.name, "월별 합계", s.count, s.tonnage, s.monthTotal]);
    });
    E.download("하역사별계산_" + S.ym + ".csv", E.csv(rows, ["하역사", "날짜", "건수", "물량(톤)", "금액"]));
  }
  function entriesList() {
    var list = monthItems();
    if (S.ef.stev) list = list.filter(function (it) { return (it.stevedore || "") === S.ef.stev; });
    if (S.ef.q) {
      var q = S.ef.q.toLowerCase();
      list = list.filter(function (it) { return [it.item_name, it.location, it.stevedore, it.vessel, it.memo].join(" ").toLowerCase().indexOf(q) >= 0; });
    }
    return list;
  }
  function printEntries() {
    var list = entriesList();
    var body = "<table><thead><tr><th>날짜</th><th>하역사</th><th>품목</th><th>수량</th><th class='n'>포함액</th><th class='n'>제외액</th><th>모선</th></tr></thead><tbody>" +
      list.map(function (it) {
        var r = E.calcItem(it);
        return "<tr><td>" + it.work_date + "</td><td>" + esc(it.stevedore) + "</td><td>" + esc(it.item_name) + "</td><td>" + esc(r.qty_label) +
          "</td><td class='n'>" + won(it.amount) + "</td><td class='n'>" + (r.excluded ? won(r.excluded) : "-") + "</td><td>" + esc(it.vessel || "-") + "</td></tr>";
      }).join("") +
      "</tbody><tfoot><tr><td colspan='4'>합계</td><td class='n'>" + won(list.reduce(function (s, it) { return s + num(it.amount); }, 0)) +
      "</td><td class='n'>" + won(list.reduce(function (s, it) { return s + E.calcItem(it).excluded; }, 0)) + "</td><td></td></tr></tfoot></table>";
    printDoc("입력내역", S.ym + (S.ef.stev ? " · " + S.ef.stev : ""), body);
  }
  function csvEntries() {
    var rows = entriesList().map(function (it) {
      var r = E.calcItem(it);
      var m = it.meta || {};
      return [it.work_date, it.stevedore, it.item_name, E.MODE_TXT[it.work_mode] || it.work_mode, r.qty_label, it.amount, r.excluded,
        m.load_on ? num(m.load_ton) : 0, m.in_on ? num(m.in_ton) : 0,
        it.night_ton || 0, it.midnight_ton || 0, E.VCLASS_TXT[E.vesselClass(it)], it.vessel, it.memo];
    });
    E.download("입력내역_" + S.ym + (S.ef.stev ? "_" + S.ef.stev : "") + ".csv",
      E.csv(rows, ["날짜", "하역사", "품목", "작업방식", "수량", "포함액", "제외액", "상차톤", "입고톤", "야간톤", "심야톤", "모선분류", "모선", "메모"]));
  }

  /* ── 폼 조작 (전역) ─────────────────────────────────────── */
  function rerenderDay() { S.afterRender = function () { bindInputs(); updatePreview(); }; renderTab(); }
  var WUI = {
    mount: function (cfg) {
      S.adapter = cfg.adapter; S.mode = cfg.mode || "app";
      if (cfg.date) S.date = cfg.date;
      S.ym = S.date.slice(0, 7);
      renderTabs();
      load(false);
    },
    tab: setTab,
    setDate: function (v) { if (!v) return; S.datePinned = true; S.date = v; S.ym = v.slice(0, 7); load(false); },
    setMonth: function (v) { if (!v) return; S.ym = v; loadReport(true).then(function () { renderTab(); }); },
    goToday: function () { S.datePinned = false; S.date = today(); S.ym = S.date.slice(0, 7); load(true); },
    reload: function (force) { load(!!force); },
    setMode: function (m) {
      if (S.form && S.form.work_mode === m) return;
      var F = S.form || {};
      var touched = num(F.tonnage) || num(F.unit_price) || num(F.manual_amount) ||
        (F.pipe && num(F.pipe.bd_rate)) || (F.daeju && num(F.daeju.ship_rate)) ||
        (F.midi && (F.midi.rows || []).some(function (r) { return num(r.qty) || num(r.rate); })) ||
        (F.vehicle && num(F.vehicle.rate)) || (F.grade && num(F.grade.rate));
      if (touched) {
        askConfirm("작업방식을 바꾸면 지금 입력한 값(상차·입고 칸 포함)이 사라집니다. 바꿀까요?", "바꾸기")
          .then(function (ok) { if (ok) { S.form = blankForm(m); S.editingId = null; rerenderDay(); } });
        return;
      }
      S.form = blankForm(m); S.editingId = null; rerenderDay();
    },
    setKind: function (k) {
      S.form.work_kind = k;
      var p = priceOf(S.form.item_name);
      if (p && !S.form.rate_manual) { S.form.unit_price = rateFor(p, k) || ""; }
      rerenderDay();
    },
    setClass: function (c) { S.form.vessel_class = c; rerenderDay(); },
    toggle: function (path) {
      var v = getPath(S.form, path);
      setPath(S.form, path, !v);
      var F = S.form;
      if (path === "shore_on" && !F.shore_on) F.shore_link = true;
      if (path === "dust_on" && F.dust_on && !F.dust_ton) F.dust_ton = F.tonnage;
      if (path === "hard_on" && F.hard_on && !F.hard_ton) F.hard_ton = F.tonnage;
      if (/_on$/.test(path) && path !== "shore_on" && path !== "in_on" && path !== "load_on" && path !== "midi.rain_on") {
        var k = path.replace("_on", "");
        if (F[path] && !F[k + "_ton"]) F[k + "_ton"] = F.tonnage;
      }
      if (path === "load_on" && F.load_on) {
        var p = priceOf(F.item_name);
        if (!F.load_ton) F.load_ton = F.tonnage;
        if (p && !F.load_rate) F.load_rate = num((p.etc || {}).out) || num(p.load) || "";
      }
      if (path === "in_on" && F.in_on) {
        var p2 = priceOf(F.item_name);
        if (!F.in_ton) F.in_ton = F.tonnage;
        if (p2 && !F.in_rate) F.in_rate = num(p2.inbound) || "";
      }
      rerenderDay();
    },
    itemChanged: function () {
      var F = S.form;
      var name = F.item_name;
      var p = priceOf(name);
      var ov = stevOverride(F.stevedore, name);
      if (ov) {
        F.unit_price = num(ov[S.form.work_kind] || ov.ship || F.unit_price);
        F.price_note = "개별협상 단가 적용 (" + F.stevedore + " · 대표단가보다 우선)";
        F.rate_manual = false;
      } else if (p) {
        if (!F.rate_manual) F.unit_price = rateFor(p, F.work_kind) || F.unit_price;
        F.price_note = "2026 단가표 · " + (E.KIND_TXT[F.work_kind] || "") + " " + won(rateFor(p, F.work_kind)) + "원";
      } else {
        F.price_note = "단가표에 없는 품목입니다 — 단가를 직접 넣어 주세요.";
      }
      /* 칩을 먼저 켠 뒤 품목을 바꾸면 상차·입고 단가도 새 품목 기준으로 (직접 고친 단가는 유지) */
      if (F.load_on && !F.load_rate_manual) {
        F.load_rate = p ? (num((p.etc || {}).out) || num(p.load) || "") : F.load_rate;
      }
      if (F.in_on && !F.in_rate_manual) {
        F.in_rate = p ? (num(p.inbound) || "") : F.in_rate;
      }
      rerenderDay();
    },
    pipeRowAdd: function () { S.form.pipe.rows.push({ weight: 0, bd_ship: "", bd_shore: "", pcs_ship: "", pcs_shore: "", night_ship: "", night_shore: "", deep_ship: "", deep_shore: "" }); rerenderDay(); },
    pipeRowDel: function (i) { S.form.pipe.rows.splice(i, 1); rerenderDay(); },
    pipeWeight: function (i, w) { S.form.pipe.rows[i].weight = w; rerenderDay(); },
    pipeWx: function (k) {
      var w = S.form.pipe.weather || (S.form.pipe.weather = {});
      w[k] = num(w[k]) ? 0 : (k === "searing" || k === "cold" ? 10 : 50);
      rerenderDay();
    },
    daejuKind: function (k) { S.form.daeju.kind = k; S.form.daeju.ship_rate = ""; S.form.daeju.direct_rate = ""; S.form.daeju.weight_rate = ""; rerenderDay(); },
    midiRowAdd: function () { S.form.midi.rows.push({ role: "일용", name: "", qty: "", rate: "" }); rerenderDay(); },
    midiRowDel: function (i) { S.form.midi.rows.splice(i, 1); rerenderDay(); },
    midiRole: function (i, r) { S.form.midi.rows[i].role = r; rerenderDay(); },
    midiPreset: function () {
      S.form.midi.rows = [
        { role: "장비", name: "본선던내지", qty: "1", rate: "" },
        { role: "장비", name: "가스통탈거", qty: "1", rate: "" },
        { role: "장비", name: "육상중기", qty: "1", rate: "" },
        { role: "일용", name: "기사일용", qty: "1", rate: "" }
      ];
      rerenderDay();
    },
    roro: function (w) { S.form.vehicle.roro_work = w; if (!S.form.item_name) S.form.item_name = w; rerenderDay(); },
    vehSurch: function (k) {
      var s = S.form.vehicle.surch || (S.form.vehicle.surch = {});
      s[k] = num(s[k]) ? 0 : ({ night: 50, deep: 60, holiday: 50, rain: 50, heatwave: 50 })[k];
      rerenderDay();
    },
    saveForm: saveForm,
    resetForm: function () { S.form = blankForm(S.form.work_mode); S.editingId = null; S.dirty = false; rerenderDay(); },
    cancelEdit: function () { S.editingId = null; S.form = blankForm(S.form.work_mode); rerenderDay(); },
    editItem: editItem,
    addExtra: function (id) {
      var it = ((S.report && S.report.items) || []).filter(function (x) { return String(x.id) === String(id); })[0];
      if (!it) return;
      S.form = blankForm(it.work_mode);
      S.form.date = it.work_date;
      S.form.vessel = it.vessel || "";
      S.form.vessel_class = (it.meta || {}).vessel_class || "unknown";
      S.form.location = it.location || "";
      S.form.stevedore = it.stevedore || "";   /* 본작업 하역사를 명시적인 값으로 복사 */
      S.form.extra_of = it.uid || String(it.id);
      S.editingId = null;
      setTab("day");
      S.afterRender = function () { bindInputs(); updatePreview(); };
      renderTab();
    },
    delItem: delItem,
    setEF: function (k, v) {
      S.ef[k] = v;
      var q = S.ef.q;
      renderTab();
      var inp = $("#tab-entries input[placeholder*='품목']");
      if (inp && k === "q") { inp.focus(); inp.setSelectionRange(q.length, q.length); }
    },
    openBulkMonth: openBulkMonth, bulkFilterChanged: bulkFilterChanged,
    saveBulkMonth: saveBulkMonth,
    closeModal: closeModal,
    printCalc: printCalc, csvCalc: csvCalc, printEntries: printEntries, csvEntries: csvEntries,
    xlsxEntries: function () { if (S.adapter.xlsx) S.adapter.xlsx(S.ym); },
    /* 다른 파일(ui-more)에서 쓰는 것들 */
    S: S, E: E, esc: esc, won: won, qty: qty, num: num, fmtWon: fmtWon, toast: toast,
    roster: roster, MEMBERS: MEMBERS, MEM_INDEX: MEM_INDEX, memberName: memberName, memberLabel: memberLabel,
    monthItems: monthItems, itemsOf: itemsOf, stevNames: stevNames, prices: prices, priceOf: priceOf, rateFor: rateFor,
    payMembersOf: payMembersOf, statusMapFor: statusMapFor, orderMap: orderMap, REASONS: REASONS,
    PAY_STATUS: PAY_STATUS, ABSENT_STATUS: ABSENT_STATUS, KIND_ORDER: KIND_ORDER, SURCH: SURCH, TABS: TABS,
    openModal: openModal, askConfirm: askConfirm, printDoc: printDoc, load: load, loadReport: loadReport, renderTab: renderTab,
    renderers: S.renderers, dayTotals: dayTotals, setSync: setSync, blankForm: blankForm, rerenderDay: rerenderDay,
    getPath: getPath, setPath: setPath, renderDataLists: renderDataLists
  };
  window.WUI = WUI;
  /* ui-more.js 가 먼저 실행될 수 있게 두고, 없으면 기본 동작 */
  S.renderers.calc = renderCalc;
  S.renderers.day = renderDay;
  S.renderers.entries = renderEntries;
})();
