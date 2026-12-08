/* ══════════════════════════════════════════════════════════════════
   월출근부 (month-sheet.js)
   - 반장 웹(ban-attendance.html)에서 반·월을 골라 만드는 '엑셀 출근부'의
     자료 모형과 .xlsx 생성기를 담습니다.
   - 엑셀은 바깥 라이브러리 없이 OOXML(zip)을 직접 만들어 씁니다.
     (셀 병합·배경색·테두리·글꼴 + 도장 그림 삽입)
   - 인쇄 화면도 이 모형(MonthSheet.make)을 그대로 그립니다.
   ══════════════════════════════════════════════════════════════════ */
(function(global){
'use strict';

/* ── 상태 정의 (색·표시·집계 구분) ──────────────────────────────
   count: work = 출근일수에 셈 / absent = 결근에 셈 / paid = 둘 다 아님(유급휴가) */
/* 색은 월급명세서(남색 머리 #3B6EA5 · 회색 선 #CBD5E1)와 같은 톤의 파스텔로 맞춥니다. */
var TONE = {
  title:'3B6EA5',      /* 제목 띠 — 명세서 머리와 같은 남색 */
  titleText:'FFFFFF',
  headBg:'F1F5F9',     /* 날짜·요일 머리 — 명세서 항목명 칸 */
  headText:'334155',
  wdBg:'F8FAFC',
  line:'CBD5E1',       /* 표 안쪽 선 */
  frame:'334155',      /* 표 바깥 테두리 */
  sat:'2563EB',
  sun:'DC2626',
  muted:'475569',
  ink:'1E293B'
};
var ST = {
  in:      {label:'출근',     mark:'○', fill:'',        count:'work',   legend:false},
  dang:    {label:'당직',     mark:'○', fill:'D9E6F5',  count:'work',   legend:false},
  budang:  {label:'부당직',   mark:'○', fill:'D9E6F5',  count:'work',   legend:false},
  oehang:  {label:'외부당직', mark:'○', fill:'D9E6F5',  count:'work',   legend:false},
  vac:     {label:'휴가',     mark:'',  fill:'B7D9F2',  count:'paid',   legend:true},
  svac:    {label:'근속휴가', mark:'',  fill:'A9DCE2',  count:'paid',   legend:true},
  fam:     {label:'경조사',   mark:'',  fill:'F8D9BE',  count:'paid',   legend:true},
  trip:    {label:'퇴직여행', mark:'',  fill:'CFCDEF',  count:'paid',   legend:true},
  away:    {label:'해외휴가', mark:'',  fill:'8DC5E6',  count:'paid',   legend:true},
  edu:     {label:'교육',     mark:'',  fill:'FCEFB8',  count:'paid',   legend:true},
  inj:     {label:'산재',     mark:'X', fill:'C3E1AE',  count:'absent', legend:true},
  ind:     {label:'공상',     mark:'X', fill:'F6BCCB',  count:'absent', legend:true},
  sick:    {label:'질병(병결)', mark:'X', fill:'EEB994', count:'absent', legend:true},
  disc:    {label:'징계',     mark:'X', fill:'DEBFEC',  count:'absent', legend:true},
  out:     {label:'결근',     mark:'X', fill:'C9CCDC',  count:'absent', legend:true}
};
var LEGEND = [
  {fill:ST.vac.fill,  label:'휴가(유급)'},
  {fill:ST.svac.fill, label:'근속휴가(유급)'},
  {fill:ST.fam.fill,  label:'경조사(유급)'},
  {fill:ST.trip.fill, label:'퇴직여행(유급)'},
  {fill:ST.away.fill, label:'해외휴가(유급)'},
  {fill:ST.edu.fill,  label:'교육(유급)'},
  {fill:ST.inj.fill,  label:'산재'},
  {fill:ST.ind.fill,  label:'공상'},
  {fill:ST.sick.fill, label:'병결근(질병)'},
  {fill:ST.disc.fill, label:'징계'},
  {fill:ST.out.fill,  label:'결근(사유 없음)'}
];

var WD = ['일','월','화','수','목','금','토'];

function pad2(n){ return (n < 10 ? '0' : '') + n; }
function daysInMonth(y, m){ return new Date(y, m, 0).getDate(); }

/* ── 월 모형 만들기 ────────────────────────────────────────────
   opts = {
     ban: 3, year: 2026, month: 12,
     members: [ {kind:'s'|'u'|'b', label:'연락원'|'우 10', name:'이영식',
                 statuses:['in','vac', ...]} ]   // 날짜 수만큼, '' = 기록 없음
     stamps: {leader:'이영식', chief:'서성영', director:'윤정민'}
   }
   → {title, ym, days:[{d,wd,sat,sun}], members:[{no,label,name,statuses,work,absent,note}], unknown:[d..]} */
function make(opts){
  var o = opts || {};
  var ban = +o.ban || 0;
  var year = +o.year || new Date().getFullYear();
  var month = +o.month || (new Date().getMonth() + 1);
  var n = daysInMonth(year, month);
  var days = [];
  for(var d = 1; d <= n; d++){
    var wd = new Date(year, month - 1, d).getDay();
    days.push({d:d, wd:WD[wd], sat:wd === 6, sun:wd === 0});
  }
  var unknown = [];
  var known = Array.isArray(o.known) ? o.known : null;
  var members = (o.members || []).map(function(m, i){
    var sts = [];
    for(var k = 0; k < n; k++){
      var s = m.statuses && m.statuses[k] ? m.statuses[k] : '';
      if(s && !ST[s]) s = '';
      sts.push(s);
    }
    var work = 0, absent = 0;
    sts.forEach(function(s){
      var meta = ST[s];
      if(!meta) return;
      if(meta.count === 'work') work++;
      else if(meta.count === 'absent') absent++;
    });
    return {
      no: (m.no === undefined || m.no === null) ? (i + 1) : m.no,
      kind: m.kind || 'b',
      label: m.label || '',
      name: m.name || '',
      statuses: sts,
      work: work,
      absent: absent,
      note: noteOf(sts)
    };
  });
  for(var d2 = 0; d2 < n; d2++){
    var ok = known ? !!known[d2] : members.some(function(m){ return !!m.statuses[d2]; });
    if(!ok) unknown.push(d2 + 1);
  }
  return {
    ban: ban,
    banLabel: ban ? ban + '반' : '',
    year: year, month: month,
    ym: year + '-' + pad2(month),
    title: year + '년 ' + month + '월 일반연락소 ' + (ban ? ban + '반' : '') + ' 출근부',
    days: days,
    members: members,
    unknown: unknown,
    stamps: o.stamps || {}
  };
}

/* 날짜 배열 → '1~3, 8~31' 처럼 줄여 쓴다 */
function rangeText(days){
  var list = (days || []).slice().sort(function(a, b){ return a - b; });
  var out = [], i = 0;
  while(i < list.length){
    var j = i;
    while(j + 1 < list.length && list[j + 1] === list[j] + 1) j++;
    out.push(i === j ? String(list[i]) : list[i] + '~' + list[j]);
    i = j + 1;
  }
  return out.join(', ');
}

/* 상태 배열 → 비고 글 (휴가(9~11), 산재(1~31)) */
function noteOf(sts){
  var runs = [], i = 0, n = (sts || []).length;
  while(i < n){
    var s = sts[i], j = i;
    while(j + 1 < n && sts[j + 1] === s) j++;
    if(s && s !== 'in'){
      runs.push((ST[s] ? ST[s].label : s) + (i === j ? '(' + (i + 1) + ')' : '(' + (i + 1) + '~' + (j + 1) + ')'));
    }
    i = j + 1;
  }
  return runs.join(', ');
}

/* ══════════════════════════════════════════════════════════════
   .xlsx 만들기 (외부 라이브러리 없이)
   ══════════════════════════════════════════════════════════════ */

/* ── zip (저장 방식) ── */
var CRC_TABLE = null;
function crcTable(){
  if(CRC_TABLE) return CRC_TABLE;
  var t = new Uint32Array(256);
  for(var n = 0; n < 256; n++){
    var c = n;
    for(var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  CRC_TABLE = t;
  return t;
}
function crc32(buf){
  var t = crcTable(), c = 0xFFFFFFFF;
  for(var i = 0; i < buf.length; i++) c = t[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function utf8(str){
  if(typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
  var out = [], i, c;
  for(i = 0; i < str.length; i++){
    c = str.charCodeAt(i);
    if(c < 0x80) out.push(c);
    else if(c < 0x800) out.push(0xC0 | (c >> 6), 0x80 | (c & 63));
    else if(c < 0xD800 || c >= 0xE000) out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else { i++; c = 0x10000 + (((c & 0x3FF) << 10) | (str.charCodeAt(i) & 0x3FF));
      out.push(0xF0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
  }
  return new Uint8Array(out);
}
function zip(files){
  var parts = [], central = [], offset = 0;
  files.forEach(function(f){
    var name = utf8(f.name), data = f.data, crc = crc32(data);
    var lh = new Uint8Array(30 + name.length), dv = new DataView(lh.buffer);
    dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true);
    dv.setUint16(8, 0, true); dv.setUint16(10, 0, true); dv.setUint16(12, 0x21, true);
    dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
    dv.setUint16(26, name.length, true); dv.setUint16(28, 0, true);
    lh.set(name, 30);
    parts.push(lh, data);
    var ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint16(12, 0, true); cv.setUint16(14, 0x21, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
    cv.setUint16(28, name.length, true); cv.setUint16(30, 0, true); cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true); cv.setUint16(36, 0, true); cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    ch.set(name, 46);
    central.push(ch);
    offset += lh.length + data.length;
  });
  var cdSize = central.reduce(function(a, b){ return a + b.length; }, 0);
  var eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(4, 0, true); ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true); ev.setUint16(20, 0, true);
  var all = [], total = 0;
  parts.concat(central, [eocd]).forEach(function(p){ all.push(p); total += p.length; });
  var out = new Uint8Array(total), pos = 0;
  all.forEach(function(p){ out.set(p, pos); pos += p.length; });
  return out;
}

/* ── XML 도우미 ── */
function esc(s){
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/\r?\n/g, '&#10;');
}
function colName(n){                     /* 1 → A */
  var s = '';
  while(n > 0){ var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
function b64ToBytes(b64){
  var bin = (typeof atob === 'function') ? atob(b64) : '';
  var out = new Uint8Array(bin.length);
  for(var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function dataUriBytes(uri){
  var i = String(uri || '').indexOf('base64,');
  return i < 0 ? new Uint8Array(0) : b64ToBytes(String(uri).slice(i + 7));
}

/* ── 스타일 모음 ── */
function Styles(){
  this.fonts = []; this.fills = []; this.borders = []; this.xfs = [];
  this._font = {}; this._fill = {}; this._border = {}; this._xf = {};
  this.fills.push('<fill><patternFill patternType="none"/></fill>');
  this.fills.push('<fill><patternFill patternType="gray125"/></fill>');
}
Styles.prototype.font = function(sz, bold, color, name){
  name = name || '맑은 고딕';
  var key = [sz, bold ? 1 : 0, color, name].join('|');
  if(this._font[key] != null) return this._font[key];
  var id = this.fonts.length;
  this.fonts.push('<font>' + (bold ? '<b/>' : '') + '<sz val="' + sz + '"/>' +
    '<color rgb="FF' + (color || '000000') + '"/><name val="' + esc(name) + '"/><family val="2"/></font>');
  this._font[key] = id;
  return id;
};
Styles.prototype.fill = function(rgb){
  if(!rgb) return 0;
  var key = String(rgb).replace('#', '').toUpperCase();
  if(key.length === 8) key = key.slice(2);      /* FFxxxxxx → xxxxxx */
  if(key.length !== 6) return 0;
  if(this._fill[key] != null) return this._fill[key];
  var id = this.fills.length;
  this.fills.push('<fill><patternFill patternType="solid"><fgColor rgb="FF' + key + '"/><bgColor indexed="64"/></patternFill></fill>');
  this._fill[key] = id;
  return id;
};
Styles.prototype.border = function(kind, color){
  kind = kind || 'thin';
  var col = String(color || (kind === 'medium' ? TONE.frame : TONE.line)).replace('#', '').toUpperCase();
  if(col.length === 8) col = col.slice(2);
  var key = kind + '|' + col;
  if(this._border[key] != null) return this._border[key];
  var id = this.borders.length, side;
  if(kind === 'none') side = '<left/><right/><top/><bottom/><diagonal/>';
  else side = ['left', 'right', 'top', 'bottom'].map(function(p){
    return '<' + p + ' style="' + kind + '"><color rgb="FF' + col + '"/></' + p + '>';
  }).join('') + '<diagonal/>';
  this.borders.push('<border>' + side + '</border>');
  this._border[key] = id;
  return id;
};
Styles.prototype.xf = function(fontId, fillId, borderId, h, v, wrap, rot){
  var key = [fontId, fillId, borderId, h || '', v || '', wrap ? 1 : 0, rot || 0].join('|');
  if(this._xf[key] != null) return this._xf[key];
  var id = this.xfs.length;
  var al = '';
  if(h || v || wrap || rot){
    al = '<alignment' + (h ? ' horizontal="' + h + '"' : '') + (v ? ' vertical="' + v + '"' : '') +
      (wrap ? ' wrapText="1"' : '') + (rot ? ' textRotation="' + rot + '"' : '') + '/>';
  }
  this.xfs.push('<xf numFmtId="0" fontId="' + fontId + '" fillId="' + fillId + '" borderId="' + borderId +
    '" xfId="0" applyFont="1" applyFill="1" applyBorder="1"' + (al ? ' applyAlignment="1">' + al + '</xf>' : '/>'));
  this._xf[key] = id;
  return id;
};
Styles.prototype.xml = function(){
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="' + this.fonts.length + '">' + this.fonts.join('') + '</fonts>' +
    '<fills count="' + this.fills.length + '">' + this.fills.join('') + '</fills>' +
    '<borders count="' + this.borders.length + '">' + this.borders.join('') + '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="' + this.xfs.length + '">' + this.xfs.join('') + '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>';
};

/* ── 한 장(시트) 그리기 ── */
var COL_NO = 1, COL_NAME = 2, COL_DAY0 = 3;
/* 오른쪽 확인란·집계 칸은 폭이 같은 여섯 칸으로 나눕니다.
   출근일수 | 결근 | 비고(4칸 병합) 이고, 확인란 3칸은 두 칸씩 묶어
   반장 = 확인란1+2, 총무 = 3+4, 소장 = 5+6 → 세 칸이 정확히 같은 폭·같은 간격이 됩니다. */
var CONF_W = 6.5;                 /* 여섯 칸 공통 열 너비(글자 수) */
var STAMP_PX = 40;                /* 확인란 안 도장 크기(픽셀) */
function colPx(w){ return Math.round(w * 7) + 5; }

function buildSheet(model, S, ctx, sheetIndex){
  var D = model.days.length;
  var colWork = COL_DAY0 + D, colAbsent = colWork + 1, colNote = colWork + 2;
  var colNoteEnd = colNote + 3;                   /* 비고는 4칸 병합 */
  var lastCol = colNoteEnd;                       /* 표의 오른쪽 끝 */
  var legendSwatch = lastCol + 2, legendLabel = lastCol + 3;
  var rows = [];                       /* rows[r] = {h, cells:{c: {v,t,s}}} */

  function put(r, c, v, style, type){
    if(!rows[r]) rows[r] = {cells:{}};
    rows[r].cells[c] = {v:v, s:style, t:type};
  }
  function rowH(r, h){ if(!rows[r]) rows[r] = {cells:{}}; rows[r].h = h; }

  /* 스타일 묶음 — 월급명세서 톤(남색 제목·회색 머리·파스텔 사유색) */
  var sTitle   = S.xf(S.font(15, true, TONE.titleText), S.fill(TONE.title), S.border('medium', TONE.frame), 'center', 'center');
  var sConfH   = S.xf(S.font(8, false, TONE.muted), S.fill(TONE.headBg), S.border('thin'), 'center', 'center');
  var sConf    = S.xf(S.font(8, true, TONE.headText), S.fill(TONE.wdBg), S.border('thin'), 'center', 'top', true);
  var sHead    = S.xf(S.font(9, true, TONE.headText), S.fill(TONE.headBg), S.border('thin'), 'center', 'center');
  var sHeadW   = S.xf(S.font(9, true, TONE.headText), S.fill(TONE.headBg), S.border('thin'), 'center', 'center', true);
  var sHeadSat = S.xf(S.font(9, true, TONE.sat), S.fill(TONE.headBg), S.border('thin'), 'center', 'center');
  var sHeadSun = S.xf(S.font(9, true, TONE.sun), S.fill(TONE.headBg), S.border('thin'), 'center', 'center');
  var sWd      = S.xf(S.font(8, false, TONE.muted), S.fill(TONE.wdBg), S.border('thin'), 'center', 'center');
  var sWdSat   = S.xf(S.font(8, false, TONE.sat), S.fill(TONE.wdBg), S.border('thin'), 'center', 'center');
  var sWdSun   = S.xf(S.font(8, false, TONE.sun), S.fill(TONE.wdBg), S.border('thin'), 'center', 'center');
  var sNo      = S.xf(S.font(8, false, TONE.muted), S.fill(TONE.wdBg), S.border('thin'), 'center', 'center');
  var sName    = S.xf(S.font(9, true, TONE.ink), S.fill(TONE.wdBg), S.border('thin'), 'center', 'center');
  var sCount   = S.xf(S.font(9, true, TONE.ink), S.fill(TONE.headBg), S.border('thin'), 'center', 'center');
  var sNote    = S.xf(S.font(8, false, TONE.headText), 0, S.border('thin'), 'left', 'center', false);
  var sNoteTxt = S.xf(S.font(8, false, TONE.muted), 0, S.border('none'), 'left', 'center');
  var sLegend  = S.xf(S.font(8, false, TONE.headText), 0, S.border('thin'), 'left', 'center');
  var dayStyle = {};                   /* 'in' + fill → 스타일 */
  function dayS(st){
    var meta = ST[st] || ST.in;
    var key = st + '|' + meta.fill;
    if(dayStyle[key] == null){
      var f = meta.fill ? S.fill(meta.fill) : 0;
      dayStyle[key] = S.xf(S.font(9, false, TONE.ink), f, S.border('thin'), 'center', 'center');
    }
    return dayStyle[key];
  }

  /* 1행 제목 */
  put(1, 1, model.title, sTitle, 'str');
  for(var c1 = 2; c1 <= COL_DAY0 - 1 + D; c1++) put(1, c1, '', sTitle);
  rowH(1, 34);

  /* 1행 오른쪽 확인란 머리 — 여섯 칸 전체 */
  for(var c2 = colWork; c2 <= colNoteEnd; c2++) put(1, c2, c2 === colWork ? '확인란' : '', sConfH, 'str');

  /* 2행 확인란 — 반장·총무·소장 (두 칸씩 병합해 세 칸을 똑같은 폭으로) */
  var boxes = [
    {c:colWork,     role:'반장', name:model.stamps.leader || '', ref:model.stamps.leader || ''},
    {c:colNote,     role:'총무', name:model.stamps.chief || '서성영', ref:model.stamps.chief || ''},
    {c:colNote + 2, role:'소장', name:model.stamps.director || '윤정민', ref:model.stamps.director || ''}
  ];
  boxes.forEach(function(b){
    put(2, b.c, b.role + '\n' + b.name, sConf, 'str');
    put(2, b.c + 1, '', sConf);
    b.row = 2;
    b.wpx = colPx(CONF_W) * 2 + 1;
    b.sizePx = STAMP_PX;
  });
  rowH(2, 66);

  /* 3~4행 날짜 머리 */
  put(3, COL_NO, '번호', sHead, 'str');
  put(4, COL_NO, '', sHead);
  put(3, COL_NAME, '반원명', sHead, 'str');
  put(4, COL_NAME, '', sHead);
  model.days.forEach(function(d, i){
    var c = COL_DAY0 + i;
    put(3, c, d.d, d.sun ? sHeadSun : d.sat ? sHeadSat : sHead, 'num');
    put(4, c, d.wd, d.sun ? sWdSun : d.sat ? sWdSat : sWd, 'str');
  });
  put(3, colWork, '출근\n일수', sHeadW, 'str'); put(4, colWork, '', sHeadW);
  put(3, colAbsent, '결근', sHead, 'str');  put(4, colAbsent, '', sHead);
  for(var cn = colNote; cn <= colNoteEnd; cn++){
    put(3, cn, cn === colNote ? '비고' : '', sHead, 'str');
    put(4, cn, '', sHead);
  }
  rowH(3, 16); rowH(4, 15);

  /* 5행부터 명단 */
  var r = 5;
  model.members.forEach(function(m){
    put(r, COL_NO, m.no, sNo, 'num');
    put(r, COL_NAME, m.name || m.label, sName, 'str');
    m.statuses.forEach(function(st, i){
      var c = COL_DAY0 + i;
      if(!st){ put(r, c, '', sNo); return; }
      var meta = ST[st] || ST.in;
      put(r, c, meta.mark, dayS(st), 'str');
    });
    put(r, colWork, m.work, sCount, 'num');
    put(r, colAbsent, m.absent, sCount, 'num');
    for(var cn2 = colNote; cn2 <= colNoteEnd; cn2++) put(r, cn2, cn2 === colNote ? m.note : '', sNote, 'str');
    rowH(r, 15);
    r++;
  });

  /* 안내 줄 */
  var noteRow = r + 1;
  var noteTxt = '※ ○ = 그날 공수(주간·철야)가 저장된 사람 — 공수가 저장되지 않은 날은 비어 있습니다(연락원은 공수 대상이 아니라 출근·당직 기록 기준). X = 결근·사유별 색. 출근일수는 ○ 날짜 수이고, 유급휴가(휴가·근속휴가·경조사·퇴직여행·해외휴가·교육)는 결근에 넣지 않습니다. 총무·소장은 상시근무라 명단에서 뺐습니다.';
  if(model.unknown.length){
    noteTxt += '  기록이 없는 날: ' + rangeText(model.unknown) + '일';
  }
  put(noteRow, COL_NO, noteTxt, sNoteTxt, 'str');
  for(var cn3 = COL_NO + 1; cn3 <= lastCol; cn3++) put(noteRow, cn3, '', sNoteTxt);
  rowH(noteRow, 14);

  /* 범례 */
  LEGEND.forEach(function(lg, i){
    var rr = 2 + i;
    var sw = S.xf(S.font(8, false, '000000'), S.fill(lg.fill), S.border('thin'), 'center', 'center');
    put(rr, legendSwatch, '', sw);
    put(rr, legendLabel, lg.label, sLegend, 'str');
  });

  /* ── XML 조립 ── */
  var maxRow = Math.max(noteRow, 2 + LEGEND.length), refEnd = colName(Math.max(lastCol, legendLabel));
  var xml = [];
  xml.push('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>');
  xml.push('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">');
  xml.push('<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>');
  xml.push('<dimension ref="A1:' + refEnd + maxRow + '"/>');
  xml.push('<sheetViews><sheetView' + (sheetIndex === 0 ? ' tabSelected="1"' : '') + ' showGridLines="0" workbookViewId="0"/></sheetViews>');
  xml.push('<sheetFormatPr defaultRowHeight="15"/>');
  xml.push('<cols>' +
    '<col min="1" max="1" width="4.3" customWidth="1"/>' +
    '<col min="2" max="2" width="10.5" customWidth="1"/>' +
    '<col min="' + COL_DAY0 + '" max="' + (COL_DAY0 + D - 1) + '" width="2.9" customWidth="1"/>' +
    '<col min="' + colWork + '" max="' + colNoteEnd + '" width="' + CONF_W + '" customWidth="1"/>' +
    '<col min="' + legendSwatch + '" max="' + legendSwatch + '" width="3.4" customWidth="1"/>' +
    '<col min="' + legendLabel + '" max="' + legendLabel + '" width="14" customWidth="1"/>' +
    '</cols>');
  xml.push('<sheetData>');
  for(var ri = 1; ri <= maxRow; ri++){
    var row = rows[ri];
    if(!row){ continue; }
    xml.push('<row r="' + ri + '"' + (row.h ? ' ht="' + row.h + '" customHeight="1"' : '') + '>');
    Object.keys(row.cells).map(Number).sort(function(a, b){ return a - b; }).forEach(function(ci){
      var cell = row.cells[ci], refc = colName(ci) + ri;
      if(cell.v === '' || cell.v == null){
        xml.push('<c r="' + refc + '" s="' + cell.s + '"/>');
      } else if(cell.t === 'num'){
        xml.push('<c r="' + refc + '" s="' + cell.s + '"><v>' + cell.v + '</v></c>');
      } else {
        xml.push('<c r="' + refc + '" s="' + cell.s + '" t="inlineStr"><is><t xml:space="preserve">' + esc(cell.v) + '</t></is></c>');
      }
    });
    xml.push('</row>');
  }
  xml.push('</sheetData>');

  /* 병합 */
  var merges = ['A1:' + colName(COL_DAY0 + D - 1) + '1'];
  merges.push(colName(colWork) + '1:' + colName(colNoteEnd) + '1');       /* 확인란 머리 */
  merges.push(colName(COL_NO) + '3:' + colName(COL_NO) + '4');
  merges.push(colName(COL_NAME) + '3:' + colName(COL_NAME) + '4');
  merges.push(colName(colWork) + '3:' + colName(colWork) + '4');
  merges.push(colName(colAbsent) + '3:' + colName(colAbsent) + '4');
  merges.push(colName(colNote) + '3:' + colName(colNoteEnd) + '4');        /* 비고 머리 */
  merges.push(colName(COL_NO) + noteRow + ':' + colName(lastCol) + noteRow);
  boxes.forEach(function(b){                                              /* 확인란 3칸 */
    merges.push(colName(b.c) + '2:' + colName(b.c + 1) + '2');
  });
  model.members.forEach(function(m, mi){                                  /* 줄마다 비고 */
    var rr = 5 + mi;
    merges.push(colName(colNote) + rr + ':' + colName(colNoteEnd) + rr);
  });
  xml.push('<mergeCells count="' + merges.length + '">' + merges.map(function(m){ return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>');
  xml.push('<pageMargins left="0.25" right="0.25" top="0.35" bottom="0.35" header="0.2" footer="0.2"/>');
  xml.push('<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="1"/>');
  xml.push('__DRAWING__');
  xml.push('</worksheet>');

  return {xml:xml.join(''), boxes:boxes};
}

/* ── 그림(도장) ── */
function drawingXml(boxes, relIds){
  var anchors = boxes.map(function(b, i){
    var wpx = b.wpx || (colPx(CONF_W) * 2), sizePx = b.sizePx || STAMP_PX;
    var offX = Math.max(1, Math.round((wpx - sizePx) / 2));
    var offY = 23;                                        /* 위 두 줄(반장·이름) 아래 */
    var emu = function(p){ return Math.round(p * 9525); };
    var ext = emu(sizePx);
    return '<xdr:oneCellAnchor>' +
      '<xdr:from><xdr:col>' + (b.c - 1) + '</xdr:col><xdr:colOff>' + emu(offX) + '</xdr:colOff>' +
      '<xdr:row>' + (b.row - 1) + '</xdr:row><xdr:rowOff>' + emu(offY) + '</xdr:rowOff></xdr:from>' +
      '<xdr:ext cx="' + ext + '" cy="' + ext + '"/>' +
      '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="' + (i + 2) + '" name="도장' + (i + 1) + '"/>' +
      '<xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>' +
      '<xdr:blipFill><a:blip r:embed="' + relIds[i] + '"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>' +
      '<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + ext + '" cy="' + ext + '"/></a:xfrm>' +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>' +
      '<xdr:clientData/></xdr:oneCellAnchor>';
  }).join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" ' +
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' + anchors + '</xdr:wsDr>';
}

/* ── 통합 문서 만들기 ──────────────────────────────────────────
   models: make() 결과 배열(월별). 길면 시트도 여러 장. */
function xlsx(models){
  if(!models || !models.length) throw new Error('출근부 자료가 없습니다');
  var S = new Styles(), sheets = [], drawings = [], media = [], mediaIndex = {};
  var sheetParts = [], drawingParts = [], rels = [], ctOverride = [];

  models.forEach(function(model, si){
    /* 도장 그림 — 이름별로 한 번만 담는다 */
    var boxInfo = [];
    var sheet = buildSheet(model, S, null, si);
    sheet.boxes.forEach(function(b){
      var uri = global.STAMP_IMG && global.STAMP_IMG[b.ref];
      b.relId = null;
      if(!uri) return;
      if(mediaIndex[b.ref] == null){
        mediaIndex[b.ref] = media.length + 1;
        media.push({name:'image' + (media.length + 1) + '.png', data:dataUriBytes(uri)});
      }
      b.mediaName = 'image' + mediaIndex[b.ref] + '.png';
      b.relId = 'rId' + (boxInfo.length + 1);
      boxInfo.push(b);
    });
    var sheetNo = si + 1;
    sheetParts.push({name:'xl/worksheets/sheet' + sheetNo + '.xml',
      xml:sheet.xml.replace('__DRAWING__', boxInfo.length ? '<drawing r:id="rId1"/>' : '')});
    if(boxInfo.length){
      var relXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        boxInfo.map(function(b){
          return '<Relationship Id="' + b.relId + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/' + b.mediaName + '"/>';
        }).join('') + '</Relationships>';
      drawings.push({name:'xl/drawings/drawing' + sheetNo + '.xml', xml:drawingXml(boxInfo, boxInfo.map(function(b){ return b.relId; }))});
      drawings.push({name:'xl/drawings/_rels/drawing' + sheetNo + '.xml.rels', xml:relXml});
      sheetParts.push({name:'xl/worksheets/_rels/sheet' + sheetNo + '.xml.rels',
        xml:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing' + sheetNo + '.xml"/>' +
          '</Relationships>'});
      ctOverride.push('<Override PartName="/xl/drawings/drawing' + sheetNo + '.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>');
    }
    sheets.push('<sheet name="' + esc((model.month) + '월') + '" sheetId="' + sheetNo + '" r:id="rId' + sheetNo + '"/>');
  });

  var files = [];
  var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Default Extension="png" ContentType="image/png"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    models.map(function(m, i){ return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') +
    ctOverride.join('') + '</Types>';

  files.push({name:'[Content_Types].xml', data:utf8(ct)});
  files.push({name:'_rels/.rels', data:utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>')});
  files.push({name:'xl/workbook.xml', data:utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets>' + sheets.join('') + '</sheets></workbook>')});
  files.push({name:'xl/_rels/workbook.xml.rels', data:utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    models.map(function(m, i){ return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
    '<Relationship Id="rId' + (models.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    '</Relationships>')});
  files.push({name:'xl/styles.xml', data:utf8(S.xml())});
  sheetParts.forEach(function(p){ files.push({name:p.name, data:utf8(p.xml)}); });
  drawingParts.forEach(function(p){ files.push({name:p.name, data:utf8(p.xml)}); });
  drawings.forEach(function(p){ files.push({name:p.name, data:utf8(p.xml)}); });
  media.forEach(function(m){ files.push({name:'xl/media/' + m.name, data:m.data}); });

  return zip(files);
}

function download(models, filename){
  var bytes = xlsx(models);
  var blob = new Blob([bytes], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = filename || ('일반연락소_출근부_' + (models[0] ? models[0].ym : '') + '.xlsx');
  document.body.appendChild(a);
  a.click();
  setTimeout(function(){ URL.revokeObjectURL(url); a.remove(); }, 1500);
}

global.MonthSheet = {
  ST: ST,
  TONE: TONE,
  LEGEND: LEGEND,
  WD: WD,
  make: make,
  noteOf: noteOf,
  rangeText: rangeText,
  xlsx: xlsx,
  download: download,
  daysInMonth: daysInMonth,
  stamp: function(name){ return (global.STAMP_IMG && global.STAMP_IMG[name]) || ''; }
};

})(window);
