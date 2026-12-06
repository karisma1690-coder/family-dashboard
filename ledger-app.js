/* 우리집 가계부 — 둘이 함께 쓰는 살림 장부 (웹판 프런트엔드)
   · 데이터는 구글 시트 + Apps Script 웹 앱에서만 옵니다. 이 파일에는 금액·내역·비밀번호가 없습니다.
   · 모든 사용자 입력은 textContent로만 그린다. innerHTML을 쓰지 않는다.
   · 잠금 화면이 비밀번호를 확인한 뒤 window.LedgerApp.start() 로 이 앱을 깨웁니다. */
(function () {
  'use strict';

  /* ─────────── 상수 ─────────── */
  /* 작성자·소유자는 서버(시트)에서 받아 옵니다. 소스에는 이름을 넣지 않습니다. */
  var INV_KINDS = ['주식', 'ETF', '적금', '연금', '코인', '기타'];
  var LOAN_METHODS = ['원리금균등', '원금균등', '만기일시'];
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  var CAT_COLORS = ['#a8402f', '#c07a3e', '#c9a24a', '#7d8f56', '#4f7d6b', '#5b7391',
                    '#87699b', '#a85f77', '#6f7f8c', '#b08a3e', '#8a6a4f', '#98643f', '#6c8a7a'];
  var TABS = [
    { id: 'ledger', icon: '💵', label: '수입·지출' },
    { id: 'invest', icon: '📈', label: '투자' },
    { id: 'loan', icon: '🏦', label: '대출' },
    { id: 'manage', icon: '⚙️', label: '관리' }
  ];
  var DEFAULT_CATS = [
    ['income', ['월급', '상여/수당', '부수입', '이자/배당', '기타수입']],
    ['expense', ['식비', '카페·간식', '생활용품', '주거·관리비', '통신·인터넷', '교통·차량',
                 '아이들·교육', '의료·보험', '경조사', '여가·문화', '쇼핑', '대출이자', '기타지출']]
  ];

  var S = {
    month: null,
    data: null,
    tab: 'ledger',
    txKind: 'all',
    txCat: 'all',
    invOwner: 'all',
    busy: false,
    fetchedAt: 0,
    reqSeq: 0,
    blank: false
  };
  var layers = [];
  var toastTimer = null;

  /* ─────────── DOM 도구 ─────────── */
  function appendKids(n, kids) {
    if (kids === null || kids === undefined || kids === false) return;
    if (Array.isArray(kids)) {
      for (var i = 0; i < kids.length; i++) appendKids(n, kids[i]);
      return;
    }
    if (kids instanceof Node) { n.appendChild(kids); return; }
    n.appendChild(document.createTextNode(String(kids)));
  }

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        var v = attrs[k];
        if (v === null || v === undefined || v === false) continue;
        if (k === 'text') n.textContent = v;
        else if (k === 'class') n.className = v;
        else if (k === 'style') n.setAttribute('style', v);
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') n.addEventListener(k.slice(2), v);
        else if (k === 'dataset') { for (var d in v) n.dataset[d] = v[d]; }
        else n.setAttribute(k, v === true ? '' : v);
      }
    }
    appendKids(n, kids);
    return n;
  }

  var NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs) {
    var n = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    return n;
  }

  /* ─────────── 값 도구 ─────────── */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function fmt(n) {
    n = Math.round(Number(n) || 0);
    var s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (n < 0 ? '-' : '') + s;
  }
  function won(n) { return fmt(n) + '원'; }
  function signedWon(n) {
    n = Math.round(Number(n) || 0);
    return (n > 0 ? '+' : n < 0 ? '-' : '') + fmt(Math.abs(n)) + '원';
  }
  function toNum(v) {
    var s = String(v === null || v === undefined ? '' : v).replace(/[^0-9]/g, '');
    if (!s) return 0;
    var n = parseInt(s, 10);
    return isNaN(n) ? 0 : n;
  }
  function pctText(v) {
    var n = Number(v) || 0;
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }

  function isoToday() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function curMonth() { return isoToday().slice(0, 7); }
  function monthLabel(m) {
    if (!m || m.length < 7) return '';
    return m.slice(0, 4) + '년 ' + parseInt(m.slice(5, 7), 10) + '월';
  }
  function monthShort(m) { return parseInt(m.slice(5, 7), 10) + '월'; }
  function shiftMonth(m, delta) {
    var y = parseInt(m.slice(0, 4), 10);
    var mo = parseInt(m.slice(5, 7), 10) - 1 + delta;
    var d = new Date(y, mo, 1);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  }
  function dayLabel(iso) {
    var p = String(iso || '').split('-');
    if (p.length < 3) return iso;
    var d = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
    return p[1] + '.' + p[2] + ' (' + DOW[d.getDay()] + ')';
  }

  /* ─────────── 데이터 접근 ─────────── */
  function catList(kind) {
    var all = (S.data && S.data.categories) || [];
    return all.filter(function (c) { return kind ? c.kind === kind : true; });
  }
  function catById(id) {
    var all = (S.data && S.data.categories) || [];
    for (var i = 0; i < all.length; i++) if (String(all[i].id) === String(id)) return all[i];
    return null;
  }
  function catName(id) { var c = catById(id); return c ? c.name : '미분류'; }
  function colorForCat(id) {
    var list = catList('expense');
    for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(id)) return CAT_COLORS[i % CAT_COLORS.length];
    return CAT_COLORS[0];
  }

  function defaultWho() {
    try {
      var w = sessionStorage.getItem('ledger.lastWho');
      if (w && members().indexOf(w) >= 0) return w;
    } catch (e) { /* 저장소를 못 쓰면 그냥 넘어간다 */ }
    return '';
  }
  function rememberWho(w) {
    try { sessionStorage.setItem('ledger.lastWho', w || ''); } catch (e) { /* noop */ }
  }

  /* ─────────── 통신 (Apps Script 웹 앱) ─────────── */
  var LINK = { url: '', pin: '' };

  function members() {
    var m = (S.data && S.data.members) || [];
    return m.length ? m : ['나', '배우자', '공동'];
  }

  function apiError(msg, code) {
    var e = new Error(msg);
    e.code = code || '';
    return e;
  }

  function errText(j) {
    var code = j.error || '';
    if (code === 'unauthorized') return '비밀번호가 맞지 않아요.';
    if (code === 'busy') return '방금 다른 저장이 끝나지 않았어요. 잠시 뒤 다시 눌러 주세요.';
    if (code === 'bad_json') return '요청 형식이 잘못됐어요. 화면을 새로 고쳐 주세요.';
    if (code === 'unknown_action') return '시트의 서버 코드가 예전 버전이에요. Apps Script를 다시 배포해 주세요.';
    return j.message || '요청을 처리하지 못했어요.';
  }

  /* Apps Script 웹 앱에 {pin, action, ...} 하나를 보내고 JSON을 받는다. */
  function callScript(action, extra) {
    return new Promise(function (resolve, reject) {
      if (!LINK.url) {
        reject(apiError('웹 앱 주소가 없어요. ⚙️ 연결 설정에서 먼저 넣어 주세요.', 'no_url'));
        return;
      }
      var body = { pin: LINK.pin, action: action };
      for (var k in (extra || {})) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) body[k] = extra[k];
      }
      var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      var timer = ctl ? setTimeout(function () { try { ctl.abort(); } catch (e) { /* noop */ } }, 25000) : null;
      fetch(LINK.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body),
        redirect: 'follow',
        cache: 'no-store',
        signal: ctl ? ctl.signal : undefined
      }).then(function (res) {
        return res.text();
      }).then(function (txt) {
        if (timer) { clearTimeout(timer); timer = null; }
        var j = null;
        try { j = JSON.parse(txt); } catch (e) { j = null; }
        if (!j || typeof j !== 'object') {
          reject(apiError('서버 응답을 읽지 못했어요. 웹 앱 배포 권한이 ‘모든 사용자’인지 확인해 주세요.', 'bad_response'));
          return;
        }
        if (j.ok !== true) { reject(apiError(errText(j), j.error || 'fail')); return; }
        resolve(j);
      }).catch(function (e) {
        if (timer) { clearTimeout(timer); timer = null; }
        if (e && e.code) { reject(e); return; }
        var aborted = e && (e.name === 'AbortError');
        reject(apiError(aborted ? '응답이 너무 늦어요. 잠시 뒤 다시 시도해 주세요.'
                                : '서버에 닿지 못했어요. 인터넷과 웹 앱 주소를 확인해 주세요.', 'network'));
      });
    });
  }

  /* 앱이 쓰는 주소(api/…)를 Apps Script 액션으로 옮긴다. */
  function api(method, path, body) {
    var qs = {};
    var qi = path.indexOf('?');
    var clean = qi >= 0 ? path.slice(0, qi) : path;
    if (qi >= 0) {
      path.slice(qi + 1).split('&').forEach(function (kv) {
        if (!kv) return;
        var p = kv.split('=');
        qs[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
      });
    }
    var seg = clean.replace(/^\/+/, '').replace(/^api\//, '').split('/');
    var m = qs.m || (body && body.month) || S.month || curMonth();

    if (seg[0] === 'state') return callScript('state', { m: m });
    if (seg[0] === 'reset-month') return callScript('reset_month', { month: m });
    if (seg[0] === 'loan-interest') return callScript('apply_loan_interest', { month: m });
    if (seg[0] === 'fixed' && seg[1] === 'apply') return callScript('apply_fixed', { month: m });

    var table = seg[0], key = '', action = '', id = null, extra = { m: m };
    if (table === 'transactions') {
      key = 'tx';
      action = { POST: 'add_tx', PUT: 'update_tx', DELETE: 'delete_tx' }[method] || '';
      id = seg[1] || null;
    } else if (table === 'categories') {
      key = 'cat';
      action = { POST: 'add_cat', PUT: 'update_cat', DELETE: 'delete_cat' }[method] || '';
      id = seg[1] || null;
    } else if (table === 'fixed') {
      key = 'fixed';
      action = { POST: 'add_fixed', PUT: 'update_fixed', DELETE: 'delete_fixed' }[method] || '';
      id = seg[1] || null;
    } else if (table === 'investments') {
      key = 'inv';
      action = { POST: 'add_inv', PUT: 'update_inv', DELETE: 'delete_inv' }[method] || '';
      id = seg[1] || null;
    } else if (table === 'loans') {
      if (seg[2] === 'details') {
        key = 'detail';
        action = method === 'POST' ? 'add_loan_detail' : '';
        extra.loan_id = Number(seg[1]);
      } else {
        key = 'loan';
        action = { POST: 'add_loan', PUT: 'update_loan', DELETE: 'delete_loan' }[method] || '';
        id = seg[1] || null;
      }
    } else if (table === 'loan-details') {
      key = 'detail';
      action = { PUT: 'update_loan_detail', DELETE: 'delete_loan_detail' }[method] || '';
      id = seg[1] || null;
    }
    if (!action) return Promise.reject(apiError('지원하지 않는 요청이에요: ' + method + ' ' + path, 'route'));
    if (id !== null) extra.id = Number(id);
    if (body && method !== 'DELETE') extra[key] = body;
    return callScript(action, extra);
  }

  function toast(msg, kind) {
    var t = document.getElementById('toast');
    t.textContent = msg || '';
    t.className = 'toast show' + (kind === 'err' ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = 'toast'; }, 2800);
  }

  /* ─────────── 상태 ─────────── */
  function blankData(month) {
    var cats = [], id = 1;
    DEFAULT_CATS.forEach(function (g) {
      g[1].forEach(function (n) { cats.push({ id: id++, kind: g[0], name: n }); });
    });
    return {
      month: month, today: isoToday(),
      summary: { income: 0, expense: 0, remain: 0, invest_monthly: 0, loan_interest: 0,
                 loan_balance: 0, tx_count: 0, expense_breakdown: [] },
      transactions: [], categories: cats, fixed: [], investments: [], loans: []
    };
  }

  function render() {
    renderTabs();
    if (S.data && S.txCat !== 'all' && !catById(S.txCat)) S.txCat = 'all';
    TABS.forEach(function (t) {
      var v = document.getElementById('view-' + t.id);
      if (v) v.classList.toggle('active', t.id === S.tab);
    });
    var root = document.getElementById('view-' + S.tab);
    if (!root) return;
    root.replaceChildren();
    if (!S.data) return;
    if (S.tab === 'ledger') renderLedger(root);
    else if (S.tab === 'invest') renderInvest(root);
    else if (S.tab === 'loan') renderLoan(root);
    else renderManage(root);
  }

  function renderTabs() {
    var bar = document.getElementById('tabbar');
    if (!bar) return;
    bar.replaceChildren();
    TABS.forEach(function (t) {
      bar.appendChild(el('button', {
        class: 'tab', type: 'button', role: 'tab',
        'aria-selected': S.tab === t.id ? 'true' : 'false',
        onclick: function () { setTab(t.id); }
      }, [
        el('span', { class: 'ti', 'aria-hidden': 'true', text: t.icon }),
        el('span', { class: 'tl', text: t.label })
      ]));
    });
  }

  function setTab(id) {
    if (S.tab === id) return;
    S.tab = id;
    render();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
  }

  function refresh(month, opts) {
    opts = opts || {};
    var seq = ++S.reqSeq;
    return api('GET', 'api/state?m=' + encodeURIComponent(month)).then(function (j) {
      if (seq !== S.reqSeq) return;
      S.data = j.data;
      S.month = j.data.month || month;
      S.blank = false;
      S.fetchedAt = Date.now();
      render();
    }).catch(function (e) {
      if (seq !== S.reqSeq) return;
      if (!opts.quiet) toast(e.message, 'err');
      if (!opts.quiet && S.blank) {
        toast('장부를 불러오지 못했어요. 휴대폰 앱에서 한 번 열어 주세요.', 'err');
      }
    });
  }

  function absorb(j) {
    if (j && j.data) {
      if (j.data.month === S.month) {
        S.data = j.data;
        S.fetchedAt = Date.now();
        S.blank = false;
        render();
      } else {
        refresh(S.month, { quiet: true });
      }
    }
    if (j && j.message) toast(j.message);
  }

  function send(method, path, body) {
    return api(method, path, body).then(function (j) {
      absorb(j);
      return j;
    }).catch(function (e) {
      toast(e.message, 'err');
      throw e;
    });
  }

  function gotoMonth(m) {
    if (!m || m === S.month || S.busy) return;
    S.busy = true;
    var lab = document.querySelector('.monthnav .m');
    if (lab) lab.textContent = monthLabel(m) + ' …';
    api('GET', 'api/state?m=' + encodeURIComponent(m)).then(function (j) {
      S.data = j.data;
      S.month = j.data.month || m;
      S.txKind = 'all';
      S.txCat = 'all';
      S.blank = false;
      S.fetchedAt = Date.now();
    }).catch(function (e) {
      toast(e.message, 'err');
    }).then(function () {
      S.busy = false;
      render();
    });
  }

  /* ─────────── 공용 조각 ─────────── */
  function emptyBox(title, sub, btnLabel, onBtn) {
    var tpl = document.getElementById('tpl-empty');
    var node = tpl.content.firstElementChild.cloneNode(true);
    node.querySelector('.e-title').textContent = title;
    node.querySelector('.e-sub').textContent = sub;
    if (btnLabel) {
      node.appendChild(el('button', { class: 'btn ghost sm', type: 'button', text: btnLabel, onclick: onBtn }));
    }
    return node;
  }

  function viewHead(title, sub, btnLabel, onBtn) {
    return el('div', { class: 'viewhead' }, [
      el('div', { class: 'vh-l' }, [
        el('h2', { class: 'vh-title', text: title }),
        el('p', { class: 'vh-sub', text: sub })
      ]),
      btnLabel ? el('button', { class: 'btn primary sm', type: 'button', text: btnLabel, onclick: onBtn }) : null
    ]);
  }

  function segControl(options, getValue, onChange, opts) {
    opts = opts || {};
    var wrap = el('div', { class: 'seg' + (opts.wrap ? ' wrap' : '') });
    function paint() {
      wrap.replaceChildren();
      options.forEach(function (o) {
        var on = String(getValue()) === String(o.v);
        var cls = on && opts.color ? opts.color(o.v) : '';
        wrap.appendChild(el('button', {
          type: 'button', 'aria-pressed': on ? 'true' : 'false',
          class: cls, text: o.label,
          onclick: function () {
            if (String(getValue()) === String(o.v)) return;
            onChange(o.v);
            paint();
          }
        }));
      });
    }
    paint();
    return wrap;
  }

  function segOpts(list) {
    return list.map(function (v) { return { v: v, label: v }; });
  }

  function field(labelText, control, hint) {
    return el('div', { class: 'field' }, [
      el('label', { class: 'f-label', text: labelText }),
      control,
      hint ? el('span', { class: 'f-hint', text: hint }) : null
    ]);
  }

  function textInput(value, placeholder, maxlength) {
    return el('input', {
      class: 'input', type: 'text', autocomplete: 'off',
      placeholder: placeholder || '', value: value || '',
      maxlength: maxlength ? String(maxlength) : null
    });
  }

  function moneyField(value) {
    var i = el('input', {
      class: 'input money-input', type: 'text', inputmode: 'numeric',
      placeholder: '0', 'aria-label': '금액', autocomplete: 'off',
      value: value ? fmt(value) : ''
    });
    i.addEventListener('input', function () {
      var n = toNum(i.value);
      i.value = n ? fmt(n) : '';
    });
    return i;
  }

  function quickChips(inputEl) {
    var wrap = el('div', { class: 'quickchips' });
    [10000, 50000, 100000, 500000].forEach(function (v) {
      wrap.appendChild(el('button', {
        class: 'quickchip', type: 'button',
        text: '+' + (v >= 10000 ? (v / 10000) + '만' : fmt(v)),
        onclick: function () {
          var cur = toNum(inputEl.value) + v;
          inputEl.value = fmt(cur);
        }
      }));
    });
    return wrap;
  }

  function catPicker(kind, getValue, onPick) {
    var wrap = el('div', { class: 'cat-wrap picker' });
    function paint() {
      wrap.replaceChildren();
      var list = catList(kind);
      if (!list.length) {
        wrap.appendChild(el('span', { class: 'note', text: '이 종류의 항목이 없어요. ‘관리’ 탭에서 추가해 주세요.' }));
        return;
      }
      list.forEach(function (c) {
        wrap.appendChild(el('button', {
          class: 'cat-chip', type: 'button',
          'aria-pressed': String(getValue()) === String(c.id) ? 'true' : 'false',
          text: c.name,
          onclick: function () { onPick(c.id); paint(); }
        }));
      });
    }
    paint();
    return wrap;
  }

  /* ─────────── 시트 ─────────── */
  function openSheet(opts) {
    var overlay = el('div', { class: 'sheet-overlay' });
    var sheet = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title || '' });
    sheet.appendChild(el('div', { class: 'sheet-grab', 'aria-hidden': 'true' }));
    sheet.appendChild(el('div', { class: 'sheet-head' }, [
      el('h2', { class: 'sheet-title', text: opts.title || '' }),
      el('button', {
        class: 'iconbtn', type: 'button', 'aria-label': '닫기', text: '✕',
        onclick: function () { closeLayer(overlay); }
      })
    ]));
    if (opts.subtitle) sheet.appendChild(el('p', { class: 'sheet-sub', text: opts.subtitle }));
    var body = el('div', { class: 'sheet-body' });
    var foot = el('div', { class: 'sheet-foot' });
    sheet.appendChild(body);
    sheet.appendChild(foot);
    overlay.appendChild(sheet);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closeLayer(overlay); });
    document.getElementById('sheet-root').appendChild(overlay);
    layers.push(overlay);
    document.documentElement.classList.add('sheet-open');
    opts.render(body, foot);
    var first = sheet.querySelector('input, select, textarea');
    if (first) {
      setTimeout(function () {
        try { first.focus({ preventScroll: true }); } catch (e) { /* noop */ }
      }, 80);
    }
    return overlay;
  }

  function closeLayer(overlay) {
    var target = overlay || layers[layers.length - 1];
    if (!target) return;
    var i = layers.indexOf(target);
    if (i >= 0) layers.splice(i, 1);
    if (target.parentNode) target.parentNode.removeChild(target);
    if (!layers.length) document.documentElement.classList.remove('sheet-open');
  }
  function closeTop() { closeLayer(); }
  function closeAll() { while (layers.length) closeLayer(); }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && layers.length) closeTop();
  });

  function confirmAction(o) {
    openSheet({
      title: o.title || '삭제할까요?',
      render: function (body2, foot) {
        body2.appendChild(el('p', { class: 'confirm-msg', text: o.message || '' }));
        foot.appendChild(el('button', {
          class: 'btn ghost', type: 'button', text: '취소',
          onclick: function () { closeTop(); }
        }));
        foot.appendChild(el('button', {
          class: 'btn danger', type: 'button', text: o.confirmLabel || '삭제',
          onclick: function () { closeAll(); o.onConfirm(); }
        }));
      }
    });
  }

  function saveError(errBox, msg) {
    if (errBox) errBox.textContent = msg || '저장하지 못했어요.';
  }

  /* ─────────── 수입·지출 화면 ─────────── */
  function renderLedger(root) {
    var d = S.data, sum = d.summary || {};
    root.appendChild(monthNav());

    var empty = !sum.tx_count;
    var pass = el('section', { class: 'card passbook' });
    pass.appendChild(el('div', { class: 'pb-head' }, [
      el('span', { class: 'pb-title', text: '남은 생활비' }),
      el('span', { class: 'pb-share', text: members().slice(0, 2).join(' · ') })
    ]));
    pass.appendChild(el('div', { class: 'pb-hero' }, [
      el('span', { class: 'pb-cur', text: '₩' }),
      el('span', { class: 'pb-num' + ((sum.remain || 0) < 0 ? ' neg' : ''), text: fmt(sum.remain || 0) })
    ]));
    pass.appendChild(el('div', { class: 'pb-line' }));
    pass.appendChild(el('div', { class: 'pb-cells' }, [
      pbCell('이번 달 수입', sum.income, 'in'),
      pbCell('이번 달 지출', sum.expense, 'out')
    ]));
    pass.appendChild(el('div', { class: 'pb-chips' }, [
      pbChip('투자 적립', won(sum.invest_monthly || 0)),
      pbChip('예상 대출이자', won(sum.loan_interest || 0))
    ]));
    if (empty) {
      pass.appendChild(el('p', { class: 'pb-hint', text: '월급을 기록하면 남은 생활비가 계산돼요.' }));
    }
    root.appendChild(pass);

    root.appendChild(el('div', { class: 'actions' }, [
      el('button', { class: 'btn primary', type: 'button', text: '＋ 기록하기', onclick: function () { txSheet(null); } }),
      el('button', { class: 'btn ghost', type: 'button', text: '고정지출 불러오기', onclick: applyFixed })
    ]));

    var cols = el('div', { class: 'cols' });
    cols.appendChild(chartCard());
    cols.appendChild(listCard());
    root.appendChild(cols);
  }

  function pbCell(label, value, tone) {
    return el('div', { class: 'pb-cell' }, [
      el('span', { class: 'lbl' }, [el('i', { class: 'dot ' + tone }), label]),
      el('strong', { class: tone === 'in' ? 'in-color' : 'out-color', text: won(value || 0) })
    ]);
  }

  function pbChip(label, value) {
    return el('div', { class: 'pb-chip' }, [el('span', { text: label }), el('b', { text: value })]);
  }

  function monthNav() {
    var nav = el('div', { class: 'monthnav' });
    nav.appendChild(el('button', {
      class: 'navbtn', type: 'button', 'aria-label': '이전 달', text: '◀',
      onclick: function () { gotoMonth(shiftMonth(S.month, -1)); }
    }));
    var lab = el('div', { class: 'mlabel' });
    lab.appendChild(el('span', { class: 'm', text: monthLabel(S.month) }));
    if (S.month === curMonth()) {
      lab.appendChild(el('span', { class: 'mtag', text: '이번 달' }));
    } else {
      lab.appendChild(el('button', {
        class: 'mtag aslink', type: 'button', text: '이번 달로',
        onclick: function () { gotoMonth(curMonth()); }
      }));
    }
    nav.appendChild(lab);
    nav.appendChild(el('button', {
      class: 'navbtn', type: 'button', 'aria-label': '다음 달', text: '▶',
      onclick: function () { gotoMonth(shiftMonth(S.month, 1)); }
    }));
    return nav;
  }

  function chartCard() {
    var card = el('section', { class: 'card' });
    var bd = (S.data.summary && S.data.summary.expense_breakdown) || [];
    card.appendChild(el('div', { class: 'card-head' }, [
      el('h2', { text: '지출 구성' }),
      el('span', { class: 'hint', text: monthShort(S.month) + (bd.length ? ' · ' + bd.length + '개 항목' : '') })
    ]));
    if (!bd.length) {
      card.appendChild(el('p', { class: 'note', text: '이 달 지출이 아직 없어요. 기록을 남기면 항목별 비중이 보여요.' }));
      return card;
    }
    var bar = svgEl('svg', {
      class: 'stackbar', viewBox: '0 0 100 8', preserveAspectRatio: 'none', 'aria-hidden': 'true'
    });
    var x = 0, totalPct = 0;
    bd.forEach(function (b) { totalPct += Math.max(Number(b.pct) || 0, 0); });
    bd.forEach(function (b) {
      var p = totalPct > 0 ? (Number(b.pct) || 0) / totalPct * 100 : 100 / bd.length;
      var w = Math.max(p - 0.35, 0.25);
      bar.appendChild(svgEl('rect', {
        x: String(x), y: '0', width: String(w), height: '8',
        fill: colorForCat(b.id)
      }));
      x += p;
    });
    card.appendChild(bar);

    var ul = el('ul', { class: 'legend' });
    bd.forEach(function (b) {
      ul.appendChild(el('li', {}, [
        el('span', { class: 'sw', style: 'background:' + colorForCat(b.id) }),
        el('span', { class: 'nm', text: b.name }),
        el('span', { class: 'pc', text: (Number(b.pct) || 0).toFixed(1) + '%' }),
        el('span', { class: 'amt', text: won(b.amount) })
      ]));
    });
    card.appendChild(ul);
    return card;
  }

  function filteredTx() {
    var txs = (S.data.transactions || []).slice();
    if (S.txKind !== 'all') txs = txs.filter(function (t) { return t.kind === S.txKind; });
    if (S.txCat !== 'all') txs = txs.filter(function (t) { return String(t.category_id) === S.txCat; });
    return txs;
  }

  function listCard() {
    var card = el('section', { class: 'card' });
    var all = S.data.transactions || [];
    var spent = all.reduce(function (a, t) { return a + (t.kind === 'expense' ? t.amount : 0); }, 0);
    card.appendChild(el('div', { class: 'card-head' }, [
      el('h2', { text: '내역' }),
      el('span', { class: 'hint', text: all.length ? all.length + '건 · 지출 ' + won(spent) : '0건' })
    ]));

    var bar = el('div', { class: 'filters' });
    [['all', '전체'], ['income', '수입'], ['expense', '지출']].forEach(function (f) {
      bar.appendChild(el('button', {
        class: 'fchip', type: 'button',
        'aria-pressed': S.txKind === f[0] ? 'true' : 'false',
        text: f[1],
        onclick: function () { S.txKind = f[0]; render(); }
      }));
    });
    var sel = el('select', {
      class: 'fselect', 'aria-label': '항목 필터',
      onchange: function (e) { S.txCat = e.target.value; render(); }
    });
    sel.appendChild(el('option', { value: 'all', text: '모든 항목' }));
    catList().forEach(function (c) {
      sel.appendChild(el('option', { value: String(c.id), text: (c.kind === 'income' ? '＋ ' : '− ') + c.name }));
    });
    sel.value = S.txCat;
    bar.appendChild(sel);
    card.appendChild(bar);

    var txs = filteredTx();
    if (!txs.length) {
      card.appendChild(emptyBox(
        all.length ? '조건에 맞는 내역이 없어요' : '아직 기록이 없어요',
        all.length ? '필터를 바꿔 보세요.' : '이 달 첫 기록을 남기면 요약이 채워져요.',
        all.length ? null : '첫 기록 남기기',
        function () { txSheet(null); }
      ));
      return card;
    }

    var groups = [], map = {};
    txs.forEach(function (t) {
      if (!map[t.date]) {
        map[t.date] = { date: t.date, items: [], net: 0 };
        groups.push(map[t.date]);
      }
      map[t.date].items.push(t);
      map[t.date].net += (t.kind === 'income' ? t.amount : -t.amount);
    });

    groups.forEach(function (g) {
      var day = el('div', { class: 'day' });
      day.appendChild(el('div', { class: 'day-head' }, [
        el('span', { text: dayLabel(g.date) }),
        el('span', { class: 'dt' + (g.net > 0 ? ' in-color' : g.net < 0 ? ' out-color' : ''), text: signedWon(g.net) })
      ]));
      g.items.forEach(function (t) {
        day.appendChild(el('button', {
          class: 'tx', type: 'button', onclick: function () { txSheet(t); }
        }, [
          el('span', { class: 'tx-body' }, [
            el('span', { class: 'tx-top' }, [
              el('span', { class: 'tx-cat', text: catName(t.category_id) }),
              t.who ? el('span', { class: 'tx-who', text: t.who }) : null
            ]),
            t.memo ? el('span', { class: 'tx-memo', text: t.memo }) : null
          ]),
          el('span', {
            class: 'tx-amt ' + (t.kind === 'income' ? 'in-color' : 'out-color'),
            text: (t.kind === 'income' ? '+' : '-') + fmt(t.amount) + '원'
          })
        ]));
      });
      card.appendChild(day);
    });
    return card;
  }

  /* ─────────── 수입·지출 시트 ─────────── */
  function txSheet(tx) {
    var isEdit = !!tx;
    var today = S.data.today || isoToday();
    var defDate = tx ? tx.date : (S.month === today.slice(0, 7) ? today : S.month + '-01');
    var state = {
      kind: tx ? tx.kind : (S.txKind === 'all' ? 'expense' : S.txKind),
      cat: tx ? tx.category_id : null,
      who: tx ? (tx.who || '') : defaultWho()
    };
    if (!state.cat) {
      var first = catList(state.kind)[0];
      state.cat = first ? first.id : null;
    }

    openSheet({
      title: isEdit ? '내역 수정' : '기록하기',
      subtitle: monthLabel(defDate.slice(0, 7)),
      render: function (body, foot) {
        body.appendChild(segControl(
          [{ v: 'expense', label: '지출' }, { v: 'income', label: '수입' }],
          function () { return state.kind; },
          function (v) {
            state.kind = v;
            var list = catList(v);
            state.cat = list.length ? list[0].id : null;
            catHolder.replaceChildren(catPicker(v, function () { return state.cat; }, function (id) { state.cat = id; }));
          },
          { color: function (v) { return v === 'income' ? 'on-in' : 'on-out'; } }
        ));

        var money = moneyField(tx ? tx.amount : 0);
        body.appendChild(field('금액', money));
        body.appendChild(quickChips(money));

        var catHolder = el('div', { class: 'field' });
        catHolder.appendChild(el('span', { class: 'f-label', text: '항목' }));
        catHolder.appendChild(catPicker(state.kind, function () { return state.cat; }, function (id) { state.cat = id; }));
        body.appendChild(catHolder);

        var date = el('input', { class: 'input', type: 'date', value: defDate });
        var who = segControl(segOpts(members()), function () { return state.who; }, function (v) { state.who = v; });
        body.appendChild(el('div', { class: 'two' }, [
          field('날짜', date),
          field('작성자', who)
        ]));

        var memo = textInput(tx ? tx.memo : '', '예) 점심 김밥, 12월 관리비', 200);
        body.appendChild(field('내용 · 메모', memo));

        var err = el('p', { class: 'form-error', 'aria-live': 'polite' });
        body.appendChild(err);

        if (isEdit) {
          foot.appendChild(el('button', {
            class: 'btn ghost danger-text', type: 'button', text: '삭제',
            onclick: function () {
              confirmAction({
                title: '내역 삭제',
                message: '이 내역을 지울까요? 되돌릴 수 없어요.',
                onConfirm: function () {
                  api('DELETE', 'api/transactions/' + tx.id).then(absorb).catch(function (e) { toast(e.message, 'err'); });
                }
              });
            }
          }));
        }
        var save = el('button', { class: 'btn primary', type: 'button', text: isEdit ? '저장' : '기록하기' });
        save.addEventListener('click', function () {
          var amt = toNum(money.value);
          if (amt <= 0) { saveError(err, '금액을 입력해 주세요.'); money.focus(); return; }
          if (!state.cat) { saveError(err, '항목을 선택해 주세요.'); return; }
          if (!date.value) { saveError(err, '날짜를 골라 주세요.'); return; }
          save.disabled = true;
          err.textContent = '';
          var payload = {
            date: date.value, kind: state.kind, category_id: state.cat,
            amount: amt, memo: memo.value.trim(), who: state.who
          };
          var req = isEdit ? api('PUT', 'api/transactions/' + tx.id, payload) : api('POST', 'api/transactions', payload);
          req.then(function (j) {
            closeTop();
            rememberWho(state.who);
            absorb(j);
          }).catch(function (e) {
            saveError(err, e.message);
            save.disabled = false;
          });
        });
        foot.appendChild(save);
      }
    });
  }

  /* ─────────── 투자 화면 ─────────── */
  function renderInvest(root) {
    var inv = S.data.investments || [];
    var tp = inv.reduce(function (a, i) { return a + (i.principal || 0); }, 0);
    var tv = inv.reduce(function (a, i) { return a + (i.value || 0); }, 0);
    var pl = tv - tp;
    var pct = tp > 0 ? pl / tp * 100 : null;

    root.appendChild(viewHead(
      '투자',
      inv.length ? inv.length + '개 종목·계좌 · 평가 ' + won(tv) : '아직 등록된 투자가 없어요',
      '＋ 추가',
      function () { investSheet(null); }
    ));

    if (!inv.length) {
      root.appendChild(emptyBox(
        '투자도 함께 적어 둘까요',
        '종목·계좌별 원금과 평가금액을 적으면 수익률을 계산해 드려요.',
        '투자 추가',
        function () { investSheet(null); }
      ));
      return;
    }

    root.appendChild(el('section', { class: 'card totals' }, [
      el('div', { class: 'tot' }, [el('span', { text: '총 투자원금' }), el('b', { text: won(tp) })]),
      el('div', { class: 'tot' }, [el('span', { text: '총 평가금액' }), el('b', { text: won(tv) })]),
      el('div', { class: 'tot' }, [
        el('span', { text: '총 손익' }),
        el('b', {
          class: pl > 0 ? 'in-color' : pl < 0 ? 'out-color' : '',
          text: signedWon(pl) + (pct === null ? '' : ' (' + pctText(pct) + ')')
        })
      ])
    ]));

    var bar = el('div', { class: 'filters' });
    ['all'].concat(members()).forEach(function (o) {
      bar.appendChild(el('button', {
        class: 'fchip', type: 'button',
        'aria-pressed': S.invOwner === o ? 'true' : 'false',
        text: o === 'all' ? '전체' : o,
        onclick: function () { S.invOwner = o; render(); }
      }));
    });
    root.appendChild(bar);

    var shown = inv.filter(function (i) { return S.invOwner === 'all' || i.owner === S.invOwner; });
    var grid = el('div', { class: 'inv-grid' });
    if (!shown.length) {
      root.appendChild(el('p', { class: 'note', text: '이 소유자의 투자가 없어요.' }));
      return;
    }
    shown.forEach(function (i) { grid.appendChild(investCard(i)); });
    root.appendChild(grid);
  }

  function investCard(i) {
    var pl = (i.value || 0) - (i.principal || 0);
    var pct = i.principal > 0 ? pl / i.principal * 100 : null;
    var card = el('section', { class: 'card inv-card' });
    card.appendChild(el('div', { class: 'inv-top' }, [
      el('div', {}, [
        el('h3', { class: 'inv-name', text: i.name }),
        el('div', { class: 'inv-tags' }, [
          el('span', { class: 'tag', text: i.kind }),
          el('span', { class: 'tag', text: i.owner })
        ])
      ]),
      el('button', { class: 'mini', type: 'button', text: '수정', onclick: function () { investSheet(i); } })
    ]));
    card.appendChild(el('div', { class: 'inv-val', text: won(i.value || 0) }));
    card.appendChild(el('div', {
      class: 'inv-sub',
      text: '투자원금 ' + won(i.principal || 0) + (i.monthly ? ' · 월 적립 ' + won(i.monthly) : '')
    }));
    card.appendChild(el('div', { class: 'pl ' + (pl > 0 ? 'up' : pl < 0 ? 'down' : '') }, [
      el('span', { text: signedWon(pl) }),
      pct === null ? null : el('b', { text: pctText(pct) })
    ]));
    if (i.memo) card.appendChild(el('p', { class: 'memo', text: i.memo }));
    return card;
  }

  function investSheet(item) {
    var isEdit = !!item;
    var state = { kind: item ? item.kind : '주식', owner: item ? item.owner : '공동' };
    openSheet({
      title: isEdit ? '투자 수정' : '투자 추가',
      subtitle: '계좌나 종목 하나씩 적어 두세요',
      render: function (body, foot) {
        var name = textInput(item ? item.name : '', '예) 삼성전자, 청년도약계좌', 60);
        body.appendChild(field('이름', name));
        body.appendChild(field('구분', segControl(segOpts(INV_KINDS), function () { return state.kind; }, function (v) { state.kind = v; }, { wrap: true })));
        body.appendChild(field('소유자', segControl(segOpts(members()), function () { return state.owner; }, function (v) { state.owner = v; })));

        var principal = moneyField(item ? item.principal : 0);
        var value = moneyField(item ? item.value : 0);
        body.appendChild(el('div', { class: 'two' }, [
          field('투자원금', principal),
          field('현재 평가금액', value)
        ]));

        var monthly = moneyField(item ? item.monthly : 0);
        body.appendChild(field('월 적립액', monthly, '매달 넣는 금액이 ‘투자 적립’으로 잡혀요.'));
        var memo = textInput(item ? item.memo : '', '메모', 200);
        body.appendChild(field('메모', memo));

        var err = el('p', { class: 'form-error', 'aria-live': 'polite' });
        body.appendChild(err);

        if (isEdit) {
          foot.appendChild(el('button', {
            class: 'btn ghost danger-text', type: 'button', text: '삭제',
            onclick: function () {
              confirmAction({
                title: '투자 삭제',
                message: '‘' + item.name + '’을(를) 지울까요?',
                onConfirm: function () {
                  api('DELETE', 'api/investments/' + item.id).then(absorb).catch(function (e) { toast(e.message, 'err'); });
                }
              });
            }
          }));
        }
        var save = el('button', { class: 'btn primary', type: 'button', text: '저장' });
        save.addEventListener('click', function () {
          if (!name.value.trim()) { saveError(err, '이름을 입력해 주세요.'); name.focus(); return; }
          save.disabled = true;
          err.textContent = '';
          var payload = {
            name: name.value.trim(), kind: state.kind, owner: state.owner,
            principal: toNum(principal.value), value: toNum(value.value),
            monthly: toNum(monthly.value), memo: memo.value.trim()
          };
          var req = isEdit ? api('PUT', 'api/investments/' + item.id, payload) : api('POST', 'api/investments', payload);
          req.then(function (j) { closeTop(); absorb(j); }).catch(function (e) { saveError(err, e.message); save.disabled = false; });
        });
        foot.appendChild(save);
      }
    });
  }

  /* ─────────── 대출 화면 ─────────── */
  function renderLoan(root) {
    var loans = S.data.loans || [];
    var bal = loans.reduce(function (a, l) { return a + (l.balance || 0); }, 0);
    var interest = loans.reduce(function (a, l) {
      return a + (l.monthly_interest || Math.round((l.balance || 0) * (l.rate || 0) / 100 / 12));
    }, 0);

    root.appendChild(viewHead(
      '대출',
      loans.length ? loans.length + '건 · 잔액 ' + won(bal) : '등록된 대출이 없어요',
      '＋ 추가',
      function () { loanSheet(null); }
    ));

    if (!loans.length) {
      root.appendChild(emptyBox(
        '대출 현황도 적어 둘까요',
        '원금·잔액·금리를 넣으면 매달 나갈 이자를 계산해 드려요.',
        '대출 추가',
        function () { loanSheet(null); }
      ));
      return;
    }

    root.appendChild(el('section', { class: 'card totals' }, [
      el('div', { class: 'tot' }, [el('span', { text: '총 대출잔액' }), el('b', { text: won(bal) })]),
      el('div', { class: 'tot' }, [el('span', { text: monthShort(S.month) + ' 예상 이자' }), el('b', { text: won(interest) })]),
      el('div', { class: 'tot' }, [el('span', { text: '건수' }), el('b', { text: loans.length + '건' })])
    ]));

    root.appendChild(el('button', {
      class: 'btn primary block', type: 'button',
      text: '이번 달 지출에 대출이자 ' + won(interest) + ' 반영',
      onclick: applyInterest
    }));
    root.appendChild(el('p', {
      class: 'note',
      text: '‘대출이자’ 항목으로 지출에 한 줄 기록돼요. 다시 누르면 그 달 금액을 새로 맞춰요.'
    }));

    var grid = el('div', { class: 'inv-grid' });
    loans.forEach(function (l) { grid.appendChild(loanCard(l)); });
    root.appendChild(grid);
  }

  function loanCard(l) {
    var interest = l.monthly_interest || Math.round((l.balance || 0) * (l.rate || 0) / 100 / 12);
    var card = el('section', { class: 'card loan-card' });
    card.appendChild(el('div', { class: 'ltop' }, [
      el('div', {}, [
        el('h3', { class: 'loan-name', text: l.name }),
        l.institution ? el('p', { class: 'loan-inst', text: l.institution }) : null
      ]),
      el('button', { class: 'mini', type: 'button', text: '수정', onclick: function () { loanSheet(l); } })
    ]));
    card.appendChild(el('p', { class: 'loan-bal' }, [fmt(l.balance || 0) + '원', el('small', { text: '남은 잔액' })]));

    card.appendChild(el('div', { class: 'kv' }, [
      kv('대출원금', won(l.principal || 0)),
      kv('연 이자율', (Number(l.rate) || 0) + '%'),
      kv(monthShort(S.month) + ' 예상 이자', won(interest)),
      kv('상환방식', l.method || '원리금균등', true),
      kv('이자 납입일', l.payday ? '매월 ' + l.payday + '일' : '—', true)
    ]));

    var dl = el('div', { class: 'details' });
    dl.appendChild(el('div', { class: 'details-head' }, [
      el('h4', { text: '세부 항목' }),
      el('button', { class: 'mini', type: 'button', text: '＋ 추가', onclick: function () { detailSheet(l, null); } })
    ]));
    if (!l.details || !l.details.length) {
      dl.appendChild(el('p', { class: 'note', text: '상환·금리변동·세부조건을 적어 두면 한눈에 보여요.' }));
    } else {
      l.details.forEach(function (dd) {
        dl.appendChild(el('div', { class: 'ld' }, [
          el('span', { class: 't', text: dd.title }),
          el('span', { class: 'v' }, [
            dd.value ? el('span', { text: dd.value }) : null,
            dd.note ? el('em', { text: dd.note }) : null
          ]),
          el('button', {
            class: 'mini', type: 'button', title: '수정', 'aria-label': '세부 항목 수정', text: '수정',
            onclick: function () { detailSheet(l, dd); }
          }),
          el('button', {
            class: 'mini danger', type: 'button', title: '삭제', 'aria-label': '세부 항목 삭제', text: '삭제',
            onclick: function () {
              confirmAction({
                title: '세부 항목 삭제',
                message: '‘' + dd.title + '’ 세부 항목을 지울까요?',
                onConfirm: function () {
                  api('DELETE', 'api/loan-details/' + dd.id).then(absorb).catch(function (e) { toast(e.message, 'err'); });
                }
              });
            }
          })
        ]));
      });
    }
    card.appendChild(dl);

    if (l.memo) card.appendChild(el('p', { class: 'memo', text: l.memo }));
    return card;
  }

  function kv(label, value, asText) {
    return el('div', {}, [
      el('span', { text: label }),
      el('b', { class: asText ? 'txt' : '', text: value })
    ]);
  }

  function loanSheet(item) {
    var isEdit = !!item;
    var state = { method: item ? item.method : '원리금균등' };
    openSheet({
      title: isEdit ? '대출 수정' : '대출 추가',
      subtitle: '금리와 잔액을 적으면 예상 이자를 계산해 드려요',
      render: function (body, foot) {
        var name = textInput(item ? item.name : '', '예) 주택담보대출', 60);
        var inst = textInput(item ? item.institution : '', '예) ○○은행', 60);
        body.appendChild(field('대출 이름', name));
        body.appendChild(field('금융기관', inst));

        var principal = moneyField(item ? item.principal : 0);
        var balance = moneyField(item ? item.balance : 0);
        body.appendChild(el('div', { class: 'two' }, [field('대출원금', principal), field('현재 잔액', balance)]));

        var rate = el('input', {
          class: 'input', type: 'text', inputmode: 'decimal',
          value: item && item.rate ? String(item.rate) : '', placeholder: '예) 4.2'
        });
        var payday = el('input', {
          class: 'input', type: 'number', min: '1', max: '31', inputmode: 'numeric',
          value: item && item.payday ? String(item.payday) : '', placeholder: '예) 12'
        });
        body.appendChild(el('div', { class: 'two' }, [
          field('연 이자율 (%)', rate),
          field('이자 납입일', payday)
        ]));

        body.appendChild(field('상환방식', segControl(segOpts(LOAN_METHODS), function () { return state.method; }, function (v) { state.method = v; }, { wrap: true })));
        var memo = textInput(item ? item.memo : '', '메모', 200);
        body.appendChild(field('메모', memo));

        var err = el('p', { class: 'form-error', 'aria-live': 'polite' });
        body.appendChild(err);

        if (isEdit) {
          foot.appendChild(el('button', {
            class: 'btn ghost danger-text', type: 'button', text: '삭제',
            onclick: function () {
              confirmAction({
                title: '대출 삭제',
                message: '‘' + item.name + '’과 세부 항목을 함께 지울까요?',
                onConfirm: function () {
                  api('DELETE', 'api/loans/' + item.id).then(absorb).catch(function (e) { toast(e.message, 'err'); });
                }
              });
            }
          }));
        }
        var save = el('button', { class: 'btn primary', type: 'button', text: '저장' });
        save.addEventListener('click', function () {
          if (!name.value.trim()) { saveError(err, '대출 이름을 입력해 주세요.'); name.focus(); return; }
          save.disabled = true;
          err.textContent = '';
          var payload = {
            name: name.value.trim(), institution: inst.value.trim(),
            principal: toNum(principal.value), balance: toNum(balance.value),
            rate: rate.value.replace(/[^0-9.]/g, ''),
            method: state.method,
            payday: payday.value ? toNum(payday.value) : null,
            memo: memo.value.trim()
          };
          var req = isEdit ? api('PUT', 'api/loans/' + item.id, payload) : api('POST', 'api/loans', payload);
          req.then(function (j) { closeTop(); absorb(j); }).catch(function (e) { saveError(err, e.message); save.disabled = false; });
        });
        foot.appendChild(save);
      }
    });
  }

  function detailSheet(loan, detail) {
    var isEdit = !!detail;
    var state = { title: detail ? detail.title : '' };
    openSheet({
      title: isEdit ? '세부 항목 수정' : '세부 항목 추가',
      subtitle: loan.name,
      render: function (body, foot) {
        var quick = el('div', { class: 'quickchips' });
        ['상환', '금리변동', '세부조건', '중도상환', '만기'].forEach(function (t) {
          quick.appendChild(el('button', {
            class: 'quickchip', type: 'button', text: t,
            onclick: function () { title.value = t; state.title = t; }
          }));
        });
        var title = textInput(detail ? detail.title : '', '예) 상환, 금리변동', 60);
        title.addEventListener('input', function () { state.title = title.value; });
        var value = textInput(detail ? detail.value : '', '예) 매월 12일 48만원 자동이체', 200);
        var note = textInput(detail ? detail.note : '', '날짜나 덧붙일 말 (선택)', 200);

        body.appendChild(quick);
        body.appendChild(field('항목', title));
        body.appendChild(field('내용 · 금액', value));
        body.appendChild(field('메모', note));

        var err = el('p', { class: 'form-error', 'aria-live': 'polite' });
        body.appendChild(err);

        if (isEdit) {
          foot.appendChild(el('button', {
            class: 'btn ghost danger-text', type: 'button', text: '삭제',
            onclick: function () {
              confirmAction({
                title: '세부 항목 삭제',
                message: '‘' + detail.title + '’을(를) 지울까요?',
                onConfirm: function () {
                  api('DELETE', 'api/loan-details/' + detail.id).then(absorb).catch(function (e) { toast(e.message, 'err'); });
                }
              });
            }
          }));
        }
        var save = el('button', { class: 'btn primary', type: 'button', text: '저장' });
        save.addEventListener('click', function () {
          var t = (title.value || '').trim();
          if (!t) { saveError(err, '항목 이름을 입력해 주세요.'); title.focus(); return; }
          save.disabled = true;
          err.textContent = '';
          var payload = { title: t, value: value.value.trim(), note: note.value.trim() };
          var req = isEdit
            ? api('PUT', 'api/loan-details/' + detail.id, payload)
            : api('POST', 'api/loans/' + loan.id + '/details', payload);
          req.then(function (j) { closeTop(); absorb(j); }).catch(function (e) { saveError(err, e.message); save.disabled = false; });
        });
        foot.appendChild(save);
      }
    });
  }

  /* ─────────── 관리 화면 ─────────── */
  function renderManage(root) {
    root.appendChild(viewHead('항목 · 관리', '카테고리와 고정 항목, 내보내기를 관리해요', null, null));

    /* 카테고리 */
    var catCard = el('section', { class: 'card' });
    catCard.appendChild(el('div', { class: 'card-head' }, [
      el('h2', { text: '수입·지출 항목' }),
      el('span', { class: 'hint', text: '눌러서 이름 바꾸기·삭제' })
    ]));
    ['expense', 'income'].forEach(function (kind) {
      var group = el('div', { class: 'cat-group' });
      group.appendChild(el('div', { class: 'cat-gh' }, [
        el('span', { class: 'lbl', text: kind === 'income' ? '수입 항목' : '지출 항목' }),
        el('button', {
          class: 'mini', type: 'button', text: '＋ 추가',
          onclick: function () { categorySheet(null, kind); }
        })
      ]));
      var wrap = el('div', { class: 'cat-wrap' });
      catList(kind).forEach(function (c) {
        wrap.appendChild(el('button', {
          class: 'cat-chip', type: 'button', text: c.name,
          onclick: function () { categorySheet(c, kind); }
        }));
      });
      group.appendChild(wrap);
      catCard.appendChild(group);
    });
    root.appendChild(catCard);

    /* 고정 항목 */
    var fxCard = el('section', { class: 'card' });
    fxCard.appendChild(el('div', { class: 'card-head' }, [
      el('h2', { text: '고정 지출·수입' }),
      el('button', { class: 'mini', type: 'button', text: '＋ 추가', onclick: function () { fixedSheet(null); } })
    ]));
    var fixed = S.data.fixed || [];
    if (!fixed.length) {
      fxCard.appendChild(el('p', { class: 'note', text: '월세·관리비·구독료처럼 매달 나가는 돈을 등록해 두면 ‘고정지출 불러오기’로 한 번에 기록돼요.' }));
    } else {
      fixed.forEach(function (f) {
        fxCard.appendChild(el('button', {
          class: 'fxrow', type: 'button', onclick: function () { fixedSheet(f); }
        }, [
          el('span', { class: 'fx-main' }, [
            el('span', { class: 'fx-name', text: f.name + (f.active ? '' : ' (쉼)') }),
            el('span', {
              class: 'fx-sub',
              text: [f.kind === 'income' ? '수입' : '지출', catName(f.category_id), f.who].filter(Boolean).join(' · ')
            })
          ]),
          el('span', {
            class: 'fx-amt ' + (f.kind === 'income' ? 'in-color' : 'out-color'),
            text: (f.kind === 'income' ? '+' : '-') + fmt(f.amount) + '원'
          })
        ]));
      });
    }
    root.appendChild(fxCard);

    /* 데이터 */
    var dataCard = el('section', { class: 'card' });
    dataCard.appendChild(el('div', { class: 'card-head' }, [
      el('h2', { text: '데이터' }),
      el('span', { class: 'hint', text: monthLabel(S.month) })
    ]));
    dataCard.appendChild(el('div', { class: 'data-row' }, [
      el('button', { class: 'btn block', type: 'button', text: '이 달 내역 CSV로 내려받기', onclick: downloadCsv }),
      el('button', {
        class: 'btn ghost block danger-text', type: 'button',
        text: '이 달 기록 전체 삭제',
        onclick: function () {
          var n = (S.data.transactions || []).length;
          if (!n) { toast('이 달에는 지울 기록이 없어요.'); return; }
          confirmAction({
            title: '이 달 기록 삭제',
            message: monthLabel(S.month) + ' 내역 ' + n + '건을 모두 지울까요? 되돌릴 수 없어요.',
            confirmLabel: '모두 삭제',
            onConfirm: function () {
              api('POST', 'api/reset-month', { month: S.month }).then(absorb).catch(function (e) { toast(e.message, 'err'); });
            }
          });
        }
      })
    ]));
    root.appendChild(dataCard);

    /* 함께 쓰기 */
    var share = el('section', { class: 'card' });
    share.appendChild(el('div', { class: 'card-head' }, [el('h2', { text: '함께 쓰기' })]));
    share.appendChild(el('p', { class: 'note', text: '같은 링크를 열고 비밀번호만 넣으면 두 사람이 같은 장부를 보고 함께 고칠 수 있어요.' }));
    share.appendChild(el('ol', { class: 'steps' }, [
      el('li', {}, ['이 페이지 주소를 상대에게 보내요.']),
      el('li', {}, ['상대는 ', el('b', { text: '⚙️ 연결 설정' }), ' 에 웹 앱 주소를 넣고 비밀번호를 입력해요.']),
      el('li', {}, ['‘이 기기에 기억하기’를 켜 두면 다음부터는 비밀번호만 넣으면 열려요.'])
    ]));
    share.appendChild(el('p', { class: 'note', text: '잊고 자리를 뜰 때는 위쪽 🔒 를 누르면 바로 잠깁니다. 기록은 구글 시트 ‘우리집_가계부’에 쌓입니다.' }));
    root.appendChild(share);
  }

  function categorySheet(cat, kind) {
    var isEdit = !!cat;
    openSheet({
      title: isEdit ? '항목 수정' : (kind === 'income' ? '수입 항목 추가' : '지출 항목 추가'),
      subtitle: '이름은 언제든 바꿀 수 있어요',
      render: function (body, foot) {
        var name = textInput(cat ? cat.name : '', '예) 반려동물, 자동차보험', 60);
        body.appendChild(field('항목 이름', name));
        var err = el('p', { class: 'form-error', 'aria-live': 'polite' });
        body.appendChild(err);

        if (isEdit) {
          foot.appendChild(el('button', {
            class: 'btn ghost danger-text', type: 'button', text: '삭제',
            onclick: function () {
              confirmAction({
                title: '항목 삭제',
                message: '‘' + cat.name + '’ 항목을 지울까요?',
                onConfirm: function () {
                  api('DELETE', 'api/categories/' + cat.id + '?m=' + encodeURIComponent(S.month))
                    .then(absorb)
                    .catch(function (e) { toast(e.message, 'err'); });
                }
              });
            }
          }));
        }
        var save = el('button', { class: 'btn primary', type: 'button', text: '저장' });
        save.addEventListener('click', function () {
          var v = name.value.trim();
          if (!v) { saveError(err, '이름을 입력해 주세요.'); name.focus(); return; }
          save.disabled = true;
          err.textContent = '';
          var q = '?m=' + encodeURIComponent(S.month);
          var req = isEdit
            ? api('PUT', 'api/categories/' + cat.id + q, { name: v })
            : api('POST', 'api/categories' + q, { name: v, kind: kind });
          req.then(function (j) { closeTop(); absorb(j); }).catch(function (e) { saveError(err, e.message); save.disabled = false; });
        });
        foot.appendChild(save);
      }
    });
  }

  function fixedSheet(item) {
    var isEdit = !!item;
    var state = {
      kind: item ? item.kind : 'expense',
      cat: item ? item.category_id : null,
      who: item ? (item.who || '') : '',
      active: item ? !!item.active : true
    };
    if (!state.cat) {
      var first = catList(state.kind)[0];
      state.cat = first ? first.id : null;
    }
    openSheet({
      title: isEdit ? '고정 항목 수정' : '고정 항목 추가',
      subtitle: '매달 같은 금액이 나가는 항목',
      render: function (body, foot) {
        var name = textInput(item ? item.name : '', '예) 월세, 관리비, 넷플릭스', 60);
        body.appendChild(field('이름', name));
        body.appendChild(segControl(
          [{ v: 'expense', label: '고정 지출' }, { v: 'income', label: '고정 수입' }],
          function () { return state.kind; },
          function (v) {
            state.kind = v;
            var list = catList(v);
            state.cat = list.length ? list[0].id : null;
            catHolder.replaceChildren(catPicker(v, function () { return state.cat; }, function (id) { state.cat = id; }));
          },
          { color: function (v) { return v === 'income' ? 'on-in' : 'on-out'; } }
        ));

        var money = moneyField(item ? item.amount : 0);
        body.appendChild(field('금액', money));

        var catHolder = el('div', { class: 'field' });
        catHolder.appendChild(el('span', { class: 'f-label', text: '항목' }));
        catHolder.appendChild(catPicker(state.kind, function () { return state.cat; }, function (id) { state.cat = id; }));
        body.appendChild(catHolder);

        body.appendChild(field('작성자', segControl(segOpts(members()), function () { return state.who; }, function (v) { state.who = v; })));
        body.appendChild(field('쓰임', segControl(
          [{ v: true, label: '매달 불러오기' }, { v: false, label: '잠시 쉼' }],
          function () { return state.active; },
          function (v) { state.active = (v === true || v === 'true'); }
        )));

        var memo = textInput(item ? item.memo : '', '메모 (선택)', 200);
        body.appendChild(field('메모', memo));

        var err = el('p', { class: 'form-error', 'aria-live': 'polite' });
        body.appendChild(err);

        if (isEdit) {
          foot.appendChild(el('button', {
            class: 'btn ghost danger-text', type: 'button', text: '삭제',
            onclick: function () {
              confirmAction({
                title: '고정 항목 삭제',
                message: '‘' + item.name + '’을(를) 지울까요? 이미 기록된 내역은 그대로 남아요.',
                onConfirm: function () {
                  api('DELETE', 'api/fixed/' + item.id + '?m=' + encodeURIComponent(S.month))
                    .then(absorb).catch(function (e) { toast(e.message, 'err'); });
                }
              });
            }
          }));
        }
        var save = el('button', { class: 'btn primary', type: 'button', text: '저장' });
        save.addEventListener('click', function () {
          if (!name.value.trim()) { saveError(err, '이름을 입력해 주세요.'); name.focus(); return; }
          if (toNum(money.value) <= 0) { saveError(err, '금액을 입력해 주세요.'); money.focus(); return; }
          save.disabled = true;
          err.textContent = '';
          var payload = {
            name: name.value.trim(), kind: state.kind, category_id: state.cat,
            amount: toNum(money.value), who: state.who, memo: memo.value.trim(),
            active: state.active ? 1 : 0
          };
          var q = '?m=' + encodeURIComponent(S.month);
          var req = isEdit ? api('PUT', 'api/fixed/' + item.id + q, payload) : api('POST', 'api/fixed' + q, payload);
          req.then(function (j) { closeTop(); absorb(j); }).catch(function (e) { saveError(err, e.message); save.disabled = false; });
        });
        foot.appendChild(save);
      }
    });
  }

  /* ─────────── 동작 ─────────── */
  function applyFixed() {
    api('POST', 'api/fixed/apply', { month: S.month }).then(absorb)
      .catch(function (e) { toast(e.message, 'err'); });
  }

  function applyInterest() {
    api('POST', 'api/loan-interest', { month: S.month }).then(absorb)
      .catch(function (e) { toast(e.message, 'err'); });
  }

  function csvCell(v) {
    var s = (v === null || v === undefined) ? '' : String(v);
    if (/[",\n\r]/.test(s)) return '"' + s.split('"').join('""') + '"';
    return s;
  }

  function downloadCsv() {
    var txs = (S.data.transactions || []).slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return a.id - b.id;
    });
    if (!txs.length) { toast('이 달에는 내보낼 내역이 없어요.'); return; }
    var rows = [['날짜', '구분', '항목', '금액', '내용', '작성자']];
    txs.forEach(function (t) {
      rows.push([t.date, t.kind === 'income' ? '수입' : '지출', catName(t.category_id), t.amount, t.memo || '', t.who || '']);
    });
    var sum = S.data.summary || {};
    rows.push(['합계', '수입', '', sum.income || 0, '', '']);
    rows.push(['합계', '지출', '', sum.expense || 0, '', '']);
    rows.push(['남은 생활비', '', '', sum.remain || 0, '', '']);
    var text = '\ufeff' + rows.map(function (r) {
      return r.map(csvCell).join(',');
    }).join('\r\n');
    var blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = el('a', { href: url, download: '우리집가계부_' + S.month + '.csv' });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
      URL.revokeObjectURL(url);
    }, 4000);
    toast(monthLabel(S.month) + ' 내역을 CSV로 내려받았어요.');
  }

  /* ─────────── 시작 · 잠금 ─────────── */
  function boot() {
    S.month = curMonth();
    S.tab = 'ledger';
    S.txKind = 'all';
    S.txCat = 'all';
    S.invOwner = 'all';
    S.data = blankData(S.month);
    S.blank = true;
    render();
    return refresh(S.month, { quiet: false });
  }

  /* 잠글 때: 화면과 메모리에서 장부 내용을 지운다. */
  function wipe() {
    closeAll();
    S.data = null;
    S.blank = true;
    S.tab = 'ledger';
    TABS.forEach(function (t) {
      var v = document.getElementById('view-' + t.id);
      if (v) {
        v.classList.toggle('active', t.id === S.tab);
        v.replaceChildren();
      }
    });
    var bar = document.getElementById('tabbar');
    if (bar) bar.replaceChildren();
    var sr = document.getElementById('sheet-root');
    if (sr) sr.replaceChildren();
    var t = document.getElementById('toast');
    if (t) t.className = 'toast';
    S.fetchedAt = 0;
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    if (!LINK.url || !S.data || S.blank) return;
    if (Date.now() - S.fetchedAt < 45000) return;
    refresh(S.month, { quiet: true });
  });

  /* 잠금 화면이 부르는 문 */
  window.LedgerApp = {
    /* 비밀번호 확인 (ping). 성공하면 true */
    check: function (url, pin) {
      LINK.url = String(url || '').trim();
      LINK.pin = String(pin || '');
      return callScript('ping', {});
    },
    /* 확인이 끝난 뒤 앱을 깨운다 */
    start: function (url, pin) {
      LINK.url = String(url || '').trim();
      LINK.pin = String(pin || '');
      return boot();
    },
    lock: wipe,
    ready: function () { return !!(LINK.url && S.data && !S.blank); },
    month: function () { return S.month; },
    reload: function () { return refresh(S.month, { quiet: true }); }
  };
})();
