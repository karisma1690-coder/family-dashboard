/* ══════════════════════════════════════════════════════════════════
   임금·명세서 화면 — 탭 4~9
   4. 월급명세서 · 5. 월별 임금 · 6. 연말소급 · 7. 모선 보고서 · 8. 출근·공수 · 9. 단가표
   ══════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var W = window.WUI, E = window.WE, S = W.S;
  var esc = W.esc, won = W.won, qty = W.qty, num = W.num, fmtWon = W.fmtWon, toast = W.toast;

  function monthVal() { return S.month || { people: [], days: [], totals: {}, absent: {} }; }

  /* ══════════════════════════════════════════════════════════
     4. 월급명세서 (명세 6.2 · 13.2 · 13.7)
     ══════════════════════════════════════════════════════════ */
  function renderSlip() {
    var M = monthVal();
    var people = M.people || [];
    var tot = M.totals || { amount: 0, deduction: 0, net: 0 };
    var out = [];
    out.push('<div class="card"><div class="card-title">🧾 월급명세서 <span class="sub">' + S.ym + " · " + people.length + "명</span></div>");
    out.push('<div class="stats" style="margin-bottom:10px">' +
      tile("임금 합계", fmtWon(tot.amount), true) + tile("공제 합계", fmtWon(tot.deduction)) +
      tile("실지급 합계", fmtWon(tot.net)) + tile("1/N 나머지", fmtWon(tot.remainder || 0)) + "</div>");
    out.push('<div class="btnrow no-print"><button class="btn sm ghost" onclick="WUI.printSlip()">🖨 인쇄 (A4)</button>' +
      '<button class="btn sm ghost" onclick="WUI.csvSlip()">⬇ CSV</button></div>');
    out.push('<div class="note">공제는 <b>조합원 × 하역사</b> 조합마다 따로 저장합니다. 하역사별 금액 · 공제 · 실지급액을 구분해 보여주고, ' +
      '나머지 배분을 명부 순서로 정한 경우 그 사실을 표시합니다.</div></div>');

    if (!people.length) out.push('<div class="card"><div class="empty">이 달에 지급할 임금이 없습니다. 탭 2에서 작업을 입력해 주세요.</div></div>');

    var byBan = {};
    people.forEach(function (p) { (byBan[p.ban || "-"] = byBan[p.ban || "-"] || []).push(p); });

    Object.keys(byBan).forEach(function (ban) {
      var rows = [];
      byBan[ban].forEach(function (p) {
        var stevs = Object.keys(p.per_stev || {});
        if (!stevs.length) stevs = [""];
        stevs.forEach(function (s, si) {
          var d = p.per_stev[s] || { gross: 0, deduction: 0, net: 0 };
          var first = si === 0;
          var span = stevs.length;
          rows.push("<tr>" +
            (first
              ? '<td' + (span > 1 ? ' rowspan="' + span + '"' : "") + ">" + esc(p.name || p.member_id) +
                (p.remainder ? '<br><span class="badge warn" title="' + esc(p.rem_reason || "") + '">나머지 ' + won(p.remainder) + "</span>" : "") +
                (first ? '<br><button class="btn sm ghost no-print" onclick="WUI.editDeduction(\'' + esc(p.member_id) + '\')">공제</button>' : "") + "</td>"
              : "") +
            "<td>" + esc(s || "(하역사 없음)") + "</td><td class='n'>" + won(d.gross) + "</td><td class='n'>" + (d.saved ? won(d.deduction) : "-") +
            "</td><td class='n'>" + won(d.net) + "</td></tr>");
        });
      });
      var sum = byBan[ban].reduce(function (s, p) { return s + p.amount; }, 0);
      var ded = byBan[ban].reduce(function (s, p) { return s + p.deduction; }, 0);
      out.push('<div class="card"><div class="card-title">' + esc(ban) + ' <span class="sub">' + byBan[ban].length + "명</span></div>" +
        '<div class="tblwrap"><table><thead><tr><th>조합원</th><th>하역사</th><th class="n">금액</th><th class="n">공제</th><th class="n">실지급</th></tr></thead><tbody>' +
        rows.join("") +
        "</tbody><tfoot><tr class='total'><td colspan='2'>" + esc(ban) + " 합계</td><td class='n'>" + won(sum) + "</td><td class='n'>" + won(ded) +
        "</td><td class='n'>" + won(sum - ded) + "</td></tr></tfoot></table></div></div>");
    });
    return out.join("");
  }
  function tile(lbl, val, primary) {
    return '<div class="stat' + (primary ? " primary" : "") + '"><div class="lbl">' + lbl + '</div><div class="val">' + val + "</div></div>";
  }

  /* 공제 입력 모달 — 조합원 × 하역사 */
  function editDeduction(memberId) {
    var M = monthVal();
    var p = (M.people || []).filter(function (x) { return x.member_id === memberId; })[0];
    if (!p) return;
    var stevs = Object.keys(p.per_stev || {});
    if (!stevs.length) stevs = [""];
    var html = '<div class="sheet"><h3>' + esc(p.name || memberId) + " · 하역사별 공제</h3>" +
      '<div class="note">하역사마다 따로 저장합니다. 주민세·조합비를 비우면 갑근세의 10%, 총임금의 2%로 자동 계산합니다.</div>' +
      stevs.map(function (s, i) {
        var key = memberId + "|" + s;
        var d = (((S.report || {}).stew_deductions) || {})[key] || {};
        var g = (p.per_stev[s] || {}).gross || 0;
        return '<div class="subpanel"><div class="card-title" style="margin:0 0 4px">' + esc(s || "(하역사 없음)") + ' <span class="sub">금액 ' + won(g) + "</span></div>" +
          '<div class="grid3">' +
          fld("갑근세", "dd_" + i + "_tax", d.tax) + fld("주민세", "dd_" + i + "_local_tax", d.local_tax) +
          fld("조합비", "dd_" + i + "_union_fee", d.union_fee) + fld("건강보험", "dd_" + i + "_health", d.health) +
          fld("장기요양", "dd_" + i + "_care", d.care) + fld("국민연금", "dd_" + i + "_pension", d.pension) +
          fld("반기금", "dd_" + i + "_fund", d.fund) + fld("관리비", "dd_" + i + "_mg", d.mg) + fld("가불", "dd_" + i + "_adv", d.adv) +
          "</div></div>";
      }).join("") +
      '<div class="btnrow"><button class="btn pri" onclick="WUI.saveDeduction(\'' + esc(memberId) + '\')">💾 저장</button>' +
      '<button class="btn ghost" onclick="WUI.closeModal()">닫기</button></div></div>';
    W.openModal(html);
    S._dedStevs = stevs;
  }
  function fld(lbl, id, v) {
    return '<div><label class="fld">' + lbl + '</label><input class="num" inputmode="decimal" id="' + id + '" value="' +
      (v === null || v === undefined ? "" : esc(v)) + '"></div>';
  }
  async function saveDeduction(memberId) {
    var stevs = S._dedStevs || [""];
    for (var i = 0; i < stevs.length; i++) {
      var vals = {};
      ["tax", "local_tax", "union_fee", "health", "care", "pension", "fund", "mg", "adv", "unpaid"].forEach(function (k) {
        var el = document.getElementById("dd_" + i + "_" + k);
        if (el) vals[k] = el.value === "" ? null : el.value;
      });
      var res = await S.adapter.saveDeduction2(memberId, stevs[i], vals);
      if (res && res.ok === false) { toast("저장하지 못했습니다."); return; }
    }
    toast("공제를 저장했습니다.");
    W.closeModal();
    await W.loadReport(true); W.renderTab();
  }

  function printSlip() {
    var M = monthVal();
    var body = (M.people || []).map(function (p) {
      var rows = Object.keys(p.per_stev || {}).map(function (s) {
        var d = p.per_stev[s];
        return "<tr><td>" + esc(s || "-") + "</td><td class='n'>" + won(d.gross) + "</td><td class='n'>" + (d.saved ? won(d.deduction) : "-") +
          "</td><td class='n'>" + won(d.net) + "</td></tr>";
      }).join("");
      return '<div style="page-break-inside:avoid"><h3>' + esc(p.ban) + " · " + esc(p.name || p.member_id) + "</h3>" +
        "<table><thead><tr><th>하역사</th><th class='n'>임금</th><th class='n'>공제</th><th class='n'>실지급</th></tr></thead><tbody>" +
        (rows || "<tr><td colspan='4'>금액 없음</td></tr>") +
        "</tbody><tfoot><tr><td>합계</td><td class='n'>" + won(p.amount) + "</td><td class='n'>" + won(p.deduction) +
        "</td><td class='n'>" + won(p.net) + "</td></tr></tfoot></table>" +
        (p.remainder ? "<div class='meta'>1/N 나머지 " + won(p.remainder) + "원 — " + esc(p.rem_reason || "") + "</div>" : "") + "</div>";
    }).join("");
    W.printDoc("월급명세서", S.ym + " · 실지급 합계 " + fmtWon((M.totals || {}).net || 0), body);
  }
  function csvSlip() {
    var rows = [];
    monthVal().people.forEach(function (p) {
      Object.keys(p.per_stev || {}).forEach(function (s) {
        var d = p.per_stev[s];
        rows.push([S.ym, p.ban, p.name, p.member_id, s, d.gross, d.saved ? d.deduction : "", d.net, p.remainder || 0, p.rem_reason || ""]);
      });
    });
    E.download("월급명세서_" + S.ym + ".csv",
      E.csv(rows, ["월", "반", "이름", "번호", "하역사", "임금", "공제", "실지급", "나머지", "나머지근거"]));
  }

  /* ══════════════════════════════════════════════════════════
     5. 월별 임금
     ══════════════════════════════════════════════════════════ */
  function renderMonth() {
    var M = monthVal();
    var rows = (M.people || []).map(function (p) {
      var stevTxt = Object.keys(p.per_stev || {}).filter(function (s) { return s; }).join(", ") || "-";
      return "<tr><td>" + esc(p.ban) + "</td><td>" + esc(p.name || p.member_id) + "</td><td class='n'>" + (p.days || 0) +
        "</td><td class='n'>" + won(p.amount) + "</td><td>" + esc(stevTxt) + "</td><td class='n'>" + won(p.deduction) +
        "</td><td class='n'>" + won(p.net) + "</td></tr>";
    }).join("");
    var tot = M.totals || {};
    var days = (M.days || []).map(function (d) {
      return "<tr><td>" + d.work_date + "</td><td class='n'>" + d.count + "</td><td class='n'>" + won(d.total) + "</td><td class='n'>" + (d.pay_count || 0) +
        "</td><td class='n'>" + won(d.per) + "</td><td class='n'>" + (d.rest ? won(d.rest) : "-") + "</td><td>" + esc(d.rem_member ? W.memberName(d.rem_member) : "") +
        (d.rest ? " · " + esc(d.rem_reason || "") : "") + "</td></tr>";
    }).join("");
    return '<div class="card"><div class="card-title">📆 월별 임금 <span class="sub">' + S.ym + "</span></div>" +
      '<div class="stats" style="margin-bottom:10px">' + tile("월 총액", fmtWon(tot.amount || 0), true) +
      tile("인원", (M.people || []).length + "명") + tile("공제", fmtWon(tot.deduction || 0)) + tile("실지급", fmtWon(tot.net || 0)) + "</div>" +
      '<div class="btnrow no-print"><button class="btn sm acc" onclick="WUI.openBulkMonth()">📅 월별 일별 일괄 입력</button>' +
      '<button class="btn sm ghost" onclick="WUI.printMonth()">🖨 인쇄</button><button class="btn sm ghost" onclick="WUI.csvMonth()">⬇ CSV</button></div>' +
      '<div class="tblwrap"><table><thead><tr><th>반</th><th>이름</th><th class="n">일수</th><th class="n">임금</th><th>하역사</th><th class="n">공제</th><th class="n">실지급</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="7" class="empty">내역이 없습니다.</td></tr>') +
      "</tbody><tfoot><tr class='total'><td colspan='3'>합계</td><td class='n'>" + won(tot.amount || 0) + "</td><td></td><td class='n'>" +
      won(tot.deduction || 0) + "</td><td class='n'>" + won(tot.net || 0) + "</td></tr></tfoot></table></div></div>" +
      '<div class="card"><div class="card-title">🗓 일별 배분 <span class="sub">' + S.ym + "</span></div>" +
      '<div class="tblwrap"><table><thead><tr><th>날짜</th><th class="n">건수</th><th class="n">총액</th><th class="n">인원</th><th class="n">1인 배분</th><th class="n">나머지</th><th>나머지 대상</th></tr></thead><tbody>' +
      (days || '<tr><td colspan="7" class="empty">내역이 없습니다.</td></tr>') + "</tbody></table></div></div>";
  }
  function printMonth() {
    var M = monthVal();
    var body = "<table><thead><tr><th>반</th><th>이름</th><th class='n'>일수</th><th class='n'>임금</th><th class='n'>공제</th><th class='n'>실지급</th></tr></thead><tbody>" +
      (M.people || []).map(function (p) {
        return "<tr><td>" + esc(p.ban) + "</td><td>" + esc(p.name) + "</td><td class='n'>" + p.days + "</td><td class='n'>" + won(p.amount) +
          "</td><td class='n'>" + won(p.deduction) + "</td><td class='n'>" + won(p.net) + "</td></tr>";
      }).join("") + "</tbody></table>";
    W.printDoc("월별 임금", S.ym, body);
  }
  function csvMonth() {
    var rows = monthVal().people.map(function (p) {
      return [S.ym, p.ban, p.name, p.member_id, p.days, p.amount, p.deduction, p.net, p.remainder || 0];
    });
    E.download("월별임금_" + S.ym + ".csv", E.csv(rows, ["월", "반", "이름", "번호", "일수", "임금", "공제", "실지급", "나머지"]));
  }

  /* ══════════════════════════════════════════════════════════
     6. 연말소급
     ══════════════════════════════════════════════════════════ */
  function renderRetro() {
    S._year = S._year || { year: S.ym.slice(0, 4), rate: "3.5", data: null };
    var Y = S._year;
    if (!Y.data) { loadYear(Y.year); }
    var out = [];
    out.push('<div class="card"><div class="card-title">📈 연말소급 <span class="sub">연간 누적 × 인상률</span></div>' +
      '<div class="grid2 no-print"><div><label class="fld">연도</label><input class="num" id="retroYear" value="' + esc(Y.year) + '" onchange="WUI.setRetroYear(this.value)"></div>' +
      '<div><label class="fld">인상률 (%)</label><input class="num" id="retroRate" inputmode="decimal" value="' + esc(Y.rate) + '" onchange="WUI.setRetroRate(this.value)"></div></div>' +
      '<div class="btnrow no-print"><button class="btn sm ghost" onclick="WUI.printRetro()">🖨 인쇄</button><button class="btn sm ghost" onclick="WUI.csvRetro()">⬇ CSV</button></div>');
    if (!Y.data) { out.push('<div class="empty">연간 자료를 불러오는 중입니다…</div></div>'); return out.join(""); }
    var rep = Y.data;
    var byMem = {};
    rep.items.forEach(function (it) {
      var a = Math.round(num(it.amount));
      var d = it.work_date;
      var pay = W.payMembersOf(d);
      var share = pay.length ? Math.floor(a / pay.length) : 0;
      pay.forEach(function (m) { byMem[m] = (byMem[m] || 0) + share; });
    });
    var rate = num(Y.rate);
    var list = Object.keys(byMem).map(function (m) { return { id: m, total: byMem[m], retro: Math.floor(byMem[m] * rate / 100) }; })
      .sort(function (a, b) { return (W.MEM_INDEX[a.id] || {}).order - (W.MEM_INDEX[b.id] || {}).order; });
    var sumTotal = list.reduce(function (s, x) { return s + x.total; }, 0);
    var sumRetro = list.reduce(function (s, x) { return s + x.retro; }, 0);
    out.push('<div class="tblwrap"><table><thead><tr><th>번호</th><th>이름</th><th class="n">연간 누적</th><th class="n">소급액 (' + rate + "%)</th></tr></thead><tbody>" +
      list.map(function (x) {
        var m = W.MEM_INDEX[x.id] || {};
        return "<tr><td>" + esc(m.label || x.id) + "</td><td>" + esc(m.name || "") + "</td><td class='n'>" + won(x.total) + "</td><td class='n'>" + won(x.retro) + "</td></tr>";
      }).join("") +
      "</tbody><tfoot><tr class='total'><td colspan='2'>합계</td><td class='n'>" + won(sumTotal) + "</td><td class='n'>" + won(sumRetro) + "</td></tr></tfoot></table></div>" +
      '<div class="note">연간 누적 총지급액 × 인상률입니다. 월별 1인 배분을 그 달 출근 인원으로 나눈 값을 더했습니다(원 단위 절사).</div></div>');
    S._retroList = list;
    return out.join("");
  }
  async function loadYear(year) {
    try {
      var rep = await S.adapter.report(year + "-01-01", year + "-12-31");
      S._year.data = rep;
      S._year.year = year;
      W.renderTab();
    } catch (e) { toast("연간 자료를 불러오지 못했습니다."); }
  }
  function printRetro() {
    var list = S._retroList || [];
    var body = "<table><thead><tr><th>이름</th><th class='n'>연간 누적</th><th class='n'>소급액</th></tr></thead><tbody>" +
      list.map(function (x) { return "<tr><td>" + esc((W.MEM_INDEX[x.id] || {}).name || x.id) + "</td><td class='n'>" + won(x.total) + "</td><td class='n'>" + won(x.retro) + "</td></tr>"; }).join("") +
      "</tbody></table>";
    W.printDoc("연말소급", S._year.year + " · 인상률 " + S._year.rate + "%", body);
  }
  function csvRetro() {
    var rows = (S._retroList || []).map(function (x) {
      return [S._year.year, (W.MEM_INDEX[x.id] || {}).ban || "", (W.MEM_INDEX[x.id] || {}).name || x.id, x.total, S._year.rate, x.retro];
    });
    E.download("연말소급_" + S._year.year + ".csv", E.csv(rows, ["연도", "반", "이름", "연간누적", "인상률", "소급액"]));
  }

  /* ══════════════════════════════════════════════════════════
     7. 모선 보고서 (명세 6.4 · 12.2)
     ══════════════════════════════════════════════════════════ */
  function renderVessel() {
    S._vq = S._vq || "";
    var items = W.monthItems().filter(function (it) { return String(it.vessel || "").trim(); });
    if (S._vq) items = items.filter(function (it) { return String(it.vessel || "").toLowerCase().indexOf(S._vq.toLowerCase()) >= 0; });
    var rep = E.vesselReport(items);
    var t = rep.totals;
    /* 상차·입고 물량과 제외 입고비, BD·PS 선내 수량 */
    var loadTon = 0, inTon = 0, inExcl = 0, bd = 0, pcs = 0;
    items.forEach(function (it) {
      var m = it.meta || {};
      if (m.load_on) loadTon += num(m.load_ton);
      if (m.in_on) {
        inTon += num(m.in_ton);
        if (E.inboundClass(m.inbound_place) === "exclude") inExcl += E.calcItem(it).excluded;
      }
      var r = E.calcItem(it);
      if (it.work_mode === "pipe") { bd += (r.info && r.info.bd_ship) || 0; pcs += (r.info && r.info.pcs_ship) || 0; }
    });
    var out = [];
    out.push('<div class="card"><div class="card-title">🚢 모선 보고서 <span class="sub">' + S.ym + "</span></div>" +
      '<div class="grid2 no-print"><div><label class="fld">모선명 검색</label><input value="' + esc(S._vq) + '" placeholder="모선 이름" oninput="WUI.setVQ(this.value)"></div></div>' +
      '<div class="btnrow no-print"><button class="btn sm ghost" onclick="WUI.printVessel()">🖨 인쇄</button><button class="btn sm ghost" onclick="WUI.csvVessel()">⬇ CSV</button></div>');
    if (rep.has_unknown) {
      out.push('<div class="banner"><b>⚠ 미분류 작업이 있습니다.</b> 모선 분류가 미분류인 작업 ' + t.unknown.count + "건 · " +
        qty(t.unknown.tonnage) + "톤 · " + fmtWon(t.unknown.amount) + "입니다. 모선 보고서는 미분류를 전체에 포함하지만, " +
        "양하·선적 구분을 정하려면 입력내역에서 모선 분류를 골라 주세요.</div>");
    }
    out.push('<div class="stats" style="margin-bottom:10px">' +
      tile("양하", qty(t.discharge.tonnage) + "톤 · " + fmtWon(t.discharge.amount)) +
      tile("선적", qty(t.load.tonnage) + "톤 · " + fmtWon(t.load.amount)) +
      tile("미분류", qty(t.unknown.tonnage) + "톤 · " + fmtWon(t.unknown.amount)) +
      tile("전체", qty(t.all.tonnage) + "톤 · " + fmtWon(t.all.amount), true) + "</div>");
    out.push('<div class="subpanel">' + (rep.reconcile ? '<span class="badge ok">양하 + 선적 + 미분류 = 전체</span>' : '<span class="badge warn">대조 불일치 — 확인 필요</span>') +
      " · 상차 물량 " + qty(loadTon) + "톤 · 입고 물량 " + qty(inTon) + "톤 · 제외 입고비 " + fmtWon(inExcl) +
      " · BD 선내 " + qty(bd) + " · PCS 선내 " + qty(pcs) + "</div>");
    out.push('<div class="tblwrap"><table><thead><tr><th>모선</th><th class="n">양하 톤</th><th class="n">양하 금액</th><th class="n">선적 톤</th><th class="n">선적 금액</th>' +
      '<th class="n">미분류 톤</th><th class="n">미분류 금액</th><th class="n">전체 톤</th><th class="n">전체 금액</th><th>작업일</th></tr></thead><tbody>' +
      (rep.vessels.map(function (v) {
        var d = v.discharge || {}, l = v.load || {}, u = v.unknown || {};
        return "<tr><td>" + esc(v.vessel) + "</td><td class='n'>" + (d.tonnage ? qty(d.tonnage) : "-") + "</td><td class='n'>" + (d.amount ? won(d.amount) : "-") +
          "</td><td class='n'>" + (l.tonnage ? qty(l.tonnage) : "-") + "</td><td class='n'>" + (l.amount ? won(l.amount) : "-") +
          "</td><td class='n'>" + (u.tonnage ? qty(u.tonnage) : "-") + "</td><td class='n'>" + (u.amount ? won(u.amount) : "-") +
          "</td><td class='n'>" + qty(v.all.tonnage) + "</td><td class='n'>" + won(v.all.amount) + "</td><td>" + (v.first === v.last ? v.first : v.first + " ~ " + v.last) + "</td></tr>";
      }).join("") || '<tr><td colspan="10" class="empty">모선 작업이 없습니다.</td></tr>') +
      "</tbody><tfoot><tr class='total'><td>합계</td><td class='n'>" + qty(t.discharge.tonnage) + "</td><td class='n'>" + won(t.discharge.amount) +
      "</td><td class='n'>" + qty(t.load.tonnage) + "</td><td class='n'>" + won(t.load.amount) + "</td><td class='n'>" + qty(t.unknown.tonnage) +
      "</td><td class='n'>" + won(t.unknown.amount) + "</td><td class='n'>" + qty(t.all.tonnage) + "</td><td class='n'>" + won(t.all.amount) + "</td><td></td></tr></tfoot></table></div>" +
      '<div class="note">미분류 물량과 금액은 인쇄 요약과 CSV 합계 행에 포함합니다. 상차·입고 물량, 제외된 입고비, BD·PS 수량(선내 기준)은 따로 표시합니다.</div></div>');
    S._vesselRep = rep;
    return out.join("");
  }
  function printVessel() {
    var rep = S._vesselRep; if (!rep) return;
    var t = rep.totals;
    var body = "<h3>요약 (양하 + 선적 + 미분류 = 전체)</h3><table><thead><tr><th>구분</th><th class='n'>물량(톤)</th><th class='n'>금액</th><th class='n'>건수</th></tr></thead><tbody>" +
      ["discharge", "load", "unknown", "all"].map(function (k) {
        var lbl = { discharge: "양하", load: "선적", unknown: "미분류", all: "전체" }[k];
        return "<tr><td>" + lbl + "</td><td class='n'>" + qty(t[k].tonnage) + "</td><td class='n'>" + won(t[k].amount) + "</td><td class='n'>" + t[k].count + "</td></tr>";
      }).join("") + "</tbody></table><h3>모선별</h3><table><thead><tr><th>모선</th><th class='n'>전체 톤</th><th class='n'>전체 금액</th><th>작업일</th></tr></thead><tbody>" +
      rep.vessels.map(function (v) { return "<tr><td>" + esc(v.vessel) + "</td><td class='n'>" + qty(v.all.tonnage) + "</td><td class='n'>" + won(v.all.amount) + "</td><td>" + v.dateList.join(", ") + "</td></tr>"; }).join("") +
      "</tbody></table>";
    W.printDoc("모선 보고서", S.ym, body);
  }
  function csvVessel() {
    var rep = S._vesselRep; if (!rep) return;
    var rows = rep.vessels.map(function (v) {
      var d = v.discharge || {}, l = v.load || {}, u = v.unknown || {};
      return [v.vessel, d.tonnage || 0, d.amount || 0, l.tonnage || 0, l.amount || 0, u.tonnage || 0, u.amount || 0, v.all.tonnage, v.all.amount, v.dateList.join(" ")];
    });
    var t = rep.totals;
    rows.push(["합계", t.discharge.tonnage, t.discharge.amount, t.load.tonnage, t.load.amount, t.unknown.tonnage, t.unknown.amount, t.all.tonnage, t.all.amount, ""]);
    E.download("모선보고서_" + S.ym + ".csv", E.csv(rows, ["모선", "양하톤", "양하금액", "선적톤", "선적금액", "미분류톤", "미분류금액", "전체톤", "전체금액", "작업일"]));
  }

  /* ══════════════════════════════════════════════════════════
     8. 출근·공수 (명세 5장 · 13.2)
     ══════════════════════════════════════════════════════════ */
  function attPending() {
    if (!S._att) S._att = { reason: "", ban: "전체", map: {}, gongsu: {} };
    return S._att;
  }
  function renderAtt() {
    var A = attPending();
    var st = W.statusMapFor(S.date);
    Object.keys(A.map).forEach(function (m) { st[m] = A.map[m]; });
    var members = W.MEMBERS.filter(function (m) { return A.ban === "전체" || m.ban === A.ban; });
    var counts = {};
    W.MEMBERS.forEach(function (m) { var s = st[m.id] || "출근"; counts[s] = (counts[s] || 0) + 1; });
    var pay = W.payMembersOf(S.date).length;
    var out = [];
    out.push('<div class="card"><div class="card-title">🗂 출근·공수 <span class="sub">' + S.date + "</span></div>");
    out.push('<label class="fld">1) 사유를 먼저 고르세요 ' + (A.reason ? '' : '<span class="badge warn">사유 미선택 — 이름을 누르면 경고</span>') + '</label><div class="chips">' +
      W.REASONS.map(function (r) {
        var cls = r === A.reason ? "on" + (W.ABSENT_STATUS.indexOf(r) >= 0 ? " red" : "") : "";
        return '<button class="chip ' + cls + '" onclick="WUI.setReason(\'' + r + '\')">' + r + "</button>";
      }).join("") + "</div>");
    out.push('<div class="note">사유를 고른 뒤 아래 이름 타일을 누르면 그 사유가 적용됩니다. 사유를 고르지 않고 타일을 누르면 경고가 뜨고 아무것도 바뀌지 않습니다. ' +
      '여러 반을 오가며 고친 내용은 모두 남아 함께 저장됩니다.</div>');
    out.push('<label class="fld">2) 반 선택</label><div class="chips">' +
      ["전체", "1반", "2반", "3반", "4반", "5반"].map(function (b) {
        return '<button class="chip ' + (A.ban === b ? "on" : "") + '" onclick="WUI.setAttBan(\'' + b + '\')">' + b + "</button>";
      }).join("") + "</div>");
    out.push('<div class="subpanel">총원 ' + W.MEMBERS.length + "명 · 임금 배분 대상 " + pay + "명 · " +
      Object.keys(counts).filter(function (k) { return counts[k] > 0; }).map(function (k) { return k + " " + counts[k]; }).join(" · ") + "</div>");
    out.push('<div class="chips" id="attGrid">' + members.map(function (m) {
      var s = st[m.id] || "출근";
      var on = (A.map[m.id] !== undefined) ? " on" : "";
      var absent = W.ABSENT_STATUS.indexOf(s) >= 0;
      var paid = s !== "출근" && !absent;
      return '<button class="chip' + (absent ? " red" : paid ? " orange" : "") + on + '" style="min-height:40px" onclick="WUI.applyReason(\'' + m.id + '\')">' +
        esc(m.name) + ' <span style="font-weight:700;opacity:.75">' + (s === "출근" ? "" : "·" + s) + "</span></button>";
    }).join("") + "</div>");
    out.push('<label class="fld">공수 (주간 / 철야) <span class="unit">임금 계산에는 쓰지 않고 작업량 기록만 합니다</span></label>');
    out.push('<div class="tblwrap"><table><thead><tr><th>조합원</th><th class="n">주간</th><th class="n">철야</th></tr></thead><tbody>' +
      members.map(function (m) {
        var g = A.gongsu[m.id] || gongsuOf(m.id);
        return '<tr><td>' + esc(m.name) + '</td>' +
          '<td class="n">' + gongsuBtn(m.id, "day", g.day) + '</td>' +
          '<td class="n">' + gongsuBtn(m.id, "night", g.night) + '</td></tr>';
      }).join("") + '</tbody></table></div>');
    out.push('<div class="btnrow"><button class="btn pri" onclick="WUI.saveAtt()">💾 저장</button>' +
      '<button class="btn ghost" onclick="WUI.resetAtt()">고친 것 되돌리기</button>' +
      '<button class="btn danger" onclick="WUI.resetDayAtt()">그날 출근 기록 지우기</button></div>');
    out.push("</div>");

    /* 기간 등록 */
    var periods = (((S.report || {}).periods) || []).filter(function (p) { return p.end_date >= S.ym + "-01" && p.start_date <= S.ym + "-31"; });
    out.push('<div class="card"><div class="card-title">📌 기간 등록 (휴가·산재 등)</div>' +
      '<div class="grid2"><div><label class="fld">조합원</label><select id="pdMem">' +
      W.MEMBERS.map(function (m) { return '<option value="' + m.id + '">' + esc(m.ban + " " + m.label + " " + m.name) + "</option>"; }).join("") + "</select></div>" +
      '<div><label class="fld">사유</label><select id="pdStatus">' + W.REASONS.map(function (r) { return "<option>" + r + "</option>"; }).join("") + "</select></div>" +
      '<div><label class="fld">시작</label><input type="date" id="pdStart" value="' + S.date + '"></div>' +
      '<div><label class="fld">끝</label><input type="date" id="pdEnd" value="' + S.date + '"></div></div>' +
      '<div class="btnrow"><button class="btn sm pri" onclick="WUI.addPeriod()">기간 등록</button></div>' +
      '<div class="tblwrap"><table><thead><tr><th>조합원</th><th>사유</th><th>기간</th><th></th></tr></thead><tbody>' +
      (periods.map(function (p) {
        return "<tr><td>" + esc(W.memberLabel(p.member_id)) + "</td><td>" + esc(p.status) + "</td><td>" + p.start_date + " ~ " + p.end_date +
          '</td><td class="no-print"><button class="btn sm danger" onclick="WUI.delPeriod(&quot;' + esc(p.id) + '&quot;)">삭제</button></td></tr>';
      }).join("") || '<tr><td colspan="4" class="empty">등록된 기간이 없습니다.</td></tr>') + "</tbody></table></div></div>");
    return out.join("");
  }
  function gongsuBtn(id, kind, val) {
    return '<button class="chip' + (val ? ' on' : '') + '" onclick="WUI.toggleGongsu(&quot;' + id + '&quot;,&quot;' + kind + '&quot;)">' +
      (val ? '\u25cb' : '-') + '</button>';
  }
  function gongsuOf(memberId) {
    var g = (((S.report || {}).gongsu || [])).filter(function (x) { return x.work_date === S.date && x.member_id === memberId; })[0];
    return { day: g ? g.day : 0, night: g ? g.night : 0 };
  }
  function applyReason(memberId) {
    var A = attPending();
    if (!A.reason) { toast("사유를 먼저 고르세요. 사유 없이 이름을 누르면 적용되지 않습니다."); return; }
    A.map[memberId] = A.reason;
    renderTab();
  }
  async function saveAtt() {
    var A = attPending();
    if (!Object.keys(A.map).length && !Object.keys(A.gongsu).length) { toast("바뀐 내용이 없습니다."); return; }
    var updates = {};
    Object.keys(A.map).forEach(function (m) { updates[m] = A.map[m]; });
    var gong = {};
    Object.keys(A.gongsu).forEach(function (m) { gong[m] = A.gongsu[m]; });
    try {
      if (Object.keys(updates).length) await S.adapter.saveAttendance(S.date, updates, "");
      if (Object.keys(gong).length) await S.adapter.saveGongsu(S.date, gong, "");
      toast("저장했습니다.");
      A.map = {}; A.gongsu = {};
      await W.load(true);
    } catch (e) { toast("저장하지 못했습니다."); }
  }

  /* ══════════════════════════════════════════════════════════
     9. 단가표 · 기준값 (명세 15장)
     ══════════════════════════════════════════════════════════ */
  function renderPrice() {
    var list = W.prices();
    var st = S.settings || {};
    var out = [];
    out.push('<div class="card"><div class="card-title">💴 품목별 단가표 <span class="sub">' + list.length + "품목</span></div>" +
      '<div class="note">대표단가는 모든 하역사 공통입니다. 특정 하역사만 다른 단가는 아래 <b>개별협상 단가</b>에 넣으면 그 하역사에만 적용됩니다(개별협상 &gt; 대표단가).</div>' +
      '<div class="tblwrap"><table><thead><tr><th>품목</th><th class="n">선내</th><th class="n">선측</th><th class="n">직하차</th><th class="n">직상차</th>' +
      '<th class="n">입고</th><th class="n">상차</th><th class="n">적출</th><th class="n">포장</th></tr></thead><tbody>' +
      list.map(function (p, i) {
        var e = p.etc || {};
        function c(k, v, etc) {
          return '<td class="n"><input class="num" style="min-height:34px;padding:4px 6px" data-p="' + i + '" data-k="' + k + '"' + (etc ? ' data-etc="1"' : "") + ' value="' + (v === null || v === undefined ? "" : v) + '"></td>';
        }
        return "<tr><td>" + esc(p.name) + "</td>" + c("ship", p.ship) + c("shore", p.shore) + c("ud", p.ud) + c("uu", p.uu) +
          c("inbound", p.inbound) + c("load", p.load) + c("pick", e.pick, 1) + c("pack", e.pack, 1) + "</tr>";
      }).join("") + "</tbody></table></div>" +
      '<div class="btnrow"><button class="btn pri" onclick="WUI.savePrices()">💾 단가표 저장</button></div></div>');

    /* 파이프 */
    var ps = st.pipe_settings || {};
    out.push('<div class="card"><div class="card-title">🔧 파이프 (BD·PS)</div><div class="grid2">' +
      '<div><label class="fld">육상 비율 (%)</label><input class="num" id="setShore" inputmode="decimal" value="' + esc(ps.shore_ratio === undefined ? 90 : ps.shore_ratio) + '"></div>' +
      '<div><label class="fld">선적할증 (%)</label><input class="num" id="setLoading" inputmode="decimal" value="' + esc(ps.loading_pct === undefined ? 8 : ps.loading_pct) + '"></div></div>' +
      '<div class="note">중량할증 구간(20·30·50·70·100%)은 작업마다 무게 행에서 고릅니다. 구간 경계 기준값은 현행 앱에 없어 비워 두었습니다.</div>' +
      '<div class="btnrow"><button class="btn sm pri" onclick="WUI.savePipe()">저장</button></div></div>');

    /* 대주코일 */
    var dj = st.daeju_prices || {};
    out.push('<div class="card"><div class="card-title">🌀 대주코일 (열연·냉연)</div>' +
      ["열연", "냉연"].map(function (k) {
        var d = dj[k] || {};
        return '<div class="subpanel"><b>' + k + '</b><div class="grid3">' +
          '<div><label class="fld">선내 단가</label><input class="num" id="dj_' + k + '_ship" inputmode="decimal" value="' + esc(d.ship || "") + '"></div>' +
          '<div><label class="fld">직상차 단가</label><input class="num" id="dj_' + k + '_direct" inputmode="decimal" value="' + esc(d.direct || "") + '"></div>' +
          '<div><label class="fld">중량할증 단가</label><input class="num" id="dj_' + k + '_weight" inputmode="decimal" value="' + esc(d.weight || "") + '"></div></div></div>';
      }).join("") +
      '<div><label class="fld">공휴할증률 (%)</label><input class="num" id="dj_holiday" inputmode="decimal" value="' + esc(dj.holiday_pct === undefined ? "" : dj.holiday_pct) + '" placeholder="50"></div>' +
      '<div class="btnrow"><button class="btn sm pri" onclick="WUI.saveDaeju()">저장</button></div></div>');

    /* 중기일용 · 라이싱 · 입고장 · 하역사 */
    out.push('<div class="card"><div class="card-title">🧰 중기일용 · 라이싱 · 입고장</div>' +
      '<label class="fld">중기일용 우천할증 (%)</label><input class="num" id="setMidiRain" value="' + esc((st.midi_defaults || {}).rain_pct === undefined ? 50 : (st.midi_defaults || {}).rain_pct) + '">' +
      '<label class="fld">라이싱 업체 <span class="unit">쉼표로 구분, 직급분 업체는 앞에 *</span></label>' +
      '<input id="setRice" value="' + esc((((st.rice_vendors) || ["삼양", "아람", "삼양산업", "태광"]).join(", "))) + '" placeholder="삼양, 아람, *삼양산업">' +
      '<label class="fld">울산 내 입고장 <span class="unit">여기 없는 입고장은 제외/0원 판정을 확인하세요</span></label>' +
      '<input id="setInbound" value="' + esc(((st.inbound_places || {}).inside || []).join(", ")) + '" placeholder="예) 울산 내 입고장 이름">' +
      '<label class="fld">롯데·팜한농 표기 <span class="unit">이름이 조금 달라도 포함되게 키워드로</span></label>' +
      '<input id="setExcl" value="' + esc(((st.inbound_places || {}).exclude || ["롯데", "팜한농", "한농"]).join(", ")) + '">' +
      '<label class="fld">하역사 목록 <span class="unit">추가하면 계산시트가 함께 생깁니다</span></label>' +
      '<input id="setStev" value="' + esc(W.stevNames().join(", ")) + '">' +
      '<div class="btnrow"><button class="btn sm pri" onclick="WUI.saveMisc()">저장</button></div></div>');

    /* 개별협상 단가 */
    out.push('<div class="card"><div class="card-title">🤝 하역사별 개별협상 단가</div>' +
      '<div class="note">개별협상 단가가 비어 있으면 대표단가를 씁니다. 단가를 직접 고친 작업은 자동 단가로 되돌리지 않고 화면에 <b>직접 수정</b> 표시가 남습니다.</div>' +
      '<div class="grid2"><div><label class="fld">하역사</label><input id="ovStev" list="stevList" value=""></div>' +
      '<div><label class="fld">품목</label><input id="ovItem" list="itemList" value=""></div>' +
      '<div><label class="fld">선내</label><input class="num" id="ovShip" inputmode="decimal"></div>' +
      '<div><label class="fld">선측</label><input class="num" id="ovShore" inputmode="decimal"></div></div>' +
      '<div class="btnrow"><button class="btn sm pri" onclick="WUI.saveOverride()">저장</button></div>' +
      '<div class="tblwrap"><table><thead><tr><th>하역사</th><th>품목</th><th class="n">선내</th><th class="n">선측</th><th></th></tr></thead><tbody>' +
      (function () {
        var rows = [];
        var ov = st.stev_overrides || {};
        Object.keys(ov).forEach(function (s) {
          Object.keys(ov[s] || {}).forEach(function (it) {
            var v = ov[s][it];
            rows.push("<tr><td>" + esc(s) + "</td><td>" + esc(it) + "</td><td class='n'>" + won(v.ship) + "</td><td class='n'>" + won(v.shore) +
              '</td><td class="no-print"><button class="btn sm danger" onclick="WUI.delOverride(\'' + esc(s) + "','" + esc(it) + "')\">삭제</button></td></tr>");
          });
        });
        return rows.join("") || '<tr><td colspan="5" class="empty">등록된 개별협상 단가가 없습니다.</td></tr>';
      })() + "</tbody></table></div></div>");

    /* 조합원 출생연도 (15장 빈칸) */
    out.push('<div class="card"><div class="card-title">🎂 조합원 출생연도 <span class="sub">나머지 동률 판정에만 사용</span></div>' +
      '<div class="note">현행 앱·DB에 출생연도가 없어 비어 있습니다. 채워 넣으면 1/N 나머지가 <b>결근일수 → 출생연도 → 명부 순서</b> 순서로 정해집니다. ' +
      '비어 있으면 명부 순서로 정하고 그 사실을 명세서에 표시합니다.</div>' +
      '<div class="grid3">' + W.MEMBERS.map(function (m) {
        return '<div><label class="fld">' + esc(m.ban + " " + m.name) + '</label><input class="num" inputmode="numeric" id="bd_' + m.id + '" value="' + esc(S.birth[m.id] || "") + '" placeholder="예) 1975"></div>';
      }).join("") + "</div>" +
      '<div class="btnrow"><button class="btn pri" onclick="WUI.saveBirth()">💾 출생연도 저장</button></div></div>');

    S.afterRender = bindPriceInputs;
    return out.join("");
  }
  function bindPriceInputs() {
    $$("[data-p]", document).forEach(function (el) {
      el.addEventListener("change", function () {
        var p = W.prices()[+el.dataset.p]; if (!p) return;
        if (el.dataset.etc) { p.etc = p.etc || {}; p.etc[el.dataset.k] = el.value === "" ? null : num(el.value); }
        else p[el.dataset.k] = el.value === "" ? null : num(el.value);
      });
    });
  }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  async function savePrices() { await S.adapter.savePrices(W.prices()); toast("단가표를 저장했습니다."); }
  async function savePipe() {
    await S.adapter.saveSetting("pipe_settings", { shore_ratio: num($("#setShore").value), loading_pct: num($("#setLoading").value) });
    toast("저장했습니다."); await W.load(true);
  }
  async function saveDaeju() {
    var val = { holiday_pct: num($("#dj_holiday").value) || 50 };
    ["열연", "냉연"].forEach(function (k) {
      val[k] = { ship: num($("#dj_" + k + "_ship").value), direct: num($("#dj_" + k + "_direct").value), weight: num($("#dj_" + k + "_weight").value) };
    });
    await S.adapter.saveSetting("daeju_prices", val); toast("저장했습니다."); await W.load(true);
  }
  async function saveMisc() {
    var rice = $("#setRice").value.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    await S.adapter.saveSetting("rice_vendors", rice);
    await S.adapter.saveSetting("midi_defaults", { rain_pct: num($("#setMidiRain").value) });
    await S.adapter.saveSetting("inbound_places", {
      inside: $("#setInbound").value.split(",").map(function (s) { return s.trim(); }).filter(Boolean),
      exclude: $("#setExcl").value.split(",").map(function (s) { return s.trim(); }).filter(Boolean)
    });
    await S.adapter.saveSetting("stevedore_list", $("#setStev").value.split(",").map(function (s) { return s.trim(); }).filter(Boolean));
    toast("저장했습니다."); await W.load(true);
  }
  async function saveOverride() {
    var stev = $("#ovStev").value.trim(), item = $("#ovItem").value.trim();
    if (!stev || !item) { toast("하역사와 품목을 입력해 주세요."); return; }
    var ov = JSON.parse(JSON.stringify(S.settings.stev_overrides || {}));
    ov[stev] = ov[stev] || {};
    ov[stev][item] = { ship: num($("#ovShip").value), shore: num($("#ovShore").value) };
    await S.adapter.saveSetting("stev_overrides", ov); toast("저장했습니다."); await W.load(true);
  }
  async function delOverride(stev, item) {
    var ov = JSON.parse(JSON.stringify(S.settings.stev_overrides || {}));
    if (ov[stev]) { delete ov[stev][item]; if (!Object.keys(ov[stev]).length) delete ov[stev]; }
    await S.adapter.saveSetting("stev_overrides", ov); toast("삭제했습니다."); await W.load(true);
  }
  async function saveBirth() {
    var val = {};
    W.MEMBERS.forEach(function (m) {
      var el = document.getElementById("bd_" + m.id);
      if (el && el.value.trim()) val[m.id] = parseInt(el.value, 10) || el.value.trim();
    });
    await S.adapter.saveSetting("roster_birth", val);
    toast("출생연도를 저장했습니다."); await W.load(true);
  }

  /* ── 등록 ───────────────────────────────────────────────── */
  function $(s) { return document.querySelector(s); }
  S.renderers.slip = renderSlip;
  S.renderers.month = renderMonth;
  S.renderers.retro = renderRetro;
  S.renderers.vessel = renderVessel;
  S.renderers.att = renderAtt;
  S.renderers.price = renderPrice;

  Object.assign(W, {
    printSlip: printSlip, csvSlip: csvSlip, editDeduction: editDeduction, saveDeduction: saveDeduction,
    printMonth: printMonth, csvMonth: csvMonth,
    printRetro: printRetro, csvRetro: csvRetro,
    setRetroYear: function (v) { S._year.year = v; S._year.data = null; renderTab(); },
    setRetroRate: function (v) { S._year.rate = v; renderTab(); },
    printVessel: printVessel, csvVessel: csvVessel,
    setVQ: function (v) { S._vq = v; renderTab(); var i = $("#tab-vessel input"); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); } },
    setReason: function (r) { attPending().reason = r; renderTab(); },
    setAttBan: function (b) { attPending().ban = b; renderTab(); },
    applyReason: applyReason, saveAtt: saveAtt,
    resetAtt: function () { S._att = { reason: "", ban: attPending().ban, map: {}, gongsu: {} }; renderTab(); },
    toggleGongsu: function (m, k) {
      var A = attPending();
      var g = A.gongsu[m] || (A.gongsu[m] = Object.assign({ day: 0, night: 0 }, gongsuOf(m)));
      g[k] = g[k] ? 0 : 1;
      renderTab();
    },
    resetDayAtt: async function () {
      if (!(await W.askConfirm(S.date + " 출근 기록을 모두 지울까요?", "지우기"))) return;
      await S.adapter.resetAttendance(S.date);
      S._att = { reason: "", ban: attPending().ban, map: {}, gongsu: {} };
      await W.load(true);
    },
    addPeriod: async function () {
      var p = { member_id: $("#pdMem").value, ban: (W.MEM_INDEX[$("#pdMem").value] || {}).ban || "", status: $("#pdStatus").value,
        start_date: $("#pdStart").value, end_date: $("#pdEnd").value, work_date: S.date };
      if (!p.start_date || !p.end_date || p.start_date > p.end_date) { toast("기간을 확인해 주세요."); return; }
      await S.adapter.addPeriod(p);
      toast("기간을 등록했습니다."); await W.load(true);
    },
    delPeriod: async function (id) {
      if (!(await W.askConfirm("이 기간 등록을 삭제할까요?", "삭제"))) return;
      await S.adapter.deletePeriod(id); await W.load(true);
    },
    savePrices: savePrices, savePipe: savePipe, saveDaeju: saveDaeju, saveMisc: saveMisc,
    saveOverride: saveOverride, delOverride: delOverride, saveBirth: saveBirth
  });
})();
