/**
 * 일반연락소 조합원 인사관리 — Apps Script 웹 앱 (서버)
 * ------------------------------------------------------------------
 * 대상 시트: 일반연락소_조합원_인사관리
 *   https://docs.google.com/spreadsheets/d/1HW2GNCalF8K10-_BbpSMOKFaYURJV3P9AVHzgiVC7ro/edit
 *   · 인사명부  : 헤더 24열 (A 식별코드 ~ X 징계)
 *   · 추가항목  : 추가 항목 정의 (항목키 / 라벨 / 타입 / 입력인원 / 설명)
 *
 * 쓰는 법 (성영 님용)
 *   1) 시트 → 확장 프로그램 → Apps Script 를 엽니다.
 *   2) 이 파일 내용 전체를 Code.gs 에 붙여 넣고 저장합니다.
 *   3) 배포 → 새 배포 → 유형 '웹 앱'
 *        · 설명: 인사관리 웹
 *        · 다음 사용자로 실행: 나
 *        · 액세스 권한: 모든 사용자
 *      → 배포 → 권한 승인 → 나오는 '웹 앱 URL'(…/exec)을 복사합니다.
 *   4) 그 URL을 인사관리 웹의 '웹 앱 주소' 칸에 한 번만 넣으면 끝입니다.
 *
 * 보안
 *   · 비밀번호는 이 서버 코드에만 있습니다. 웹 페이지(HTML)에는 없습니다.
 *   · 모든 요청은 pin 이 맞지 않으면 {ok:false, error:"unauthorized"} 만 돌려줍니다.
 *   · 시트는 비공개이고, 웹 앱은 '모든 사용자' 배포라도 pin 없이는 아무 데이터도 나가지 않습니다.
 */

/* ───────────────────────── 설정 ───────────────────────── */

const PASSCODE = "TESTPIN";

const SHEET_ID  = "1HW2GNCalF8K10-_BbpSMOKFaYURJV3P9AVHzgiVC7ro";
const TAB_MAIN  = "인사명부";
const TAB_COLS  = "추가항목";

/* 인사명부 기본 열 (헤더 이름 → 앱 필드). 순서는 실제 시트와 같게 두었습니다. */
const BASE_COLS = [
  { key: "code",           header: "식별코드" },
  { key: "ban",            header: "반" },
  { key: "role",           header: "직책" },
  { key: "name",           header: "성명" },
  { key: "hire_date",      header: "입사날짜" },
  { key: "phone",          header: "연락처" },
  { key: "emergency",      header: "비상연락망" },
  { key: "address",        header: "주소" },
  { key: "birthday",       header: "생일" },
  { key: "certs",          header: "자격증" },
  { key: "edu",            header: "교육이수" },
  { key: "bank",           header: "급여은행" },
  { key: "account",        header: "계좌번호" },
  { key: "uniform_winter", header: "근무복_동복" },
  { key: "uniform_summer", header: "근무복_하복" },
  { key: "safety_shoes",   header: "안전화" },
  { key: "pass_no",        header: "출입증" },
  { key: "custom_json",    header: "추가항목JSON" },
  { key: "note",           header: "비고" }
];

const BASE_HEADERS = BASE_COLS.map(function (c) { return c.header; });
const BASE_KEYS    = BASE_COLS.map(function (c) { return c.key; });
const TYPES        = ["text", "date", "number", "memo", "yn"];

/* ───────────────────────── 진입점 ───────────────────────── */

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (String(p.pin || "") !== PASSCODE) return out_({ ok: false, error: "unauthorized" });
  var action = String(p.action || "load");
  if (action === "ping") return out_(ping_());
  if (action === "load") return out_(load_());
  return out_({ ok: false, error: "unknown_action" });
}

function doPost(e) {
  var body = {};
  try {
    if (e && e.postData && e.postData.contents) body = JSON.parse(e.postData.contents);
  } catch (err) {
    return out_({ ok: false, error: "bad_json" });
  }
  if (String(body.pin || "") !== PASSCODE) return out_({ ok: false, error: "unauthorized" });

  var action = String(body.action || "load");
  try {
    if (action === "load")    return out_(load_());
    if (action === "ping")    return out_(ping_());
    if (action === "save_member") return out_(saveMember_(body.member || {}));
    if (action === "add_column")  return out_(addColumn_(body.label, body.type, body.key));
    return out_({ ok: false, error: "unknown_action" });
  } catch (err) {
    return out_({ ok: false, error: "server_error", message: String((err && err.message) || err) });
  }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ───────────────────────── 시트 다루기 ───────────────────────── */

function ss_() {
  return SpreadsheetApp.openById(SHEET_ID);
}

function mainSheet_() {
  var sh = ss_().getSheetByName(TAB_MAIN);
  if (!sh) throw new Error("'" + TAB_MAIN + "' 탭을 찾을 수 없습니다.");
  return sh;
}

function colsSheet_(createIfMissing) {
  var ss = ss_();
  var sh = ss.getSheetByName(TAB_COLS);
  if (!sh && createIfMissing) {
    sh = ss.insertSheet(TAB_COLS);
    sh.appendRow(["항목키", "라벨", "타입", "입력인원", "설명"]);
  }
  return sh;
}

/* 셀 값 → 문자열 (날짜는 yyyy-MM-dd, 날짜 셀도 하루 밀리지 않게 Asia/Seoul 기준) */
function cell_(v) {
  if (v === null || v === undefined) return "";
  if (Object.prototype.toString.call(v) === "[object Date]") {
    return Utilities.formatDate(v, "Asia/Seoul", "yyyy-MM-dd");
  }
  if (typeof v === "number") return String(v);
  return String(v).trim();
}

/* 헤더 이름 → 0부터 시작하는 열 번호 */
function headerIndex_(headers) {
  var map = {};
  for (var i = 0; i < headers.length; i++) {
    var h = String(headers[i] || "").trim();
    if (h) map[h] = i;
  }
  return map;
}

/* 추가항목 탭 → { '라벨': {key, label, type} }  (C열이 타입인 행만 정의로 봅니다) */
function defs_() {
  var sh = colsSheet_(false);
  var map = {};
  var list = [];
  if (!sh) return { map: map, list: list };
  var values = sh.getDataRange().getValues();
  for (var i = 0; i < values.length; i++) {
    var key = cell_(values[i][0]);
    var label = cell_(values[i][1]) || key;
    var type = cell_(values[i][2]).toLowerCase();
    if (!key || !label) continue;
    if (TYPES.indexOf(type) < 0) continue;   // 도움용 표(식별코드/성명/반…)는 건너뜁니다
    var def = { key: key, label: label, type: type };
    map[label] = def;
    if (!map[key]) map[key] = def;
    list.push(def);
  }
  return { map: map, list: list };
}

/* 시트 전체 → 앱 데이터 */
function load_() {
  var sh = mainSheet_();
  var values = sh.getDataRange().getValues();
  if (!values.length) return { ok: true, members: [], columns: [], meta: meta_(0) };

  var headers = values[0].map(function (h) { return cell_(h); });
  var idx = headerIndex_(headers);
  var d = defs_();

  /* 기본 열 위치 */
  var basePos = {};
  for (var b = 0; b < BASE_COLS.length; b++) {
    var h = BASE_COLS[b].header;
    basePos[BASE_COLS[b].key] = (idx[h] === undefined) ? -1 : idx[h];
  }

  /* 추가 열 = 기본 헤더에 없는, 값이 있는 헤더 (예: 보험번호, 동거가족, 학자금수령여부, 포상(상), 징계) */
  var columns = [];
  var extraPos = [];
  for (var i = 0; i < headers.length; i++) {
    var name = headers[i];
    if (!name) continue;
    if (BASE_HEADERS.indexOf(name) >= 0) continue;
    var def = d.map[name] || null;
    columns.push({
      key: name,
      label: (def && def.label) || name,
      type: (def && def.type) || "text"
    });
    extraPos.push({ pos: i, label: (def && def.label) || name, defKey: def ? def.key : name });
  }

  var members = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var code = basePos.code >= 0 ? cell_(row[basePos.code]) : "";
    var name2 = basePos.name >= 0 ? cell_(row[basePos.name]) : "";
    if (!code && !name2) continue;

    var m = {};
    for (var k = 0; k < BASE_COLS.length; k++) {
      var key = BASE_COLS[k].key;
      m[key] = basePos[key] >= 0 ? cell_(row[basePos[key]]) : "";
    }

    /* 추가항목JSON 문자열 → 객체 */
    var custom = {};
    if (m.custom_json) {
      try {
        var parsed = JSON.parse(m.custom_json);
        if (parsed && typeof parsed === "object") {
          for (var pk in parsed) if (Object.prototype.hasOwnProperty.call(parsed, pk)) {
            custom[pk] = cell_(parsed[pk]);
          }
        }
      } catch (err) { /* JSON 이 깨져 있어도 아래 열 값으로 채웁니다 */ }
    }

    /* 추가 열 값 우선, 없으면 JSON 값 (키 이름이 달라도 라벨로 찾습니다) */
    for (var e2 = 0; e2 < extraPos.length; e2++) {
      var ex = extraPos[e2];
      var v = cell_(row[ex.pos]);
      if (v === "") {
        if (custom[ex.label] !== undefined) v = custom[ex.label];
        else if (custom[ex.defKey] !== undefined) v = custom[ex.defKey];
      }
      custom[ex.label] = v;
    }

    m.custom = custom;
    delete m.custom_json;
    m.has_photo = false;
    m.photo_v = "";
    m.row = r + 1;
    members.push(m);
  }

  return { ok: true, members: members, columns: columns, meta: meta_(members.length) };
}

function meta_() {
  return {
    sheet: "일반연락소_조합원_인사관리",
    sheet_url: "https://docs.google.com/spreadsheets/d/" + SHEET_ID + "/edit",
    synced_at: Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "Asia/Seoul", "yyyy-MM-dd HH:mm"),
    count: arguments.length ? arguments[0] : null
  };
}

function ping_() {
  var ss = ss_();
  return {
    ok: true,
    title: ss.getName(),
    tabs: ss.getSheets().map(function (s) { return s.getName(); }),
    time: Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss")
  };
}

/* ───────────────────────── 저장 ───────────────────────── */

function saveMember_(input) {
  var name = String(input.name || "").trim();
  if (!name) return { ok: false, error: "name_required" };

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: "busy" };
  try {
    var sh = mainSheet_();
    var lastCol = Math.max(sh.getLastColumn(), BASE_COLS.length);
    var headers = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return cell_(h); });
    var idx = headerIndex_(headers);

    /* 열이 비어 있으면 기본 헤더를 채워 둡니다 (첫 배포 직후 안전장치) */
    var width = headers.length;
    for (var b = 0; b < BASE_COLS.length; b++) {
      if (idx[BASE_COLS[b].header] === undefined) {
        width += 1;
        sh.getRange(1, width).setValue(BASE_COLS[b].header);
        headers[width - 1] = BASE_COLS[b].header;
        idx = headerIndex_(headers);
      }
    }

    /* 행 찾기: 식별코드 → 없으면 성명+반 으로 한 번 더 */
    var lastRow = sh.getLastRow();
    var code = String(input.code || "").trim();
    var targetRow = -1;
    if (lastRow >= 2) {
      var codes = sh.getRange(2, (idx["식별코드"] || 0) + 1, lastRow - 1, 1).getValues();
      if (code) {
        for (var i = 0; i < codes.length; i++) {
          if (cell_(codes[i][0]) === code) { targetRow = i + 2; break; }
        }
      }
      if (targetRow < 0 && !code) {
        var names = sh.getRange(2, idx["성명"] + 1, lastRow - 1, 1).getValues();
        var bans = (idx["반"] === undefined) ? null : sh.getRange(2, idx["반"] + 1, lastRow - 1, 1).getValues();
        for (var j = 0; j < names.length; j++) {
          if (cell_(names[j][0]) === name &&
              (!bans || cell_(bans[j][0]) === String(input.ban || "").trim())) {
            targetRow = j + 2;
            code = cell_(codes[j][0]);
            break;
          }
        }
      }
    }

    var isNew = (targetRow < 0);
    if (isNew) code = nextCode_(sh, idx, input);

    /* 행 값 만들기 */
    var existing = [];
    if (!isNew) existing = sh.getRange(targetRow, 1, 1, width).getValues()[0];
    var out = [];
    for (var c = 0; c < width; c++) out.push(existing.length ? existing[c] : "");

    var custom = (input.custom && typeof input.custom === "object") ? input.custom : {};

    for (var c2 = 0; c2 < BASE_COLS.length; c2++) {
      var def = BASE_COLS[c2];
      var pos = idx[def.header];
      if (pos === undefined) continue;
      if (def.key === "code") { out[pos] = code; continue; }
      if (def.key === "custom_json") {
        out[pos] = Object.keys(custom).length ? JSON.stringify(custom) : "";
        continue;
      }
      if (input[def.key] !== undefined) out[pos] = String(input[def.key] === null ? "" : input[def.key]);
    }

    /* 추가 열 — 라벨 이름으로 먼저 찾고, 없으면 정의 키(예: 포상_상)로도 찾습니다 */
    var defMap = defs_().map;
    for (var h2 in idx) {
      if (BASE_HEADERS.indexOf(h2) >= 0) continue;
      var value = "";
      if (custom[h2] !== undefined) value = custom[h2];
      else {
        var def2 = defMap[h2];
        if (def2 && custom[def2.key] !== undefined) value = custom[def2.key];
        else if (def2 && custom[def2.key] === undefined) {
          for (var ck in custom) {
            if (Object.prototype.hasOwnProperty.call(custom, ck) && ck === h2) value = custom[ck];
          }
        }
      }
      out[idx[h2]] = String(value === null || value === undefined ? "" : value);
    }

    if (isNew) {
      sh.getRange(sh.getLastRow() + 1, 1, 1, width).setValues([out]);
    } else {
      sh.getRange(targetRow, 1, 1, width).setValues([out]);
    }

    SpreadsheetApp.flush();

    /* 저장된 행을 그대로 돌려줍니다 */
    var savedRow = isNew ? sh.getLastRow() : targetRow;
    var saved = rowToMember_(sh, savedRow, width, idx);
    return { ok: true, member: saved, is_new: isNew, code: code, row: savedRow, columns: load_().columns };
  } finally {
    lock.releaseLock();
  }
}

/* 저장한 행 → 앱이 쓰는 모양 */
function rowToMember_(sh, row, width, idx) {
  var vals = sh.getRange(row, 1, 1, width).getValues()[0];
  var m = { has_photo: false, photo_v: "", custom: {}, row: row };
  for (var i = 0; i < BASE_COLS.length; i++) {
    var pos = idx[BASE_COLS[i].header];
    m[BASE_COLS[i].key] = (pos === undefined) ? "" : cell_(vals[pos]);
  }
  var custom = {};
  if (m.custom_json) {
    try {
      var parsed = JSON.parse(m.custom_json);
      if (parsed && typeof parsed === "object") {
        for (var k in parsed) if (Object.prototype.hasOwnProperty.call(parsed, k)) custom[k] = cell_(parsed[k]);
      }
    } catch (err) {}
  }
  for (var h in idx) {
    if (BASE_HEADERS.indexOf(h) >= 0) continue;
    custom[h] = cell_(vals[idx[h]]);
  }
  m.custom = custom;
  delete m.custom_json;
  return m;
}

/* 새 식별코드: 반원 → 반-N · 신호수 → 우-N · 연락원 → {반}-연락원 · 소장/총무 → 임원-직책 · 기타 → 신규-N */
function nextCode_(sh, idx, input) {
  var role = String(input.role || "").trim();
  var ban = String(input.ban || "").trim();
  var lastRow = sh.getLastRow();
  var codes = [];
  if (lastRow >= 2) {
    var col = (idx["식별코드"] === undefined) ? 1 : idx["식별코드"] + 1;
    codes = sh.getRange(2, col, lastRow - 1, 1).getValues().map(function (r) { return cell_(r[0]); });
  }
  var taken = {};
  codes.forEach(function (c) { if (c) taken[c] = true; });

  function maxNo(prefix) {
    var max = 0;
    for (var i = 0; i < codes.length; i++) {
      var mt = codes[i].match(new RegExp("^" + prefix + "-(\\d+)$"));
      if (mt) max = Math.max(max, parseInt(mt[1], 10));
    }
    return max;
  }
  function serial(base) {
    if (!taken[base]) return base;
    for (var n = 2; n < 100; n++) if (!taken[base + n]) return base + n;
    return base + "-" + new Date().getTime();
  }

  if (role === "신호수") return "우-" + (maxNo("우") + 1);
  if (role === "반원")   return "반-" + (maxNo("반") + 1);
  if (role === "연락원") return serial((ban || "연락원") + "-연락원");
  if (role === "소장" || role === "총무") return serial("임원-" + role);

  var n = 1;
  while (taken["신규-" + n]) n += 1;
  return "신규-" + n;
}

/* ───────────────────────── 항목(열) 추가 ───────────────────────── */

function addColumn_(label, type, key) {
  label = String(label || "").trim();
  type = String(type || "text").toLowerCase();
  if (!label) return { ok: false, error: "label_required" };
  if (TYPES.indexOf(type) < 0) type = "text";
  key = String(key || label).trim();

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: "busy" };
  try {
    var sh = mainSheet_();
    var lastCol = sh.getLastColumn();
    var headers = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return cell_(h); });
    if (headers.indexOf(label) >= 0) {
      return { ok: true, columns: load_().columns, existing: true };
    }

    /* 인사명부: 마지막 열 오른쪽에 새 열 */
    sh.insertColumnAfter(lastCol);
    sh.getRange(1, lastCol + 1).setValue(label);

    /* 추가항목 탭에 정의도 남깁니다 */
    var cs = colsSheet_(true);
    cs.appendRow([key, label, type, 0, "인사관리 웹에서 추가"]);

    SpreadsheetApp.flush();
    return { ok: true, columns: load_().columns, key: key, label: label, type: type };
  } finally {
    lock.releaseLock();
  }
}

/* ───────────────────────── 셋업 도우미 (에디터에서 직접 실행) ───────────────────────── */

/** 시트 구조를 점검합니다. 에디터에서 이 함수를 한 번 실행하면 로그에 나옵니다. */
function 점검() {
  var sh = mainSheet_();
  var headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (h) { return cell_(h); });
  Logger.log("탭: " + ss_().getSheets().map(function (s) { return s.getName(); }).join(", "));
  Logger.log("인사명부 열 " + headers.length + "개: " + headers.join(" | "));
  Logger.log("조합원 " + Math.max(sh.getLastRow() - 1, 0) + "명");
  var d = defs_();
  Logger.log("추가항목 정의: " + d.list.map(function (x) { return x.label + "(" + x.type + ")"; }).join(", "));
}
