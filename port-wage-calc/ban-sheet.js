/* ══════════════════════════════════════════════════════════════════
   반장 웹 ↔ 구글 시트 공용 모듈 (ban-sheet.js)
   - 반장 웹(ban-attendance.html)이 저장한 내용을 구글 시트(Apps Script)에서 읽어
     총무용 출근 인원 체크(attendance.html)와 하역 노임 정산기(index.html)에 넘깁니다.
   - 읽기 전용: 이 파일은 시트에 쓰지 않습니다(저장은 반장 웹이 합니다).
   - 시트의 날짜는 Date 객체로 저장되어 doGet 의 ?date= 필터가 비어 나오므로,
     날짜 없이 전체를 받아 rec.key("ban_report|YYYY-MM-DD|3반") 문자열로 거릅니다.
   ══════════════════════════════════════════════════════════════════ */
(function(global){
'use strict';

var APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzV0zj7gdTfVVSrjfmE1OmZBbB65nhtCBqWyj1pc7iLVIL2u_LKusrCOyVOfwwtswSCgQ/exec';

/* 반별 명단 — 반장 웹(ban-attendance.html) BD 와 같은 구성 */
var BANS = {
  1: { staff: ['연락원'],         u: [1, 5],   b: [1, 17] },
  2: { staff: ['연락원'],         u: [6, 9],   b: [18, 34] },
  3: { staff: ['연락원', '총무'], u: [10, 13], b: [35, 52] },
  4: { staff: ['연락원', '소장'], u: [14, 17], b: [53, 71] },
  5: { staff: ['연락원'],         u: [18, 21], b: [72, 89] }
};
var BAN_NOS = [1, 2, 3, 4, 5];

/* 시트에 적히는 한글 상태명 → 내부 키 */
var STATUS = {
  '출근': 'in',
  '당직': 'dang', '부당직': 'budang', '외부당직': 'oehang',
  '해외휴가': 'away', '교육': 'edu',
  '휴가': 'vac', '근속휴가': 'svac', '경조사': 'fam', '퇴직여행': 'trip',
  '산재': 'inj', '공상': 'ind', '질병': 'sick', '징계': 'disc',
  '열외': 'out', '일반 열외': 'out', '일반열외': 'out', '결근': 'out'
};
var STATUS_LABEL = {
  in: '출근', dang: '당직', budang: '부당직', oehang: '외부당직',
  away: '해외휴가', edu: '교육',
  vac: '휴가', svac: '근속휴가', fam: '경조사', trip: '퇴직여행',
  inj: '산재', ind: '공상', sick: '질병',
  disc: '징계', out: '결근'
};
/* 현장 출근·임금 계산에 1명으로 들어가는 근무 상태 */
var WORKING = ['in', 'dang', 'budang', 'oehang'];
/* 임금 계산에만 더해지는 유급 상태 — 휴가 4종도 모두 유급 */
var PAID = ['away', 'edu', 'vac', 'svac', 'fam', 'trip'];
/* 열외 사유 (사유가 있는 결근) */
var REASONS = ['away', 'edu', 'vac', 'svac', 'fam', 'trip', 'inj', 'ind', 'sick', 'disc'];
/* 간부 전용 근무 표시 */
var DUTY = ['dang', 'budang', 'oehang'];
/* 현장에 나가지 않는 상태 — 공수(출근) 체크 금지 */
var GS_LOCK = ['away', 'edu', 'vac', 'svac', 'fam', 'trip', 'inj', 'ind', 'sick', 'disc', 'out'];

var TOTAL_MEMBERS = 117;   /* 우21 + 반89 + 임원·반장 7(소장·총무·반장1~5) */

function banNo(v){
  var m = /(\d)/.exec(String(v == null ? '' : v));
  return m ? (+m[1]) : 0;
}
/* 시트의 구성원 이름("연락원"·"총무"·"소장"·"우3"·"반35") → 총무 화면 키("s:반장3"·"s:총무"·"u3"·"b35") */
function memberEntry(ban, member){
  var m = String(member == null ? '' : member).replace(/\s+/g, ' ');
  if(m === '연락원') return 's:반장' + ban;
  if(m === '총무' || m === '소장') return 's:' + m;
  var x = /^(우|반)\s*(\d{1,3})$/.exec(m);
  if(!x) return '';
  var g = (x[1] === '우') ? 'u' : 'b';
  var n = +x[2];
  if(n < 1) return '';
  if(g === 'u' && n > 21) return '';
  if(g === 'b' && n > 89) return '';
  return g + n;
}
function entryParts(entry){
  var s = String(entry || '');
  var m = /^s:(.+)$/.exec(s);
  if(m) return { g: 's', key: m[1] };
  m = /^([ub])(\d{1,3})$/.exec(s);
  if(!m) return null;
  return { g: m[1], key: (+m[2]) };
}
function statusKey(name){
  var s = String(name == null ? '' : name).replace(/\s+/g, '');
  return STATUS[s] || '';
}
function periodText(start, end){
  var re = /^(\d{4})-(\d{2})-(\d{2})$/;
  var a = re.exec(start || ''), b = re.exec(end || '');
  if(!a || !b) return '';
  var f = function(m, o){ return (o && m[1] !== o[1]) ? (m[1].slice(2) + '.' + (+m[2]) + '.' + (+m[3])) : ((+m[2]) + '/' + (+m[3])); };
  return f(a) + '~' + f(b, a);
}

/* ── 시트 읽기 ── */
function fetchAll(timeoutMs){
  var url = APPS_SCRIPT_URL + (APPS_SCRIPT_URL.indexOf('?') >= 0 ? '&' : '?') + '_=' + Date.now();
  var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
  var timer = null;
  if(ctl) timer = setTimeout(function(){ try{ ctl.abort(); }catch(e){} }, timeoutMs || 9000);
  return fetch(url, { method: 'GET', cache: 'no-store', redirect: 'follow', signal: ctl ? ctl.signal : undefined })
    .then(function(res){
      if(timer){ clearTimeout(timer); timer = null; }
      if(!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : '?'));
      return res.json();
    })
    .catch(function(err){
      if(timer){ clearTimeout(timer); timer = null; }
      throw err;
    });
}

function keyDate(key){
  var m = /^ban_report\|(\d{4}-\d{2}-\d{2})\|/.exec(String(key || ''));
  return m ? m[1] : '';
}

/* 시트 전체 응답 → 그 날짜 하루치로 정리 */
function buildDay(data, date){
  var out = {
    date: date,
    status: {},            /* { 'u3':'away', 's:반장3':'dang', ... } */
    duty: {},              /* 간부 당직 표시 { 's:총무':'dang', ... } */
    gongsu: {},            /* { 3: { '우10':{d:1,n:0}, ... } } */
    bans: {},              /* { 3: { updated_at, members } } 반장 웹 제출 반 */
    periods: [],           /* 그 날짜에 걸린 기간 등록 */
    fetchedAt: new Date()
  };
  var records = (data && data.records) || [];

  records.forEach(function(rec){
    if(!rec) return;
    if(keyDate(rec.key) !== date) return;
    var ban = banNo(rec.ban);
    if(!ban) return;
    var att = (rec.data && rec.data.att) || {};
    var st = {};
    Object.keys(att).forEach(function(member){
      var entry = memberEntry(ban, member);
      if(!entry) return;
      var k = statusKey(att[member]) || 'in';
      st[entry] = k;
      out.status[entry] = k;
      if(DUTY.indexOf(k) >= 0) out.duty[entry] = k;
    });
    var gs = (rec.data && rec.data.gongsu) || {};
    out.gongsu[ban] = gs;
    out.bans[ban] = { updated_at: String(rec.updated_at || ''), members: Object.keys(st).length };
  });

  /* 기간 등록 — 그 반의 그날 보고가 없을 때만 상태를 채운다(보고가 이미 기간을 반영함) */
  var periods = (data && data.periods) || [];
  periods.forEach(function(p){
    if(!p) return;
    var ban = banNo(p.ban);
    if(!ban) return;
    var list = (p.data && p.data.periods) || [];
    if(!Array.isArray(list)) return;
    list.forEach(function(it){
      if(!it) return;
      var entry = memberEntry(ban, it.member);
      if(!entry) return;
      var s = String(it.start_date || ''), e = String(it.end_date || '');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(s) || !/^\d{4}-\d{2}-\d{2}$/.test(e)) return;
      var k = statusKey(it.status);
      var active = (s <= date && date <= e);
      if(!active) return;
      out.periods.push({ ban: ban, entry: entry, member: String(it.member || ''), status: String(it.status || ''),
                         key: k, start: s, end: e, label: periodText(s, e) });
      if(!k) return;
      if(out.bans[ban]) return;            /* 그 반 보고가 있으면 보고가 우선 */
      out.status[entry] = k;
      if(DUTY.indexOf(k) >= 0) out.duty[entry] = k;
    });
  });

  out.counts = counts(out.status);
  out.bansWith = BAN_NOS.filter(function(b){ return !!out.bans[b]; });
  out.bansWithout = BAN_NOS.filter(function(b){ return !out.bans[b]; });
  return out;
}

/* 상태 맵 → 인원 집계 (기록 없는 사람은 출근으로 봄) */
function counts(status){
  var c = { in: 0, dang: 0, budang: 0, oehang: 0, away: 0, edu: 0,
            vac: 0, svac: 0, fam: 0, trip: 0,
            inj: 0, ind: 0, sick: 0, disc: 0, out: 0 };
  var reported = 0;
  Object.keys(status || {}).forEach(function(e){
    var k = status[e];
    if(c[k] == null) c[k] = 0;
    c[k]++;
    reported++;
  });
  var missing = Math.max(0, TOTAL_MEMBERS - reported);
  c.in += missing;                                  /* 제출 안 된 반·사람은 출근 */
  c.reported = reported;
  c.missing = missing;
  c.total = TOTAL_MEMBERS;
  c.duty = c.dang + c.budang + c.oehang;
  c.field = c.in + c.duty;                          /* 현장 출근 */
  c.paid = c.away + c.edu + c.vac + c.svac + c.fam + c.trip;   /* 유급 (휴가 4종 포함) */
  c.pay = c.field + c.paid;                         /* 임금 계산 */
  c.absent = c.paid + c.inj + c.ind + c.sick + c.disc + c.out;
  return c;
}

function fetchDay(date, timeoutMs){
  return fetchAll(timeoutMs).then(function(data){ return buildDay(data, date); });
}

/* 그 반 공수 합계 { d, n } */
function gongsuOf(gs){
  var d = 0, n = 0;
  Object.keys(gs || {}).forEach(function(k){
    var v = gs[k] || {};
    if(+v.d) d++;
    if(+v.n) n++;
  });
  return { d: d, n: n, total: d + n };
}

global.BanSheet = {
  URL: APPS_SCRIPT_URL,
  BANS: BANS,
  BAN_NOS: BAN_NOS,
  STATUS: STATUS,
  STATUS_LABEL: STATUS_LABEL,
  WORKING: WORKING,
  PAID: PAID,
  REASONS: REASONS,
  DUTY: DUTY,
  GS_LOCK: GS_LOCK,
  TOTAL_MEMBERS: TOTAL_MEMBERS,
  banNo: banNo,
  memberEntry: memberEntry,
  entryParts: entryParts,
  statusKey: statusKey,
  periodText: periodText,
  fetchAll: fetchAll,
  buildDay: buildDay,
  fetchDay: fetchDay,
  counts: counts,
  gongsuOf: gongsuOf
};
})(window);
