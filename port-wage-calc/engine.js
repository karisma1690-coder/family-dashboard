/* ══════════════════════════════════════════════════════════════════════
   임금·명세서 계산 엔진 (2026-12-14 명세서 v2)
   미니앱(index.html)과 웹버전(port-wage-calc/index.html)이 이 파일 하나를 함께 쓴다.
   - 금액 계산은 언제나 여기서만 한다. 화면 미리보기 = 저장 금액.
   - 규칙은 「임금·명세서 계산 명세」1~15장. 저장된 옛 금액은 건드리지 않는다.
   ══════════════════════════════════════════════════════════════════════ */
(function (root) {
  "use strict";

  /* ── 할증률 (명세 7·8·9·10·11장) ───────────────────────────── */
  var RATE = {
    night: 50,      // 야간 +50%
    deep: 60,       // 심야 +60%
    holiday: 50,    // 휴일·공휴 +50%
    rain: 50,       // 우천 +50%
    heatwave: 50,   // 폭염 +50% (주간 물량)
    heat: 10,       // 혹서 +10%
    cold: 10,       // 혹한 +10%
    struct: 9,      // 구조 +9% (선내단가)
    dust: 20,       // 분진 +20% (선내만)
    hard: 30,       // 난작업 +30% (선내만)
    midiRain: 50    // 중기일용 우천 +50%
  };
  var DEFAULTS = {
    shoreRatio: 90,     // 파이프 육상 = 선내단가의 90%
    pipeLoading: 8,     // 파이프 선적할증 8%
    daejuHoliday: 50,   // 대주코일 공휴할증률
    midiHoliday: 50
  };
  /* 울산 외 입고장 — 입고비가 발생하지 않는다 */
  var OUTSIDE_PLACES = ["울산외", "울산 외", "외지", "부산", "포항", "온산", "양산", "김해", "경주", "대구"];
  /* 롯데·팜한농 — 입고비가 발생하지만 합계에서 제외(육운연락소가 가져감) */
  var EXCLUDE_PLACES = ["롯데", "팜한농", "팜한녹", "한농"];

  var KIND_TXT = {
    both: "본선 양하·선적", ship: "선내", shore: "선측(육상)", ud: "직하차",
    uu: "직상차", in: "하차입고", load: "상차", pick: "적출", pack: "포장"
  };
  var MODE_TXT = {
    bulk: "물량", pipe: "파이프", daeju: "대주코일", vehicle: "차량·장비",
    equip: "장비", midi: "중기일용", labor: "일용", grade: "라이싱·직급분"
  };
  var VCLASS_TXT = { discharge: "양하", load: "선적", unknown: "미분류" };

  /* ── 숫자·표기 ─────────────────────────────────────────────── */
  function num(v) {
    if (v === null || v === undefined || v === "") return 0;
    if (typeof v === "number") return isFinite(v) ? v : 0;
    var s = String(v).replace(/,/g, "").replace(/\s/g, "");
    var n = parseFloat(s);
    return isFinite(n) ? n : 0;
  }
  function isBlank(v) { return v === null || v === undefined || String(v).trim() === ""; }
  function halfUp(x) { return Math.floor(num(x) + 0.5); }
  function won(v) { return Math.round(num(v)).toLocaleString("ko-KR"); }
  function qty(v) {
    var n = num(v);
    if (!n) return "0";
    return (Math.round(n * 1000) / 1000).toLocaleString("ko-KR");
  }
  function pct(v) { return (Math.round(num(v) * 100) / 100) + "%"; }
  function esc(s) {
    return String(s === null || s === undefined ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function normPlace(s) { return String(s || "").replace(/\s/g, "").toLowerCase(); }
  function inboundClass(place) {
    var p = normPlace(place);
    if (!p) return "inside";
    for (var i = 0; i < EXCLUDE_PLACES.length; i++) if (p.indexOf(normPlace(EXCLUDE_PLACES[i])) >= 0) return "exclude";
    for (var j = 0; j < OUTSIDE_PLACES.length; j++) if (p.indexOf(normPlace(OUTSIDE_PLACES[j])) >= 0) return "outside";
    return "inside";
  }
  function vesselClass(it) {
    var m = (it && it.meta) || {};
    var v = String(m.vessel_class || "").toLowerCase();
    if (v === "discharge" || v === "load") return v;
    return "unknown";
  }

  /* ── 구성 금액 담기 ───────────────────────────────────────── */
  function Pusher() {
    this.parts = []; this.included = 0; this.excluded = 0;
  }
  Pusher.prototype.add = function (label, amt, opt) {
    opt = opt || {};
    var a = halfUp(amt);
    if (!a) return;
    var which = opt.exclude ? "excluded" : "included";
    this[which] += a;
    this.parts.push({ label: label, amount: a, exclude: !!opt.exclude, kind: opt.kind || "base", note: opt.note || "" });
  };
  Pusher.prototype.push = function (label, amt, kind) { this.add(label, amt, { kind: kind }); };
  Pusher.prototype.out = function () {
    return { parts: this.parts, included: this.included, excluded: this.excluded, amount: this.included };
  };

  /* ── 물량(선내·선측·분진·난작업·상차·입고) ─────────────────── */
  function calcBulk(it, opt) {
    it = it || {}; var m = it.meta || {}; var P = new Pusher();
    var err = [], warn = [];
    var ton = num(it.tonnage), rate = num(it.unit_price);
    var manual = num(m.manual_amount);
    var kind = it.work_kind || "both";
    var shoreOn = !!m.shore_on, shoreLink = m.shore_link !== false;
    var shoreTon = shoreOn ? (shoreLink ? ton : num(m.shore_ton)) : 0;
    var shoreRate = num(m.shore_rate);
    var dustTon = num(m.dust_ton), hardTon = num(m.hard_ton);
    /* 작업구분 자체가 하차입고인 항목도 입고장 판정을 따른다 */
    var inCls = inboundClass(m.inbound_place);
    var mainExcl = kind === "in" && inCls === "exclude";
    var mainSkip = kind === "in" && inCls === "outside";

    if (manual > 0) {
      /* 금액 직접 입력 — 정산표 금액 그대로. 다른 구성과 겹치면 확인을 받는다 */
      P.add("금액 직접 입력", manual, { kind: "manual" });
      var extraSum = ton * rate + (shoreOn ? shoreTon * shoreRate : 0)
        + dustTon * rate * RATE.dust / 100 + hardTon * rate * RATE.hard / 100
        + num(it.night_ton) * rate * RATE.night / 100 + num(it.midnight_ton) * rate * RATE.deep / 100
        + num(it.holiday_ton) * rate * RATE.holiday / 100;
      if (extraSum > 0) warn.push("금액을 직접 입력했고 다른 계산도 함께 있습니다. 미리보기를 확인해 주세요.");
      return finish(P, err, warn, { ton: ton });
    }

    /* 선내 기본 */
    var mainLabel = kind === "shore" ? "선측 기본" : kind === "in" ? "입고 기본" : kind === "load" ? "상차 기본" :
      kind === "ud" ? "직하차 기본" : kind === "uu" ? "직상차 기본" : kind === "pick" ? "적출 기본" :
      kind === "pack" ? "포장 기본" : "선내 기본";
    if (ton > 0 && rate > 0 && !mainSkip) {
      P.add(mainLabel, ton * rate, { kind: "base", exclude: mainExcl });
    } else if (ton > 0 && rate <= 0) {
      err.push("단가가 비어 있어 0원으로 저장할 수 없습니다. 단가를 입력해 주세요.");
    }
    /* 선측 */
    if (shoreOn) {
      if (shoreTon > 0 && shoreRate <= 0) err.push("선측 단가를 입력해 주세요.");
      if (shoreTon > 0 && shoreRate > 0) P.add("선측 기본 (선측 톤수 × 선측단가)", shoreTon * shoreRate, { kind: "base" });
    }
    /* 분진·난작업 — 선내만, 선내단가 기준 */
    if (dustTon > 0) {
      if (dustTon > ton) err.push("분진 적용 톤수가 선내 톤수보다 많습니다.");
      else P.add("분진할증 +20% (선내)", dustTon * rate * RATE.dust / 100, { kind: "sur" });
    }
    if (hardTon > 0) {
      if (hardTon > ton) err.push("난작업 적용 톤수가 선내 톤수보다 많습니다.");
      else P.add("난작업할증 +30% (선내)", hardTon * rate * RATE.hard / 100, { kind: "sur" });
    }
    /* 시간 할증 — 기본 단가 기준, 할증분만 더한다 */
    var night = num(it.night_ton), deep = num(it.midnight_ton), hol = num(it.holiday_ton);
    if (night + deep > ton + 0.0001) err.push("야간 + 심야 적용 톤수가 작업 톤수보다 많습니다.");
    var mainOpt = { kind: "sur", exclude: mainExcl };
    if (night > 0) P.add("야간할증 +50%", night * rate * RATE.night / 100, mainOpt);
    if (deep > 0) P.add("심야할증 +60%", deep * rate * RATE.deep / 100, mainOpt);
    if (hol > 0) P.add("휴일할증 +50%", hol * rate * RATE.holiday / 100, mainOpt);
    var rain = num(m.rain_ton);
    if (rain > 0) P.add("우천할증 +50%", rain * rate * RATE.rain / 100, mainOpt);
    var hw = num(m.heatwave_ton) || (m.heatwave ? ton : 0);
    if (hw > 0) P.add("폭염할증 +50%", hw * rate * RATE.heatwave / 100, mainOpt);
    var ht = num(it.heat_ton);
    if (ht > 0) P.add("혹서할증 +10%", ht * rate * RATE.heat / 100, mainOpt);
    var cd = num(m.cold_ton) || (m.cold ? ton : 0);
    if (cd > 0) P.add("혹한할증 +10%", cd * rate * RATE.cold / 100, mainOpt);
    var st = num(m.struct_ton) || (m.struct ? ton : 0);
    if (st > 0) P.add("구조할증 +9% (선내)", st * (num(m.ship_rate) || rate) * RATE.struct / 100, mainOpt);

    /* 상차 칩 */
    if (m.load_on) {
      var lTon = num(m.load_ton), lRate = num(m.load_rate);
      if (kind === "load") err.push("작업구분이 상차인 항목에 상차 칩을 켜면 이중으로 더해집니다. 칩을 끄거나 작업구분을 바꿔 주세요.");
      if (lTon <= 0) err.push("상차 칩 톤수가 0입니다. 톤수를 입력해 주세요.");
      if (ton > 0 && lTon > ton + 0.0001) err.push("상차 칩 톤수가 작업 톤수보다 많습니다.");
      if (lRate <= 0 && lTon > 0) err.push("상차 단가를 입력해 주세요.");
      if (num(m.load_night) + num(m.load_deep) > lTon + 0.0001) err.push("상차 야간 + 심야 톤수가 상차 톤수보다 많습니다.");
      P.add("상차 기본 (상차 톤수 × 상차단가)", lTon * lRate, { kind: "base" });
      if (num(m.load_night) > 0) P.add("상차 야간 +50%", num(m.load_night) * lRate * RATE.night / 100, { kind: "sur" });
      if (num(m.load_deep) > 0) P.add("상차 심야 +60%", num(m.load_deep) * lRate * RATE.deep / 100, { kind: "sur" });
      if (num(m.load_hol) > 0) P.add("상차 휴일 +50%", num(m.load_hol) * lRate * RATE.holiday / 100, { kind: "sur" });
    }
    /* 입고 칩 — 울산 내만 포함, 롯데·팜한농은 제외액, 울산 외는 0원 */
    if (m.in_on) {
      var iTon = num(m.in_ton), iRate = num(m.in_rate);
      inCls = inboundClass(m.inbound_place);
      if (kind === "in") err.push("작업구분이 하차입고인 항목에 입고 칩을 켜면 이중으로 더해집니다. 칩을 끄거나 작업구분을 바꿔 주세요.");
      if (iTon <= 0) err.push("입고 칩 톤수가 0입니다. 톤수를 입력해 주세요.");
      if (ton > 0 && iTon > ton + 0.0001) err.push("입고 칩 톤수가 작업 톤수보다 많습니다.");
      if (iRate <= 0 && iTon > 0) err.push("입고 단가를 입력해 주세요.");
      if (num(m.in_night) + num(m.in_deep) > iTon + 0.0001) err.push("입고 야간 + 심야 톤수가 입고 톤수보다 많습니다.");
      var ex = inCls !== "inside";
      var pfx = inCls === "exclude" ? "입고(롯데·팜한농 제외) " : (inCls === "outside" ? "입고(울산 외 0원) " : "입고 ");
      if (inCls !== "outside") {
        P.add(pfx + "기본", iTon * iRate, { kind: "base", exclude: ex });
        if (num(m.in_night) > 0) P.add(pfx + "야간 +50%", num(m.in_night) * iRate * RATE.night / 100, { exclude: ex, kind: "sur" });
        if (num(m.in_deep) > 0) P.add(pfx + "심야 +60%", num(m.in_deep) * iRate * RATE.deep / 100, { exclude: ex, kind: "sur" });
        if (num(m.in_hol) > 0) P.add(pfx + "휴일 +50%", num(m.in_hol) * iRate * RATE.holiday / 100, { exclude: ex, kind: "sur" });
      } else if (iTon * iRate > 0) {
        P.add("입고 발생액 (울산 외 — 합계 0원)", 0);
        warn.push("울산 외 입고장이라 입고비가 발생하지 않습니다(합계 0원).");
      }
    }
    return finish(P, err, warn, { ton: ton, inbound_class: inCls, shore_ton: shoreTon, dust_ton: dustTon, hard_ton: hardTon });
  }

  /* ── 파이프 BD·PS ─────────────────────────────────────────── */
  function pipeRows(m) {
    var rows = Array.isArray(m.rows) ? m.rows : null;
    if (rows && rows.length) return rows.map(function (r) { return r || {}; });
    /* 예전 저장 모양 → 한 줄로 */
    var has = num(m.bd_ship_qty) || num(m.bd_shore_qty) || num(m.pcs_ship_qty) || num(m.pcs_shore_qty)
      || num(m.ship_ton) || num(m.shore_ton) || num(m.bd_ship_rate) || num(m.pcs_ship_rate) || num(m.ship_rate);
    if (!has) return [];
    return [{
      weight: num(m.weight_pct),
      bd_ship: num(m.bd_ship_qty), bd_shore: num(m.bd_shore_qty),
      pcs_ship: num(m.pcs_ship_qty), pcs_shore: num(m.pcs_shore_qty),
      ton_ship: num(m.ship_ton), ton_shore: num(m.shore_ton),
      night_ship: num(m.pipe_night_ship), night_shore: num(m.pipe_night_shore),
      deep_ship: num(m.pipe_deep_ship), deep_shore: num(m.pipe_deep_shore)
    }];
  }

  function calcPipe(it, opt) {
    it = it || {}; var m = it.meta || {}; var P = new Pusher(); var err = [], warn = [];
    var ratio = num(m.shore_ratio) || (opt && num(opt.shoreRatio)) || DEFAULTS.shoreRatio;
    var loadPct = num(m.loading_pct) || (opt && num(opt.pipeLoading)) || DEFAULTS.pipeLoading;
    var bdRate = num(m.bd_ship_rate), pcsRate = num(m.pcs_ship_rate), tonRate = num(m.ship_rate);
    var rows = pipeRows(m);
    var stats = { bd_ship: 0, bd_shore: 0, pcs_ship: 0, pcs_shore: 0, ship_qty: 0, shore_qty: 0 };
    var base = 0, weightSum = 0, loadingSum = 0, nightSum = 0, deepSum = 0;
    rows.forEach(function (r, idx) {
      var bs = num(r.bd_ship), bsh = num(r.bd_shore), ps = num(r.pcs_ship), psh = num(r.pcs_shore);
      var ts = num(r.ton_ship), tsh = num(r.ton_shore);
      var shipBase = bs * bdRate + ps * pcsRate + ts * tonRate;
      var shoreBase = (bsh * bdRate + psh * pcsRate + tsh * tonRate) * ratio / 100;
      var units = bs + ps + ts;
      var shoreUnits = bsh + psh + tsh;
      if (units > 0 && shipBase <= 0) err.push((idx + 1) + "번째 줄: 선내 단가를 입력해 주세요.");
      if (shoreUnits > 0 && shoreBase <= 0) err.push((idx + 1) + "번째 줄: 육상단가(선내단가의 " + ratio + "%)를 확인해 주세요.");
      var ns = num(r.night_ship), ds = num(r.deep_ship), nsh = num(r.night_shore), dsh = num(r.deep_shore);
      if (ns + ds > units + 0.0001) err.push((idx + 1) + "번째 줄: 선내 야간 + 심야 개수가 작업 개수보다 많습니다.");
      if (nsh + dsh > shoreUnits + 0.0001) err.push((idx + 1) + "번째 줄: 육상 야간 + 심야 개수가 작업 개수보다 많습니다.");
      stats.bd_ship += bs; stats.bd_shore += bsh; stats.pcs_ship += ps; stats.pcs_shore += psh;
      stats.ship_qty += units; stats.shore_qty += shoreUnits;
      base += shipBase + shoreBase;
      weightSum += shipBase * num(r.weight) / 100;
      loadingSum += shipBase * loadPct / 100;
      var avgShip = units > 0 ? shipBase / units : 0;
      var avgShore = shoreUnits > 0 ? shoreBase / shoreUnits : 0;
      nightSum += ns * avgShip * RATE.night / 100 + nsh * avgShore * RATE.night / 100;
      deepSum += ds * avgShip * RATE.deep / 100 + dsh * avgShore * RATE.deep / 100;
    });
    if (base > 0) P.add("선내·육상 기본", base, { kind: "base" });
    if (weightSum > 0) P.add("중량할증 (선내만)", weightSum, { kind: "sur" });
    if (loadingSum > 0) P.add("선적할증 " + pct(loadPct) + " (선내만)", loadingSum, { kind: "sur" });
    if (nightSum > 0) P.add("야간할증 +50% (선내·육상)", nightSum, { kind: "sur" });
    if (deepSum > 0) P.add("심야할증 +60% (선내·육상)", deepSum, { kind: "sur" });
    var wx = m.weather || {};
    var pair = base;
    var wxl = { rain: "우천", heatwave: "폭염", searing: "혹서", cold: "혹한", holiday: "주말·휴일" };
    Object.keys(wxl).forEach(function (k) {
      var p = num(wx[k]);
      if (p > 0) P.add(wxl[k] + "할증 +" + p + "%", pair * p / 100, { kind: "sur" });
    });
    var midiSum = 0, midiRows = Array.isArray(m.midi) ? m.midi : [];
    midiRows.forEach(function (r) { midiSum += num(r && r.cnt) * num(r && r.rate); });
    if (midiSum > 0) P.add("모선 중기일용", midiSum, { kind: "base" });
    if (!rows.length) warn.push("파이프 작업 수량이 비어 있습니다.");
    return finish(P, err, warn, { ship_qty: stats.ship_qty, shore_qty: stats.shore_qty, bd_ship: stats.bd_ship, pcs_ship: stats.pcs_ship, shore_only: stats.ship_qty <= 0 && stats.shore_qty > 0 });
  }

  /* ── 대주코일 (열연·냉연) ─────────────────────────────────── */
  function calcDaeju(it, opt) {
    it = it || {}; var m = it.meta || {}; var P = new Pusher(); var err = [], warn = [];
    var ton = num(it.tonnage);
    var ship = num(m.ship_rate), direct = num(m.direct_rate), weight = num(m.weight_rate);
    var sumRate = ship + direct + weight;
    var holPct = m.holiday_pct === undefined || m.holiday_pct === "" ? ((opt && num(opt.daejuHoliday)) || DEFAULTS.daejuHoliday) : num(m.holiday_pct);
    if (ton > 0 && sumRate <= 0) err.push("대주코일 단가(선내·직상차·중량할증)를 입력해 주세요.");
    if (ton > 0) P.add("기본금액 (톤수 × 합계단가 " + won(sumRate) + "원)", ton * sumRate, { kind: "base" });
    var holTon = num(it.holiday_ton);
    if (holTon > 0) P.add("공휴할증 +" + holPct + "% (선내+직상차 기준, 중량할증 제외)", holTon * (ship + direct) * holPct / 100, { kind: "sur" });
    if (holTon > ton + 0.0001) err.push("공휴 적용 톤수가 작업 톤수보다 많습니다.");
    var night = num(it.night_ton), deep = num(it.midnight_ton);
    if (night + deep > ton + 0.0001) err.push("야간 + 심야 적용 톤수가 작업 톤수보다 많습니다.");
    if (night > 0) P.add("야간할증 +50% (합계단가 기준)", night * sumRate * RATE.night / 100, { kind: "sur" });
    if (deep > 0) P.add("심야할증 +60% (합계단가 기준)", deep * sumRate * RATE.deep / 100, { kind: "sur" });
    if (num(m.rain_ton) > 0) P.add("우천할증 +50% (합계단가 기준)", num(m.rain_ton) * sumRate * RATE.rain / 100, { kind: "sur" });
    if (m.load_on) err.push("대주코일은 직상차가 기본금액에 들어 있어 상차 칩을 켜면 이중 계산됩니다.");
    if (direct > 0) warn.push("직상차 단가가 기본금액에 포함되어 있습니다(상차 따로 계산하지 않음).");
    return finish(P, err, warn, { ton: ton, sum_rate: sumRate });
  }

  /* ── 중기일용 ─────────────────────────────────────────────── */
  function midiRows(m) {
    var rows = Array.isArray(m.rows) ? m.rows : null;
    if (rows && rows.length) return rows.map(function (r) { return r || {}; });
    if (num(m.qty) || num(m.rate)) return [{ role: "장비", name: m.midi_name || "중기", qty: num(m.qty), rate: num(m.rate) }];
    return [];
  }
  function calcMidi(it) {
    it = it || {}; var m = it.meta || {}; var P = new Pusher(); var err = [], warn = [];
    var rows = midiRows(m), base = 0, head = { equip: 0, daily: 0, liaison: 0 };
    rows.forEach(function (r) {
      var q = num(r.qty), rt = num(r.rate);
      var role = r.role || "장비";
      if (q > 0 && rt <= 0) err.push("중기일용 단가가 비어 있습니다(0원 저장 불가).");
      base += q * rt;
      if (role === "장비") head.equip += q; else if (role === "연락원") head.liaison += q; else head.daily += q;
    });
    if (base > 0) P.add("중기일용 기본", base, { kind: "base" });
    var sc = m.surch || {};
    var names = { night: "야간", deep: "심야", holiday: "공휴·휴일", heatwave: "폭염", rain: "우천" };
    Object.keys(names).forEach(function (k) {
      var p = num(sc[k]);
      if (p > 0) P.add(names[k] + "할증 +" + p + "%", base * p / 100, { kind: "sur" });
    });
    if (m.rain_on) P.add("우천할증 +50%", base * RATE.midiRain / 100, { kind: "sur" });
    return finish(P, err, warn, { head: head, rows: rows.length });
  }

  /* ── 일용(일당 × 시간) ────────────────────────────────────── */
  function calcLabor(it) {
    it = it || {}; var P = new Pusher(); var err = [], warn = [];
    var workers = num(it.workers), wage = num(it.daily_rate), h = it.hours || {};
    if (workers > 0 && wage <= 0) err.push("1일 일당을 입력해 주세요(0원 저장 불가).");
    var hours = num(h.day) + num(h.night) * 1.5 + num(h.deep) * 1.6 + num(h.hol) * 0.5;
    var amt = workers * (wage / 8) * hours;
    if (amt > 0) P.add("일용 " + qty(workers) + "명 × 일당 " + won(wage) + "원 × " + qty(hours) + "시간", amt, { kind: "base" });
    return finish(P, err, warn, { workers: workers, hours: hours });
  }

  /* ── 차량·장비 (RT × 단가) ────────────────────────────────── */
  function calcVehicle(it) {
    it = it || {}; var m = it.meta || {}; var P = new Pusher(); var err = [], warn = [];
    var q = num(m.qty), rt = num(m.rate);
    if (q > 0 && rt <= 0) err.push("RT 단가를 입력해 주세요(0원 저장 불가).");
    var base = q * rt;
    if (base > 0) P.add((m.roro_work || m.vehicle_kind || "차량·장비") + " " + qty(q) + "RT × " + won(rt) + "원", base, { kind: "base" });
    var names = { night: "야간", deep: "심야", heatwave: "폭염", rain: "우천", holiday: "휴일·공휴", cold: "혹한" };
    var sc = m.surch || {};
    Object.keys(names).forEach(function (k) {
      var p = num(sc[k]);
      if (p > 0) P.add(names[k] + "할증 +" + p + "%", base * p / 100, { kind: "sur" });
    });
    return finish(P, err, warn, { qty: q });
  }

  /* ── 라이싱·직급분 ────────────────────────────────────────── */
  function calcGrade(it) {
    it = it || {}; var m = it.meta || {}; var P = new Pusher(); var err = [], warn = [];
    var q = num(m.qty), rt = num(m.rate);
    if (q > 0 && rt <= 0) err.push("단가를 입력해 주세요(0원 저장 불가).");
    if (q * rt > 0) P.add((m.rank_pay ? "직급분" : "라이싱") + " " + qty(q) + " × " + won(rt) + "원", q * rt, { kind: "base" });
    return finish(P, err, warn, { qty: q, rank_pay: !!m.rank_pay });
  }

  function finish(P, err, warn, info) {
    var o = P.out();
    o.errors = err; o.warnings = warn; o.info = info || {};
    return o;
  }

  /* 작업 하나의 금액 — 화면 미리보기와 저장이 같은 값을 쓴다 */
  function calcItem(it, opt) {
    it = it || {};
    var mode = it.work_mode || "bulk";
    var r;
    if (mode === "pipe") r = calcPipe(it, opt);
    else if (mode === "daeju") r = calcDaeju(it, opt);
    else if (mode === "midi") r = calcMidi(it);
    else if (mode === "labor") r = calcLabor(it);
    else if (mode === "vehicle" || mode === "equip") r = calcVehicle(it);
    else if (mode === "grade") r = calcGrade(it);
    else r = calcBulk(it, opt);
    r.mode = mode;
    r.vclass = vesselClass(it);
    r.qty_label = qtyLabel(it, r);
    return r;
  }

  function qtyLabel(it, r) {
    var m = it.meta || {};
    if (it.work_mode === "pipe") {
      var f = r.info || {};
      var t = "BD 선내 " + qty(f.bd_ship || 0) + " · PCS 선내 " + qty(f.pcs_ship || 0);
      if ((f.shore_qty || 0) > 0) t += " (육상 " + qty(f.shore_qty) + ")";
      return t;
    }
    if (it.work_mode === "vehicle" || it.work_mode === "equip") return qty(m.qty) + (m.unit || "RT");
    if (it.work_mode === "midi") { var h = (r.info && r.info.head) || {}; return "장비 " + qty(h.equip || 0) + " · 일용 " + qty(h.daily || 0) + (h.liaison ? " · 연락원 " + qty(h.liaison) : ""); }
    if (it.work_mode === "labor") return qty(it.workers) + "명";
    if (it.work_mode === "daeju" || it.work_mode === "grade") return qty(it.work_mode === "grade" ? m.qty : it.tonnage);
    var parts = [];
    if (num(it.tonnage) > 0) parts.push(qty(it.tonnage) + "톤");
    if (m.load_on) parts.push("상차 " + qty(m.load_ton) + "톤");
    if (m.in_on) parts.push("입고 " + qty(m.in_ton) + "톤");
    return parts.join(" · ");
  }

  /* ── 시간(초) 없는 날짜 도우미 ────────────────────────────── */
  function daysInMonth(ym) {
    var p = String(ym).split("-"), y = +p[0], mo = +p[1];
    return new Date(y, mo, 0).getDate();
  }
  function ymOf(d) { return String(d || "").slice(0, 7); }
  function monthDates(ym) {
    var n = daysInMonth(ym), out = [];
    for (var i = 1; i <= n; i++) out.push(ym + "-" + (i < 10 ? "0" : "") + i);
    return out;
  }

  /* ── 1/N 배분과 나머지 (명세 6.1·6.2) ─────────────────────── */
  function distribute(total, members, ctx) {
    members = (members || []).slice();
    var n = members.length;
    total = Math.round(num(total));
    if (n <= 0) return { per: 0, rest: 0, member: "", reason: "", map: {} };
    var per = Math.floor(total / n);
    var rest = total - per * n;
    var map = {};
    members.forEach(function (id) { map[id] = per; });
    var pick = null, reason = "";
    if (rest > 0) {
      pick = pickRemainder(members, ctx || {});
      if (pick && pick.member) { map[pick.member] = (map[pick.member] || 0) + rest; reason = pick.reason; }
    }
    return { per: per, rest: rest, member: pick ? pick.member : "", reason: reason, map: map };
  }

  /* ① 월 결근일수 최다 ② 출생연도 이른 순 ③ 명부 순서(fallback 표시) */
  function pickRemainder(members, ctx) {
    var absent = ctx.absent || {}, birth = ctx.birth || {}, order = ctx.order || {};
    var list = members.slice().sort(function (a, b) {
      var da = num(absent[a]), db = num(absent[b]);
      if (da !== db) return db - da;
      var ba = birth[a] === undefined || birth[a] === null || birth[a] === "" ? null : num(birth[a]);
      var bb = birth[b] === undefined || birth[b] === null || birth[b] === "" ? null : num(birth[b]);
      if (ba !== null && bb !== null && ba !== bb) return ba - bb;      // 이른 출생연도 = 나이 많음
      if (ba !== null && bb === null) return -1;
      if (ba === null && bb !== null) return 1;
      var oa = order[a] === undefined ? 9999 : num(order[a]);
      var ob = order[b] === undefined ? 9999 : num(order[b]);
      return oa - ob;
    });
    var top = list[0];
    if (!top) return null;
    var tieAbsent = list.filter(function (m) { return num(absent[m]) === num(absent[top]); });
    if (tieAbsent.length === 1) return { member: top, reason: "월 결근일수 최다" };
    var withBirth = tieAbsent.filter(function (m) { return birth[m] !== undefined && birth[m] !== null && birth[m] !== ""; });
    if (withBirth.length === tieAbsent.length) {
      var minB = Math.min.apply(null, withBirth.map(function (m) { return num(birth[m]); }));
      var tieBirth = withBirth.filter(function (m) { return num(birth[m]) === minB; });
      if (tieBirth.length === 1) return { member: tieBirth[0], reason: "출생연도가 가장 이름" };
      return { member: top, reason: "결근·출생연도 동률 → 명부 순서(fallback)" };
    }
    return { member: top, reason: "출생연도 미입력 → 명부 순서(fallback)" };
  }

  /* 하루치 집계 */
  function dayTotals(items) {
    var t = { amount: 0, excluded: 0, tonnage: 0, count: 0, by_stev: {}, by_mode: {} };
    (items || []).forEach(function (it) {
      var r = it._calc || calcItem(it);
      var a = it.amount !== undefined && it.amount !== null && !isNaN(num(it.amount)) && it.amount !== "" ? Math.round(num(it.amount)) : r.included;
      t.amount += a;
      t.count += 1;
      t.tonnage += num(it.tonnage) + (it.meta && it.meta.load_on ? num(it.meta.load_ton) : 0) + (it.meta && it.meta.in_on ? num(it.meta.in_ton) : 0);
      var s = it.stevedore || "";
      t.by_stev[s] = (t.by_stev[s] || 0) + a;
      var md = it.work_mode || "bulk";
      t.by_mode[md] = (t.by_mode[md] || 0) + a;
    });
    return t;
  }

  /* 하역사별 계산시트 (명세 4장) */
  function stevedoreSheets(items, names) {
    var sheets = {};
    function sheet(n) {
      if (!sheets[n]) sheets[n] = { name: n, days: {}, monthTotal: 0, grandTotal: 0, count: 0, tonnage: 0 };
      return sheets[n];
    }
    (names || []).forEach(sheet);
    (items || []).forEach(function (it) {
      var n = it.stevedore || "(하역사 없음)";
      var s = sheet(n);
      var a = Math.round(num(it.amount));
      var d = it.work_date;
      if (!s.days[d]) s.days[d] = { date: d, amount: 0, count: 0, tonnage: 0 };
      s.days[d].amount += a;
      s.days[d].count += 1;
      s.days[d].tonnage += num(it.tonnage);
      s.monthTotal += a;
      s.count += 1;
      s.tonnage += num(it.tonnage);
    });
    var list = Object.keys(sheets).map(function (k) {
      var s = sheets[k];
      s.grandTotal = s.monthTotal;
      s.dayList = Object.keys(s.days).sort().map(function (d) { return s.days[d]; });
      return s;
    });
    list.sort(function (a, b) { return b.monthTotal - a.monthTotal || a.name.localeCompare(b.name); });
    return list;
  }

  /* 모선 보고서 (명세 6.4) */
  function vesselReport(items) {
    var groups = {}, order = [];
    (items || []).forEach(function (it) {
      var v = String(it.vessel || "").trim() || "(모선 미지정)";
      if (!groups[v]) { groups[v] = { vessel: v, discharge: null, load: null, unknown: null, all: null, dates: {} }; order.push(v); }
      var g = groups[v];
      var cls = vesselClass(it);
      var a = Math.round(num(it.amount));
      var ton = num(it.tonnage) + (it.meta && it.meta.load_on ? num(it.meta.load_ton) : 0) + (it.meta && it.meta.in_on ? num(it.meta.in_ton) : 0);
      if (!g[cls]) g[cls] = { tonnage: 0, amount: 0, count: 0, dates: [] };
      g[cls].tonnage += ton; g[cls].amount += a; g[cls].count += 1;
      if (g[cls].dates.indexOf(it.work_date) < 0) g[cls].dates.push(it.work_date);
      if (!g.all) g.all = { tonnage: 0, amount: 0, count: 0, dates: [] };
      g.all.tonnage += ton; g.all.amount += a; g.all.count += 1;
      if (g.all.dates.indexOf(it.work_date) < 0) g.all.dates.push(it.work_date);
      g.dates[it.work_date] = 1;
    });
    var totals = { discharge: blank(), load: blank(), unknown: blank(), all: blank() };
    function blank() { return { tonnage: 0, amount: 0, count: 0, dates: [] }; }
    var list = order.map(function (v) {
      var g = groups[v];
      ["discharge", "load", "unknown"].forEach(function (c) {
        if (!g[c]) return;
        totals[c].tonnage += g[c].tonnage; totals[c].amount += g[c].amount; totals[c].count += g[c].count;
      });
      totals.all.tonnage += g.all.tonnage; totals.all.amount += g.all.amount; totals.all.count += g.all.count;
      g.dateList = Object.keys(g.dates).sort();
      g.first = g.dateList[0] || ""; g.last = g.dateList[g.dateList.length - 1] || "";
      return g;
    });
    list.sort(function (a, b) { return b.all.amount - a.all.amount; });
    var ok = Math.round(totals.discharge.tonnage + totals.load.tonnage + totals.unknown.tonnage) === Math.round(totals.all.tonnage)
      && Math.round(totals.discharge.amount + totals.load.amount + totals.unknown.amount) === Math.round(totals.all.amount);
    return { vessels: list, totals: totals, reconcile: ok, has_unknown: totals.unknown.count > 0 };
  }

  /* 조합원별 공제 상세 (조합원 × 하역사) */
  function deductionDetail(d, gross) {
    d = d || {};
    gross = Math.max(0, halfUp(gross));
    var tax = Math.max(0, halfUp(d.tax));
    var local = d.local_tax === undefined || d.local_tax === null || d.local_tax === "" ? Math.floor(tax * 0.1) : halfUp(d.local_tax);
    var union = d.union_fee === undefined || d.union_fee === null || d.union_fee === "" ? Math.floor(gross * 0.02) : halfUp(d.union_fee);
    var o = {
      tax: tax, local_tax: local, union_fee: union,
      health: Math.max(0, halfUp(d.health)), care: Math.max(0, halfUp(d.care)),
      pension: Math.max(0, halfUp(d.pension)), fund: Math.max(0, halfUp(d.fund)),
      mg: Math.max(0, halfUp(d.mg)), adv: Math.max(0, halfUp(d.adv)), unpaid: Math.max(0, halfUp(d.unpaid)),
      extras: (Array.isArray(d.extras) ? d.extras : []).map(function (e) { return { name: String(e.name || ""), amount: Math.max(0, halfUp(e.amount)) }; }).filter(function (e) { return e.name; })
    };
    o.total = o.tax + o.local_tax + o.union_fee + o.health + o.care + o.pension + o.fund + o.mg + o.adv + o.unpaid
      + o.extras.reduce(function (s, e) { return s + e.amount; }, 0);
    o.net = gross - o.total;
    return o;
  }

  /* ── 한 달 집계: 사람별·하역사별 (명세 4·6장) ──────────────── */
  /* data = {items, attendance:[{work_date,member_id,status}], periods:[...],
             gongsu:[...], roster:[{id,ban,name,order}], birth:{}, deductions:{}, stewDed:{}} */
  function monthReport(data, ym) {
    data = data || {};
    var items = (data.items || []).filter(function (it) { return !ym || ymOf(it.work_date) === ym; });
    var roster = data.roster || [];
    var byDate = {};
    items.forEach(function (it) { (byDate[it.work_date] = byDate[it.work_date] || []).push(it); });

    /* 그 달 결근일수 — 나머지 1순위 */
    var absent = {}, statusOf = {};
    var periods = data.periods || [];
    var attRows = data.attendance || [];
    var dates = Object.keys(byDate).sort();
    dates.forEach(function (d) {
      var st = {};
      periods.forEach(function (p) { if (p.start_date <= d && p.end_date >= d) st[p.member_id] = p.status; });
      attRows.forEach(function (a) { if (a.work_date === d) st[a.member_id] = a.status; });
      statusOf[d] = st;
      roster.forEach(function (m) {
        var s = st[m.id] || "출근";
        if (s === "결근" || s === "산재" || s === "공상" || s === "질병" || s === "징계" || s === "열외") absent[m.id] = (absent[m.id] || 0) + 1;
      });
    });
    var order = {};
    roster.forEach(function (m, i) { order[m.id] = m.order === undefined ? i : m.order; });
    var birth = data.birth || {};
    /* 그 달 결근일수는 사람별로 한 번만 센다(날짜별 집계 중복 방지) */
    var absentDays = {};
    roster.forEach(function (m) {
      var c = 0;
      dates.forEach(function (d) {
        var s = (statusOf[d] || {})[m.id] || "출근";
        if (s === "결근" || s === "산재" || s === "공상" || s === "질병" || s === "징계" || s === "열외") c++;
      });
      absentDays[m.id] = c;
    });

    var people = {};
    function person(id) {
      if (!people[id]) people[id] = { member_id: id, ban: "", name: "", amount: 0, by_stev: {}, deduct: 0, net: 0, days: 0, absent: absentDays[id] || 0, remainder: 0, rem_reason: "", deducted: false };
      return people[id];
    }
    roster.forEach(function (m) { var p = person(m.id); p.ban = m.ban || ""; p.name = m.name || ""; });

    var dayInfo = [];
    dates.forEach(function (d) {
      var list = byDate[d];
      var st = statusOf[d] || {};
      var payMembers = roster.filter(function (m) {
        var s = st[m.id] || "출근";
        return ["출근", "당직", "부당직", "외부당직", "해외휴가", "휴가", "근속휴가", "경조사", "퇴직여행", "교육"].indexOf(s) >= 0;
      }).map(function (m) { return m.id; });
      if (!payMembers.length) payMembers = roster.map(function (m) { return m.id; });
      var total = 0;
      var stevTotals = {};
      list.forEach(function (it) {
        var a = Math.round(num(it.amount));
        total += a;
        var s = it.stevedore || "";
        stevTotals[s] = (stevTotals[s] || 0) + a;
      });
      var day = distribute(total, payMembers, { absent: absentDays, birth: birth, order: order });
      var stevDist = {};
      Object.keys(stevTotals).forEach(function (s) {
        stevDist[s] = distribute(stevTotals[s], payMembers, { absent: absentDays, birth: birth, order: order });
      });
      Object.keys(stevDist).forEach(function (s) {
        var dm = stevDist[s];
        Object.keys(dm.map).forEach(function (mid) {
          var p = person(mid);
          p.amount += dm.map[mid];
          p.by_stev[s] = (p.by_stev[s] || 0) + dm.map[mid];
        });
      });
      if (day.rest > 0) { var pr = person(day.member); pr.remainder += day.rest; pr.rem_reason = day.reason; }
      payMembers.forEach(function (mid) { var p = person(mid); p.days += 1; });
      dayInfo.push({
        work_date: d, total: total, pay_count: payMembers.length, per: day.per, rest: day.rest,
        rem_member: day.member, rem_reason: day.reason, count: list.length,
        stev_totals: stevTotals, absent_count: payMembers.length ? (roster.length - payMembers.length) : 0
      });
    });

    /* 공제 — 조합원 × 하역사 */
    var stewDed = data.stewDed || {};
    var dedByMem = data.deductions || {};
    var list = Object.keys(people).map(function (k) { return people[k]; });
    list.forEach(function (p) {
      var gross = p.amount;
      var det = 0, net = gross;
      var perStev = {};
      Object.keys(p.by_stev).forEach(function (s) {
        var key = p.member_id + "|" + s;
        var d = stewDed[key] || null;
        var g = p.by_stev[s];
        var dd = d ? deductionDetail(d, g) : null;
        perStev[s] = { gross: g, deduction: dd ? dd.total : 0, net: dd ? dd.net : g, detail: dd, saved: !!d };
        det += dd ? dd.total : 0;
      });
      /* 예전 저장(하역사 구분 없음)만 있으면 그것을 쓴다 */
      var legacy = dedByMem[p.member_id];
      if (!Object.keys(perStev).some(function (s) { return perStev[s].saved; }) && legacy) {
        var dd2 = deductionDetail(legacy, gross);
        det = dd2.total; net = dd2.net;
        p.legacy_detail = dd2;
        p.deducted = true;
      } else {
        net = gross - det;
        p.deducted = Object.keys(perStev).some(function (s) { return perStev[s].saved; });
      }
      p.per_stev = perStev;
      p.deduction = det;
      p.net = net;
      p.gross = gross;
    });
    list = list.filter(function (p) { return p.amount || p.deducted || p.absent; });
    list.sort(function (a, b) {
      var oa = order[a.member_id] === undefined ? 9999 : order[a.member_id];
      var ob = order[b.member_id] === undefined ? 9999 : order[b.member_id];
      return oa - ob;
    });
    var totals = {
      amount: list.reduce(function (s, p) { return s + p.amount; }, 0),
      deduction: list.reduce(function (s, p) { return s + p.deduction; }, 0),
      net: list.reduce(function (s, p) { return s + p.net; }, 0),
      days: dayInfo.length,
      remainder: dayInfo.reduce(function (s, d) { return s + d.rest; }, 0)
    };
    return { ym: ym, days: dayInfo, people: list, totals: totals, absent: absentDays };
  }

  /* 체크·검증 (명세 12장) */
  function validate(it, opt) {
    var r = calcItem(it, opt);
    return { ok: r.errors.length === 0, errors: r.errors, warnings: r.warnings, result: r };
  }

  /* CSV — 포함액/제외액 분리 (명세 12.2) */
  function csv(rows, header) {
    var lines = [header.map(function (h) { return '"' + String(h).replace(/"/g, '""') + '"'; }).join(",")];
    rows.forEach(function (r) {
      lines.push(r.map(function (c) { return '"' + String(c === null || c === undefined ? "" : c).replace(/"/g, '""') + '"'; }).join(","));
    });
    return "\ufeff" + lines.join("\r\n");
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type || "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  var API = {
    RATE: RATE, DEFAULTS: DEFAULTS, KIND_TXT: KIND_TXT, MODE_TXT: MODE_TXT, VCLASS_TXT: VCLASS_TXT,
    num: num, won: won, qty: qty, pct: pct, esc: esc, halfUp: halfUp, isBlank: isBlank,
    inboundClass: inboundClass, vesselClass: vesselClass, monthDates: monthDates, ymOf: ymOf, daysInMonth: daysInMonth,
    calcItem: calcItem, calcBulk: calcBulk, calcPipe: calcPipe, calcDaeju: calcDaeju, calcMidi: calcMidi,
    calcLabor: calcLabor, calcVehicle: calcVehicle, calcGrade: calcGrade,
    distribute: distribute, pickRemainder: pickRemainder, dayTotals: dayTotals,
    stevedoreSheets: stevedoreSheets, vesselReport: vesselReport, monthReport: monthReport,
    deductionDetail: deductionDetail, validate: validate, csv: csv, download: download
  };
  root.WE = API;
  if (typeof module === "object" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
