/* ============================================================
   우리 가족 기록장 — app
   순수 HTML/CSS/JS. 모든 기록은 이 기기의 localStorage에만 저장됩니다.
   ============================================================ */
'use strict';

/* ----------------------------- 상수 ----------------------------- */
const STORAGE_KEY = 'family-dashboard.v1';
const WEATHER_CACHE_KEY = 'family-dashboard.weather.v1';
const FUN_KEY = 'family-dashboard.fun.v1';
const ULSAN = { lat: 35.5384, lon: 129.3114, label: '울산' };

/* 피클 미니앱으로 만들 때는 바깥 인터넷이 막혀 있어요. 그때는 날씨·유튜브 대신
   기기에 들어 있는 기능(8비트 멜로디·외부 열기 링크)으로 조용히 바꿔 동작합니다. */
const FB_MINI = document.documentElement.hasAttribute('data-mini');

/* 웹 ↔ 미니앱이 함께 쓰는 백업 파일 형식 */
const BACKUP_KIND = '가족보드_백업';
const BACKUP_FILE = '가족보드_백업.json';

/* 아빠 현재 상태 · 댄스 */
const DAD_STATUSES = [
  { id: 'work',    emoji: '💼', label: '일하는 중', cls: 'st-work' },
  { id: 'home',    emoji: '🏠', label: '집 도착',   cls: 'st-home' },
  { id: 'workout', emoji: '🏋️', label: '운동 중',   cls: 'st-workout' },
  { id: 'dance',   emoji: '🕺', label: '춤추는 중', cls: 'st-dance' },
];
const DANCE_LINES = [
  '아빠 신났다! 🕺',
  '윤슬·노을 하이파이브! 🙌',
  '둠칫 둠칫~ 🎶',
  '우리 가족 최고! 💛',
  '아빠가 제일 신나! 🥳',
];
const DANCE_EMOJI = ['🎵', '🎶', '✨', '💫', '⭐'];
const DANCE_MS = 4500;

/* 주크박스 — 기기에 들어 있는 8비트 멜로디
   인터넷이 막힌 피클 미니앱에서도 이 멜로디는 그대로 재생돼요. */
const MELODIES = {
  'm-star': {
    label: '반짝반짝 왈츠', bpm: 138, wave: 'square',
    notes: [[72, 1], [72, 1], [79, 1], [79, 1], [81, 1], [81, 1], [79, 2],
      [77, 1], [77, 1], [76, 1], [76, 1], [74, 1], [74, 1], [72, 2],
      [79, 1], [79, 1], [77, 1], [77, 1], [76, 1], [76, 1], [74, 2],
      [79, 1], [79, 1], [77, 1], [77, 1], [76, 1], [76, 1], [74, 2]],
  },
  'm-walk': {
    label: '엉금엉금 행진곡', bpm: 116, wave: 'square',
    notes: [[67, 1], [67, 1], [69, 1], [71, 1], [72, 1], [71, 1], [69, 1], [67, 1],
      [65, 1], [65, 1], [67, 1], [69, 1], [67, 2], [0, 1],
      [64, 1], [67, 1], [72, 1], [71, 1], [69, 1], [67, 1], [64, 2]],
  },
  'm-swim': {
    label: '둥실둥실 물결', bpm: 124, wave: 'triangle',
    notes: [[72, .5], [74, .5], [76, .5], [77, .5], [79, 1], [77, .5], [76, .5], [74, 1],
      [72, .5], [74, .5], [76, .5], [74, .5], [72, 1.5], [0, .5],
      [76, .5], [79, .5], [84, .5], [79, .5], [81, 1], [79, 1], [76, 2]],
  },
  'm-train': {
    label: '칙칙폭폭 기차', bpm: 142, wave: 'square',
    notes: [[60, .5], [60, .5], [64, .5], [64, .5], [67, .5], [67, .5], [72, 1],
      [72, .5], [71, .5], [72, .5], [74, .5], [76, 1], [74, 1],
      [72, .5], [67, .5], [64, .5], [67, .5], [72, 2]],
  },
  'm-hop': {
    label: '토끼처럼 폴짝', bpm: 150, wave: 'square',
    notes: [[76, .5], [79, .5], [84, .5], [79, .5], [81, .5], [84, .5], [88, 1],
      [86, .5], [84, .5], [81, .5], [79, .5], [84, 1.5],
      [79, .5], [81, .5], [84, .5], [86, .5], [88, 2]],
  },
  'm-party': {
    label: '신나는 가족 파티', bpm: 146, wave: 'square',
    notes: [[72, .5], [76, .5], [79, .5], [84, .5], [83, .5], [79, .5], [84, 1],
      [86, .5], [84, .5], [79, .5], [76, .5], [72, 1.5], [0, .5],
      [76, .5], [79, .5], [84, .5], [86, .5], [88, 1], [84, 1], [79, 2]],
  },
};

const JUKE_PRESETS = [
  { emoji: '🦈', label: '아기상어',       id: '761ae_KDg_Q', mel: 'm-swim' },
  { emoji: '🐻', label: '곰 세 마리',     id: 'BzGY5oaoDzs', mel: 'm-walk' },
  { emoji: '⭐', label: '작은 별',       id: 'tIRul7vW_b0', mel: 'm-star' },
  { emoji: '🐧', label: '뽀로로 동요',    id: 'DK0c-Ka4AyM', mel: 'm-train' },
  { emoji: '🍌', label: '바나나 차차',    id: 'heFqQ9B7zIU', mel: 'm-hop' },
  { emoji: '🎉', label: '신나는 율동동요', id: '3aG3JZGQy0o', mel: 'm-party' },
];
const JUKE_RECENT_MAX = 6;

/* 여행 보드 — 국내 권역 (한국 지도 · 위치는 지도 너비·높이의 %예요) */
const KR_REGIONS = [
  { id: 'seoul',     name: '서울·경기', short: '서울',      emoji: '🏙️', map: 'kr', x: 25, y: 24 },
  { id: 'gangwon',   name: '강원',      short: '강원',      emoji: '⛰️', map: 'kr', x: 59, y: 26 },
  { id: 'chung',     name: '충청',      short: '충청',      emoji: '🌰', map: 'kr', x: 36, y: 41 },
  { id: 'gyeongbuk', name: '경주·대구', short: '경주·대구', emoji: '🏯', map: 'kr', x: 60, y: 50 },
  { id: 'ulsan',     name: '울산',      short: '울산',      emoji: '⚓', map: 'kr', x: 71, y: 60 },
  { id: 'busan',     name: '부산',      short: '부산',      emoji: '🌊', map: 'kr', x: 66, y: 68 },
  { id: 'jeolla',    name: '여수·전라', short: '전라',      emoji: '🍃', map: 'kr', x: 31, y: 62 },
  { id: 'jeju',      name: '제주',      short: '제주',      emoji: '🍊', map: 'kr', x: 29, y: 85 },
  { id: 'world',     name: '해외·기타', short: '해외',      emoji: '✈️', map: 'kr', x: 88, y: 81 },
];

/* 여행 보드 — 세계 권역 (세계 지도)
   'kr'은 국내 권역 전체를 한 핀으로 묶은 자리표시예요. */
const WORLD_REGIONS = [
  { id: 'kr',       name: '한국',        short: '한국',      emoji: '🗺️', map: 'world', x: 85.4, y: 29.4, labelSide: 'left' },
  { id: 'eastasia', name: '일본·동아시아', short: '동아시아',  emoji: '🗾', map: 'world', x: 91.6, y: 33.4 },
  { id: 'seasia',   name: '동남아',      short: '동남아',    emoji: '🌴', map: 'world', x: 80.6, y: 49.8 },
  { id: 'europe',   name: '유럽',        short: '유럽',      emoji: '🏰', map: 'world', x: 54.2, y: 20.7 },
  { id: 'namerica', name: '북미',        short: '북미',      emoji: '🗽', map: 'world', x: 22.2, y: 24.0 },
  { id: 'samerica', name: '남미',        short: '남미',      emoji: '🌎', map: 'world', x: 33.3, y: 62.7 },
  { id: 'oceania',  name: '오세아니아',  short: '오세아니아', emoji: '🦘', map: 'world', x: 87.2, y: 69.2 },
  { id: 'meafrica', name: '중동·아프리카', short: '중동·아프리카', emoji: '🦁', map: 'world', x: 58.3, y: 46.6 },
];

const TRAVEL_REGIONS = KR_REGIONS.concat(WORLD_REGIONS);
const TV_REGION_MAP = Object.fromEntries(TRAVEL_REGIONS.map(r => [r.id, r]));
const TV_PHOTO_MAX = 3;
const TV_PHOTO_SIDE = 640;
const TV_PHOTO_QUALITY = 0.72;

/** 여행 보드 처음 모습 — 가볍고 일반적인 예시만 둬요 (공개 페이지라 민감정보 없음) */
function defaultTravel() {
  return [
    {
      id: uid(), name: '경주', region: 'gyeongbuk', status: 'been', when: '2025-08',
      memo: '불국사랑 황리단길 산책',
      start: '2025-08-09', end: '2025-08-10',
      plan: '1일차 불국사·석굴암\n1일차 황리단길 산책\n2일차 첨성대 야경\n2일차 감은사지 들르기',
      photos: [], calSync: false, eventId: '',
    },
    {
      id: uid(), name: '제주도', region: 'jeju', status: 'wish', when: '다음 봄방학',
      memo: '바다 보고 싶어요', start: '', end: '', plan: '',
      photos: [], calSync: false, eventId: '',
    },
  ];
}

const TV_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TV_IMG_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

/** 저장·불러오기에서 쓸 사진 주소만 통과시켜요 (엉뚱한 주소 차단) */
function safePhoto(src) {
  const s = String(src || '');
  return TV_IMG_RE.test(s) ? s : '';
}

function travelPlanLines(plan) {
  return String(plan || '')
    .split('\n')
    .map(s => s.trim())
    .filter(Boolean)
    .slice(0, 40);
}

function normalizeTravel(list) {
  if (!Array.isArray(list)) return defaultTravel();
  return list
    .filter(t => t && t.name)
    .map(t => {
      let start = TV_DATE_RE.test(String(t.start || '')) ? String(t.start) : '';
      let end = TV_DATE_RE.test(String(t.end || '')) ? String(t.end) : '';
      if (start && end && end < start) { const tmp = start; start = end; end = tmp; }
      const photos = (Array.isArray(t.photos) ? t.photos : [])
        .map(safePhoto).filter(Boolean).slice(0, TV_PHOTO_MAX);
      return {
        id: t.id || uid(),
        name: String(t.name).slice(0, 20),
        region: TV_REGION_MAP[t.region] ? t.region : 'world',
        status: t.status === 'been' ? 'been' : 'wish',
        when: String(t.when || '').slice(0, 20),
        memo: String(t.memo || '').slice(0, 40),
        start,
        end: start && end ? end : '',
        plan: String(t.plan || '').slice(0, 400),
        photos,
        calSync: !!t.calSync && !!start,
        eventId: t.eventId ? String(t.eventId) : '',
      };
    });
}

const MEMBERS = [
  { id: 'yuns',  name: '윤슬', role: '첫째',  sub: '오늘도 반짝반짝',   av: 'rabbit', bg: '#FFEAF1', stamp: '🐰', child: true  },
  { id: 'noeul', name: '노을', role: '둘째',  sub: '포근포근 노을빛',   av: 'chick',  bg: '#FFF5D6', stamp: '🐣', child: true  },
  { id: 'mom',   name: '엄마', role: '엄마',  sub: '수나 · 우리집 요정', av: 'bear',   bg: '#FFEDE2', stamp: '🐻', child: false },
  { id: 'dad',   name: '아빠', role: '아빠',  sub: '성영 · 든든한 기둥', av: 'cat',    bg: '#E3F1FD', stamp: '🐱', child: false },
];
const MEMBER_MAP = Object.fromEntries(MEMBERS.map(m => [m.id, m]));
const CHILDREN = MEMBERS.filter(m => m.child);

const DEFAULT_STUDY = {
  yuns: [
    { text: '받아쓰기 1장 쓰기', amount: 100, fixed: true },
    { text: '수학 문제 2쪽 풀기', amount: 100, fixed: true },
    { text: '책 20분 읽기', amount: 100, fixed: true },
    { text: '영어 단어 10개 보기', amount: 50, fixed: true },
  ],
  noeul: [
    { text: '한글 놀이 1장', amount: 100, fixed: true },
    { text: '책 10분 읽기', amount: 100, fixed: true },
    { text: '숫자 세기 놀이', amount: 50, fixed: true },
  ],
  mom: [
    { text: '요가 10분', amount: 50, fixed: true },
    { text: '독서 20분', amount: 50, fixed: true },
  ],
  dad: [
    { text: '영어 3분 말하기', amount: 50, fixed: true },
    { text: '스트레칭 5분', amount: 50, fixed: true },
  ],
};

const DEFAULT_TODOS = {
  yuns: ['내일 준비물 챙기기', '방 정리하기'],
  noeul: ['장난감 정리하기'],
  mom: ['장보기 목록 쓰기'],
  dad: ['퇴근 후 함께 산책하기'],
};

/* 엄마·아빠 할 일 — 사용자가 보낸 손글씨 메모(To do. young) 11개를 처음 한 번만 넣어요 */
const HOUSE_TODO_SEED = [
  { text: '세탁실 수납장 설치 및 정리', important: false },
  { text: '세탁실 호스, 스프링건 구입 및 설치', important: true },
  { text: '화장실 x2 스프링건 구입 및 설치', important: true },
  { text: '커텐 치수 측정 및 구입·설치', important: true },
  { text: '분리수거함 계획 및 구입', important: true },
  { text: '주방 짐 다 가져와서 팬트리 정리', important: false },
  { text: '주방 세척솔 걸 고리 x2', important: false },
  { text: '화장실 스퀴지 고리 x2', important: false },
  { text: '드라이기 x2', important: false },
  { text: '타올 걸이 x2', important: false },
  { text: '옷걸이, 바지걸이', important: false },
];
const HT_ASSIGNEES = {
  dad: { label: '아빠', cls: 'ht-dad' },
  mom: { label: '엄마', cls: 'ht-mom' },
  together: { label: '함께', cls: 'ht-together' },
};

function defaultHouseTodos() {
  return HOUSE_TODO_SEED.map(t => ({
    id: uid(), text: t.text, assignee: 'dad', important: !!t.important,
    done: false, doneAt: null, createdAt: Date.now(),
  }));
}

/** 저장된 할 일 목록을 안전하게 다듬어요. 목록이 없으면 null(시드 판단은 부르는 쪽에서) */
function normalizeHouseTodos(raw) {
  if (!Array.isArray(raw)) return null;
  return raw.map(it => {
    if (!it || typeof it !== 'object') return null;
    const text = String(it.text == null ? '' : it.text).trim().slice(0, 80);
    if (!text) return null;
    return {
      id: it.id || uid(),
      text,
      assignee: HT_ASSIGNEES[it.assignee] ? it.assignee : 'dad',
      important: !!it.important,
      done: !!it.done,
      doneAt: Number(it.doneAt) || (it.done ? Date.now() : null),
      createdAt: Number(it.createdAt) || Date.now(),
    };
  }).filter(Boolean);
}

const MISSIONS = [
  { emoji: '🥕', text: '저녁 준비 같이 돕기' },
  { emoji: '💬', text: '서로 칭찬 한마디 하기' },
  { emoji: '🤸', text: '다 같이 스트레칭 5분' },
  { emoji: '🧺', text: '빨래 개기 다 같이' },
  { emoji: '🚶', text: '저녁 산책 10분' },
  { emoji: '📖', text: '한 사람이 책 읽어 주기' },
  { emoji: '🍊', text: '간식 나눠 먹기' },
  { emoji: '🎵', text: '좋아하는 노래 같이 부르기' },
  { emoji: '🧸', text: '장난감 같이 정리하기' },
  { emoji: '🌙', text: '자기 전 오늘 감사한 일 이야기' },
  { emoji: '🧹', text: '식탁 닦기 다 같이' },
  { emoji: '🍚', text: '밥상 차리기 돕기' },
  { emoji: '💌', text: '가족에게 짧은 쪽지 쓰기' },
  { emoji: '🌱', text: '화분에 물 주기' },
  { emoji: '☁️', text: '하늘 보며 오늘 날씨 이야기' },
  { emoji: '🫧', text: '웃긴 표정 지어 서로 웃기기' },
];

const WMO = {
  0: ['☀️', '맑음'], 1: ['🌤️', '대체로 맑음'], 2: ['⛅', '구름 조금'], 3: ['☁️', '흐림'],
  45: ['🌫️', '안개'], 48: ['🌫️', '서리 안개'],
  51: ['🌦️', '약한 이슬비'], 53: ['🌦️', '이슬비'], 55: ['🌧️', '이슬비'], 56: ['🌧️', '어는 이슬비'], 57: ['🌧️', '어는 이슬비'],
  61: ['🌧️', '약한 비'], 63: ['🌧️', '비'], 65: ['🌧️', '강한 비'], 66: ['🌧️', '어는 비'], 67: ['🌧️', '어는 비'],
  71: ['🌨️', '약한 눈'], 73: ['🌨️', '눈'], 75: ['❄️', '많은 눈'], 77: ['❄️', '싸락눈'],
  80: ['🌦️', '소나기'], 81: ['🌧️', '소나기'], 82: ['⛈️', '강한 소나기'], 85: ['🌨️', '눈 소나기'], 86: ['❄️', '강한 눈 소나기'],
  95: ['⛈️', '뇌우'], 96: ['⛈️', '뇌우 · 우박'], 99: ['⛈️', '강한 뇌우'],
};

const WEEK_LABEL = ['일', '월', '화', '수', '목', '금', '토'];
const STAMP_EMOJI = ['⭐', '🌟', '✨', '💮'];

/* ----------------------------- 유틸 ----------------------------- */
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const pad2 = n => String(n).padStart(2, '0');
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function addDays(d, n) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
}
function startOfWeek(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const offset = (x.getDay() + 6) % 7; // 월요일 시작
  return addDays(x, -offset);
}
function weekDays(d = new Date()) {
  const s = startOfWeek(d);
  return Array.from({ length: 7 }, (_, i) => addDays(s, i));
}
function money(n) { return Number(n || 0).toLocaleString('ko-KR'); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}
function hasFinalConsonant(word) {
  const c = String(word || '').charCodeAt(String(word || '').length - 1);
  if (!c || c < 0xAC00 || c > 0xD7A3) return false;
  return (c - 0xAC00) % 28 !== 0;
}
function iGa(name) { return hasFinalConsonant(name) ? '이가' : '가'; }

function timeLabel(ts) {
  const d = new Date(ts);
  let h = d.getHours();
  const ampm = h < 12 ? '오전' : '오후';
  h = h % 12 || 12;
  return `${ampm} ${h}:${pad2(d.getMinutes())}`;
}
function dateLabel(d) {
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK_LABEL[d.getDay()]}요일`;
}
function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* ----------------------------- 아바타 SVG ----------------------------- */
function avatarSVG(kind) {
  let inner = '';
  if (kind === 'rabbit') {
    inner = `
      <g>
        <ellipse cx="33" cy="24" rx="8.5" ry="18" fill="#FFF9F1" stroke="#EEDCC8" stroke-width="3" transform="rotate(-9 33 24)"/>
        <ellipse cx="33" cy="26" rx="4" ry="11" fill="#FFD6E1"/>
        <ellipse cx="67" cy="24" rx="8.5" ry="18" fill="#FFF9F1" stroke="#EEDCC8" stroke-width="3" transform="rotate(9 67 24)"/>
        <ellipse cx="67" cy="26" rx="4" ry="11" fill="#FFD6E1"/>
      </g>`;
  } else if (kind === 'chick') {
    inner = `
      <path d="M46 20 q-3 -9 5 -11 q-1 7 4 8 q-2 4 -9 3 z" fill="#FFE08A" stroke="#E9C868" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="50" cy="58" r="32" fill="#FFF9F1" stroke="#EEDCC8" stroke-width="3"/>`;
  } else if (kind === 'bear') {
    inner = `
      <g>
        <circle cx="26" cy="33" r="11" fill="#FFF9F1" stroke="#EEDCC8" stroke-width="3"/>
        <circle cx="26" cy="33" r="5" fill="#FFD3DE"/>
        <circle cx="74" cy="33" r="11" fill="#FFF9F1" stroke="#EEDCC8" stroke-width="3"/>
        <circle cx="74" cy="33" r="5" fill="#FFD3DE"/>
      </g>`;
  } else { /* cat */
    inner = `
      <g>
        <path d="M25 42 L21 15 L45 27 Z" fill="#FFF9F1" stroke="#EEDCC8" stroke-width="3" stroke-linejoin="round"/>
        <path d="M29 34 L27 23 L37 28 Z" fill="#FFD9E3"/>
        <path d="M75 42 L79 15 L55 27 Z" fill="#FFF9F1" stroke="#EEDCC8" stroke-width="3" stroke-linejoin="round"/>
        <path d="M71 34 L73 23 L63 28 Z" fill="#FFD9E3"/>
      </g>`;
  }

  if (kind === 'chick') {
    // 병아리는 부리가 입 역할
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
      <path d="M46 18 q-3 -9 5 -11 q-1 7 4 8 q-2 4 -9 3 z" fill="#FFE08A" stroke="#E9C868" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="50" cy="58" r="32" fill="#FFF9F1" stroke="#EEDCC8" stroke-width="3"/>
      <path d="M36 57 q5 -7 10 0" stroke="#5A4A3A" stroke-width="3.4" fill="none" stroke-linecap="round"/>
      <path d="M54 57 q5 -7 10 0" stroke="#5A4A3A" stroke-width="3.4" fill="none" stroke-linecap="round"/>
      <ellipse cx="31" cy="66" rx="6" ry="4" fill="#FFC2D1" opacity=".8"/>
      <ellipse cx="69" cy="66" rx="6" ry="4" fill="#FFC2D1" opacity=".8"/>
      <path d="M50 64 l7 6 l-7 6 z" fill="#F6B44F" stroke="#E7A03D" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`;
  }

  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
    ${inner}
    <circle cx="50" cy="58" r="32" fill="#FFF9F1" stroke="#EEDCC8" stroke-width="3"/>
    <path d="M36 58 q5 -7 10 0" stroke="#5A4A3A" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <path d="M54 58 q5 -7 10 0" stroke="#5A4A3A" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <ellipse cx="31" cy="67" rx="6" ry="4" fill="#FFC2D1" opacity=".8"/>
    <ellipse cx="69" cy="67" rx="6" ry="4" fill="#FFC2D1" opacity=".8"/>
    <path d="M46 67 q4 5 8 0" stroke="#5A4A3A" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  </svg>`;
}

function avatarHTML(member, extraClass = '') {
  return `<span class="avatar ${extraClass}" style="--av-bg:${member.bg}" aria-hidden="true">${avatarSVG(member.av)}</span>`;
}

/* ----------------------------- 상태 ----------------------------- */
function emptyState() {
  const fixed = {};
  MEMBERS.forEach(m => {
    fixed[m.id] = (DEFAULT_STUDY[m.id] || []).map(it => ({ id: uid(), text: it.text, amount: it.amount }));
  });
  const savings = {};
  MEMBERS.forEach(m => { savings[m.id] = 0; });
  return {
    v: 1,
    savings,
    fixed,
    days: {},
    settings: { allowance: { yuns: 5000, noeul: 5000 } },
    claimed: {},
    chat: [],
    seededTodos: false,
    todos: defaultHouseTodos(),
    travel: defaultTravel(),
    createdAt: Date.now(),
  };
}

let state = loadState();
let ui = {
  stampChild: 'yuns',
  chatSender: 'yuns',
  calMonth: new Date(),
  calChild: 'yuns',
  todoFilter: 'all',
  todoShowDone: true,
  todoSearch: '',
  todoEditId: null,
  todoAssign: 'dad',
  todoImportant: false,
  studyMember: savedStudyTab(),
};

/** 마지막에 보던 공부 탭 (이 기기에서만 기억해요) */
function savedStudyTab() {
  try {
    const v = sessionStorage.getItem('fb.study.tab');
    if (v === 'all' || MEMBER_MAP[v]) return v;
  } catch (_) { /* 저장소를 못 쓰면 기본값 */ }
  return 'yuns';
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw);
    const normalized = normalizeState(parsed);
    // 저장된 적이 없는 처음 한 번만 손글씨 메모 11개를 넣어요. 한 번 저장되면 지운 항목을 다시 채우지 않아요.
    if (!normalized.todos) normalized.todos = defaultHouseTodos();
    return normalized;
  } catch (err) {
    console.warn('저장된 기록을 읽지 못했어요.', err);
    return emptyState();
  }
}

function normalizeState(raw) {
  const base = emptyState();
  if (!raw || typeof raw !== 'object') return base;
  const s = {
    v: 1,
    savings: Object.assign(base.savings, raw.savings || {}),
    fixed: {},
    days: raw.days && typeof raw.days === 'object' ? raw.days : {},
    settings: {
      allowance: Object.assign({ yuns: 5000, noeul: 5000 }, (raw.settings && raw.settings.allowance) || {}),
    },
    claimed: raw.claimed && typeof raw.claimed === 'object' ? raw.claimed : {},
    chat: Array.isArray(raw.chat) ? raw.chat.filter(m => m && m.text) : [],
    seededTodos: !!raw.seededTodos,
    todos: normalizeHouseTodos(raw.todos),
    travel: normalizeTravel(raw.travel),
    createdAt: raw.createdAt || Date.now(),
  };
  MEMBERS.forEach(m => {
    const list = (raw.fixed && Array.isArray(raw.fixed[m.id])) ? raw.fixed[m.id] : base.fixed[m.id];
    s.fixed[m.id] = list.map(it => ({
      id: it.id || uid(),
      text: String(it.text || ''),
      amount: Number(it.amount) || 0,
    })).filter(it => it.text);
    if (!(m.id in s.savings)) s.savings[m.id] = 0;
  });
  return s;
}

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('기록을 저장하지 못했어요.', err);
      toast('저장 공간이 부족해 기록을 저장하지 못했어요');
    }
  }, 60);
}

/* ----------------------------- 날짜별 데이터 ----------------------------- */
function getDay(key, create = true) {
  if (!state.days[key]) {
    if (!create) return null;
    const day = { study: {}, todo: {}, mission: null };
    MEMBERS.forEach(m => {
      day.study[m.id] = (state.fixed[m.id] || []).map(f => ({
        id: uid(), fixedId: f.id, text: f.text, amount: f.amount, done: false,
      }));
      day.todo[m.id] = [];
    });
    if (!state.seededTodos) {
      MEMBERS.forEach(m => {
        day.todo[m.id] = (DEFAULT_TODOS[m.id] || []).map(text => ({ id: uid(), text, done: false }));
      });
      state.seededTodos = true;
    }
    state.days[key] = day;
  }
  return state.days[key];
}

/** 오늘 목록에 고정 항목 변경을 반영 */
function syncFixedForDay(key) {
  const day = state.days[key];
  if (!day) return;
  MEMBERS.forEach(m => {
    const list = day.study[m.id] || (day.study[m.id] = []);
    const fixedList = state.fixed[m.id] || [];
    // 새 고정 항목 추가
    fixedList.forEach(f => {
      const found = list.find(it => it.fixedId === f.id);
      if (!found) {
        list.push({ id: uid(), fixedId: f.id, text: f.text, amount: f.amount, done: false });
      } else if (!found.done) {
        found.text = f.text;
        found.amount = f.amount;
      }
    });
    // 지워진 고정 항목 정리 (아직 안 한 것만)
    for (let i = list.length - 1; i >= 0; i--) {
      const it = list[i];
      if (it.fixedId && !fixedList.some(f => f.id === it.fixedId) && !it.done) {
        list.splice(i, 1);
      }
    }
  });
}

/** 그날 그 아이가 이룬 개수 */
function dayDoneCount(key, mid) {
  const day = state.days[key];
  if (!day) return 0;
  const study = (day.study && day.study[mid]) || [];
  const todo = (day.todo && day.todo[mid]) || [];
  return study.filter(i => i.done).length + todo.filter(i => i.done).length;
}

function dayTotalCount(key, mid) {
  const day = state.days[key];
  if (!day) return 0;
  const study = (day.study && day.study[mid]) || [];
  const todo = (day.todo && day.todo[mid]) || [];
  return study.length + todo.length;
}

/** 오늘 기준 주간(월~오늘) 달성률 */
function weeklyStats(mid) {
  const today = new Date();
  const start = startOfWeek(today);
  let done = 0, total = 0, daysCounted = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(start, i);
    if (d > today) break;
    daysCounted++;
    const key = dateKey(d);
    if (state.days[key]) {
      done += dayDoneCount(key, mid);
      total += dayTotalCount(key, mid);
    }
  }
  const target = total > 0 ? Math.ceil(total * 0.9) : 0;
  const pct = total > 0 ? Math.floor((done / total) * 100) : 0;
  const hit = total > 0 && done >= target;
  return { done, total, daysCounted, target, pct, hit, need: Math.max(0, target - done) };
}

function weekStartKey() { return dateKey(startOfWeek(new Date())); }

function isStampDay(key, mid) { return dayDoneCount(key, mid) > 0; }

function streakOf(mid) {
  let d = new Date();
  if (!isStampDay(dateKey(d), mid)) d = addDays(d, -1);
  let n = 0;
  while (isStampDay(dateKey(d), mid)) {
    n++;
    d = addDays(d, -1);
    if (n > 500) break;
  }
  return n;
}

function monthStampCount(mid, ref = new Date()) {
  const y = ref.getFullYear(), mo = ref.getMonth();
  const last = new Date(y, mo + 1, 0).getDate();
  let n = 0;
  for (let day = 1; day <= last; day++) {
    if (isStampDay(dateKey(new Date(y, mo, day)), mid)) n++;
  }
  return n;
}

/* ----------------------------- 효과 ----------------------------- */
function toast(msg) {
  const wrap = $('#toastWrap');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  wrap.appendChild(el);
  const items = Array.from(wrap.children);
  if (items.length > 2) items.slice(0, items.length - 2).forEach(n => n.remove());
  setTimeout(() => el.remove(), 2600);
}

function confetti(originX, originY, count = 26) {
  if (prefersReducedMotion()) return;
  const layer = $('#fxLayer');
  const colors = ['#FFD98B', '#FFB3C7', '#A6E0B4', '#9FD3F0', '#D6C2F0', '#FFC98A'];
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'fx-confetti';
    const x = originX + (Math.random() - 0.5) * 120;
    const y = originY + (Math.random() - 0.5) * 30;
    p.style.left = x + 'px';
    p.style.top = y + 'px';
    p.style.background = colors[i % colors.length];
    p.style.setProperty('--dx', ((Math.random() - 0.5) * 220).toFixed(0) + 'px');
    p.style.setProperty('--dy', (60 + Math.random() * 220).toFixed(0) + 'px');
    p.style.setProperty('--rot', (Math.random() * 720 - 360).toFixed(0) + 'deg');
    p.style.setProperty('--dur', (1.1 + Math.random() * 0.9).toFixed(2) + 's');
    layer.appendChild(p);
    setTimeout(() => p.remove(), 2200);
  }
}

function flyCoin(fromEl, text, toEl) {
  if (!fromEl || !toEl) return;
  flyCoinFromRect(fromEl.getBoundingClientRect(), text, toEl);
}

function flyCoinFromRect(a, text, toEl) {
  if (!a || !toEl) return;
  const b = toEl.getBoundingClientRect();
  const layer = $('#fxLayer');
  const el = document.createElement('div');
  el.className = 'fx-coin';
  el.textContent = text;
  el.style.left = (a.left + a.width / 2 - 14) + 'px';
  el.style.top = (a.top + a.height / 2 - 10) + 'px';
  el.style.setProperty('--dx', ((b.left + b.width / 2) - (a.left + a.width / 2)).toFixed(0) + 'px');
  el.style.setProperty('--dy', ((b.top + b.height / 2) - (a.top + a.height / 2)).toFixed(0) + 'px');
  layer.appendChild(el);
  setTimeout(() => el.remove(), 950);
  toEl.classList.remove('piggy-bump');
  void toEl.offsetWidth;
  toEl.classList.add('piggy-bump');
}

function hifivePop(anchorEl) {
  if (prefersReducedMotion()) return;
  const r = anchorEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'hifive-pop';
  el.textContent = '🙌';
  el.style.left = (r.left + r.width / 2 - 18) + 'px';
  el.style.top = (r.top - 6) + 'px';
  $('#fxLayer').appendChild(el);
  setTimeout(() => el.remove(), 1500);
}

/* ----------------------------- 놀이: 아빠 댄스 · 효과음 ----------------------------- */
let fun = loadFun();

function normalizeFun(o) {
  const base = { dadStatus: 'work', muted: false, recent: [] };
  if (!o || typeof o !== 'object') return base;
  return {
    dadStatus: DAD_STATUSES.some(s => s.id === o.dadStatus) ? o.dadStatus : 'work',
    muted: !!o.muted,
    recent: Array.isArray(o.recent) ? o.recent.filter(r => r && r.q).slice(0, JUKE_RECENT_MAX) : [],
  };
}
function loadFun() {
  try {
    const raw = localStorage.getItem(FUN_KEY);
    if (!raw) return normalizeFun(null);
    return normalizeFun(JSON.parse(raw));
  } catch (err) {
    return normalizeFun(null);
  }
}
function saveFun() {
  try { localStorage.setItem(FUN_KEY, JSON.stringify(fun)); } catch (err) { /* 저장 실패는 괜찮아요 */ }
}
function dadStatus() {
  return DAD_STATUSES.find(s => s.id === fun.dadStatus) || DAD_STATUSES[0];
}

/* Web Audio — 짧고 경쾌한 8비트 멜로디 */
let danceAudioCtx = null;
function ensureDanceAudio() {
  if (fun.muted) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!danceAudioCtx) {
    try { danceAudioCtx = new AC(); } catch (err) { return null; }
  }
  if (danceAudioCtx.state === 'suspended') danceAudioCtx.resume().catch(() => {});
  return danceAudioCtx;
}

const DANCE_MELODY = [
  [72, .16], [76, .16], [79, .16], [84, .32],
  [83, .16], [79, .16], [84, .34],
  [86, .16], [84, .16], [79, .16], [76, .32],
  [79, .16], [76, .16], [72, .42],
];

function playDanceTune() {
  if (fun.muted) return;
  const ctx = ensureDanceAudio();
  if (!ctx) return;
  const midiToFreq = m => 440 * Math.pow(2, (m - 69) / 12);
  const t0 = ctx.currentTime + 0.03;
  const master = ctx.createGain();
  master.gain.value = 0.13;
  master.connect(ctx.destination);

  let t = t0;
  DANCE_MELODY.forEach(([m, d]) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(midiToFreq(m), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d * 0.9);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + d + 0.02);
    t += d * 0.95;
  });

  // 마지막 화음 (딩동!)
  [72, 76, 79, 84].forEach((m, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = i === 3 ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(midiToFreq(m + 12), t + 0.02);
    g.gain.setValueAtTime(0.0001, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.7, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    osc.connect(g); g.connect(master);
    osc.start(t + 0.02); osc.stop(t + 0.6);
  });
}

const danceState = { stopTimer: null, noteTimer: null, bubbleIdx: 0 };

function danceLayerFor(row) {
  let layer = row.querySelector('.dance-layer');
  if (!layer) {
    layer = document.createElement('div');
    layer.className = 'dance-layer';
    layer.setAttribute('aria-hidden', 'true');
    row.appendChild(layer);
  }
  return layer;
}

function spawnDanceNotes(row, layer, n) {
  if (prefersReducedMotion()) return;
  const av = row.querySelector('.avatar') || row;
  const ar = av.getBoundingClientRect();
  const rr = row.getBoundingClientRect();
  const baseX = ar.left - rr.left + ar.width / 2;
  const baseY = ar.top - rr.top + 4;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('span');
    el.className = 'dance-note';
    el.textContent = DANCE_EMOJI[Math.floor(Math.random() * DANCE_EMOJI.length)];
    el.style.left = (baseX + (Math.random() - 0.5) * 36).toFixed(0) + 'px';
    el.style.top = baseY.toFixed(0) + 'px';
    el.style.setProperty('--nx', ((Math.random() - 0.5) * 64).toFixed(0) + 'px');
    el.style.setProperty('--nr', ((Math.random() - 0.5) * 70).toFixed(0) + 'deg');
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }
}

function showDanceBubble(layer) {
  Array.from(layer.querySelectorAll('.dance-bubble')).forEach(n => n.remove());
  const el = document.createElement('div');
  el.className = 'dance-bubble';
  el.textContent = fun.dadStatus === 'dance'
    ? '춤추는 중! 🕺'
    : DANCE_LINES[danceState.bubbleIdx++ % DANCE_LINES.length];
  layer.appendChild(el);
}

/** 아빠 댄스 — 다시 누르면 처음부터 이어서 춤 (4.5초) */
function dadDance() {
  const row = document.querySelector('.family-row[data-member="dad"]');
  if (!row) return;
  const avatar = row.querySelector('.avatar');
  const layer = danceLayerFor(row);

  row.classList.remove('is-dancing');
  if (avatar) avatar.classList.remove('is-dancing');
  void row.offsetWidth; // 애니메이션 재시작
  row.classList.add('is-dancing');
  if (avatar) avatar.classList.add('is-dancing');

  showDanceBubble(layer);
  spawnDanceNotes(row, layer, 4);

  clearInterval(danceState.noteTimer);
  danceState.noteTimer = setInterval(() => spawnDanceNotes(row, layer, 2), 520);
  clearTimeout(danceState.stopTimer);
  danceState.stopTimer = setTimeout(() => {
    clearInterval(danceState.noteTimer);
    row.classList.remove('is-dancing');
    if (avatar) avatar.classList.remove('is-dancing');
    const b = layer.querySelector('.dance-bubble');
    if (b) b.remove();
  }, DANCE_MS);

  playDanceTune();
  const r = row.getBoundingClientRect();
  confetti(r.left + r.width / 2, r.top + 24, 16);
}

/** 엄마·윤슬·노을 — 작은 반응 */
function memberCheer(mid) {
  const row = document.querySelector(`.family-row[data-member="${mid}"]`);
  if (!row) return;
  const avatar = row.querySelector('.avatar');
  const layer = danceLayerFor(row);
  if (avatar) {
    avatar.classList.remove('is-cheer');
    void avatar.offsetWidth;
    avatar.classList.add('is-cheer');
    setTimeout(() => avatar.classList.remove('is-cheer'), 800);
  }
  spawnDanceNotes(row, layer, 5);
  const r = row.getBoundingClientRect();
  confetti(r.left + r.width / 2, r.top + 22, 10);
}

function setDadStatus(id) {
  if (!DAD_STATUSES.some(s => s.id === id)) return;
  fun.dadStatus = id;
  saveFun();
  renderFamily();
  renderDadStatus();
  dadDance();
  const st = dadStatus();
  toast(`아빠 지금 ${st.emoji} ${st.label}`);
}

function updateSoundToggle() {
  const btn = $('#btnSound');
  if (!btn) return;
  btn.textContent = fun.muted ? '🔇' : '🔊';
  btn.classList.toggle('is-muted', fun.muted);
  btn.setAttribute('aria-pressed', String(fun.muted));
  btn.setAttribute('title', fun.muted ? '춤 효과음 꺼짐 (누르면 켜기)' : '춤 효과음 켜짐 (누르면 끄기)');
}

function toggleSound() {
  fun.muted = !fun.muted;
  saveFun();
  updateSoundToggle();
  if (fun.muted) {
    toast('춤 효과음을 껐어요 🔇');
  } else {
    playDanceTune();
    toast('춤 효과음을 켰어요 🔊');
  }
}

/* ----------------------------- 렌더: 아빠 상태 칩 ----------------------------- */
function renderDadStatus() {
  const chips = $('#dadStatusChips');
  if (!chips) return;
  const cur = dadStatus();
  chips.innerHTML = DAD_STATUSES.map(s => `
    <button class="dad-chip ${s.id === cur.id ? 'is-active' : ''}" type="button" data-dad-status="${s.id}"
      aria-pressed="${s.id === cur.id}"><span aria-hidden="true">${s.emoji}</span> ${esc(s.label)}</button>`).join('');
  const label = $('#dadStatusLabel');
  if (label) label.textContent = `🕺 아빠 지금 · ${cur.label}`;
  updateSoundToggle();
}

/* ----------------------------- 주크박스 ----------------------------- */
let jukeNow = null; // { q, label, videoId }

function ytIdFrom(text) {
  const m = String(text || '').match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}
function isYouTubeUrl(text) {
  const t = String(text || '').trim();
  return /^https?:\/\//i.test(t) || /^youtu\.be\//i.test(t);
}
function matchPreset(q) {
  const flat = s => String(s || '').replace(/\s+/g, '').toLowerCase();
  const target = flat(q);
  return JUKE_PRESETS.find(p => flat(p.label) === target || flat(p.label).includes(target) || target.includes(flat(p.label))) || null;
}
function jukeLabel(q) {
  if (ytIdFrom(q) && isYouTubeUrl(q)) return '붙여넣은 유튜브 영상';
  return q;
}

function addJukeRecent(item) {
  fun.recent = [item].concat(fun.recent.filter(r => r.q !== item.q)).slice(0, JUKE_RECENT_MAX);
  saveFun();
}

function scrollToPlayer() {
  const player = $('#jukePlayer');
  if (!player) return;
  try { player.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' }); } catch (_) { /* 무시 */ }
}

/** 대시보드 안 임베드 플레이어로 재생 (유튜브 영상 ID가 있을 때) */
/* ---------- 8비트 멜로디 연주 (Web Audio · 인터넷 없이도 OK) ---------- */
let melodyCtx = null;
let melodyStopFn = null;
function stopMelody() {
  if (melodyStopFn) { try { melodyStopFn(); } catch (_) {} melodyStopFn = null; }
}
function playMelody(id) {
  const mel = MELODIES[id];
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!mel || !AC) return false;
  if (!melodyCtx) { try { melodyCtx = new AC(); } catch (_) { return false; } }
  const ctx = melodyCtx;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  stopMelody();
  const master = ctx.createGain();
  master.gain.value = 0.11;
  master.connect(ctx.destination);
  const beat = 60 / (mel.bpm || 120);
  let t = ctx.currentTime + 0.06;
  const oscs = [];
  mel.notes.forEach(pair => {
    const midi = Number(pair[0]) || 0;
    const dur = Math.max(0.07, (Number(pair[1]) || 1) * beat);
    if (midi > 0) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = mel.wave || 'square';
      osc.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(1, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.09, dur * 0.9));
      osc.connect(g); g.connect(master);
      osc.start(t); osc.stop(t + dur + 0.02);
      oscs.push(osc);
    }
    t += dur;
  });
  melodyStopFn = () => {
    oscs.forEach(o => { try { o.stop(); } catch (_) {} });
    try { master.disconnect(); } catch (_) {}
  };
  return true;
}

/** 추천 노래 버튼 — 내장 8비트 멜로디로 바로 연주하고, 진짜 노래는 유튜브 링크로 */
function playJukePreset(preset) {
  if (!preset) return;
  const melId = preset.mel && MELODIES[preset.mel] ? preset.mel : null;
  const played = melId ? playMelody(melId) : false;
  jukeNow = { q: preset.label, label: preset.label, videoId: null, mel: melId };

  const wrap = $('#jukeFrameWrap');
  if (wrap) { wrap.innerHTML = ''; wrap.hidden = true; }
  const panel = $('#jukeSearchPanel');
  if (panel) panel.hidden = false;
  const text = $('#jukePanelText');
  if (text) {
    text.textContent = played
      ? `🎵 「${preset.label}」을(를) ${MELODIES[melId].label} 8비트 멜로디로 연주해요. 진짜 노래는 아래 버튼으로 유튜브에서 틀 수 있어요.`
      : `🎵 「${preset.label}」 — 진짜 노래는 아래 버튼으로 유튜브에서 틀 수 있어요.`;
  }
  const yt = $('#linkJukePanelYT');
  if (yt) yt.href = `https://www.youtube.com/results?search_query=${encodeURIComponent(preset.label)}`;
  const mu = $('#btnJukePanelMusic');
  if (mu) mu.href = preset.id ? `https://music.youtube.com/watch?v=${preset.id}` : `https://music.youtube.com/search?q=${encodeURIComponent(preset.label)}`;

  const player = $('#jukePlayer');
  if (player) player.hidden = false;
  const now = $('#jukeNow');
  if (now) now.textContent = played ? `🎵 지금 연주 중 · ${preset.label} (${MELODIES[melId].label})` : `🎵 ${preset.label}`;
  const inp = $('#jukeInput');
  if (inp) inp.value = preset.label;

  addJukeRecent({ q: preset.label, label: preset.label, videoId: null });
  renderJukePresets();
  renderJukeRecent();
  syncMusicLinks();
}

function playJukeVideo(videoId, label, opts = {}) {
  const q = opts.q || label;
  jukeNow = { q, label, videoId };
  stopMelody();
  const wrap = $('#jukeFrameWrap');
  if (wrap) {
    wrap.hidden = false;
    wrap.innerHTML = '';
    if (FB_MINI) {
      // 미니앱은 바깥 영상이 막혀 있어요 — 대신 유튜브에서 열 수 있는 안내를 보여 줘요.
      wrap.hidden = true;
    } else {
      const frame = document.createElement('iframe');
      frame.src = `https://www.youtube.com/embed/${videoId}?rel=0&playsinline=1&autoplay=1`;
      frame.title = `${label} 유튜브 플레이어`;
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.setAttribute('allowfullscreen', '');
      wrap.appendChild(frame);
    }
  }
  const panel = $('#jukeSearchPanel');
  if (panel) panel.hidden = !FB_MINI;
  if (FB_MINI) {
    const text = $('#jukePanelText');
    if (text) text.textContent = `🎵 「${label}」 — 미니앱에서는 영상이 바로 열리지 않아요. 아래 버튼으로 유튜브에서 틀어 주세요.`;
    const yt = $('#linkJukePanelYT');
    if (yt) yt.href = `https://www.youtube.com/watch?v=${videoId}`;
    const mu = $('#btnJukePanelMusic');
    if (mu) mu.href = `https://music.youtube.com/watch?v=${videoId}`;
  }
  const player = $('#jukePlayer');
  if (player) player.hidden = false;
  const now = $('#jukeNow');
  if (now) now.textContent = `▶ 지금 트는 중 · ${label}`;
  const inp = $('#jukeInput');
  if (inp) inp.value = q;

  addJukeRecent({ q, label, videoId });
  renderJukePresets();
  renderJukeRecent();
  syncMusicLinks();
  if (opts.scroll !== false) scrollToPlayer();
}

/** 검색어가 영상 링크/추천 목록에 없을 때 — 유튜브로 바로 넘기는 패널 */
function showJukeSearch(q) {
  jukeNow = { q, label: q, videoId: null };
  const wrap = $('#jukeFrameWrap');
  if (wrap) { wrap.innerHTML = ''; wrap.hidden = true; }
  const panel = $('#jukeSearchPanel');
  if (panel) panel.hidden = false;
  const text = $('#jukePanelText');
  if (text) text.textContent = `🔎 ‘${q}’ — 대시보드에서 바로 재생되지 않는 곡은 아래 버튼으로 한 번에 틀 수 있어요.`;
  const link = $('#linkJukePanelYT');
  if (link) link.href = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
  const player = $('#jukePlayer');
  if (player) player.hidden = false;
  const now = $('#jukeNow');
  if (now) now.textContent = `🔎 ‘${q}’ — 유튜브에서 찾아 틀어요`;

  addJukeRecent({ q, label: q, videoId: null });
  renderJukePresets();
  renderJukeRecent();
  syncMusicLinks();
  scrollToPlayer();
}

/** 검색&듣기: ① 유튜브 링크 → 인앱 재생, ② 추천곡이면 인앱 재생, ③ 그 밖은 유튜브로 연결 */
function jumpJuke(raw) {
  const q = String(raw == null ? '' : raw).trim().replace(/\s+/g, ' ');
  if (!q) {
    toast('듣고 싶은 노래 제목을 적어 주세요');
    const inp = $('#jukeInput');
    if (inp) inp.focus();
    return;
  }
  const vid = ytIdFrom(q);
  if (vid) { playJukeVideo(vid, jukeLabel(q), { q }); return; }
  const preset = matchPreset(q);
  if (preset) { playJukePreset(preset); return; }
  showJukeSearch(q);
}

function stopJuke() {
  stopMelody();
  const wrap = $('#jukeFrameWrap');
  if (wrap) { wrap.innerHTML = ''; wrap.hidden = false; }
  const panel = $('#jukeSearchPanel');
  if (panel) panel.hidden = true;
  const player = $('#jukePlayer');
  if (player) player.hidden = true;
  jukeNow = null;
  renderJukePresets();
  renderJukeRecent();
  syncMusicLinks();
  toast('음악을 멈췄어요 ⏹');
}

function musicUrlFor(q, videoId) {
  if (videoId) return `https://music.youtube.com/watch?v=${videoId}`;
  return `https://music.youtube.com/search?q=${encodeURIComponent(q)}`;
}

/** 유튜브 뮤직 버튼(링크)의 주소를 지금 노래에 맞춰 바꿔 둡니다. */
function syncMusicLinks() {
  const typed = (($('#jukeInput') && $('#jukeInput').value) || '').trim();
  const q = typed || (jukeNow && jukeNow.q) || '';
  // 입력한 곡이 지금 트는 곡과 같을 때만 영상 ID로 바로 열어요
  const videoId = (jukeNow && jukeNow.videoId && jukeNow.q === q) ? jukeNow.videoId : null;
  const href = q ? musicUrlFor(q, videoId) : 'https://music.youtube.com/';
  ['#btnJukeMusic', '#btnJukePanelMusic'].forEach(sel => {
    const el = $(sel);
    if (el) el.href = href;
  });
  return q;
}

/** 링크 클릭: 노래가 없으면 안내만 하고 이동은 막아요. */
function onMusicLinkClick(e) {
  if (!syncMusicLinks()) {
    e.preventDefault();
    toast('먼저 노래 제목을 적어 주세요');
    const inp = $('#jukeInput');
    if (inp) inp.focus();
  }
}

function renderJukePresets() {
  const box = $('#jukePresets');
  if (!box) return;
  const cur = jukeNow && jukeNow.videoId;
  box.innerHTML = JUKE_PRESETS.map(p => `
    <button class="juke-chip preset ${cur === p.id ? 'is-playing' : ''}" type="button"
      data-preset="${esc(p.label)}" data-video="${esc(p.id)}"><span aria-hidden="true">${p.emoji}</span> ${esc(p.label)}</button>`).join('');
}

function renderJukeRecent() {
  const box = $('#jukeRecent');
  if (!box) return;
  if (!fun.recent.length) {
    box.innerHTML = '<span class="juke-recent-empty">아직 들은 노래가 없어요</span>';
    return;
  }
  box.innerHTML = fun.recent.map(r => `
    <button class="juke-chip recent ${jukeNow && jukeNow.q === r.q ? 'is-playing' : ''}" type="button"
      data-recent="${esc(r.q)}" data-video="${esc(r.videoId || '')}" title="${esc(r.label)}">${r.videoId ? '🎵' : '🔎'} ${esc(r.label)}</button>`).join('');
}

/* ----------------------------- 렌더: 헤더 ----------------------------- */
function renderHeader() {
  const now = new Date();
  $('#todayDate').textContent = dateLabel(now);
}

/* ----------------------------- 렌더: 날씨 ----------------------------- */
function gradePM(value, type) {
  if (value == null || Number.isNaN(value)) return { label: '—', cls: 'unknown' };
  const v = Math.round(value);
  const cuts = type === 'pm25' ? [15, 35, 75] : [30, 80, 150];
  if (v <= cuts[0]) return { label: `좋음 ${v}`, cls: '' };
  if (v <= cuts[1]) return { label: `보통 ${v}`, cls: 'lv2' };
  if (v <= cuts[2]) return { label: `나쁨 ${v}`, cls: 'lv3' };
  return { label: `매우나쁨 ${v}`, cls: 'lv4' };
}

function renderWeather(data) {
  const emoji = $('#weatherEmoji'), temp = $('#weatherTemp'), desc = $('#weatherDesc');
  const range = $('#weatherRange');
  const b10 = $('#badgePm10'), b25 = $('#badgePm25'), tip = $('#weatherTip');

  if (!data) {
    if (FB_MINI) {
      emoji.textContent = '🏡';
      temp.textContent = '--°';
      desc.textContent = '미니앱은 날씨를 불러오지 못해요';
      range.textContent = '기록장 웹에서 실시간 날씨를 볼 수 있어요';
      b10.textContent = '미세먼지 —';
      b25.textContent = '초미세먼지 —';
      b10.className = 'badge unknown';
      b25.className = 'badge unknown';
      tip.textContent = '🌤️ 오늘 날씨는 기록장 웹에서 확인해요';
      renderBoardWeather(null);
      return;
    }
    emoji.textContent = '🌫️';
    temp.textContent = '--°';
    desc.textContent = '날씨를 불러오지 못했어요';
    range.textContent = '최저 -° · 최고 -°';
    b10.textContent = '미세먼지 —';
    b25.textContent = '초미세먼지 —';
    b10.className = 'badge unknown';
    b25.className = 'badge unknown';
    tip.textContent = '📶 연결되면 다시 불러올게요';
    renderBoardWeather(null);
    return;
  }

  const info = data.code != null && WMO[data.code] ? WMO[data.code] : ['🌤️', '날씨 정보 없음'];
  emoji.textContent = info[0];
  temp.textContent = (data.temp != null ? Math.round(data.temp) : '--') + '°';
  desc.textContent = info[1] + (data.cached ? ' · 저장된 값' : '');
  const lo = data.min != null ? Math.round(data.min) : '-';
  const hi = data.max != null ? Math.round(data.max) : '-';
  range.textContent = `최저 ${lo}° · 최고 ${hi}°`;

  const g10 = gradePM(data.pm10, 'pm10');
  const g25 = gradePM(data.pm25, 'pm25');
  b10.textContent = `미세먼지 ${g10.label}`;
  b25.textContent = `초미세먼지 ${g25.label}`;
  b10.className = 'badge ' + g10.cls;
  b25.className = 'badge ' + g25.cls;

  const worst = Math.max(
    g10.cls === 'lv4' ? 4 : g10.cls === 'lv3' ? 3 : g10.cls === 'lv2' ? 2 : g10.cls === '' ? 1 : 0,
    g25.cls === 'lv4' ? 4 : g25.cls === 'lv3' ? 3 : g25.cls === 'lv2' ? 2 : g25.cls === '' ? 1 : 0
  );
  if (worst >= 3) tip.textContent = '😷 오늘은 마스크 챙겨요';
  else if (data.code >= 51 && data.code <= 67) tip.textContent = '☔ 우산 챙기는 게 좋아요';
  else if (data.code >= 71 && data.code <= 86) tip.textContent = '🧣 따뜻하게 입고 나가요';
  else if (data.temp != null && data.temp <= 3) tip.textContent = '🧥 아침은 많이 추워요';
  else if (data.temp != null && data.temp >= 26) tip.textContent = '🧊 시원한 물 자주 마셔요';
  else tip.textContent = '😊 오늘도 좋은 하루 보내요';

  // 캘린더 보드 배너 날씨도 함께 갱신
  renderBoardWeather(data);
}

async function fetchJson(url, ms = 7000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function readWeatherCache() {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) { return null; }
}

async function fetchWeather() {
  if (FB_MINI) {
    // 미니앱: 바깥 인터넷이 막혀 있어요 — 저장해 둔 값이 있으면 그걸 조용히 보여 주고 끝내요.
    const cached = readWeatherCache();
    renderWeather(cached && (cached.temp != null || cached.pm10 != null) ? Object.assign({}, cached, { cached: true }) : null);
    return;
  }
  const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${ULSAN.lat}&longitude=${ULSAN.lon}`
    + '&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min'
    + '&hourly=temperature_2m,weather_code&forecast_days=2'
    + '&timezone=Asia%2FSeoul';
  const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${ULSAN.lat}&longitude=${ULSAN.lon}`
    + '&current=pm10,pm2_5&timezone=Asia%2FSeoul';

  const cache = readWeatherCache() || {};
  const data = Object.assign({}, cache);
  if (cache.temp != null || cache.pm10 != null || cache.pm25 != null) {
    renderWeather(Object.assign({}, cache, { cached: true }));
  }

  const hasAny = () => data.temp != null || data.pm10 != null || data.pm25 != null;
  const persist = () => { try { localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(data)); } catch (_) {} };

  // 도착하는 대로 바로 보여 주기 (한쪽이 늦어도 다른 쪽은 먼저 뜨도록)
  const weatherTask = fetchJson(forecastUrl).then(v => {
    if (!v || !v.current) return;
    data.code = v.current.weather_code;
    data.temp = v.current.temperature_2m;
    if (v.daily && v.daily.temperature_2m_min) data.min = v.daily.temperature_2m_min[0];
    if (v.daily && v.daily.temperature_2m_max) data.max = v.daily.temperature_2m_max[0];
    if (v.hourly && Array.isArray(v.hourly.time)) {
      data.hourly = { time: v.hourly.time, temp: v.hourly.temperature_2m, code: v.hourly.weather_code };
    }
    data.at = Date.now();
    persist();
    renderWeather(Object.assign({}, data, { cached: false }));
  }).catch(() => {});

  const airTask = fetchJson(airUrl).then(v => {
    if (!v || !v.current) return;
    data.pm10 = v.current.pm10;
    data.pm25 = v.current.pm2_5;
    data.airAt = Date.now();
    persist();
    renderWeather(Object.assign({}, data, { cached: false }));
  }).catch(() => {});

  const settled = await Promise.allSettled([weatherTask, airTask]);
  const anyFresh = settled.some(r => r.status === 'fulfilled');
  if (!anyFresh) {
    renderWeather(hasAny() ? Object.assign({}, data, { cached: true }) : null);
  }
}

/* ----------------------------- 렌더: 가족 현황 ----------------------------- */
function renderFamily() {
  const key = dateKey();
  const list = $('#familyList');
  list.innerHTML = MEMBERS.map(m => {
    const stars = dayDoneCount(key, m.id);
    const balance = state.savings[m.id] || 0;
    const isDad = m.id === 'dad';
    const st = dadStatus();
    const tap = isDad
      ? ` data-tap="dad" tabindex="0" role="button" aria-label="아빠 지금 ${esc(st.label)} — 누르면 춤을 춰요"`
      : ` data-tap="cheer"`;
    return `
      <li class="family-row" data-member="${m.id}"${tap}>
        ${avatarHTML(m)}
        <div class="family-name">
          <div class="nm">${esc(m.name)} <span class="role">${esc(m.role)}</span></div>
          <div class="sub">${esc(m.sub)}</div>
          ${isDad ? `<span class="dad-badge ${st.cls}" id="dadBadge"><span aria-hidden="true">${st.emoji}</span> ${esc(st.label)}</span>` : ''}
        </div>
        <div class="family-stats">
          <div class="star-box"><span class="star" aria-hidden="true">★</span>${stars}</div>
          <div class="piggy-box" id="piggy-${m.id}">
            <div class="piggy-amount">${money(balance)}원 <span aria-hidden="true">🐷</span></div>
            <div class="piggy-label">돼지저금통</div>
          </div>
        </div>
      </li>`;
  }).join('');
}

/* ----------------------------- 렌더: 주간 달성률 ----------------------------- */
function renderWeekly() {
  const wed = weekDays();
  $('#weekRange').textContent = `${wed[0].getMonth() + 1}.${wed[0].getDate()} ~ ${wed[6].getMonth() + 1}.${wed[6].getDate()}`;
  const wk = weekStartKey();
  const html = CHILDREN.map(m => {
    const s = weeklyStats(m.id);
    const claimed = !!(state.claimed[wk] && state.claimed[wk][m.id]);
    const allow = state.settings.allowance[m.id] || 0;
    let reward;
    if (claimed) {
      reward = `<button class="weekly-reward claimed" type="button" disabled>✅ 이번 주 용돈 받았어요</button>`;
    } else if (s.hit) {
      reward = `<button class="weekly-reward ready" type="button" data-claim="${m.id}">💰 용돈 저금통에 넣기</button>`;
    } else {
      reward = `<button class="weekly-reward" type="button" disabled>90% 되면 열려요</button>`;
    }
    const left = s.total === 0
      ? '이번 주 항목을 채워 보세요'
      : (s.hit ? `주간 용돈 ${money(allow)}원 준비 완료!` : `90%까지 ${s.need}개 더 하면 돼요`);
    return `
      <div class="weekly-row">
        <div class="weekly-top">
          ${avatarHTML(m)}
          <div class="weekly-who">
            <div class="n">${esc(m.name)}</div>
            <div class="c">이번 주 ${s.done} / ${s.total} 완료 · 용돈 ${money(allow)}원</div>
          </div>
          <div class="weekly-pct ${s.hit ? 'hit' : ''}">${s.pct}%</div>
        </div>
        <div class="gauge" role="img" aria-label="주간 달성률 ${s.pct}퍼센트, 목표 90퍼센트">
          <div class="gauge-fill ${s.hit ? 'hit' : ''}" style="width:${clamp(s.pct, 0, 100)}%"></div>
          <span class="gauge-mark" aria-hidden="true"></span>
        </div>
        <div class="weekly-bottom">
          <span class="weekly-left">${esc(left)}</span>
          ${reward}
        </div>
        ${s.hit && !claimed ? `<div class="weekly-badge">🎉 목표 90% 달성! 용돈 받기 가능!</div>` : ''}
      </div>`;
  }).join('');
  $('#weeklyList').innerHTML = html;
}

function claimAllowance(mid) {
  const s = weeklyStats(mid);
  if (!s.hit) { toast('아직 90%가 안 됐어요. 조금만 더!'); return; }
  const wk = weekStartKey();
  if (state.claimed[wk] && state.claimed[wk][mid]) return;
  const btn = document.querySelector(`[data-claim="${mid}"]`);
  const btnRect = btn ? btn.getBoundingClientRect()
    : { left: innerWidth / 2 - 40, top: innerHeight / 2, width: 80, height: 30 };
  const allow = state.settings.allowance[mid] || 0;
  state.claimed[wk] = state.claimed[wk] || {};
  state.claimed[wk][mid] = true;
  state.savings[mid] = (state.savings[mid] || 0) + allow;
  save();
  renderFamily();
  renderWeekly();
  const piggy = document.getElementById(`piggy-${mid}`);
  if (piggy) flyCoinFromRect(btnRect, `+${money(allow)}원 🪙`, piggy);
  confetti(btnRect.left + btnRect.width / 2, btnRect.top, 34);
  toast(`${MEMBER_MAP[mid].name}${iGa(MEMBER_MAP[mid].name)} 주간 용돈 ${money(allow)}원을 받았어요! 저금통에 쏙 🐷`);
}

/* ----------------------------- 렌더: 도장판 ----------------------------- */
function renderStamp() {
  const mid = ui.stampChild;
  const m = MEMBER_MAP[mid];
  $('#stampChildEmoji').textContent = m.stamp;
  $('#stampChildName').textContent = m.name;
  $('#stampGuide').textContent = `${m.name}${iGa(m.name)} 그날 공부나 루틴을 하나라도 마치면 도장이 찍혀요`;

  $('#stampTabs').innerHTML = CHILDREN.map(c => `
    <button class="stamp-tab ${c.id === mid ? 'is-active' : ''}" type="button" data-child="${c.id}"
      role="tab" aria-selected="${c.id === mid}">
      ${avatarHTML(c)} ${esc(c.name)}
    </button>`).join('');

  const today = dateKey();
  const days = weekDays();
  $('#stampWeek').innerHTML = days.map(d => {
    const key = dateKey(d);
    const done = isStampDay(key, mid);
    const cls = ['stamp-circle', done ? 'done' : '', key === today ? 'is-today' : '', d > new Date() ? 'future' : ''].join(' ');
    const inner = done
      ? `<span class="stamp-emoji" title="도장">${m.stamp}</span>`
      : `<span style="opacity:.25">·</span>`;
    return `<div class="stamp-day">
      <span class="lbl">${WEEK_LABEL[d.getDay()]}</span>
      <div class="${cls}" aria-label="${d.getMonth() + 1}월 ${d.getDate()}일 ${done ? '도장 찍음' : '아직'}">${inner}</div>
    </div>`;
  }).join('');

  $('#streakBadge').textContent = `🔥 ${streakOf(mid)}일 연속`;
  $('#stampCount').textContent = `이번 달 도장 ${monthStampCount(mid)}개`;
}

/* ----------------------------- 렌더: 미션 ----------------------------- */
function currentMission() {
  const day = getDay(dateKey());
  if (!day.mission) {
    const i = Math.floor(Math.random() * MISSIONS.length);
    day.mission = { idx: i, count: 0 };
    save();
  }
  return day.mission;
}

function renderMission() {
  const ms = currentMission();
  const m = MISSIONS[ms.idx] || MISSIONS[0];
  $('#missionEmoji').textContent = m.emoji;
  $('#missionText').textContent = m.text;
  $('#missionCount').textContent = `함께 ${ms.count || 0}번`;
}

function rerollMission() {
  const day = getDay(dateKey());
  const cur = day.mission ? day.mission.idx : -1;
  let next = cur;
  while (next === cur) next = Math.floor(Math.random() * MISSIONS.length);
  day.mission = { idx: next, count: day.mission ? day.mission.count : 0 };
  save();
  const emojiEl = $('#missionEmoji');
  emojiEl.classList.remove('mission-flip');
  void emojiEl.offsetWidth;
  emojiEl.classList.add('mission-flip');
  renderMission();
}

function completeMission() {
  const day = getDay(dateKey());
  const ms = currentMission();
  ms.count = (ms.count || 0) + 1;
  day.mission = ms;
  save();
  renderMission();
  const el = $('#missionCount');
  const r = el.getBoundingClientRect();
  confetti(r.left + r.width / 2, r.top + 10, 30);
  toast(`가족 미션 ${ms.count}번째 완료! 멋져요 🙌`);
}

/* ----------------------------- 렌더: 공부 플랜 ----------------------------- */
function renderStudy() {
  const key = dateKey();
  const day = getDay(key);
  let doneAll = 0, totalAll = 0;
  const counts = {};

  $('#studyMembers').innerHTML = MEMBERS.map(m => {
    const items = day.study[m.id] || [];
    const done = items.filter(i => i.done).length;
    doneAll += done; totalAll += items.length;
    counts[m.id] = { done, total: items.length };
    const pct = items.length ? Math.round((done / items.length) * 100) : 0;
    const shown = ui.studyMember === 'all' || ui.studyMember === m.id;
    const rows = items.length ? items.map(it => `
      <div class="study-item ${it.done ? 'is-done' : ''}" data-member="${m.id}" data-id="${it.id}">
        <button class="check ${it.done ? 'on' : ''}" type="button" data-act="study-toggle"
          aria-pressed="${it.done}" aria-label="${esc(it.text)} ${it.done ? '완료 취소' : '완료'}">${it.done ? '✓' : ''}</button>
        <span class="si-text">${esc(it.text)}</span>
        ${it.amount > 0 ? `<span class="si-amount">${money(it.amount)}원</span>` : ''}
        <span class="si-actions">
          <button class="mini-btn" type="button" data-act="study-edit" aria-label="${esc(it.text)} 수정">✏️</button>
          <button class="mini-btn danger" type="button" data-act="study-del" aria-label="${esc(it.text)} 삭제">✕</button>
        </span>
      </div>`).join('')
      : `<p class="study-empty">아직 항목이 없어요</p>`;

    return `
      <div class="study-block${shown ? ' is-shown' : ''}" data-member="${m.id}">
        <div class="study-block-head">
          ${avatarHTML(m)}
          <span class="who">${esc(m.name)}의 공부</span>
          <span class="cnt">${done}/${items.length} 완료</span>
        </div>
        <div class="study-mini-bar" aria-hidden="true"><div class="study-mini-fill" style="width:${pct}%"></div></div>
        <div class="study-items">${rows}</div>
        <button class="study-add" type="button" data-add="study" data-member="${m.id}">+ ${esc(m.name)} 공부 추가</button>
      </div>`;
  }).join('');

  const pctAll = totalAll ? Math.round((doneAll / totalAll) * 100) : 0;
  $('#studyOverall').textContent = `${doneAll} / ${totalAll} 완료`;
  $('#studyOverallBar').style.width = pctAll + '%';
  renderStudyTabs(counts);
}

/* 좁은 화면에서는 한 사람씩 골라 봐요 — 넓은 화면에서는 탭을 숨기고 모두 보여 줍니다 */
function renderStudyTabs(counts) {
  const box = $('#studyTabs');
  if (!box) return;
  const items = [{ id: 'all', label: '모두', done: 0, total: 0 }].concat(MEMBERS.map(m => ({
    id: m.id, label: m.name, emoji: m.stamp,
    done: counts[m.id].done, total: counts[m.id].total,
  })));
  items[0].done = items.slice(1).reduce((a, m) => a + m.done, 0);
  items[0].total = items.slice(1).reduce((a, m) => a + m.total, 0);
  box.innerHTML = items.map(it => {
    const on = ui.studyMember === it.id;
    return `<button class="study-tab${on ? ' is-active' : ''}" type="button" role="tab"
      aria-selected="${on}" data-study-tab="${it.id}">
      <span class="st-name">${it.emoji ? `<span aria-hidden="true">${it.emoji}</span> ` : ''}${it.label}</span>
      <span class="st-cnt${it.done === it.total && it.total > 0 ? ' is-done' : ''}">${it.done}/${it.total}</span>
    </button>`;
  }).join('');
}

function toggleStudy(mid, id, btnEl) {
  const day = getDay(dateKey());
  const item = (day.study[mid] || []).find(i => i.id === id);
  if (!item) return;
  item.done = !item.done;
  if (item.done) {
    const amount = Number(item.amount) || 0;
    if (amount > 0) {
      state.savings[mid] = (state.savings[mid] || 0) + amount;
      save();
      renderFamily();
      const piggy = document.getElementById(`piggy-${mid}`);
      flyCoin(btnEl, `+${money(amount)}원 🪙`, piggy);
      toast(`${MEMBER_MAP[mid].name}${iGa(MEMBER_MAP[mid].name)} 저금통에 ${money(amount)}원 적립!`);
    }
  } else {
    const amount = Number(item.amount) || 0;
    if (amount > 0) {
      state.savings[mid] = Math.max(0, (state.savings[mid] || 0) - amount);
    }
  }
  save();
  renderStudy();
  renderWeekly();
  renderStamp();
  renderFamily();
}

async function deleteStudy(mid, id) {
  const day = getDay(dateKey());
  const list = day.study[mid] || [];
  const idx = list.findIndex(i => i.id === id);
  if (idx < 0) return;
  const target = list[idx];
  const msg = target.fixedId
    ? '이 항목은 고정 항목이라 내일 다시 올라와요. 오늘 목록에서만 지울까요?\n(매일 목록에서 빼려면 ⚙️ 고정 항목 관리)'
    : '이 공부 항목을 지울까요?';
  if (!(await ask(msg, '지우기'))) return;
  const [removed] = list.splice(idx, 1);
  if (removed.done && removed.amount) {
    state.savings[mid] = Math.max(0, (state.savings[mid] || 0) - removed.amount);
  }
  save();
  renderStudy(); renderWeekly(); renderStamp(); renderFamily();
}

/* ----------------------------- 렌더: 할 일 ----------------------------- */
function renderTodo() {
  const key = dateKey();
  const day = getDay(key);
  $('#todoMembers').innerHTML = MEMBERS.map(m => {
    const items = day.todo[m.id] || [];
    const done = items.filter(i => i.done).length;
    const allDone = items.length > 0 && done === items.length;
    const rows = items.length ? items.map(it => `
      <div class="todo-item ${it.done ? 'is-done' : ''}" data-member="${m.id}" data-id="${it.id}">
        <button class="check ${it.done ? 'on' : ''}" type="button" data-act="todo-toggle"
          aria-pressed="${it.done}" aria-label="${esc(it.text)} ${it.done ? '완료 취소' : '완료'}">${it.done ? '✓' : ''}</button>
        <span class="ti-text">${esc(it.text)}</span>
        <span class="si-actions">
          <button class="mini-btn" type="button" data-act="todo-edit" aria-label="${esc(it.text)} 수정">✏️</button>
          <button class="mini-btn danger" type="button" data-act="todo-del" aria-label="${esc(it.text)} 삭제">✕</button>
        </span>
      </div>`).join('')
      : `<p class="todo-empty">오늘 할 일을 적어 보세요</p>`;

    return `
      <div class="todo-block ${allDone ? 'hifive' : ''}" data-member="${m.id}">
        <div class="todo-block-head">
          ${avatarHTML(m)}
          <span class="who">${esc(m.name)}
            ${allDone ? '<span class="hifive-badge">🙌 하이파이브!</span>' : ''}
          </span>
          <span class="todo-count">${done}/${items.length} 완료</span>
        </div>
        <div class="todo-items">${rows}</div>
        <button class="todo-add" type="button" data-add="todo" data-member="${m.id}">+ ${esc(m.name)} 할 일 추가</button>
      </div>`;
  }).join('');
}

function toggleTodo(mid, id, btnEl) {
  const day = getDay(dateKey());
  const item = (day.todo[mid] || []).find(i => i.id === id);
  if (!item) return;
  item.done = !item.done;
  save();
  const wasAll = (day.todo[mid] || []).length > 0 && (day.todo[mid] || []).every(i => i.done);
  renderTodo();
  renderWeekly(); renderStamp(); renderFamily();
  if (item.done && wasAll) {
    const block = document.querySelector(`.todo-block[data-member="${mid}"]`);
    hifivePop(block || btnEl);
    const r = (block || btnEl).getBoundingClientRect();
    confetti(r.left + r.width / 2, r.top + 20, 28);
    toast(`${MEMBER_MAP[mid].name}${iGa(MEMBER_MAP[mid].name)} 할 일 모두 완료! 하이파이브 🙌`);
  }
}

async function deleteTodo(mid, id) {
  if (!(await ask('이 할 일을 지울까요?', '지우기'))) return;
  const day = getDay(dateKey());
  day.todo[mid] = (day.todo[mid] || []).filter(i => i.id !== id);
  save();
  renderTodo(); renderWeekly(); renderStamp(); renderFamily();
}

/* ----------------------------- 엄마·아빠 할 일 (To-do) ----------------------------- */
function houseTodoCounts() {
  const list = state.todos || [];
  const done = list.filter(t => t.done).length;
  return { total: list.length, done, left: list.length - done };
}

function renderHouseTodos() {
  const listEl = $('#houseTodoList');
  if (!listEl) return;

  const all = state.todos || [];
  const c = houseTodoCounts();
  const badge = $('#houseTodoBadge');
  if (badge) {
    badge.textContent = c.left ? `미완료 ${c.left}개` : (c.total ? '모두 완료 🎉' : '미완료 0개');
    badge.classList.toggle('is-clear', c.total > 0 && c.left === 0);
  }

  const countBy = key => (key === 'all' ? all : all.filter(t => t.assignee === key)).length;
  const countEls = { all: '#htCountAll', dad: '#htCountDad', mom: '#htCountMom', together: '#htCountTogether' };
  Object.keys(countEls).forEach(key => {
    const el = $(countEls[key]);
    if (el) el.textContent = String(countBy(key));
  });
  $$('#houseTodoFilters .ht-filter').forEach(btn => {
    const on = btn.dataset.htFilter === ui.todoFilter;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });

  $$('#houseTodoAssign .ht-assign-btn').forEach(btn => {
    const on = btn.dataset.htAssign === ui.todoAssign;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  const star = $('#houseTodoStar');
  if (star) star.setAttribute('aria-pressed', ui.todoImportant ? 'true' : 'false');

  const toggleDone = $('#houseTodoToggleDone');
  if (toggleDone) toggleDone.textContent = ui.todoShowDone ? `완료 항목 숨기기 (${c.done})` : `완료 항목 보기 (${c.done})`;

  // 진행률 막대 — 전체 할 일 기준
  const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
  const fill = $('#htProgressFill');
  const ptext = $('#htProgressText');
  if (fill) fill.style.width = pct + '%';
  if (ptext) ptext.textContent = c.total ? `${c.done} / ${c.total} 완료 · ${pct}%` : '아직 할 일이 없어요';
  const pbox = $('#houseTodoProgress');
  if (pbox) pbox.classList.toggle('is-done', c.total > 0 && c.done === c.total);

  const clearBtn = $('#houseTodoSearchClear');
  if (clearBtn) clearBtn.hidden = !ui.todoSearch;

  let items = ui.todoFilter === 'all' ? all.slice() : all.filter(t => t.assignee === ui.todoFilter);
  if (!ui.todoShowDone) items = items.filter(t => !t.done);
  const q = (ui.todoSearch || '').trim().toLowerCase();
  if (q) items = items.filter(t => String(t.text).toLowerCase().indexOf(q) >= 0);
  // 미완료를 위에, 완료는 아래로 (같은 묶음 안에서는 적은 순서 그대로)
  items.sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0));

  if (!items.length) {
    const where = ui.todoFilter === 'all' ? '' : `${HT_ASSIGNEES[ui.todoFilter].label} `;
    let msg;
    if (q) msg = `‘${esc(ui.todoSearch.trim())}’ 찾는 할 일이 없어요`;
    else if (all.length) msg = `${esc(where)}할 일이 없어요 — 위에 적어 보세요`;
    else msg = '아직 할 일이 없어요 — 위에 적어 보세요';
    listEl.innerHTML = `<li class="ht-empty">${msg}</li>`;
    return;
  }

  listEl.innerHTML = items.map(t => {
    if (ui.todoEditId === t.id) {
      return `<li class="ht-item is-editing" data-id="${t.id}">
        <input class="ht-edit-input" type="text" maxlength="80" value="${esc(t.text)}" aria-label="할 일 수정" data-ht-edit-input>
        <span class="ht-edit-actions">
          <button class="btn btn-mint btn-small" type="button" data-ht-act="save">저장</button>
          <button class="btn btn-ghost btn-small" type="button" data-ht-act="cancel">취소</button>
        </span>
      </li>`;
    }
    const a = HT_ASSIGNEES[t.assignee] || HT_ASSIGNEES.dad;
    return `<li class="ht-item ${t.done ? 'is-done' : ''}" data-id="${t.id}">
      <button class="ht-check ${t.done ? 'on' : ''}" type="button" data-ht-act="toggle"
        aria-pressed="${t.done}" aria-label="${esc(t.text)} ${t.done ? '완료 취소' : '완료'}">${t.done ? '✓' : ''}</button>
      <button class="ht-dot" type="button" data-ht-act="star" aria-pressed="${t.important}"
        aria-label="${esc(t.text)} 중요 ${t.important ? '풀기' : '표시'}" title="중요 표시"><span aria-hidden="true">🔴</span></button>
      <span class="ht-badge ${a.cls}">${a.label}</span>
      <span class="ht-text">${esc(t.text)}</span>
      <span class="ht-actions">
        <button class="mini-btn" type="button" data-ht-act="edit" aria-label="${esc(t.text)} 수정">✎</button>
        <button class="mini-btn danger" type="button" data-ht-act="del" aria-label="${esc(t.text)} 삭제">✕</button>
      </span>
    </li>`;
  }).join('');
}

function addHouseTodo() {
  const input = $('#houseTodoInput');
  if (!input) return;
  const text = input.value.trim();
  if (!text) { toast('할 일을 적어 주세요'); input.focus({ preventScroll: true }); return; }
  state.todos = state.todos || [];
  state.todos.push({
    id: uid(), text: text.slice(0, 80), assignee: ui.todoAssign,
    important: ui.todoImportant, done: false, doneAt: null, createdAt: Date.now(),
  });
  input.value = '';
  ui.todoImportant = false;
  if (ui.todoSearch) {
    ui.todoSearch = '';
    const s = $('#houseTodoSearch');
    if (s) s.value = '';
  }
  save();
  renderHouseTodos();
  toast('할 일을 추가했어요');
  input.focus({ preventScroll: true });
}

function findHouseTodo(id) {
  return (state.todos || []).find(t => t.id === id) || null;
}

function toggleHouseTodo(id) {
  const it = findHouseTodo(id);
  if (!it) return;
  it.done = !it.done;
  it.doneAt = it.done ? Date.now() : null;
  save();
  renderHouseTodos();
  if (it.done) {
    const c = houseTodoCounts();
    if (c.total > 0 && c.left === 0) {
      const row = document.querySelector(`.ht-item[data-id="${id}"]`);
      const r = (row || document.body).getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + 12, 28);
      toast('엄마·아빠 할 일을 모두 끝냈어요! 🎉');
    }
  }
}

function toggleHouseTodoStar(id) {
  const it = findHouseTodo(id);
  if (!it) return;
  it.important = !it.important;
  save();
  renderHouseTodos();
}

function startHouseTodoEdit(id) {
  ui.todoEditId = id;
  renderHouseTodos();
  const input = document.querySelector('.ht-edit-input');
  if (input) { input.focus({ preventScroll: true }); input.select && input.select(); }
}

function saveHouseTodoEdit(id) {
  const it = findHouseTodo(id);
  const input = document.querySelector('.ht-edit-input');
  if (!it) { ui.todoEditId = null; renderHouseTodos(); return; }
  const text = (input && input.value || '').trim();
  if (!text) { toast('내용을 적어 주세요'); if (input) input.focus({ preventScroll: true }); return; }
  it.text = text.slice(0, 80);
  ui.todoEditId = null;
  save();
  renderHouseTodos();
  toast('고쳤어요');
}

function cancelHouseTodoEdit() {
  ui.todoEditId = null;
  renderHouseTodos();
}

async function deleteHouseTodo(id) {
  const it = findHouseTodo(id);
  if (!it) return;
  if (!(await ask('이 할 일을 지울까요?', '지우기'))) return;
  state.todos = (state.todos || []).filter(t => t.id !== id);
  if (ui.todoEditId === id) ui.todoEditId = null;
  save();
  renderHouseTodos();
}

async function clearDoneHouseTodos() {
  const done = (state.todos || []).filter(t => t.done).length;
  if (!done) { toast('완료한 항목이 없어요'); return; }
  if (!(await ask(`완료한 항목 ${done}개를 지울까요?`, '비우기'))) return;
  state.todos = (state.todos || []).filter(t => !t.done);
  save();
  renderHouseTodos();
  toast('완료 항목을 비웠어요');
}

/* ----------------------------- 렌더: 채팅 ----------------------------- */
function renderChat() {
  const log = $('#chatLog');
  if (!state.chat.length) {
    log.innerHTML = `<p class="chat-empty">아직 한마디가 없어요. 첫 마디를 남겨 보세요 💌</p>`;
  } else {
    log.innerHTML = state.chat.slice(-40).map(msg => {
      const m = MEMBER_MAP[msg.member] || MEMBERS[0];
      return `<div class="chat-msg">
        ${avatarHTML(m)}
        <div class="bubble-wrap">
          <div class="bubble-meta">${esc(m.name)} · ${timeLabel(msg.ts)}</div>
          <div class="bubble">${esc(msg.text)}</div>
        </div>
      </div>`;
    }).join('');
    log.scrollTop = log.scrollHeight;
  }

  $('#chatSenders').innerHTML = MEMBERS.map(m => `
    <button class="sender-chip ${ui.chatSender === m.id ? 'is-active' : ''}" type="button" data-sender="${m.id}"
      aria-pressed="${ui.chatSender === m.id}">
      ${avatarHTML(m)} ${esc(m.name)}
    </button>`).join('');
}

function sendChat() {
  const input = $('#chatInput');
  const text = input.value.trim();
  if (!text) { input.focus(); return; }
  state.chat.push({ id: uid(), member: ui.chatSender, text, ts: Date.now() });
  if (state.chat.length > 200) state.chat = state.chat.slice(-200);
  input.value = '';
  save();
  renderChat();
  const log = $('#chatLog');
  log.scrollTop = log.scrollHeight;
}

/* ----------------------------- 렌더 전체 ----------------------------- */
function renderAll() {
  renderHeader();
  renderFamily();
  renderDadStatus();
  renderWeekly();
  renderStamp();
  renderMission();
  renderStudy();
  renderTodo();
  renderHouseTodos();
  renderChat();
  renderTravelCard();
  renderTravel();
  renderBoardTicker();
}

/* ----------------------------- 고정 항목 관리 ----------------------------- */
function renderFixedModal() {
  const body = $('#fixedBody');
  body.innerHTML = MEMBERS.map(m => {
    const list = state.fixed[m.id] || [];
    const rows = list.length ? list.map(f => `
      <div class="fixed-item" data-member="${m.id}" data-fid="${f.id}">
        <span class="txt">${esc(f.text)}</span>
        ${f.amount > 0 ? `<span class="si-amount">${money(f.amount)}원</span>` : ''}
        <button class="mini-btn" type="button" data-act="fixed-edit" aria-label="수정">✏️</button>
        <button class="mini-btn danger" type="button" data-act="fixed-del" aria-label="삭제">✕</button>
      </div>`).join('') : `<p class="study-empty">고정 항목이 없어요</p>`;
    return `<div class="fixed-member" data-member="${m.id}">
      <div class="fixed-member-head">${avatarHTML(m)} ${esc(m.name)}의 고정 항목</div>
      ${rows}
      <button class="fixed-add" type="button" data-add="fixed" data-member="${m.id}">+ 고정 항목 추가</button>
    </div>`;
  }).join('');
}

/* ----------------------------- 달력 ----------------------------- */
function renderCalendar() {
  const mid = ui.calChild;
  const ref = ui.calMonth;
  $('#calMonth').textContent = `${ref.getFullYear()}년 ${ref.getMonth() + 1}월`;
  $('#calTabs').innerHTML = CHILDREN.map(c => `
    <button class="stamp-tab ${c.id === mid ? 'is-active' : ''}" type="button" data-calchild="${c.id}" role="tab" aria-selected="${c.id === mid}">
      ${avatarHTML(c)} ${esc(c.name)}
    </button>`).join('');

  const first = new Date(ref.getFullYear(), ref.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const last = new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate();
  const today = dateKey();
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push('<div class="cal-cell empty"></div>');
  for (let d = 1; d <= last; d++) {
    const key = dateKey(new Date(ref.getFullYear(), ref.getMonth(), d));
    const done = isStampDay(key, mid);
    const cls = ['cal-cell', done ? 'done' : '', key === today ? 'today' : ''].join(' ');
    cells.push(`<div class="${cls}" aria-label="${ref.getMonth() + 1}월 ${d}일 ${done ? '도장' : ''}">${d}</div>`);
  }
  $('#calGrid').innerHTML = cells.join('');
}

/* ----------------------------- 모달 ----------------------------- */
let lastFocus = null;
function openModal(id) {
  lastFocus = document.activeElement;
  const el = document.getElementById(id);
  if (!el) return;
  el.hidden = false;
  document.body.style.overflow = 'hidden';
  const focusable = el.querySelector('input, button');
  if (focusable) setTimeout(() => focusable.focus({ preventScroll: true }), 60);
}
function closeModal(el) {
  const node = typeof el === 'string' ? document.getElementById(el) : el;
  if (!node) return;
  node.hidden = true;
  if (!$$('.modal:not([hidden])').length) document.body.style.overflow = '';
  if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (_) {} }
}
function closeAllModals() {
  $$('.modal').forEach(m => { m.hidden = true; });
  document.body.style.overflow = '';
}

/* 화면 안 확인창 — alert/confirm 대신 써요 (피클 미니앱은 confirm 확인창이 없어요) */
let askResolve = null;
function ask(message, okLabel = '바꾸기') {
  return new Promise(resolve => {
    const modal = document.getElementById('modalAsk');
    const text = document.getElementById('askText');
    const yes = document.getElementById('askYes');
    if (!modal || !text || !yes) { resolve(true); return; }
    text.textContent = message;
    yes.textContent = okLabel;
    askResolve = resolve;
    openModal('modalAsk');
  });
}
function askAnswer(ok) {
  const resolve = askResolve;
  askResolve = null;
  closeModal('modalAsk');
  if (resolve) resolve(!!ok);
}

/* 항목 편집기 */
const itemEditor = { kind: 'study', member: null, id: null };

function fillAmountChips(amount) {
  $$('#amountPresets .chip').forEach(c => {
    c.classList.toggle('is-active', Number(c.dataset.amount) === Number(amount));
  });
}

function openItemModal(kind, memberId, id = null) {
  itemEditor.kind = kind;
  itemEditor.member = memberId;
  itemEditor.id = id;
  const m = MEMBER_MAP[memberId];
  let text = '', amount = 100, fixed = kind === 'fixed';

  if (kind === 'fixed') {
    const f = (state.fixed[memberId] || []).find(x => x.id === id);
    if (f) { text = f.text; amount = f.amount; }
    $('#itemTitle').textContent = id ? `✏️ ${m.name} 고정 항목 수정` : `➕ ${m.name} 고정 항목 추가`;
  } else {
    const day = getDay(dateKey());
    const it = (day.study[memberId] || []).find(x => x.id === id);
    if (it) { text = it.text; amount = it.amount; fixed = !!it.fixedId; }
    $('#itemTitle').textContent = id ? `✏️ ${m.name} 공부 수정` : `➕ ${m.name} 공부 추가`;
  }

  $('#itemText').value = text;
  $('#itemAmount').value = amount;
  $('#itemFixed').checked = fixed;
  $('#itemFixed').parentElement.style.display = kind === 'fixed' ? 'none' : 'flex';
  fillAmountChips(amount);
  openModal('modalItem');
  setTimeout(() => $('#itemText').focus({ preventScroll: true }), 80);
}

function saveItemModal() {
  const text = $('#itemText').value.trim();
  const amount = clamp(Number($('#itemAmount').value) || 0, 0, 100000);
  const fixed = $('#itemFixed').checked;
  if (!text) { toast('내용을 적어 주세요'); $('#itemText').focus(); return; }
  const mid = itemEditor.member;
  const day = getDay(dateKey());

  if (itemEditor.kind === 'fixed') {
    const list = state.fixed[mid] || (state.fixed[mid] = []);
    if (itemEditor.id) {
      const f = list.find(x => x.id === itemEditor.id);
      if (f) { f.text = text; f.amount = amount; }
      // 오늘 목록의 미완료 복사본도 갱신
      (day.study[mid] || []).forEach(it => {
        if (it.fixedId === itemEditor.id && !it.done) { it.text = text; it.amount = amount; }
      });
    } else {
      const f = { id: uid(), text, amount };
      list.push(f);
      (day.study[mid] || (day.study[mid] = [])).push({ id: uid(), fixedId: f.id, text, amount, done: false });
    }
  } else {
    const list = day.study[mid] || (day.study[mid] = []);
    if (itemEditor.id) {
      const it = list.find(x => x.id === itemEditor.id);
      if (it) {
        it.text = text;
        if (!it.done) it.amount = amount;
        if (it.fixedId) {
          const f = (state.fixed[mid] || []).find(x => x.id === it.fixedId);
          if (f) { f.text = text; f.amount = amount; }
          if (!fixed) {
            state.fixed[mid] = (state.fixed[mid] || []).filter(x => x.id !== it.fixedId);
            it.fixedId = null;
          }
        } else if (fixed) {
          const f = { id: uid(), text, amount };
          (state.fixed[mid] || (state.fixed[mid] = [])).push(f);
          it.fixedId = f.id;
        }
      }
    } else {
      const entry = { id: uid(), fixedId: null, text, amount, done: false };
      if (fixed) {
        const f = { id: uid(), text, amount };
        (state.fixed[mid] || (state.fixed[mid] = [])).push(f);
        entry.fixedId = f.id;
      }
      list.push(entry);
    }
  }

  save();
  closeModal('modalItem');
  renderStudy(); renderWeekly(); renderStamp();
  renderFixedModal();
  toast('저장했어요');
}

/* 할 일 편집기 */
const todoEditor = { member: null, id: null };
function openTodoModal(memberId, id = null) {
  todoEditor.member = memberId;
  todoEditor.id = id;
  const day = getDay(dateKey());
  const it = id ? (day.todo[memberId] || []).find(x => x.id === id) : null;
  $('#todoModalTitle').textContent = `${id ? '✏️' : '➕'} ${MEMBER_MAP[memberId].name} 할 일 ${id ? '수정' : '추가'}`;
  $('#todoText').value = it ? it.text : '';
  openModal('modalTodo');
  setTimeout(() => $('#todoText').focus({ preventScroll: true }), 80);
}
function saveTodoModal() {
  const text = $('#todoText').value.trim();
  if (!text) { toast('할 일을 적어 주세요'); $('#todoText').focus(); return; }
  const day = getDay(dateKey());
  const list = day.todo[todoEditor.member] || (day.todo[todoEditor.member] = []);
  if (todoEditor.id) {
    const it = list.find(x => x.id === todoEditor.id);
    if (it) it.text = text;
  } else {
    list.push({ id: uid(), text, done: false });
  }
  save();
  closeModal('modalTodo');
  renderTodo(); renderWeekly(); renderStamp(); renderFamily();
}

/* 설정 */
function openSettings() {
  $('#setAllowYuns').value = state.settings.allowance.yuns;
  $('#setAllowNoeul').value = state.settings.allowance.noeul;
  openModal('modalSettings');
}
function saveSettings() {
  state.settings.allowance.yuns = clamp(Number($('#setAllowYuns').value) || 0, 0, 1000000);
  state.settings.allowance.noeul = clamp(Number($('#setAllowNoeul').value) || 0, 0, 1000000);
  save();
  renderWeekly();
  closeModal('modalSettings');
  toast('설정을 저장했어요');
}

/* ----------------------------- 백업 · 웹 ↔ 미니앱 동기화 ----------------------------- */
function currentMode() {
  if (document.body.classList.contains('is-kids')) return 'kids';
  if (document.body.classList.contains('is-board')) return 'board';
  if (document.body.classList.contains('is-travel')) return 'travel';
  return 'record';
}

/** 기록장 · 아이들 보드 · 캘린더 · 여행을 한 파일로 (가족보드_백업.json)` */
function buildBackup() {
  return {
    app: 'family-board',
    kind: BACKUP_KIND,
    version: 3,
    exportedAt: new Date().toISOString(),
    mode: currentMode(),
    record: state,
    board: board,
    kids: kb,
    fun: fun,
  };
}

function exportJSON() {
  const blob = new Blob([JSON.stringify(buildBackup(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = BACKUP_FILE;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast('가족보드_백업.json 파일로 저장했어요');
}

async function importJSON(file) {
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      // 새 형식(가족보드_백업)과 옛날 백업(기록장 단독) 둘 다 불러와요.
      const pack = (parsed && parsed.kind === BACKUP_KIND && parsed.record) ? parsed : { record: parsed };
      const rec = pack.record;
      if (!rec || typeof rec !== 'object' || !rec.days) throw new Error('형식이 달라요');
      if (!(await ask('지금 기록을 백업 파일 내용으로 바꿀까요? 되돌릴 수 없어요.', '바꾸기'))) return;
      const next = normalizeState(rec);
      // 할 일(todos)이 없는 예전 백업이면 지금 목록을 그대로 지켜요.
      if (!next.todos) next.todos = state.todos;
      // 여행 보드가 생기기 전 백업에는 travel이 없어요 — 불러올 때 지금 여행 기록은 지키기
      if (!Array.isArray(rec.travel)) next.travel = state.travel;
      // 아이들 보드 기록도 마찬가지예요 — 예전 백업에는 없으니 지금 기록을 지켜요.
      const nextKids = pack.kids && typeof pack.kids === 'object' ? kbNormalize(pack.kids) : kb;
      state = next;
      kb = nextKids;
      if (pack.board && typeof pack.board === 'object') { board = normalizeBoard(pack.board); saveBoard(); }
      if (pack.fun && typeof pack.fun === 'object') { fun = normalizeFun(pack.fun); saveFun(); updateSoundToggle(); renderDadStatus(); }
      kbSave();
      relinkTravelEvents();
      save();
      renderAll();
      renderBoardAll();
      renderTravel();
      renderKidsAll();
      closeAllModals();
      toast('가족보드_백업.json 을 불러왔어요');
    } catch (err) {
      toast('이 파일은 불러올 수 없어요');
    }
  };
  reader.readAsText(file);
}

async function resetAll() {
  if (!(await ask('모든 기록을 지울까요? 처음부터 시작합니다. 되돌릴 수 없어요.', '처음부터'))) return;
  state = emptyState();
  kb = kbDefault();
  kbUI.month = new Date();
  fun = { dadStatus: 'work', muted: false, recent: [] };
  saveFun();
  kbSave();
  stopJuke();
  save();
  renderAll();
  if (kidsActive()) renderKidsAll();
  closeModal('modalSettings');
  toast('처음 상태로 되돌렸어요');
}

/* ----------------------------- 타이머 ----------------------------- */
const timer = {
  mode: 'down',
  duration: 600,
  remain: 600,
  elapsed: 0,
  running: false,
  endAt: 0,
  acc: 0,
  iv: null,
  ringing: false,
};

function fmt(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
}

function renderTimer() {
  const disp = $('#timerDisplay');
  const hint = $('#timerHint');
  const startBtn = $('#btnTimerStart');
  if (timer.mode === 'down') {
    disp.textContent = fmt(timer.remain);
    if (timer.running) hint.textContent = '집중하는 중… 파이팅!';
    else if (timer.remain === 0) hint.textContent = '시간이 다 됐어요';
    else hint.textContent = `${Math.round(timer.duration / 60)}분 · 시작을 눌러요`;
  } else {
    disp.textContent = fmt(timer.elapsed);
    hint.textContent = timer.running ? '재는 중… 파이팅!' : '재는 시간 · 시작을 눌러요';
  }
  startBtn.textContent = timer.running ? '⏸ 일시정지' : '▶ 시작';
  $('#timer').classList.toggle('is-running', timer.running);
  $$('#modeDown, #modeUp').forEach(b => {
    const on = b.id === (timer.mode === 'down' ? 'modeDown' : 'modeUp');
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', String(on));
  });
  $$('#timerPresets .chip').forEach(c => {
    c.classList.toggle('is-active', timer.mode === 'down' && Number(c.dataset.min) * 60 === timer.duration);
  });
}

function tick() {
  if (!timer.running) return;
  if (timer.mode === 'down') {
    const remain = Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
    timer.remain = remain;
    if (remain <= 0) {
      finishTimer();
      return;
    }
  } else {
    timer.elapsed = timer.acc + Math.floor((Date.now() - timer.endAt) / 1000);
  }
  renderTimer();
}

function startTimer() {
  if (timer.running) { pauseTimer(); return; }
  ensureAudio();
  if (timer.mode === 'down') {
    if (timer.remain <= 0) timer.remain = timer.duration;
    timer.endAt = Date.now() + timer.remain * 1000;
  } else {
    timer.endAt = Date.now();
    timer.acc = timer.elapsed;
  }
  timer.running = true;
  clearInterval(timer.iv);
  timer.iv = setInterval(tick, 250);
  renderTimer();
}

function pauseTimer() {
  if (!timer.running) return;
  tick();
  timer.running = false;
  if (timer.mode === 'up') timer.acc = timer.elapsed;
  clearInterval(timer.iv);
  renderTimer();
}

function resetTimer() {
  timer.running = false;
  clearInterval(timer.iv);
  timer.remain = timer.duration;
  timer.elapsed = 0;
  timer.acc = 0;
  timer.ringing = false;
  renderTimer();
}

function setDuration(min) {
  timer.duration = clamp(Math.round(min), 1, 180) * 60;
  timer.remain = timer.duration;
  timer.mode = 'down';
  timer.running = false;
  clearInterval(timer.iv);
  renderTimer();
}

function finishTimer() {
  timer.running = false;
  timer.remain = 0;
  clearInterval(timer.iv);
  renderTimer();
  timer.ringing = true;
  $('#timer').classList.add('is-alarm');
  playAlarm();
  if (navigator.vibrate) { try { navigator.vibrate([300, 150, 300, 150, 500]); } catch (_) {} }
  openModal('modalAlarm');
  const r = { left: innerWidth / 2 - 20, top: innerHeight / 2 - 60 };
  confetti(r.left, r.top, 24);
}

/* Web Audio 알림음 */
let audioCtx = null;
function ensureAudio() {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  } catch (_) {}
}
function beep(freq, start, dur, gainVal = 0.18, type = 'sine') {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, audioCtx.currentTime + start);
  g.gain.linearRampToValueAtTime(gainVal, audioCtx.currentTime + start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + start + dur);
  osc.connect(g).connect(audioCtx.destination);
  osc.start(audioCtx.currentTime + start);
  osc.stop(audioCtx.currentTime + start + dur + 0.05);
}
function playAlarm() {
  ensureAudio();
  if (!audioCtx) return;
  const notes = [880, 1046.5, 1318.5];
  // 세 번 울리는 산뜻한 알림음
  [0, 1.2, 2.4].forEach((base, round) => {
    notes.forEach((f, i) => beep(f, base + i * 0.16, 0.35, round === 0 ? 0.2 : 0.16, 'sine'));
    beep(659.25, base + 0.55, 0.5, 0.1, 'triangle');
  });
}

/* ----------------------------- 이벤트 연결 ----------------------------- */
function bindEvents() {
  // 보드 전환 탭 · 웹↔미니앱 동기화
  const boardTabs = $('#boardTabs');
  if (boardTabs) {
    boardTabs.addEventListener('click', e => {
      const tab = e.target.closest('[data-nav]');
      if (tab) { setMode(tab.dataset.nav); return; }
      if (e.target.closest('#btnSyncOpen')) openModal('modalSync');
    });
  }
  const openSync = $('#btnOpenSync');
  if (openSync) openSync.addEventListener('click', () => { closeModal('modalSettings'); openModal('modalSync'); });
  const syncExport = $('#btnSyncExport');
  if (syncExport) syncExport.addEventListener('click', exportJSON);
  const syncImport = $('#btnSyncImport');
  const syncFile = $('#syncFile');
  if (syncImport && syncFile) {
    syncImport.addEventListener('click', () => syncFile.click());
    syncFile.addEventListener('change', () => {
      const f = syncFile.files && syncFile.files[0];
      syncFile.value = '';
      if (f) importJSON(f);
    });
  }

  // 화면 안 확인창
  const askYes = $('#askYes');
  if (askYes) askYes.addEventListener('click', () => askAnswer(true));
  const askNo = $('#askNo');
  if (askNo) askNo.addEventListener('click', () => askAnswer(false));

  // 설정/공유
  $('#btnSettings').addEventListener('click', openSettings);
  $('#btnShare').addEventListener('click', async () => {
    const shareData = { title: '우리 가족 기록장', text: '우리집의 포근한 하루를 함께 기록해요 🏡', url: location.href };
    try {
      if (navigator.share && location.protocol.startsWith('http')) {
        await navigator.share(shareData);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(location.href);
        toast('주소를 복사했어요');
      } else {
        toast('브라우저 주소창의 주소를 복사해 주세요');
      }
    } catch (_) { /* 사용자가 취소한 경우 */ }
  });

  // 모달 공통 닫기
  document.addEventListener('click', e => {
    const closer = e.target.closest('[data-close]');
    if (closer) { const m = closer.closest('.modal'); if (m) { if (m.id === 'modalAsk') { askAnswer(false); } else { closeModal(m); } } return; }
    if (e.target.classList && e.target.classList.contains('modal')) {
      if (e.target.id === 'modalAsk') askAnswer(false); else closeModal(e.target);
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      const open = $$('.modal:not([hidden])');
      if (open.length) closeModal(open[open.length - 1]);
    }
  });

  // 주간 용돈
  $('#weeklyList').addEventListener('click', e => {
    const btn = e.target.closest('[data-claim]');
    if (btn) claimAllowance(btn.dataset.claim);
  });

  // 아빠 댄스 · 가족 반응
  $('#familyList').addEventListener('click', e => {
    const row = e.target.closest('.family-row');
    if (!row) return;
    if (row.dataset.member === 'dad') dadDance();
    else if (row.dataset.member) memberCheer(row.dataset.member);
  });
  $('#familyList').addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const row = e.target.closest('.family-row');
    if (!row || row.dataset.member !== 'dad') return;
    e.preventDefault();
    dadDance();
  });

  // 아빠 상태 칩 · 효과음 토글
  $('#dadStatusChips').addEventListener('click', e => {
    const chip = e.target.closest('[data-dad-status]');
    if (chip) setDadStatus(chip.dataset.dadStatus);
  });
  $('#btnSound').addEventListener('click', toggleSound);

  // 주크박스
  $('#btnJukeSearch').addEventListener('click', () => jumpJuke($('#jukeInput').value));
  $('#jukeInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); jumpJuke($('#jukeInput').value); }
  });
  $('#jukePresets').addEventListener('click', e => {
    const chip = e.target.closest('[data-preset]');
    if (!chip) return;
    const preset = JUKE_PRESETS.find(p => p.label === chip.dataset.preset);
    if (preset) playJukePreset(preset);
    else if (chip.dataset.video) playJukeVideo(chip.dataset.video, chip.dataset.preset, { q: chip.dataset.preset });
  });
  $('#jukeRecent').addEventListener('click', e => {
    const chip = e.target.closest('[data-recent]');
    if (!chip) return;
    if (chip.dataset.video) playJukeVideo(chip.dataset.video, chip.dataset.recent, { q: chip.dataset.recent });
    else jumpJuke(chip.dataset.recent);
  });
  $('#btnJukeMusic').addEventListener('click', onMusicLinkClick);
  $('#btnJukePanelMusic').addEventListener('click', onMusicLinkClick);
  $('#jukeInput').addEventListener('input', syncMusicLinks);
  $('#btnJukeStop').addEventListener('click', stopJuke);

  // 도장판 탭
  $('#stampTabs').addEventListener('click', e => {
    const tab = e.target.closest('[data-child]');
    if (!tab) return;
    ui.stampChild = tab.dataset.child;
    renderStamp();
  });
  $('#btnCalendar').addEventListener('click', () => {
    ui.calChild = ui.stampChild;
    ui.calMonth = new Date();
    renderCalendar();
    openModal('modalCalendar');
  });
  $('#calPrev').addEventListener('click', () => {
    ui.calMonth = new Date(ui.calMonth.getFullYear(), ui.calMonth.getMonth() - 1, 1);
    renderCalendar();
  });
  $('#calNext').addEventListener('click', () => {
    ui.calMonth = new Date(ui.calMonth.getFullYear(), ui.calMonth.getMonth() + 1, 1);
    renderCalendar();
  });
  $('#calTabs').addEventListener('click', e => {
    const tab = e.target.closest('[data-calchild]');
    if (!tab) return;
    ui.calChild = tab.dataset.calchild;
    renderCalendar();
  });

  // 미션
  $('#btnMissionDone').addEventListener('click', completeMission);
  $('#btnMissionReroll').addEventListener('click', rerollMission);

  // 공부 플랜
  $('#studyMembers').addEventListener('click', e => {
    const addBtn = e.target.closest('[data-add="study"]');
    if (addBtn) { openItemModal('study', addBtn.dataset.member, null); return; }
    const actBtn = e.target.closest('[data-act]');
    if (!actBtn) return;
    const row = actBtn.closest('[data-member]');
    if (!row) return;
    const mid = row.dataset.member, id = row.dataset.id;
    const act = actBtn.dataset.act;
    if (act === 'study-toggle') toggleStudy(mid, id, actBtn);
    else if (act === 'study-edit') openItemModal('study', mid, id);
    else if (act === 'study-del') deleteStudy(mid, id);
  });
  $('#btnAddStudy').addEventListener('click', () => openItemModal('study', 'yuns', null));
  $('#btnFixedItems').addEventListener('click', () => { renderFixedModal(); openModal('modalFixed'); });
  $('#btnFixedFromSettings').addEventListener('click', () => { closeModal('modalSettings'); renderFixedModal(); openModal('modalFixed'); });

  $('#fixedBody').addEventListener('click', e => {
    const addBtn = e.target.closest('[data-add="fixed"]');
    if (addBtn) { openItemModal('fixed', addBtn.dataset.member, null); return; }
    const actBtn = e.target.closest('[data-act]');
    if (!actBtn) return;
    const row = actBtn.closest('.fixed-item');
    const mid = row.dataset.member, fid = row.dataset.fid;
    if (actBtn.dataset.act === 'fixed-edit') openItemModal('fixed', mid, fid);
    if (actBtn.dataset.act === 'fixed-del') openFixedDelete(mid, fid);
  });

  // 타이머
  $('#modeDown').addEventListener('click', () => { timer.mode = 'down'; resetTimer(); renderTimer(); });
  $('#modeUp').addEventListener('click', () => { timer.mode = 'up'; resetTimer(); renderTimer(); });
  $('#btnTimerStart').addEventListener('click', startTimer);
  $('#btnTimerReset').addEventListener('click', resetTimer);
  $('#timerPresets').addEventListener('click', e => {
    const chip = e.target.closest('[data-min]');
    if (!chip) return;
    setDuration(Number(chip.dataset.min));
  });
  $('#btnCustomMinutes').addEventListener('click', () => {
    const v = Number($('#customMinutes').value);
    if (!v) { toast('분을 입력해 주세요'); $('#customMinutes').focus(); return; }
    setDuration(v);
  });
  $('#customMinutes').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); $('#btnCustomMinutes').click(); }
  });
  $('#btnAlarmOk').addEventListener('click', () => {
    closeModal('modalAlarm');
    $('#timer').classList.remove('is-alarm');
    timer.ringing = false;
    resetTimer();
  });

  // 할 일
  $('#todoMembers').addEventListener('click', e => {
    const addBtn = e.target.closest('[data-add="todo"]');
    if (addBtn) { openTodoModal(addBtn.dataset.member, null); return; }
    const actBtn = e.target.closest('[data-act]');
    if (!actBtn) return;
    const row = actBtn.closest('[data-member]');
    if (!row) return;
    const mid = row.dataset.member, id = row.dataset.id;
    const act = actBtn.dataset.act;
    if (act === 'todo-toggle') toggleTodo(mid, id, actBtn);
    else if (act === 'todo-edit') openTodoModal(mid, id);
    else if (act === 'todo-del') deleteTodo(mid, id);
  });

  // 공부 플랜 — 누구 공부를 볼지 (좁은 화면에서 한 사람씩)
  const studyTabs = $('#studyTabs');
  if (studyTabs) studyTabs.addEventListener('click', e => {
    const btn = e.target.closest('[data-study-tab]');
    if (!btn) return;
    ui.studyMember = btn.dataset.studyTab;
    try { sessionStorage.setItem('fb.study.tab', ui.studyMember); } catch (_) {}
    renderStudy();
  });

  // 엄마·아빠 할 일(To-do)
  const htForm = $('#houseTodoForm');
  if (htForm) htForm.addEventListener('submit', e => { e.preventDefault(); addHouseTodo(); });
  const htFilters = $('#houseTodoFilters');
  if (htFilters) htFilters.addEventListener('click', e => {
    const btn = e.target.closest('[data-ht-filter]');
    if (!btn) return;
    ui.todoFilter = btn.dataset.htFilter;
    ui.todoEditId = null;
    renderHouseTodos();
  });
  const htSearch = $('#houseTodoSearch');
  if (htSearch) htSearch.addEventListener('input', () => {
    ui.todoSearch = htSearch.value;
    renderHouseTodos();
  });
  const htSearchClear = $('#houseTodoSearchClear');
  if (htSearchClear) htSearchClear.addEventListener('click', () => {
    ui.todoSearch = '';
    if (htSearch) { htSearch.value = ''; htSearch.focus({ preventScroll: true }); }
    renderHouseTodos();
  });

  const htAssign = $('#houseTodoAssign');
  if (htAssign) htAssign.addEventListener('click', e => {
    const btn = e.target.closest('[data-ht-assign]');
    if (!btn) return;
    ui.todoAssign = btn.dataset.htAssign;
    renderHouseTodos();
  });
  const htStar = $('#houseTodoStar');
  if (htStar) htStar.addEventListener('click', () => {
    ui.todoImportant = !ui.todoImportant;
    renderHouseTodos();
  });
  const htList = $('#houseTodoList');
  if (htList) {
    htList.addEventListener('click', e => {
      const btn = e.target.closest('[data-ht-act]');
      if (!btn) return;
      const row = btn.closest('.ht-item');
      if (!row) return;
      const id = row.dataset.id;
      const act = btn.dataset.htAct;
      if (act === 'toggle') toggleHouseTodo(id);
      else if (act === 'star') toggleHouseTodoStar(id);
      else if (act === 'edit') startHouseTodoEdit(id);
      else if (act === 'del') deleteHouseTodo(id);
      else if (act === 'save') saveHouseTodoEdit(id);
      else if (act === 'cancel') cancelHouseTodoEdit();
    });
    htList.addEventListener('keydown', e => {
      if (!e.target.matches('[data-ht-edit-input]')) return;
      const row = e.target.closest('.ht-item');
      if (!row) return;
      if (e.key === 'Enter') { e.preventDefault(); saveHouseTodoEdit(row.dataset.id); }
      else if (e.key === 'Escape') { e.preventDefault(); cancelHouseTodoEdit(); }
    });
  }
  const htToggleDone = $('#houseTodoToggleDone');
  if (htToggleDone) htToggleDone.addEventListener('click', () => {
    ui.todoShowDone = !ui.todoShowDone;
    ui.todoEditId = null;
    renderHouseTodos();
  });
  const htClearDone = $('#houseTodoClearDone');
  if (htClearDone) htClearDone.addEventListener('click', clearDoneHouseTodos);

  // 채팅
  $('#chatSenders').addEventListener('click', e => {
    const chip = e.target.closest('[data-sender]');
    if (!chip) return;
    ui.chatSender = chip.dataset.sender;
    renderChat();
  });
  $('#btnChatSend').addEventListener('click', sendChat);
  $('#chatInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); sendChat(); }
  });

  // 설정 모달
  $('#btnSettingsSave').addEventListener('click', saveSettings);
  $('#btnExport').addEventListener('click', exportJSON);
  $('#btnImport').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    if (f) importJSON(f);
    e.target.value = '';
  });
  $('#btnReset').addEventListener('click', resetAll);

  // 항목 모달
  $('#btnItemSave').addEventListener('click', saveItemModal);
  $('#amountPresets').addEventListener('click', e => {
    const chip = e.target.closest('[data-amount]');
    if (!chip) return;
    $('#itemAmount').value = chip.dataset.amount;
    fillAmountChips(Number(chip.dataset.amount));
  });
  $('#itemAmount').addEventListener('input', () => fillAmountChips(Number($('#itemAmount').value)));
  $('#itemText').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); saveItemModal(); }
  });

  // 할 일 모달
  $('#btnTodoSave').addEventListener('click', saveTodoModal);
  $('#todoText').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); saveTodoModal(); }
  });

  // 자정 지나면 새 날로
  setInterval(() => {
    const key = dateKey();
    if (ui.currentDay !== key) {
      const isFirst = !ui.currentDay;
      ui.currentDay = key;
      if (!isFirst) {
        getDay(key);
        syncFixedForDay(key);
        renderAll();
        if (kidsActive()) renderKidsAll();
      }
    }
  }, 30000);
}

async function openFixedDelete(mid, fid) {
  if (!(await ask('이 고정 항목을 지울까요? (오늘 목록에서도 지워져요)', '지우기'))) return;
  state.fixed[mid] = (state.fixed[mid] || []).filter(f => f.id !== fid);
  const day = getDay(dateKey());
  day.study[mid] = (day.study[mid] || []).filter(it => !(it.fixedId === fid && !it.done));
  save();
  renderFixedModal();
  renderStudy(); renderWeekly(); renderStamp();
}

/* ----------------------------- 시작 ----------------------------- */
function init() {
  // 피클 미니앱에는 주소 공유(링크 복사)가 의미 없어서 버튼을 숨겨요.
  if (FB_MINI) { const shareBtn = $('#btnShare'); if (shareBtn) shareBtn.hidden = true; }
  getDay(dateKey());
  syncFixedForDay(dateKey());
  ui.currentDay = dateKey();
  renderAll();
  renderJukePresets();
  renderJukeRecent();
  renderTimer();
  bindEvents();
  initBoard();
  initTravel();
  initKids();
  fetchWeather();

  if ('serviceWorker' in navigator && location.protocol === 'https:' && !FB_MINI) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    // 새 버전 서비스워커가 자리를 잡으면 한 번만 새로 고쳐 최신 화면으로 맞춰요.
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      location.reload();
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (!window.__familyInit) { window.__familyInit = true; init(); }
});
if (document.readyState !== 'loading') {
  if (!window.__familyInit) { window.__familyInit = true; init(); }
}

/* ============================================================
   태블릿 캘린더 보드 — 도트 월드 모드
   오리지널 픽셀 크리터 + 도트 감성. 모든 기록은 이 기기의 localStorage에만 저장됩니다.
   ============================================================ */
const BOARD_KEY = 'family-dashboard.board.v1';
const MODE_KEY = 'family-dashboard.mode.v1';

const BOARD_MEMBERS = [
  { id: 'dad',    name: '성영', color: '#3E7CA6', soft: '#E8F3FB' },
  { id: 'mom',    name: '수나', color: '#C2705C', soft: '#FFF0EA' },
  { id: 'yuns',   name: '윤슬', color: '#C9708E', soft: '#FFEAF1' },
  { id: 'noeul',  name: '노을', color: '#C08B2B', soft: '#FFF3D9' },
  { id: 'family', name: '가족', color: '#4C8C63', soft: '#E7F5E9' },
];
const BOARD_MEMBER_MAP = Object.fromEntries(BOARD_MEMBERS.map(m => [m.id, m]));

function seedBoardEvents() {
  const t = new Date();
  const d = n => dateKey(addDays(t, n));
  return [
    { id: uid(), title: '도서관 책 읽기', member: 'family', start: d(0),  end: null,  kind: 'plan', time: '15:00' },
    { id: uid(), title: '공원 산책',      member: 'noeul',  start: d(1),  end: null,  kind: 'plan', time: '10:30' },
    { id: uid(), title: '마트 장보기',    member: 'mom',    start: d(2),  end: null,  kind: 'plan', time: '' },
    { id: uid(), title: '친구랑 놀기',    member: 'yuns',   start: d(3),  end: null,  kind: 'plan', time: '' },
    { id: uid(), title: '가족 영화 나들이', member: 'family', start: d(5), end: d(6),  kind: 'plan', time: '18:00' },
    { id: uid(), title: '우리집 기념일',  member: 'family', start: d(12), end: null,  kind: 'bday', time: '' },
  ];
}

function emptyBoard() {
  return {
    v: 1,
    events: seedBoardEvents(),
    shopping: [
      { id: uid(), text: '우유', done: false },
      { id: uid(), text: '사과', done: false },
      { id: uid(), text: '달걀', done: false },
    ],
    tasks: [
      { id: uid(), text: '방 청소하기', done: false },
      { id: uid(), text: '책 꽂이 정리', done: false },
    ],
    birthdays: { yuns: '', noeul: '' },
    ages: { yuns: '', noeul: '' },
  };
}

let board = loadBoard();

function normalizeBoard(o) {
  const base = emptyBoard();
  if (!o || typeof o !== 'object') return base;
  const listOk = a => Array.isArray(a);
  return {
    v: 1,
    events: listOk(o.events)
      ? o.events.filter(e => e && e.title && e.start && BOARD_MEMBER_MAP[e.member])
        .map(e => ({ id: e.id || uid(), title: String(e.title).slice(0, 30), member: e.member, start: e.start, end: e.end || null, kind: e.kind === 'bday' ? 'bday' : 'plan', time: e.time || '' }))
      : [],
    shopping: listOk(o.shopping) ? o.shopping.filter(i => i && i.text).map(i => ({ id: i.id || uid(), text: String(i.text).slice(0, 30), done: !!i.done })) : base.shopping,
    tasks: listOk(o.tasks) ? o.tasks.filter(i => i && i.text).map(i => ({ id: i.id || uid(), text: String(i.text).slice(0, 30), done: !!i.done })) : base.tasks,
    birthdays: Object.assign({ yuns: '', noeul: '' }, o.birthdays || {}),
    ages: Object.assign({ yuns: '', noeul: '' }, o.ages || {}),
  };
}

function loadBoard() {
  try {
    const raw = localStorage.getItem(BOARD_KEY);
    if (!raw) return emptyBoard();
    return normalizeBoard(JSON.parse(raw) || {});
  } catch (err) {
    return emptyBoard();
  }
}

let boardSaveTimer = null;
function saveBoard() {
  clearTimeout(boardSaveTimer);
  boardSaveTimer = setTimeout(() => {
    try { localStorage.setItem(BOARD_KEY, JSON.stringify(board)); } catch (err) { /* 공간 부족은 조용히 넘어가요 */ }
  }, 60);
}

/* ---------------- 도트 스프라이트 ---------------- */
function pixSVG(rows, palette, unit = 5) {
  const h = rows.length, w = rows[0].length;
  let rects = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = row[x];
      if (c === '.' || !palette[c]) continue;
      rects += `<rect x="${x * unit}" y="${y * unit}" width="${unit}" height="${unit}" fill="${palette[c]}"/>`;
    }
  });
  return `<svg viewBox="0 0 ${w * unit} ${h * unit}" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true" style="width:100%;height:auto;display:block;image-rendering:pixelated">${rects}</svg>`;
}

const PICKLE_PALETTE = { a: '#6E8A1E', b: '#DCE84A', c: '#F2F78E', d: '#FFB3C0', e: '#3A3226' };
const PICKLE_PIX = [
  '....aaaa....',
  '...abbbba...',
  '..abccbbba..',
  '.abbbbbbbba.',
  '.abbbbbbbba.',
  '.abebbbbeba.',
  '.abbbbbbbba.',
  '.abbbbbbbba.',
  '.abdbbbdbba.',
  '.abbbmbbbba.',
  '..abbbbbba..',
  '..abbbbbba..',
  '...aabbaa...',
];

const RABBIT_PALETTE = { a: '#A65E78', b: '#FFB7C9', c: '#FFD9E3', d: '#FF97B0', e: '#3A3226', m: '#A6455E' };
const RABBIT_PIX = [
  '.aa......aa.',
  'acba....abca',
  'acba....abca',
  'abba....abba',
  '.aabbbbbbaa.',
  'abbbbbbbbbba',
  'abebbbbbebba',
  'abbbbbbbbbba',
  'abdbbbbbdbba',
  'abbbbmmbbbba',
  '.abbbbbbbba.',
  '..aaaaaaaa..',
];

const CHICK_PALETTE = { a: '#B0722E', b: '#FFC98A', c: '#FFE3B8', d: '#FF9E6E', e: '#3A3226', m: '#E07B3A' };
const CHICK_PIX = [
  '.....aa.....',
  '....acba....',
  '...abbbba...',
  '..abbbbbba..',
  '..acbbbbba..',
  '.abebbbbeba.',
  '.abbbbbbbba.',
  '.abbbmmbbba.',
  '.abdbbbdbba.',
  '.abbbbbbbba.',
  '..abbbbbba..',
  '..aa.aa.aa..',
];

/* ---------------- 도트 시계 (5x7 매트릭스) ---------------- */
const PIX_DIGITS = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ':': ['00', '01', '00', '00', '01', '00', '00'],
};

function pixClockSVG(text, unit = 9) {
  const H = 7;
  let rects = '';
  let x = 0;
  Array.from(text).forEach(ch => {
    const glyph = PIX_DIGITS[ch];
    if (!glyph) { x += 2; return; }
    glyph.forEach((row, y) => {
      for (let cx = 0; cx < row.length; cx++) {
        if (row[cx] === '1') {
          rects += `<rect x="${x + cx}" y="${y}" width="1" height="1" fill="#FFFFFF"/>`;
        }
      }
    });
    x += glyph[0].length + 1;
  });
  return `<svg viewBox="-0.5 -0.5 ${x + 1} ${H + 1}" xmlns="http://www.w3.org/2000/svg" style="height:1em;display:block" aria-hidden="true"><g fill="#FFFFFF" shape-rendering="crispEdges">${rects}</g></svg>`;
}

/* ---------------- 보드 상태/렌더 ---------------- */
const bdUI = { week: 0, lastTicker: '', lastMusic: '' };

function boardActive() {
  return document.body.classList.contains('is-board');
}

/** 위쪽 큰 보드 탭의 지금 위치 표시를 맞춰요 */
function updateBoardTabs(mode) {
  document.querySelectorAll('#boardTabs [data-nav]').forEach(b => {
    const on = b.dataset.nav === mode;
    b.classList.toggle('is-active', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
}

function setMode(mode, persist = true) {
  const isBoard = mode === 'board';
  const isTravel = mode === 'travel';
  const isKids = mode === 'kids';
  document.body.classList.toggle('is-board', isBoard);
  document.body.classList.toggle('is-travel', isTravel);
  document.body.classList.toggle('is-kids', isKids);
  const bv = $('#boardView');
  const tv = $('#travelView');
  const kv = $('#kidsView');
  const app = $('.app');
  if (bv) bv.hidden = !isBoard;
  if (tv) tv.hidden = !isTravel;
  if (kv) kv.hidden = !isKids;
  if (app) app.hidden = isBoard || isTravel || isKids;
  updateBoardTabs(isKids ? 'kids' : isBoard ? 'board' : isTravel ? 'travel' : 'record');
  if (persist) {
    try { localStorage.setItem(MODE_KEY, isBoard ? 'board' : isTravel ? 'travel' : isKids ? 'kids' : 'record'); } catch (_) {}
  }
  window.scrollTo(0, 0);
  if (isBoard) renderBoardAll();
  if (isTravel) renderTravel();
  if (isKids) renderKidsAll();
}

function restoreMode() {
  let saved = 'record';
  try { saved = localStorage.getItem(MODE_KEY) || 'record'; } catch (_) {}
  if (saved === 'board') setMode('board', false);
  else if (saved === 'travel') setMode('travel', false);
  else if (saved === 'kids') setMode('kids', false);
}

function fmtHM(hm) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(hm || ''));
  if (!m) return '';
  let h = Number(m[1]);
  const ap = h < 12 ? '오전' : '오후';
  h = h % 12 || 12;
  return `${ap} ${h}:${m[2]}`;
}

function diffDays(a, b) {
  return Math.round((parseKey(b) - parseKey(a)) / 86400000);
}

function eventsOn(key) {
  const mmdd = key.slice(5);
  return board.events
    .filter(ev => {
      if (ev.kind === 'bday') return ev.start.slice(5) === mmdd;
      const end = ev.end || ev.start;
      return ev.start <= key && key <= end;
    })
    .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99') || a.title.localeCompare(b.title, 'ko'));
}

/* --- 배너: 시계 --- */
function renderBoardClock() {
  const now = new Date();
  $('#bdDate').textContent = dateLabel(now);
  $('#bdAmpm').textContent = now.getHours() < 12 ? '오전' : '오후';
  const h = now.getHours() % 12 || 12;
  const digits = $('#bdDigits');
  if (digits) {
    digits.style.fontSize = '56px';
    digits.innerHTML = pixClockSVG(`${h}:${pad2(now.getMinutes())}`);
    digits.setAttribute('aria-label', `현재 시각 ${dateLabel(now)} ${fmtHM(`${pad2(now.getHours())}:${pad2(now.getMinutes())}`)}`);
  }
}

/* --- 배너: 날씨 --- */
function boardSlots(data) {
  if (!data || !data.hourly || !Array.isArray(data.hourly.time)) return null;
  const want = [8, 12, 15, 20];
  const out = [];
  const nowH = new Date().getHours();
  const days = [dateKey(), dateKey(addDays(new Date(), 1))];
  for (const day of days) {
    for (const h of want) {
      if (day === days[0] && h <= nowH) continue; // 지난 시간대는 건너뛰고 뒤에서 채워요
      const idx = data.hourly.time.indexOf(`${day}T${pad2(h)}:00`);
      if (idx >= 0 && data.hourly.temp && data.hourly.temp[idx] != null) {
        const info = data.hourly.code != null && WMO[data.hourly.code[idx]] ? WMO[data.hourly.code[idx]] : ['🌤️', ''];
        out.push({ label: `${h}시`, temp: Math.round(data.hourly.temp[idx]), emoji: info[0] });
      }
      if (out.length >= 4) break;
    }
    if (out.length >= 4) break;
  }
  return out.length ? out : null;
}

function renderBoardWeather(data) {
  const temp = $('#bdWTemp'), desc = $('#bdWDesc'), emoji = $('#bdWEmoji');
  const air = $('#bdWAir'), tip = $('#bdWTip'), slots = $('#bdWSlots');
  if (!temp || !slots) return;
  if (!data) {
    temp.textContent = '--°';
    desc.textContent = FB_MINI ? '미니앱은 날씨를 불러오지 못해요' : '날씨를 불러오지 못했어요';
    emoji.textContent = FB_MINI ? '🏡' : '🌫️';
    air.textContent = '미세먼지 —';
    air.className = 'badge unknown';
    tip.textContent = FB_MINI ? '🌤️ 날씨는 기록장 웹에서 확인해요' : '📶 연결되면 다시 불러올게요';
  } else {
    const info = data.code != null && WMO[data.code] ? WMO[data.code] : ['🌤️', '날씨 정보 없음'];
    emoji.textContent = info[0];
    temp.textContent = (data.temp != null ? Math.round(data.temp) : '--') + '°';
    desc.textContent = info[1] + (data.cached ? ' · 저장된 값' : '');
    const g10 = gradePM(data.pm10, 'pm10');
    air.textContent = `미세먼지 ${g10.label}`;
    air.className = 'badge ' + (g10.cls || '');
  }
  const s = boardSlots(data);
  slots.innerHTML = (s || [
    { label: '8시', temp: null, emoji: '🕰️' },
    { label: '12시', temp: null, emoji: '🕰️' },
    { label: '15시', temp: null, emoji: '🕰️' },
    { label: '20시', temp: null, emoji: '🕰️' },
  ]).map(it => `
    <span class="bd-w-slot">
      <b>${esc(it.label)}</b>
      <span aria-hidden="true">${it.emoji}</span>
      <strong>${it.temp != null ? it.temp + '°' : '-°'}</strong>
    </span>`).join('');
}

/* --- 왼쪽: 3주 캘린더 --- */
function boardWeekStart() {
  return addDays(startOfWeek(new Date()), bdUI.week * 7);
}

function renderBoardCalendar() {
  const start = boardWeekStart();
  const end = addDays(start, 20);
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  $('#bdCalTitleText').textContent = sameMonth
    ? `${start.getFullYear()}년 ${start.getMonth() + 1}월`
    : `${start.getFullYear()}년 ${start.getMonth() + 1}월 - ${end.getFullYear() !== start.getFullYear() ? end.getFullYear() + '년 ' : ''}${end.getMonth() + 1}월`;

  $('#bdLegend').innerHTML = BOARD_MEMBERS.map(m =>
    `<span class="bd-lg-item"><i style="background:${m.color}"></i>${m.name}</span>`).join('');

  const todayK = dateKey();
  let html = '';
  for (let i = 0; i < 21; i++) {
    const d = addDays(start, i);
    const key = dateKey(d);
    const other = d.getMonth() !== start.getMonth();
    const evs = eventsOn(key);
    const shown = evs.slice(0, 3);
    const more = evs.length - shown.length;
    const cls = ['bd-cell', key === todayK ? 'is-today' : '', other ? 'other-month' : '', d.getDay() === 0 ? 'sun' : ''].join(' ');
    html += `
      <button class="${cls}" type="button" data-date="${key}" aria-label="${d.getMonth() + 1}월 ${d.getDate()}일 일정 ${evs.length}개 — 눌러서 추가·수정">
        <span class="bd-daynum">${d.getDate()}</span>
        ${evs.length ? `<span class="bd-dots" aria-hidden="true">${evs.slice(0, 4).map(ev => {
          const mm = BOARD_MEMBER_MAP[ev.member] || BOARD_MEMBER_MAP.family;
          return `<i class="bd-dot" data-ev-id="${ev.id}" style="--c:${mm.color}"></i>`;
        }).join('')}${evs.length > 4 ? `<em class="bd-dot-more">+${evs.length - 4}</em>` : ''}</span>` : ''}
        <span class="bd-evs">${shown.map(ev => {
          const mm = BOARD_MEMBER_MAP[ev.member] || BOARD_MEMBER_MAP.family;
          return `<span class="bd-ev ${ev.kind === 'bday' ? 'is-bday' : ''}" style="--c:${mm.color};--s:${mm.soft}" data-ev-id="${ev.id}">${ev.kind === 'bday' ? '🎂 ' : ''}${esc(ev.title)}</span>`;
        }).join('')}
        ${more > 0 ? `<span class="bd-ev-more">+${more}개 더</span>` : ''}</span>
      </button>`;
  }
  $('#bdCalGrid').innerHTML = html;
}

/* --- 오늘 카드 --- */
function renderBoardToday() {
  const now = new Date();
  const todayK = dateKey();
  $('#bdTodayDate').textContent = `${now.getMonth() + 1}월 ${now.getDate()}일 ${WEEK_LABEL[now.getDay()]}요일`;

  const todays = eventsOn(todayK);
  $('#bdTodayList').innerHTML = todays.length
    ? todays.map(ev => {
        const mm = BOARD_MEMBER_MAP[ev.member] || BOARD_MEMBER_MAP.family;
        return `<div class="bd-today-row" data-event-id="${ev.id}" style="--c:${mm.color}">
          <span class="bd-today-time">${ev.time ? esc(fmtHM(ev.time)) : '하루 종일'}</span>
          <span class="bd-today-title">${ev.kind === 'bday' ? '🎂 ' : ''}${esc(ev.title)}</span>
        </div>`;
      }).join('')
    : `<p class="bd-empty">오늘 일정은 없어요 — 달력의 날짜를 눌러 추가해요</p>`;

  // 다음: 오늘 이후 가장 가까운 일정
  let next = null;
  for (let i = 1; i <= 60 && !next; i++) {
    const k = dateKey(addDays(now, i));
    const evs = eventsOn(k);
    if (evs.length) next = { ev: evs[0], key: k };
  }
  $('#bdNextRow').innerHTML = next
    ? `<span class="bd-next-label">다음</span><span class="bd-next-text">${next.key.slice(5).replace('-', '/')}(${WEEK_LABEL[parseKey(next.key).getDay()]}) ${esc(next.ev.title)}</span>`
    : `<span class="bd-next-label">다음</span><span class="bd-next-text bd-muted">예정된 일정이 없어요</span>`;

  // 내일: 내일 일정 1개 미리보기
  const tmrK = dateKey(addDays(now, 1));
  const tmr = eventsOn(tmrK);
  $('#bdTomorrowRow').innerHTML = tmr.length
    ? `<span class="bd-next-label">내일</span><span class="bd-next-text">${tmr[0].time ? esc(fmtHM(tmr[0].time)) + ' ' : ''}${esc(tmr[0].title)}</span>`
    : `<span class="bd-next-label">내일</span><span class="bd-next-text bd-muted">내일 일정도 비어 있어요</span>`;
}

/* --- 장보기 & 할 일 --- */
function renderBoardList(listEl, countEl, items, emptyText) {
  listEl.innerHTML = items.length
    ? items.map(it => `
      <div class="bd-check ${it.done ? 'is-done' : ''}" data-id="${it.id}">
        <button class="bd-check-box ${it.done ? 'on' : ''}" type="button" data-act="bd-check" aria-pressed="${it.done}" aria-label="${esc(it.text)} ${it.done ? '완료 취소' : '완료'}">${it.done ? '✓' : ''}</button>
        <span class="bd-check-text">${esc(it.text)}</span>
        <button class="mini-btn danger" type="button" data-act="bd-del" aria-label="${esc(it.text)} 삭제">✕</button>
      </div>`).join('')
    : `<p class="bd-empty">${emptyText}</p>`;
  const done = items.filter(i => i.done).length;
  countEl.textContent = items.length ? `${done}/${items.length}` : '';
}

function renderBoardLists() {
  renderBoardList($('#bdShopList'), $('#bdShopCount'), board.shopping, '필요한 것을 추가해요');
  renderBoardList($('#bdTaskList'), $('#bdTaskCount'), board.tasks, '오늘 할 일을 추가해요');
}

function addBoardItem(kind) {
  const input = kind === 'shop' ? $('#bdShopInput') : $('#bdTaskInput');
  const text = input.value.trim();
  if (!text) { input.focus(); return; }
  const list = kind === 'shop' ? board.shopping : board.tasks;
  list.push({ id: uid(), text, done: false });
  input.value = '';
  saveBoard();
  renderBoardLists();
}

function toggleBoardItem(kind, id) {
  const list = kind === 'shop' ? board.shopping : board.tasks;
  const it = list.find(i => i.id === id);
  if (!it) return;
  it.done = !it.done;
  saveBoard();
  renderBoardLists();
}

function deleteBoardItem(kind, id) {
  if (kind === 'shop') board.shopping = board.shopping.filter(i => i.id !== id);
  else board.tasks = board.tasks.filter(i => i.id !== id);
  saveBoard();
  renderBoardLists();
}

/* --- 아이 레벨 · D-day 카드 --- */
function lifetimeDone(mid) {
  let n = 0;
  for (const k in state.days) {
    const d = state.days[k];
    if (!d) continue;
    n += ((d.study && d.study[mid]) || []).filter(i => i.done).length;
    n += ((d.todo && d.todo[mid]) || []).filter(i => i.done).length;
  }
  return n;
}

function kidBdayInfo(mid) {
  const b = board.birthdays[mid];
  if (!b || !/^\d{2}-\d{2}$/.test(b)) return null;
  const y = new Date().getFullYear();
  let target = `${y}-${b}`;
  if (target < dateKey()) target = `${y + 1}-${b}`;
  return { mmdd: b, dday: diffDays(dateKey(), target) };
}

function renderBoardKids() {
  const buddies = { yuns: [RABBIT_PIX, RABBIT_PALETTE], noeul: [CHICK_PIX, CHICK_PALETTE] };
  CHILDREN.forEach(kid => {
    const card = $(`.bd-kid[data-kid="${kid.id}"]`);
    if (!card) return;
    const total = lifetimeDone(kid.id);
    const lv = 1 + Math.floor(total / 10);
    const pct = (total % 10) * 10;
    const bday = kidBdayInfo(kid.id);
    const age = board.ages[kid.id];
    const [pix, pal] = buddies[kid.id] || buddies.yuns;
    card.innerHTML = `
      <span class="bd-kid-buddy" aria-hidden="true">${pixSVG(pix, pal)}</span>
      <div class="bd-kid-body">
        <div class="bd-kid-head">
          <strong>${kid.name} <span class="bd-kid-lv">Lv.${lv}</span></strong>
          <span class="bd-kid-stars">★ ${total}개</span>
        </div>
        <div class="bd-kid-bar" role="img" aria-label="다음 레벨까지 ${10 - (total % 10)}개">
          <div class="bd-kid-fill" style="width:${pct}%"></div>
        </div>
        ${bday
          ? `<span class="bd-kid-dday">🎂 ${bday.mmdd}${age ? ' · ' + esc(age) + '살' : ''} · 생일까지 D-${bday.dday}</span>`
          : `<span class="bd-kid-dday unset">🎂 생일을 알려주세요 — 카드를 눌러 입력</span>`}
      </div>
      <span class="bd-kid-gear" aria-hidden="true">⚙️</span>`;
  });
}

/* --- 다가오는 날 --- */
function renderBoardUpcoming() {
  const todayK = dateKey();
  const out = [];
  board.events.forEach(ev => {
    if (ev.kind !== 'bday') return; // '다가오는 날'은 생일·기념일 전용 — 일반 일정은 오늘/다음/내일 카드에 나와요
    const mmdd = ev.start.slice(5);
    const y = new Date().getFullYear();
    let target = `${y}-${mmdd}`;
    if (target < todayK) target = `${y + 1}-${mmdd}`;
    out.push({ d: diffDays(todayK, target), date: target, title: ev.title, member: ev.member, bday: true });
  });
  CHILDREN.forEach(kid => {
    const b = board.birthdays[kid.id];
    if (b && /^\d{2}-\d{2}$/.test(b)) {
      const y = new Date().getFullYear();
      let target = `${y}-${b}`;
      if (target < todayK) target = `${y + 1}-${b}`;
      out.push({ d: diffDays(todayK, target), date: target, title: `${kid.name} 생일`, member: kid.id, bday: true });
    }
  });
  out.sort((a, b) => a.d - b.d || a.date.localeCompare(b.date));
  $('#bdUpList').innerHTML = out.length
    ? out.slice(0, 6).map(it => {
        const mm = BOARD_MEMBER_MAP[it.member] || BOARD_MEMBER_MAP.family;
        return `<div class="bd-up-row" style="--c:${mm.color};--s:${mm.soft}">
          <span class="bd-up-dday ${it.d === 0 ? 'today' : ''}">${it.d === 0 ? 'D-day' : 'D-' + it.d}</span>
          <span class="bd-up-title">${it.bday ? '🎂 ' : ''}${esc(it.title)}</span>
          <span class="bd-up-date">${it.date.slice(5).replace('-', '/')}</span>
        </div>`;
      }).join('')
    : `<p class="bd-empty">등록된 생일·기념일이 없어요 — 달력에서 🎂 일정을 추가해요</p>`;
}

/* --- 하단 바: 요약 티커 + 미니 음악 --- */
function renderBoardTicker() {
  const el = $('#bdTicker');
  if (!el) return;
  const kidsTxt = CHILDREN.map(m => `${m.name} ${weeklyStats(m.id).pct}%`).join(' · ');
  const day = getDay(dateKey());
  const ms = day.mission ? MISSIONS[day.mission.idx] : null;
  const lastChat = state.chat.length ? state.chat[state.chat.length - 1] : null;
  const sender = lastChat ? (MEMBER_MAP[lastChat.member] || MEMBER_MAP.yuns).name : '';
  const text = [
    `🎯 주간 달성(90% 목표): ${kidsTxt}`,
    ms ? `🎲 미션: ${ms.text}` : '🎲 미션: 아직 안 뽑았어요',
    lastChat ? `💌 한마디: “${sender} · ${String(lastChat.text).slice(0, 22)}”` : '💌 아직 한마디가 없어요',
    `✈️ 여행: 다녀온 ${state.travel.filter(t => t.status === 'been').length}곳 · 가고 싶은 ${state.travel.filter(t => t.status === 'wish').length}곳`,
  ];
  const joined = text.join('|');
  if (joined !== bdUI.lastTicker) {
    bdUI.lastTicker = joined;
    el.innerHTML = text.map(t => `<span>${esc(t)}</span>`).join('');
  }
}

function renderBoardMusic() {
  const el = $('#bdMusicTitle');
  if (!el) return;
  const t = jukeNow ? `▶ ${jukeNow.label}` : '재생 준비';
  if (t !== bdUI.lastMusic) {
    bdUI.lastMusic = t;
    el.textContent = t;
  }
}

function renderBoardAll() {
  if (!boardActive()) return;
  renderBoardClock();
  renderBoardCalendar();
  renderBoardToday();
  renderBoardLists();
  renderBoardKids();
  renderBoardUpcoming();
  renderBoardTicker();
  renderBoardMusic();
}

/* --- 일정 모달 --- */
const bdEventEditor = { id: null };

function openEventModal(id = null, presetDate = null) {
  bdEventEditor.id = id;
  const ev = id ? board.events.find(e => e.id === id) : null;
  $('#bdEventTitle').textContent = id ? '✏️ 일정 수정' : '🗓️ 일정 추가';
  $('#bdEventText').value = ev ? ev.title : '';
  $('#bdEventMember').value = ev ? ev.member : 'family';
  $('#bdEventStart').value = ev ? ev.start : (presetDate || dateKey());
  $('#bdEventEnd').value = ev && ev.end ? ev.end : '';
  $('#bdEventTime').value = ev ? (ev.time || '') : '';
  $('#bdEventKind').value = ev ? ev.kind : 'plan';
  $('#bdEventDelete').hidden = !id;
  openModal('modalEvent');
  setTimeout(() => $('#bdEventText').focus({ preventScroll: true }), 80);
}

function saveEventModal() {
  const title = $('#bdEventText').value.trim();
  let start = $('#bdEventStart').value;
  const end = $('#bdEventEnd').value || null;
  if (!title) { toast('내용을 적어 주세요'); $('#bdEventText').focus(); return; }
  if (!start) { toast('시작 날짜를 골라 주세요'); return; }
  if (end && end < start) { const t = start; start = end; $('#bdEventStart').value = start; $('#bdEventEnd').value = t; }
  const data = {
    title: title.slice(0, 30),
    member: $('#bdEventMember').value,
    start,
    end: end || null,
    kind: $('#bdEventKind').value === 'bday' ? 'bday' : 'plan',
    time: $('#bdEventTime').value || '',
  };
  if (bdEventEditor.id) {
    const ev = board.events.find(e => e.id === bdEventEditor.id);
    if (ev) Object.assign(ev, data);
  } else {
    board.events.push(Object.assign({ id: uid() }, data));
  }
  saveBoard();
  closeModal('modalEvent');
  renderBoardCalendar();
  renderBoardToday();
  renderBoardUpcoming();
  toast('일정을 저장했어요 🗓️');
}

async function deleteEventModal() {
  if (!bdEventEditor.id) return;
  if (!(await ask('이 일정을 지울까요?', '지우기'))) return;
  board.events = board.events.filter(e => e.id !== bdEventEditor.id);
  saveBoard();
  closeModal('modalEvent');
  renderBoardCalendar();
  renderBoardToday();
  renderBoardUpcoming();
  toast('일정을 지웠어요');
}

function exportBoardEvents() {
  const blob = new Blob([JSON.stringify({ app: 'family-dashboard', kind: 'calendar', events: board.events, travel: state.travel }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `가족캘린더-${dateKey()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast('일정 백업을 내려받았어요');
}

async function importBoardEvents(file) {
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      const evs = Array.isArray(parsed) ? parsed : parsed && parsed.events;
      if (!Array.isArray(evs)) throw new Error('형식이 달라요');
      if (!(await ask(`일정 ${evs.length}개를 불러올까요? 지금 일정을 대체해요.`, '불러오기'))) return;
      board.events = evs
        .filter(e => e && e.title && e.start)
        .map(e => ({ id: e.id || uid(), title: String(e.title).slice(0, 30), member: BOARD_MEMBER_MAP[e.member] ? e.member : 'family', start: e.start, end: e.end || null, kind: e.kind === 'bday' ? 'bday' : 'plan', time: e.time || '' }));
      // 백업 파일에 여행 보드가 들어 있으면 함께 불러와요
      if (Array.isArray(parsed.travel)) state.travel = normalizeTravel(parsed.travel);
      relinkTravelEvents();
      save();
      saveBoard();
      renderBoardCalendar();
      renderBoardToday();
      renderBoardUpcoming();
      renderAll();
      toast('일정을 불러왔어요');
    } catch (err) {
      toast('이 파일은 불러올 수 없어요');
    }
  };
  reader.readAsText(file);
}

/* --- 생일 모달 --- */
const bdBdayEditor = { kid: 'yuns' };

function openBirthdayModal(kidId) {
  const kid = CHILDREN.find(c => c.id === kidId);
  if (!kid) return;
  bdBdayEditor.kid = kidId;
  $('#bdBdayWho').textContent = `${kid.name}${iGa(kid.name)} 생일과 나이를 알려주세요 — 카드와 '다가오는 날'에 D-day로 표시돼요`;
  $('#bdBdayDate').value = board.birthdays[kidId] || '';
  $('#bdBdayAge').value = board.ages[kidId] || '';
  openModal('modalBirthday');
  setTimeout(() => $('#bdBdayDate').focus({ preventScroll: true }), 80);
}

function saveBirthdayModal() {
  const v = $('#bdBdayDate').value.trim();
  if (v && !/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v)) {
    toast('월-일 형식으로 적어 주세요 (예: 03-15)');
    $('#bdBdayDate').focus();
    return;
  }
  board.birthdays[bdBdayEditor.kid] = v || '';
  const age = Number($('#bdBdayAge').value);
  board.ages[bdBdayEditor.kid] = age > 0 ? String(Math.min(19, Math.floor(age))) : '';
  saveBoard();
  closeModal('modalBirthday');
  renderBoardKids();
  renderBoardUpcoming();
  toast('생일을 저장했어요 🎂');
}

/* --- 이벤트 연결 --- */
function focusRecordSection(sel, kid) {
  setMode('record');
  if (kid) {
    ui.stampChild = kid;
    ui.calChild = kid;
    renderStamp();
  }
  setTimeout(() => {
    const target = document.querySelector(sel);
    if (!target) return;
    target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    target.classList.add('bd-flash');
    setTimeout(() => target.classList.remove('bd-flash'), 1600);
  }, 80);
}

function bindBoardEvents() {
  $('#btnBoardToggle').addEventListener('click', () => setMode('board'));
  $('#btnBoardBack').addEventListener('click', () => setMode('record'));

  $$('.bd-tab[data-btab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.btab;
      if (t === 'home') setMode('record');
      else if (t === 'yuns') focusRecordSection('.study-block[data-member="yuns"]', 'yuns');
      else if (t === 'noeul') focusRecordSection('.study-block[data-member="noeul"]', 'noeul');
      else if (t === 'stamp') focusRecordSection('.card-stamp', null);
      else if (t === 'music') focusRecordSection('.card-juke', null);
      else if (t === 'travel') setMode('travel');
    });
  });

  $('#bdMusicOpen').addEventListener('click', () => focusRecordSection('.card-juke', null));

  $('#bdCalPrev').addEventListener('click', () => { bdUI.week -= 1; renderBoardCalendar(); });
  $('#bdCalNext').addEventListener('click', () => { bdUI.week += 1; renderBoardCalendar(); });
  $('#bdCalExport').addEventListener('click', exportBoardEvents);
  $('#bdCalImport').addEventListener('click', () => $('#bdCalImportFile').click());
  $('#bdCalImportFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    if (f) importBoardEvents(f);
    e.target.value = '';
  });

  $('#bdCalGrid').addEventListener('click', e => {
    const dot = e.target.closest('.bd-dot');
    if (dot && dot.dataset.evId) { openEventModal(dot.dataset.evId); return; }
    const bar = e.target.closest('.bd-ev');
    if (bar && bar.dataset.evId) { openEventModal(bar.dataset.evId); return; }
    const cell = e.target.closest('.bd-cell');
    if (cell) openEventModal(null, cell.dataset.date);
  });

  $('#bdEventSave').addEventListener('click', saveEventModal);
  $('#bdEventDelete').addEventListener('click', deleteEventModal);
  $('#bdEventText').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); saveEventModal(); }
  });

  $('#bdShopAdd').addEventListener('click', () => addBoardItem('shop'));
  $('#bdTaskAdd').addEventListener('click', () => addBoardItem('task'));
  $('#bdShopInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addBoardItem('shop'); } });
  $('#bdTaskInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addBoardItem('task'); } });
  $('#bdShopList').addEventListener('click', e => boardListClick('shop', e));
  $('#bdTaskList').addEventListener('click', e => boardListClick('task', e));

  $$('.bd-kid').forEach(card => {
    card.addEventListener('click', () => openBirthdayModal(card.dataset.kid));
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openBirthdayModal(card.dataset.kid); }
    });
  });
  $('#bdBdaySave').addEventListener('click', saveBirthdayModal);
}

function boardListClick(kind, e) {
  const row = e.target.closest('.bd-check');
  if (!row) return;
  const act = e.target.closest('[data-act]');
  if (!act) return;
  if (act.dataset.act === 'bd-check') toggleBoardItem(kind, row.dataset.id);
  else if (act.dataset.act === 'bd-del') deleteBoardItem(kind, row.dataset.id);
}

/* --- 시작 --- */
function initBoard() {
  $('#bdPickle').innerHTML = pixSVG(PICKLE_PIX, PICKLE_PALETTE);
  bindBoardEvents();
  restoreMode();
  renderBoardWeather(readWeatherCache());
  renderBoardTicker();
  renderBoardMusic();
  if (boardActive()) renderBoardAll();

  // 시계 1초 틱 — 보드가 열려 있을 때는 하단 티커·음악 표시도 함께 새로 고침
  setInterval(() => {
    if (!boardActive()) return;
    renderBoardClock();
    renderBoardTicker();
    renderBoardMusic();
  }, 1000);
}

/* ============================================================
   우리 가족 여행 보드 — 여행 간 곳 · 여행 갈 곳
   다녀온 곳은 🚩 깃발, 가고 싶은 곳은 ⭐ 별로 지도에 표시해요.
   세계 지도(대륙)와 한국 지도(권역)를 오가며 보고,
   여행마다 기간·일차별 일정·사진을 함께 기록해요.
   모든 기록은 이 기기의 localStorage에만 저장됩니다.
   ============================================================ */
const TV_MAP_KEY = 'family-dashboard.tvmap.v1';
const tvUI = { region: null, map: 'world', openPlans: new Set() };
const tvEditor = { id: null, status: 'wish', photos: [] };
const tvLight = { id: null, idx: 0 };

function travelActive() {
  return document.body.classList.contains('is-travel');
}

function currentMapRegions() {
  return tvUI.map === 'kr' ? KR_REGIONS : WORLD_REGIONS;
}

function isDomesticRegion(rid) {
  const r = TV_REGION_MAP[rid];
  return !!r && r.map === 'kr' && r.id !== 'world';
}

/** 필터(권역 id 또는 'kr' = 국내 전체)에 맞는 여행인지 */
function travelMatches(t, filter) {
  if (!filter) return true;
  if (filter === 'kr') return isDomesticRegion(t.region);
  return t.region === filter;
}

function travelOfRegion(rid) {
  return state.travel.filter(t => travelMatches(t, rid));
}

/** 권역 순서대로 정렬 (지도·목록이 같은 순서로 보이게) */
function travelSorted() {
  const order = TRAVEL_REGIONS.map(r => r.id);
  return state.travel.slice().sort((a, b) => {
    const ra = order.indexOf(a.region), rb = order.indexOf(b.region);
    if (ra !== rb) return ra - rb;
    return String(a.name).localeCompare(String(b.name), 'ko');
  });
}

function travelCounts() {
  return {
    been: state.travel.filter(t => t.status === 'been').length,
    wish: state.travel.filter(t => t.status === 'wish').length,
  };
}

function tvRangeLabel(t) {
  if (!t.start) return '';
  const same = !t.end || t.end === t.start;
  if (same) return `${t.start} · 1일`;
  const days = diffDays(t.start, t.end) + 1;
  return `${t.start} ~ ${t.end} · ${days}일`;
}

/* --- 기록장 안의 여행 카드 --- */
function renderTravelCard() {
  const c = travelCounts();
  const beenEl = $('#tvCardBeen'), wishEl = $('#tvCardWish');
  if (beenEl) beenEl.textContent = c.been;
  if (wishEl) wishEl.textContent = c.wish;
  const box = $('#tvCardPreview');
  if (!box) return;
  const recentBeen = state.travel.filter(t => t.status === 'been').slice(-2).reverse();
  const wish = state.travel.filter(t => t.status === 'wish').slice(0, 2);
  const rows = [...recentBeen, ...wish];
  box.innerHTML = rows.length
    ? rows.map(t => {
        const r = TV_REGION_MAP[t.region] || TV_REGION_MAP.world;
        const extra = [r.name, t.when, (t.photos && t.photos.length) ? `📷${t.photos.length}` : '']
          .filter(Boolean).join(' · ');
        return `<div class="tv-card-row">
          <span aria-hidden="true">${t.status === 'been' ? '🚩' : '⭐'}</span>
          <strong>${esc(t.name)}</strong>
          <em>${esc(extra)}</em>
        </div>`;
      }).join('')
    : `<p class="tv-card-empty">아직 여행 기록이 없어요 — 첫 여행지를 추가해 보세요!</p>`;
}

/** hidden 속성은 SVG 요소에서도 확실히 먹도록 attribute로 직접 다뤄요 */
function setHiddenAttr(el, hide) {
  if (!el) return;
  if (hide) el.setAttribute('hidden', '');
  else el.removeAttribute('hidden');
}

/* --- 지도 핀 --- */
function renderTravelMap() {
  const worldSvg = $('#tvWorldSvg'), krSvg = $('#tvKrSvg'), box = $('#tvMap');
  const isWorld = tvUI.map !== 'kr';
  setHiddenAttr(worldSvg, !isWorld);
  setHiddenAttr(krSvg, isWorld);
  if (box) {
    box.classList.toggle('is-world', isWorld);
    box.classList.toggle('is-kr', !isWorld);
  }
  const wBtn = $('#tvMapWorld'), kBtn = $('#tvMapKr');
  if (wBtn) {
    wBtn.classList.toggle('is-active', isWorld);
    wBtn.setAttribute('aria-pressed', String(isWorld));
  }
  if (kBtn) {
    kBtn.classList.toggle('is-active', !isWorld);
    kBtn.setAttribute('aria-pressed', String(!isWorld));
  }

  const pins = $('#tvPins');
  if (!pins) return;
  pins.innerHTML = currentMapRegions().map(r => {
    const items = travelOfRegion(r.id);
    const been = items.filter(i => i.status === 'been').length;
    const wish = items.filter(i => i.status === 'wish').length;
    const stateCls = been ? 'is-been' : (wish ? 'is-wish' : 'is-none');
    const emoji = been ? '🚩' : (wish ? '⭐' : '');
    const active = tvUI.region === r.id;
    const what = r.id === 'kr' ? '국내 여행' : r.name;
    const aria = `${r.name} · 다녀온 곳 ${been}곳 · 가고 싶은 곳 ${wish}곳 — 눌러서 ${what}만 모아 보기`;
    const side = r.labelSide ? ` lab-${r.labelSide}` : '';
    return `<button class="tv-pin ${stateCls}${active ? ' is-active' : ''}${side}" type="button" data-region="${r.id}" data-map="${r.map}"
        style="left:${r.x}%;top:${r.y}%" aria-label="${esc(aria)}" aria-pressed="${active}">
      <span class="tv-pin-mark">
        <span class="tv-pin-dot" aria-hidden="true">${emoji}</span>
        ${items.length ? `<span class="tv-pin-count" aria-hidden="true">${items.length}</span>` : ''}
      </span>
      <span class="tv-pin-label">${esc(r.short)}</span>
    </button>`;
  }).join('');
}

/* --- 권역 칩 · 필터 안내 --- */
function renderTravelChips() {
  const el = $('#tvRegionChips');
  if (!el) return;
  const chips = currentMapRegions().map(r => {
    const n = travelOfRegion(r.id).length;
    const label = r.id === 'kr' ? '한국 (국내 전체)' : r.name;
    return `<button class="tv-chip ${tvUI.region === r.id ? 'is-active' : ''}" type="button" data-region="${r.id}">${r.emoji} ${esc(label)}${n ? ' ' + n : ''}</button>`;
  }).join('');
  el.innerHTML = `<button class="tv-chip ${tvUI.region ? '' : 'is-active'}" type="button" data-region="all">전체 ${state.travel.length}</button>` + chips;

  const bar = $('#tvFilterBar');
  if (!bar) return;
  if (tvUI.region === 'kr') {
    bar.hidden = false;
    bar.innerHTML = `<span>🔎 <strong>국내 여행</strong>만 보는 중</span>
      <button class="tv-chip" type="button" data-tv-act="filter-kr">한국 지도로 보기</button>
      <button class="tv-chip" type="button" data-tv-act="filter-clear">전체 보기</button>`;
    return;
  }
  const r = TV_REGION_MAP[tvUI.region];
  if (r) {
    bar.hidden = false;
    bar.innerHTML = `<span>🔎 <strong>${esc(r.name)}</strong> 지역만 보는 중</span>
      <button class="tv-chip" type="button" data-tv-act="filter-add">＋ 이 지역에 추가</button>
      <button class="tv-chip" type="button" data-tv-act="filter-clear">전체 보기</button>`;
  } else {
    bar.hidden = true;
    bar.innerHTML = '';
  }
}

/* --- 목록 --- */
function tvPlanHTML(t) {
  const lines = travelPlanLines(t.plan);
  if (!lines.length) return '';
  const open = tvUI.openPlans.has(t.id);
  const shown = open ? lines : lines.slice(0, 3);
  const rest = lines.length - shown.length;
  return `<div class="tv-plan">
      <ul class="tv-plan-list">${shown.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      ${lines.length > 3
        ? `<button class="tv-plan-toggle" type="button" data-act="tv-plan" data-id="${t.id}">${open ? '일정 접기 ▴' : `일정 ${lines.length - 3}개 더 보기 ▾`}</button>`
        : ''}
    </div>`;
}

function tvPhotosHTML(t) {
  const photos = (t.photos || []).filter(Boolean);
  if (!photos.length) return '';
  return `<div class="tv-thumbs">${photos.map((src, i) => `
      <button class="tv-thumb" type="button" data-act="tv-photo" data-id="${t.id}" data-idx="${i}"
        aria-label="${esc(t.name)} 사진 ${i + 1} 크게 보기"><img src="${src}" alt="" loading="lazy"></button>`).join('')}</div>`;
}

function renderTravelList(el, items, emptyText, status) {
  if (!el) return;
  if (!items.length) {
    el.innerHTML = `<p class="tv-empty">${emptyText}</p>`;
    return;
  }
  el.innerHTML = items.map(t => {
    const r = TV_REGION_MAP[t.region] || TV_REGION_MAP.world;
    const range = tvRangeLabel(t);
    return `<div class="tv-item is-${status}" data-id="${t.id}" data-region="${t.region}">
      <div class="tv-item-main">
        <div class="tv-item-top">
          <strong>${esc(t.name)}</strong>
          <span class="tv-item-region">${r.emoji} ${esc(r.name)}</span>
        </div>
        ${t.when ? `<span class="tv-item-when">${status === 'been' ? '' : '목표 · '}${esc(t.when)}</span>` : ''}
        ${range ? `<span class="tv-item-range">📅 ${esc(range)}</span>` : ''}
        ${t.calSync && t.start ? `<span class="tv-item-cal" title="캘린더 보드에 함께 있어요">🗓️ 캘린더</span>` : ''}
        ${t.memo ? `<p class="tv-item-memo">${esc(t.memo)}</p>` : ''}
        ${tvPlanHTML(t)}
        ${tvPhotosHTML(t)}
      </div>
      <div class="tv-item-actions">
        ${status === 'wish' ? `<button class="tv-mini-btn been" type="button" data-act="tv-been" aria-label="${esc(t.name)} 다녀온 곳으로 옮기기">다녀왔어요 🚩</button>` : ''}
        <button class="tv-mini-btn" type="button" data-act="tv-edit" aria-label="${esc(t.name)} 수정">✏️</button>
        <button class="tv-mini-btn danger" type="button" data-act="tv-del" aria-label="${esc(t.name)} 삭제">✕</button>
      </div>
    </div>`;
  }).join('');
}

function renderTravel() {
  const c = travelCounts();
  const setText = (sel, v) => { const el = $(sel); if (el) el.textContent = v; };
  setText('#tvBeenCount', c.been);
  setText('#tvWishCount', c.wish);
  setText('#tvBeenListCount', c.been);
  setText('#tvWishListCount', c.wish);

  renderTravelMap();
  renderTravelChips();

  const filter = tvUI.region;
  const list = travelSorted().filter(t => travelMatches(t, filter));
  const where = filter === 'kr'
    ? '국내에 '
    : (filter && TV_REGION_MAP[filter] ? `${TV_REGION_MAP[filter].name}에 ` : '');
  renderTravelList(
    $('#tvBeenList'),
    list.filter(t => t.status === 'been'),
    `${where}아직 다녀온 곳이 없어요 — ‘다녀왔어요’로 깃발을 꽂아 보세요 🚩`,
    'been'
  );
  renderTravelList(
    $('#tvWishList'),
    list.filter(t => t.status === 'wish'),
    `${where}아직 가고 싶은 곳이 없어요 — 여행지 추가로 별을 꽂아 보세요 ⭐`,
    'wish'
  );

  const note = $('#tvMapNote');
  if (note) {
    if (filter === 'kr') note.textContent = '국내 여행만 모아 보고 있어요 — 한국 지도로 바꾸면 지역 핀이 보여요';
    else if (filter && TV_REGION_MAP[filter]) note.textContent = `${TV_REGION_MAP[filter].name} 기록만 모아 봐요`;
    else note.textContent = tvUI.map === 'kr'
      ? '지역 핀을 누르면 그 지역 기록만 모아 봐요'
      : '대륙 핀을 누르면 그 지역 기록만 모아 봐요';
  }
}

function renderTravelAll() {
  renderTravelCard();
  renderTravel();
}

/* --- 지역 필터 --- */
function setTravelRegion(rid) {
  tvUI.region = (rid && rid !== 'all' && TV_REGION_MAP[rid]) ? rid : (rid === 'kr' ? 'kr' : null);
  renderTravel();
}

/* --- 지도 전환 --- */
function setTravelMap(map) {
  tvUI.map = map === 'kr' ? 'kr' : 'world';
  tvUI.region = null;
  try { localStorage.setItem(TV_MAP_KEY, tvUI.map); } catch (_) {}
  renderTravel();
}

/* --- 여행지 모달 --- */
function syncTravelStatusUI() {
  $$('#modalTravel [data-tv-status]').forEach(b => {
    const on = b.dataset.tvStatus === tvEditor.status;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  const label = $('#tvWhenLabel');
  const input = $('#tvWhen');
  if (label) label.textContent = tvEditor.status === 'been' ? '다녀온 시기' : '가고 싶은 시기';
  if (input) input.placeholder = tvEditor.status === 'been' ? '예) 2026-08, 여름휴가' : '예) 내년 봄방학, 여름휴가';
}

function syncPlanDayButton() {
  const ta = $('#tvPlan');
  const btn = $('#btnTvPlanDay');
  const hint = $('#tvPlanHint');
  if (!ta) return;
  const lines = travelPlanLines(ta.value);
  let next = 1;
  lines.forEach(l => {
    const m = /^(\d{1,2})\s*일차/.exec(l);
    if (m) next = Math.max(next, Number(m[1]) + 1);
  });
  if (btn) btn.textContent = `＋ ${next}일차 추가`;
  if (hint) hint.textContent = lines.length ? `일정 ${lines.length}개 적었어요` : '줄마다 일정 하나씩 적어요';
  return next;
}

function addPlanDay() {
  const ta = $('#tvPlan');
  if (!ta) return;
  if (ta.value.length > 380) { toast('일정은 400자까지 적을 수 있어요'); return; }
  const next = syncPlanDayButton() || 1;
  const base = ta.value.replace(/\s+$/, '');
  ta.value = (base ? base + '\n' : '') + `${next}일차 `;
  syncPlanDayButton();
  ta.focus({ preventScroll: true });
  ta.scrollTop = ta.scrollHeight;
}

function renderTvPhotoEdit() {
  const box = $('#tvPhotoEdit');
  if (box) {
    box.innerHTML = tvEditor.photos.map((src, i) => `
      <div class="tv-photo-item">
        <img src="${src}" alt="넣은 사진 ${i + 1}">
        <button class="tv-photo-del" type="button" data-del="${i}" aria-label="사진 ${i + 1} 빼기">✕</button>
      </div>`).join('');
  }
  const full = tvEditor.photos.length >= TV_PHOTO_MAX;
  const pick = $('#btnTvPhotoPick');
  if (pick) {
    pick.disabled = full;
    pick.textContent = full ? `📷 사진 ${TV_PHOTO_MAX}장을 모두 담았어요` : '📷 사진 넣기 (자동으로 줄여서 저장)';
  }
  const input = $('#tvPhotoInput');
  if (input) input.disabled = full;
}

/** 사진을 긴 변 640px · JPEG 0.72로 줄여 Data URL로 만들어요 (localStorage 절약) */
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('image'));
      img.onload = () => {
        try {
          const srcW = img.naturalWidth || img.width || 1;
          const srcH = img.naturalHeight || img.height || 1;
          const scale = Math.min(1, TV_PHOTO_SIDE / Math.max(srcW, srcH));
          const w = Math.max(1, Math.round(srcW * scale));
          const h = Math.max(1, Math.round(srcH * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', TV_PHOTO_QUALITY));
        } catch (err) {
          reject(err);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

async function addTravelPhotos(files) {
  const list = Array.from(files || []);
  if (!list.length) return;
  const room = TV_PHOTO_MAX - tvEditor.photos.length;
  if (room <= 0) { toast(`사진은 ${TV_PHOTO_MAX}장까지 넣을 수 있어요`); return; }
  if (list.length > room) toast(`사진은 ${TV_PHOTO_MAX}장까지예요 — ${room}장만 담았어요`);
  const pick = list.slice(0, room);
  let failed = 0;
  for (const f of pick) {
    if (!f || !/^image\//.test(f.type || '')) { failed++; continue; }
    try {
      const url = safePhoto(await compressImage(f));
      if (url) tvEditor.photos.push(url);
      else failed++;
    } catch (_) {
      failed++;
    }
  }
  renderTvPhotoEdit();
  if (failed) toast('사진을 읽지 못한 게 있어요');
  else toast(`사진 ${tvEditor.photos.length}장을 담았어요 📷`);
}

function openTravelModal(item = null, presetRegion = null) {
  tvEditor.id = item ? item.id : null;
  tvEditor.status = item ? item.status : 'wish';
  tvEditor.photos = item ? (item.photos || []).filter(Boolean).slice(0, TV_PHOTO_MAX) : [];
  const title = $('#tvModalTitle');
  if (title) title.textContent = item ? '✏️ 여행지 수정' : '＋ 여행지 추가';
  $('#tvName').value = item ? item.name : '';
  const fallback = (tvUI.region && TV_REGION_MAP[tvUI.region] && tvUI.region !== 'kr') ? tvUI.region
    : (tvUI.map === 'kr' ? 'gyeongbuk' : 'eastasia');
  $('#tvRegion').value = item ? item.region : (presetRegion && TV_REGION_MAP[presetRegion] ? presetRegion : fallback);
  $('#tvWhen').value = item ? item.when : '';
  $('#tvStart').value = item ? (item.start || '') : '';
  $('#tvEnd').value = item ? (item.end || '') : '';
  $('#tvPlan').value = item ? (item.plan || '') : '';
  $('#tvCalSync').checked = item ? !!item.calSync : false;
  $('#tvMemo').value = item ? item.memo : '';
  $('#tvDelete').hidden = !item;
  syncTravelStatusUI();
  syncPlanDayButton();
  renderTvPhotoEdit();
  openModal('modalTravel');
  setTimeout(() => { const n = $('#tvName'); if (n) n.focus({ preventScroll: true }); }, 80);
}

/* --- 캘린더 보드 연동 --- */
function removeTravelEvent(item) {
  if (!item || !item.eventId) return;
  board.events = board.events.filter(e => e.id !== item.eventId);
  item.eventId = '';
}

function syncTravelEvent(item) {  if (!item) return;
  const want = !!item.calSync && !!item.start;
  const ev = item.eventId ? board.events.find(e => e.id === item.eventId) : null;
  if (!want) {
    if (ev) removeTravelEvent(item);
    return;
  }
  const data = {
    title: `✈️ ${item.name} 여행`.slice(0, 30),
    member: 'family',
    start: item.start,
    end: item.end || null,
    kind: 'plan',
    time: '',
  };
  if (ev) {
    Object.assign(ev, data);
  } else {
    const fresh = Object.assign({ id: uid() }, data);
    board.events.push(fresh);
    item.eventId = fresh.id;
  }
}

/** 백업을 불러온 뒤 여행 기록과 캘린더 일정을 제목·날짜로 다시 이어 줘요 */
function relinkTravelEvents() {
  if (!state || !Array.isArray(state.travel) || !board) return;
  state.travel.forEach(t => {
    if (!t.calSync || !t.start) { t.eventId = ''; return; }
    const title = `✈️ ${t.name} 여행`.slice(0, 30);
    const hit = (t.eventId ? board.events.find(e => e.id === t.eventId) : null)
      || board.events.find(e => e.title === title && e.start === t.start)
      || board.events.find(e => e.title === title);
    t.eventId = hit ? hit.id : '';
  });
}

function saveTravelModal() {
  const nameInput = $('#tvName');
  const name = nameInput.value.trim();
  if (!name) { toast('여행지 이름을 적어 주세요'); nameInput.focus(); return; }
  const region = TV_REGION_MAP[$('#tvRegion').value] ? $('#tvRegion').value : 'world';
  let start = $('#tvStart').value || '';
  let end = $('#tvEnd').value || '';
  if (start && !TV_DATE_RE.test(start)) start = '';
  if (end && !TV_DATE_RE.test(end)) end = '';
  if (end && !start) { start = end; end = ''; }
  if (start && end && end < start) { const tmp = start; start = end; end = tmp; }
  const plan = $('#tvPlan').value.replace(/\r/g, '').slice(0, 400).replace(/\s+$/, '');
  let calSync = $('#tvCalSync').checked;
  if (calSync && !start) {
    calSync = false;
    toast('시작일을 골라야 캘린더에 넣을 수 있어요');
  }
  const data = {
    name: name.slice(0, 20),
    region,
    status: tvEditor.status === 'been' ? 'been' : 'wish',
    when: $('#tvWhen').value.trim().slice(0, 20),
    memo: $('#tvMemo').value.trim().slice(0, 40),
    start,
    end: start ? end : '',
    plan,
    photos: tvEditor.photos.filter(Boolean).slice(0, TV_PHOTO_MAX),
    calSync,
  };
  const editing = !!tvEditor.id;
  let item = null;
  if (editing) {
    item = state.travel.find(t => t.id === tvEditor.id);
    if (item) {
      if (!data.calSync && item.eventId) removeTravelEvent(item);
      Object.assign(item, data);
    }
  } else {
    item = Object.assign({ id: uid(), eventId: '' }, data);
    state.travel.push(item);
  }
  if (item) syncTravelEvent(item);
  save();
  saveBoard();
  closeModal('modalTravel');
  renderTravelAll();
  renderBoardTicker();
  if (boardActive()) { renderBoardCalendar(); renderBoardToday(); renderBoardUpcoming(); }
  const bits = [];
  if (data.start) bits.push('🗓️');
  if (data.photos.length) bits.push('📷' + data.photos.length);
  toast(editing
    ? `여행지를 고쳤어요 ${bits.join(' ')}`.trim()
    : (data.status === 'been' ? '깃발을 꽂았어요 🚩' : '별을 꽂았어요 ⭐'));
}

async function deleteTravelItem(id) {
  const it = state.travel.find(t => t.id === id);
  if (!it) return;
  if (!(await ask(`‘${it.name}’ 여행 기록을 지울까요?`, '지우기'))) return;
  removeTravelEvent(it);
  state.travel = state.travel.filter(t => t.id !== id);
  save();
  saveBoard();
  renderTravelAll();
  renderBoardTicker();
  if (boardActive()) { renderBoardCalendar(); renderBoardToday(); renderBoardUpcoming(); }
  toast('여행 기록을 지웠어요');
}

async function deleteTravelModal() {
  if (!tvEditor.id) return;
  const it = state.travel.find(t => t.id === tvEditor.id);
  if (!it) return;
  if (!(await ask(`‘${it.name}’ 여행 기록을 지울까요?`, '지우기'))) return;
  removeTravelEvent(it);
  state.travel = state.travel.filter(t => t.id !== tvEditor.id);
  save();
  saveBoard();
  closeModal('modalTravel');
  renderTravelAll();
  renderBoardTicker();
  if (boardActive()) { renderBoardCalendar(); renderBoardToday(); renderBoardUpcoming(); }
  toast('여행 기록을 지웠어요');
}

/** ⭐ 가고 싶은 곳 → 🚩 다녀온 곳으로 한 번에 */
function markTravelBeen(id, btn) {
  const it = state.travel.find(t => t.id === id);
  if (!it) return;
  it.status = 'been';
  save();
  if (btn) {
    const r = btn.getBoundingClientRect();
    confetti(r.left + r.width / 2 - 8, r.top - 6, 18);
  }
  renderTravelAll();
  renderBoardTicker();
  toast(`${it.name} 다녀왔어요! 깃발을 꽂았어요 🚩`);
}

/* --- 사진 크게 보기 --- */
function renderPhotoLightbox() {
  const item = state.travel.find(t => t.id === tvLight.id);
  const photos = (item && item.photos) || [];
  if (!item || !photos.length) { closeModal('modalPhoto'); return; }
  tvLight.idx = clamp(tvLight.idx, 0, photos.length - 1);
  const img = $('#tvLightImg');
  if (img) {
    img.src = photos[tvLight.idx];
    img.alt = `${item.name} 여행 사진 ${tvLight.idx + 1}`;
  }
  const cap = $('#tvLightCap');
  if (cap) cap.textContent = `${item.name} · ${tvLight.idx + 1} / ${photos.length}`;
  const title = $('#tvPhotoTitle');
  if (title) title.textContent = `📷 ${item.name}`;
  const prev = $('#btnTvPhotoPrev'), next = $('#btnTvPhotoNext');
  if (prev) prev.disabled = photos.length < 2;
  if (next) next.disabled = photos.length < 2;
}

function openPhotoLightbox(id, idx = 0) {
  const item = state.travel.find(t => t.id === id);
  const photos = (item && item.photos) || [];
  if (!photos.length) return;
  tvLight.id = id;
  tvLight.idx = clamp(Number(idx) || 0, 0, photos.length - 1);
  renderPhotoLightbox();
  openModal('modalPhoto');
}

function lightboxStep(step) {
  const item = state.travel.find(t => t.id === tvLight.id);
  const n = item && item.photos ? item.photos.length : 0;
  if (n < 2) return;
  tvLight.idx = (tvLight.idx + step + n) % n;
  renderPhotoLightbox();
}

async function deleteLightboxPhoto() {
  const item = state.travel.find(t => t.id === tvLight.id);
  if (!item || !item.photos || !item.photos.length) return;
  if (!(await ask('이 사진을 지울까요?', '지우기'))) return;
  item.photos.splice(tvLight.idx, 1);
  save();
  renderTravelAll();
  if (!item.photos.length) {
    closeModal('modalPhoto');
    toast('사진을 지웠어요');
    return;
  }
  tvLight.idx = Math.min(tvLight.idx, item.photos.length - 1);
  renderPhotoLightbox();
  toast('사진을 지웠어요');
}

/* --- 이벤트 연결 --- */
function travelListClick(e) {
  const row = e.target.closest('.tv-item');
  if (!row) return;
  const act = e.target.closest('[data-act]');
  if (!act) return;
  const id = row.dataset.id;
  if (act.dataset.act === 'tv-been') markTravelBeen(id, act);
  else if (act.dataset.act === 'tv-del') deleteTravelItem(id);
  else if (act.dataset.act === 'tv-photo') openPhotoLightbox(id, act.dataset.idx);
  else if (act.dataset.act === 'tv-plan') {
    if (tvUI.openPlans.has(id)) tvUI.openPlans.delete(id);
    else tvUI.openPlans.add(id);
    renderTravel();
  } else if (act.dataset.act === 'tv-edit') {
    const it = state.travel.find(t => t.id === id);
    if (it) openTravelModal(it);
  }
}

function bindTravelEvents() {
  const sel = $('#tvRegion');
  if (sel) {
    sel.innerHTML = `<optgroup label="국내">${KR_REGIONS.map(r => `<option value="${r.id}">${r.emoji} ${esc(r.name)}</option>`).join('')}</optgroup>`
      + `<optgroup label="🌏 해외">${WORLD_REGIONS.filter(r => r.id !== 'kr').map(r => `<option value="${r.id}">${r.emoji} ${esc(r.name)}</option>`).join('')}</optgroup>`;
  }

  const fromCard = $('#btnTravelFromCard');
  if (fromCard) fromCard.addEventListener('click', () => setMode('travel'));
  const back = $('#btnTravelBack');
  if (back) back.addEventListener('click', () => setMode('record'));
  const toBoard = $('#btnTravelToBoard');
  if (toBoard) toBoard.addEventListener('click', () => setMode('board'));
  const addBtn = $('#btnTravelAdd');
  if (addBtn) addBtn.addEventListener('click', () => openTravelModal(null));

  const wBtn = $('#tvMapWorld');
  if (wBtn) wBtn.addEventListener('click', () => setTravelMap('world'));
  const kBtn = $('#tvMapKr');
  if (kBtn) kBtn.addEventListener('click', () => setTravelMap('kr'));

  const pins = $('#tvPins');
  if (pins) pins.addEventListener('click', e => {
    const pin = e.target.closest('.tv-pin');
    if (!pin) return;
    setTravelRegion(tvUI.region === pin.dataset.region ? null : pin.dataset.region);
  });

  const chips = $('#tvRegionChips');
  if (chips) chips.addEventListener('click', e => {
    const chip = e.target.closest('[data-region]');
    if (!chip) return;
    setTravelRegion(chip.dataset.region);
  });

  const bar = $('#tvFilterBar');
  if (bar) bar.addEventListener('click', e => {
    const btn = e.target.closest('[data-tv-act]');
    if (!btn) return;
    if (btn.dataset.tvAct === 'filter-clear') setTravelRegion(null);
    else if (btn.dataset.tvAct === 'filter-kr') setTravelMap('kr');
    else if (btn.dataset.tvAct === 'filter-add') openTravelModal(null, tvUI.region);
  });

  ['#tvBeenList', '#tvWishList'].forEach(s => {
    const el = $(s);
    if (el) el.addEventListener('click', travelListClick);
  });

  $$('#modalTravel [data-tv-status]').forEach(btn => {
    btn.addEventListener('click', () => {
      tvEditor.status = btn.dataset.tvStatus === 'been' ? 'been' : 'wish';
      syncTravelStatusUI();
    });
  });

  const saveBtn = $('#tvSave');
  if (saveBtn) saveBtn.addEventListener('click', saveTravelModal);
  const delBtn = $('#tvDelete');
  if (delBtn) delBtn.addEventListener('click', deleteTravelModal);
  const nameInput = $('#tvName');
  if (nameInput) nameInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); saveTravelModal(); }
  });
  const memoInput = $('#tvMemo');
  if (memoInput) memoInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); saveTravelModal(); }
  });

  const planInput = $('#tvPlan');
  if (planInput) planInput.addEventListener('input', syncPlanDayButton);
  const planDayBtn = $('#btnTvPlanDay');
  if (planDayBtn) planDayBtn.addEventListener('click', addPlanDay);

  const pickBtn = $('#btnTvPhotoPick');
  const photoInput = $('#tvPhotoInput');
  if (pickBtn && photoInput) pickBtn.addEventListener('click', () => photoInput.click());
  if (photoInput) photoInput.addEventListener('change', e => {
    const files = e.target.files;
    addTravelPhotos(files).then(() => { e.target.value = ''; });
  });

  const editBox = $('#tvPhotoEdit');
  if (editBox) {
    editBox.addEventListener('click', e => {
      const btn = e.target.closest('[data-del]');
      if (!btn) return;
      const i = Number(btn.dataset.del);
      if (!Number.isInteger(i)) return;
      tvEditor.photos.splice(i, 1);
      renderTvPhotoEdit();
    });
  }

  const lightPrev = $('#btnTvPhotoPrev');
  if (lightPrev) lightPrev.addEventListener('click', () => lightboxStep(-1));
  const lightNext = $('#btnTvPhotoNext');
  if (lightNext) lightNext.addEventListener('click', () => lightboxStep(1));
  const lightDel = $('#btnTvPhotoDel');
  if (lightDel) lightDel.addEventListener('click', deleteLightboxPhoto);
}

function initTravel() {
  try {
    const savedMap = localStorage.getItem(TV_MAP_KEY);
    if (savedMap === 'kr' || savedMap === 'world') tvUI.map = savedMap;
  } catch (_) {}
  bindTravelEvents();
  renderTravelAll();
}

/* ============================================================
   🧒 아이들 보드 — 아이들 전용 도트 월드
   큰 그림 루틴 · 홈스쿨 숙제 · 별 포인트 · 용돈 기입장 ·
   다가오는 일정 · 누가 먼저? · 아빠 상태 · 가족 우체통
   모든 기록은 이 기기의 localStorage에만 저장됩니다.
   ============================================================ */
const KIDS_KEY = 'family-dashboard.kids.v1';

const KB_KIDS = [
  { id: 'yuns',  name: '윤슬', nick: '반짝이', petName: '몽글이', pet: 'bunny', icon: '🐰', color: '#C9708E', soft: '#FFEAF1' },
  { id: 'noeul', name: '노을', nick: '포근이', petName: '삐약이', pet: 'chick', icon: '🐣', color: '#C08B2B', soft: '#FFF3D9' },
];
const KB_KID_MAP = Object.fromEntries(KB_KIDS.map(k => [k.id, k]));

const KB_WHO = [
  { id: 'yuns',  name: '윤슬', emoji: '🐰' },
  { id: 'noeul', name: '노을', emoji: '🐣' },
  { id: 'mom',   name: '엄마', emoji: '🐻' },
  { id: 'dad',   name: '아빠', emoji: '🐱' },
];
const KB_WHO_MAP = Object.fromEntries(KB_WHO.map(w => [w.id, w]));
const KB_MAIL_TO = [{ id: 'all', name: '가족 모두', emoji: '🏡' }].concat(KB_WHO);

/* 루틴 아이콘 — 직접 그린 도트풍 SVG 일러스트 (이모지 없이 앱 안에서 그려요) */
const KB_ICON_KEYS = ['bed', 'brush', 'rice', 'bag', 'shower', 'teddy', 'book', 'cup', 'shirt', 'star'];
const KB_ICON_ART = {
  bed: `
    <path d="M7 34V22a4 4 0 0 1 4-4h26a4 4 0 0 1 4 4v12z" fill="#FFE3C8" stroke="#6B5A46" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M7 34h34" stroke="#6B5A46" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="10" y="23" width="12" height="7" rx="3" fill="#FFFFFF" stroke="#6B5A46" stroke-width="2.2"/>
    <path d="M25 30h13" stroke="#E7A96B" stroke-width="3" stroke-linecap="round"/>
    <path d="M7 34v4M41 34v4" stroke="#6B5A46" stroke-width="2.4" stroke-linecap="round"/>`,
  brush: `
    <g transform="rotate(18 24 24)">
      <rect x="19" y="9" width="10" height="28" rx="5" fill="#FFB7CC" stroke="#6B5A46" stroke-width="2.4"/>
      <rect x="19" y="9" width="10" height="9" rx="4" fill="#FFFFFF" stroke="#6B5A46" stroke-width="2.2"/>
      <path d="M21 7v3M24 7v3M27 7v3" stroke="#6B5A46" stroke-width="2" stroke-linecap="round"/>
      <path d="M24 22v10" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity=".8"/>
    </g>`,
  rice: `
    <path d="M7 27h34a17 17 0 0 1-17 15 17 17 0 0 1-17-15z" fill="#EAF6FF" stroke="#6B5A46" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M11 27a13 13 0 0 1 26 0z" fill="#FFFFFF" stroke="#6B5A46" stroke-width="2.2"/>
    <path d="M18 15c0-3 3-3 3-6M27 15c0-3 3-3 3-6" stroke="#BBD9EA" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  bag: `
    <rect x="10" y="17" width="28" height="24" rx="8" fill="#FFC9A8" stroke="#6B5A46" stroke-width="2.4"/>
    <path d="M18 17v-3a6 6 0 0 1 12 0v3" fill="none" stroke="#6B5A46" stroke-width="2.6" stroke-linecap="round"/>
    <rect x="16" y="26" width="16" height="10" rx="3.5" fill="#FFF6EC" stroke="#6B5A46" stroke-width="2.2"/>
    <path d="M24 27v9" stroke="#6B5A46" stroke-width="2" stroke-linecap="round"/>`,
  shower: `
    <path d="M11 21h20l-4.5 9h-11z" fill="#CFE7F7" stroke="#6B5A46" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M21 21v-8a5 5 0 0 1 5-5" fill="none" stroke="#6B5A46" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M15 34v3M21 36v3M27 34v3M18 41v2M24 41v2" stroke="#5FB3E0" stroke-width="2.8" stroke-linecap="round"/>`,
  teddy: `
    <circle cx="14" cy="15" r="5" fill="#FFD9A8" stroke="#6B5A46" stroke-width="2.2"/>
    <circle cx="34" cy="15" r="5" fill="#FFD9A8" stroke="#6B5A46" stroke-width="2.2"/>
    <circle cx="24" cy="27" r="13" fill="#FFD9A8" stroke="#6B5A46" stroke-width="2.4"/>
    <ellipse cx="24" cy="31" rx="6" ry="4.5" fill="#FFF3E0" stroke="#6B5A46" stroke-width="2"/>
    <circle cx="19" cy="24" r="1.8" fill="#6B5A46"/>
    <circle cx="29" cy="24" r="1.8" fill="#6B5A46"/>`,
  book: `
    <path d="M8 13h11a6 6 0 0 1 5 3v20a6 6 0 0 0-5-3H8z" fill="#EAF6FF" stroke="#6B5A46" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M40 13H29a6 6 0 0 0-5 3v20a6 6 0 0 1 5-3h11z" fill="#F8FCFF" stroke="#6B5A46" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M13 20h6M13 26h6M29 20h6M29 26h6" stroke="#BBD9EA" stroke-width="2" stroke-linecap="round"/>`,
  cup: `
    <path d="M14 16h18l-2 20a4 4 0 0 1-4 3.4h-6A4 4 0 0 1 16 36z" fill="#E6F4FF" stroke="#6B5A46" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M16 25h15" stroke="#7FC7E8" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M32 20h4a3 3 0 0 1 0 7h-3" fill="none" stroke="#6B5A46" stroke-width="2.2" stroke-linecap="round"/>`,
  shirt: `
    <path d="M18 11 9 16l3.5 8 4.5-2v14h14V22l4.5 2L39 16l-9-5-3 3h-6z" fill="#FFE1EC" stroke="#6B5A46" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M24 15v21" stroke="#F3B9CC" stroke-width="2" stroke-linecap="round"/>`,
  star: `
    <path d="M24 9l4.6 9.6 10.4 1.5-7.5 7.4 1.8 10.4L24 33.8l-9.3 5.1 1.8-10.4L9 21.1l10.4-1.5z" fill="#FFE9A8" stroke="#6B5A46" stroke-width="2.4" stroke-linejoin="round"/>`,
};
const KB_EMOJI_TO_KEY = {
  '🛏️': 'bed', '🛏': 'bed', '🪥': 'brush', '🍚': 'rice', '🎒': 'bag', '🚿': 'shower',
  '🧸': 'teddy', '📚': 'book', '🥛': 'cup', '👕': 'shirt', '⭐': 'star', '🌟': 'star',
};
const KB_ICONS = KB_ICON_KEYS;
function kbIconKey(v) {
  const raw = String(v == null ? '' : v);
  if (KB_ICON_ART[raw]) return raw;
  return KB_EMOJI_TO_KEY[raw] || 'star';
}
function kbIconSVG(key, cls = 'kb-ico') {
  return `<svg class="${cls}" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${KB_ICON_ART[kbIconKey(key)] || KB_ICON_ART.star}</svg>`;
}

const KB_DEFAULT_ROUTINES = {
  morning: [
    { icon: '🛏️', text: '이불 정리' },
    { icon: '🪥', text: '세수·양치' },
    { icon: '🍚', text: '아침 밥' },
    { icon: '🎒', text: '준비물 챙기기' },
  ],
  evening: [
    { icon: '🍚', text: '밥 먹기' },
    { icon: '🪥', text: '양치하기' },
    { icon: '🚿', text: '샤워' },
    { icon: '🧸', text: '장난감 정리' },
  ],
};
const KB_DEFAULT_HOMEWORK = {
  yuns: ['수학 10~12쪽', '한글 쓰기 2장'],
  noeul: ['색칠 공부 1장'],
};
const KB_DEFAULT_GOAL = {
  yuns: '책 3권 읽기',
  noeul: '한글 5개 익히기',
};
const KB_PET_LINES = [
  '오늘도 반짝반짝! ✨',
  '같이 놀자~ 🎈',
  '{n}는 최고야! 💛',
  '{n} 응원해! 📣',
  '힘내! 하이파이브 🙌',
  '쿵쿵 신난다! 🎵',
  '냠냠 맛있는 거 먹자 🍪',
];

/* 도트 캐릭터 (아이 2명 + 아빠) */
const KB_KID_PIX = {
  yuns: [
    '..bbbbbb..',
    '.bbbbbbbb.',
    'gbbbbbbbbg',
    'gbccccccbg',
    'ccecccccec',
    'dccccccccd',
    '.cccmmccc.',
    '..cccccc..',
    '.ffffffff.',
    'ffffffffff',
    '.ff....ff.',
  ],
  noeul: [
    '...bbbb...',
    '..bbbbbb..',
    '.bbbbbbbb.',
    '.bccccccb.',
    'ccecccccec',
    'dccccccccd',
    '.cccmmccc.',
    '..cccccc..',
    '.ffffffff.',
    'ffffffffff',
    '.ff....ff.',
  ],
};
const KB_KID_PAL = {
  yuns:  { a: '#8A5A6B', b: '#6B4453', c: '#FFE1C9', d: '#FFB8C9', e: '#3A3226', f: '#FFB7CC', g: '#FF8FAE', m: '#C4516B' },
  noeul: { a: '#8A6A3B', b: '#6B4E2E', c: '#FFE6D2', d: '#FFC2CF', e: '#3A3226', f: '#FFE08A', g: '#F5BE45', m: '#C4516B' },
};
const KB_DAD_PIX = [
  '..aaaaaa..',
  '.abbbbbba.',
  'abbbbbbbba',
  'acccccccca',
  'acecccceca',
  'acccccccca',
  '.cccmmccc.',
  '..cccccc..',
  '.ffffffff.',
  'ffffffffff',
  '.ff....ff.',
];
const KB_DAD_PAL = { a: '#5B4A38', b: '#4A3F35', c: '#FFE0C8', d: '#FFC2CF', e: '#3A3226', f: '#8CC0E8', m: '#B4516B' };

function kbAvatarSVG(kid) {
  return pixSVG(KB_KID_PIX[kid] || KB_KID_PIX.yuns, KB_KID_PAL[kid] || KB_KID_PAL.yuns, 5);
}
function kbPetSVG(kid) {
  return kid === 'noeul' ? pixSVG(CHICK_PIX, CHICK_PALETTE, 3) : pixSVG(RABBIT_PIX, RABBIT_PALETTE, 3);
}

/* ---------------- 데이터 ---------------- */
function kbDefault() {
  const kids = {};
  KB_KIDS.forEach(k => {
    kids[k.id] = {
      nick: k.nick,
      goal: KB_DEFAULT_GOAL[k.id] || '',
      routines: {
        morning: KB_DEFAULT_ROUTINES.morning.map(r => ({ id: uid(), icon: r.icon, text: r.text })),
        evening: KB_DEFAULT_ROUTINES.evening.map(r => ({ id: uid(), icon: r.icon, text: r.text })),
      },
      homework: (KB_DEFAULT_HOMEWORK[k.id] || []).map(t => ({ id: uid(), text: t })),
    };
  });
  return {
    v: 1,
    kids,
    done: {},
    stars: { yuns: 0, noeul: 0 },
    money: { yuns: [], noeul: [] },
    mailbox: [],
    roulette: KB_KIDS.map(k => k.id).concat(['mom', 'dad']),
    settings: { sound: true },
  };
}

function kbNum(n) { const v = Math.round(Number(n)); return Number.isFinite(v) ? v : 0; }

function kbNormalize(raw) {
  const base = kbDefault();
  if (!raw || typeof raw !== 'object') return base;
  const out = {
    v: 1,
    kids: {},
    done: {},
    stars: {},
    money: {},
    mailbox: [],
    roulette: base.roulette.slice(),
    settings: { sound: !(raw.settings && raw.settings.sound === false) },
  };
  KB_KIDS.forEach(k => {
    const rk = (raw.kids && raw.kids[k.id]) || {};
    const routines = {};
    ['morning', 'evening'].forEach(p => {
      const src = rk.routines && Array.isArray(rk.routines[p]) ? rk.routines[p] : base.kids[k.id].routines[p];
      routines[p] = src.filter(it => it && it.text).slice(0, 12).map(it => ({
        id: it.id || uid(),
        icon: kbIconKey(it.icon),
        text: String(it.text).slice(0, 20),
      }));
    });
    const hw = Array.isArray(rk.homework) ? rk.homework : base.kids[k.id].homework;
    out.kids[k.id] = {
      nick: String(rk.nick != null ? rk.nick : base.kids[k.id].nick).slice(0, 12),
      goal: String(rk.goal != null ? rk.goal : base.kids[k.id].goal).slice(0, 40),
      routines,
      homework: hw.filter(it => it && it.text).slice(0, 12).map(it => ({
        id: it.id || uid(),
        text: String(it.text).slice(0, 24),
      })),
    };
    out.stars[k.id] = Math.max(0, kbNum((raw.stars || {})[k.id]));
    const money = Array.isArray((raw.money || {})[k.id]) ? (raw.money || {})[k.id] : [];
    out.money[k.id] = money.filter(m => m && kbNum(m.amount) > 0).slice(-200).map(m => ({
      id: m.id || uid(),
      kind: m.kind === 'out' ? 'out' : 'in',
      amount: Math.abs(kbNum(m.amount)),
      memo: String(m.memo || '').slice(0, 30),
      at: Number(m.at) || Date.now(),
    }));
  });
  const done = raw.done && typeof raw.done === 'object' ? raw.done : {};
  Object.keys(done).forEach(day => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    const row = {};
    KB_KIDS.forEach(k => {
      const d = done[day] && done[day][k.id];
      if (d && typeof d === 'object') {
        const keep = {};
        Object.keys(d).forEach(id => { if (d[id]) keep[id] = 1; });
        row[k.id] = keep;
      }
    });
    out.done[day] = row;
  });
  out.mailbox = (Array.isArray(raw.mailbox) ? raw.mailbox : [])
    .filter(m => m && m.text)
    .slice(-200)
    .map(m => ({
      id: m.id || uid(),
      from: KB_WHO_MAP[m.from] ? m.from : 'dad',
      to: m.to === 'all' || KB_WHO_MAP[m.to] ? m.to : 'all',
      text: String(m.text).slice(0, 80),
      at: Number(m.at) || Date.now(),
    }));
  out.roulette = Array.isArray(raw.roulette) && raw.roulette.length
    ? raw.roulette.filter(id => KB_WHO_MAP[id])
    : base.roulette.slice();
  return out;
}

let kb = kbLoad();
let kbUI = {
  month: new Date(),
  period: 'morning',
  settingsKid: 'yuns',
  moneyKid: 'yuns',
  mailTo: 'all',
  mailFrom: 'dad',
  spinning: false,
};

function kbLoad() {
  try {
    const raw = localStorage.getItem(KIDS_KEY);
    if (!raw) return kbDefault();
    return kbNormalize(JSON.parse(raw));
  } catch (err) {
    return kbDefault();
  }
}

let kbSaveTimer = null;
function kbSave() {
  clearTimeout(kbSaveTimer);
  kbSaveTimer = setTimeout(() => {
    try {
      localStorage.setItem(KIDS_KEY, JSON.stringify(kb));
    } catch (err) {
      toast('저장 공간이 부족해 아이들 보드 기록을 저장하지 못했어요');
    }
  }, 60);
}

function kidsActive() {
  return document.body.classList.contains('is-kids');
}

/* ---------------- 화면: 아이 한 명씩 크게 보기 ---------------- */
let kbSolo = kbSoloLoad();

function kbSoloLoad() {
  try {
    const s = sessionStorage.getItem('fb.kids.solo');
    if (s === 'both') return null;
    if (s === 'yuns' || s === 'noeul') return s;
  } catch (_) {}
  // 패드·폰에서는 한 명씩 크게, 아주 넓은 화면에서는 둘 다 나란히
  return window.innerWidth >= 1180 ? null : 'yuns';
}

function kbSetSolo(id) {
  kbSolo = (id === 'both') ? null : (KB_KID_MAP[id] ? id : null);
  try { sessionStorage.setItem('fb.kids.solo', kbSolo || 'both'); } catch (_) {}
  kbApplySolo();
  if (kbSolo) renderKidsColumn(kbSolo);
  kbPlay('star');
}

function kbApplySolo() {
  document.body.classList.toggle('kb-solo-yuns', kbSolo === 'yuns');
  document.body.classList.toggle('kb-solo-noeul', kbSolo === 'noeul');
  renderKidSwitch();
}

function renderKidSwitch() {
  const box = document.getElementById('kbKidSwitch');
  if (!box) return;
  const buttons = KB_KIDS.map(k => `
    <button class="kb-kidbtn ${kbSolo === k.id ? 'is-active' : ''}" type="button" data-kb-solo="${k.id}"
      aria-pressed="${kbSolo === k.id}" style="--kid:${k.color};--kid-soft:${k.soft}">
      <span class="kb-kidbtn-art" aria-hidden="true">${kbAvatarSVG(k.id)}</span>
      <span class="kb-kidbtn-text"><strong>${esc(k.name)}</strong><em>${esc(k.nick)}</em></span>
      <span class="kb-kidbtn-stars"><span aria-hidden="true">★</span> ${kb.stars[k.id] || 0}</span>
    </button>`).join('');
  box.innerHTML = buttons + `
    <button class="kb-kidbtn kb-kidbtn-all ${kbSolo ? '' : 'is-active'}" type="button" data-kb-solo="both"
      aria-pressed="${!kbSolo}">
      <span class="kb-kidbtn-art kb-kidbtn-art-all" aria-hidden="true">👧👦</span>
      <span class="kb-kidbtn-text"><strong>둘 다</strong><em>나란히 보기</em></span>
    </button>`;
}

/** 이번 주(월~오늘) 달성률 — 90%를 넘으면 용돈 */
function kbWeekProgress(mid) {
  const now = new Date();
  const ws = startOfWeek(now);
  const keys = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i);
    if (d.getTime() > now.getTime()) break;
    keys.push(dateKey(d));
  }
  const totalItems = kbTotalCount(mid);
  const total = totalItems * Math.max(1, keys.length);
  let done = 0;
  keys.forEach(k => { done += kbDoneCount(k, mid); });
  const pct = total ? Math.min(100, Math.round((done / total) * 100)) : 0;
  return { pct, done, total, days: Math.max(1, keys.length) };
}

/* ---------------- 효과음 (Web Audio) ---------------- */
let kbAudio = null;
function kbSoundOn() { return !!(kb.settings && kb.settings.sound); }
function kbCtx() {
  if (!kbSoundOn()) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!kbAudio) {
    try { kbAudio = new AC(); } catch (err) { return null; }
  }
  if (kbAudio.state === 'suspended') kbAudio.resume().catch(() => {});
  return kbAudio;
}
const KB_SOUNDS = {
  done: [523, 659, 784],
  star: [880, 1175],
  undo: [392, 330],
  pet: [740, 988],
  tick: [660],
  win: [523, 659, 784, 1047],
};
function kbPlay(kind) {
  const ctx = kbCtx();
  if (!ctx) return;
  const notes = KB_SOUNDS[kind] || KB_SOUNDS.star;
  const t0 = ctx.currentTime + 0.02;
  const master = ctx.createGain();
  master.gain.value = kind === 'win' ? 0.16 : 0.1;
  master.connect(ctx.destination);
  notes.forEach((f, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = kind === 'win' ? 'triangle' : 'square';
    const t = t0 + i * 0.085;
    osc.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + 0.2);
  });
}

/* ---------------- 계산 ---------------- */
function kbDoneMap(key, kid) {
  const day = (kb.done[key] || (kb.done[key] = {}));
  return day[kid] || (day[kid] = {});
}
function kbListOf(kid, kind) {
  const data = kb.kids[kid];
  if (!data) return [];
  if (kind === 'homework') return data.homework;
  return data.routines[kind] || (data.routines[kind] = []);
}
function kbFindItem(kid, kind, id) {
  return kbListOf(kid, kind).find(it => it.id === id) || null;
}
function kbPeriodDone(key, kid, period) {
  const done = (kb.done[key] && kb.done[key][kid]) || {};
  return kbListOf(kid, period).filter(it => done[it.id]).length;
}
function kbDoneCount(key, kid) {
  const done = (kb.done[key] && kb.done[key][kid]) || {};
  let n = 0;
  ['morning', 'evening'].forEach(p => { kbListOf(kid, p).forEach(it => { if (done[it.id]) n++; }); });
  kbListOf(kid, 'homework').forEach(it => { if (done[it.id]) n++; });
  return n;
}
function kbTotalCount(kid) {
  return kbListOf(kid, 'morning').length + kbListOf(kid, 'evening').length + kbListOf(kid, 'homework').length;
}
function kbBalance(kid) {
  return (kb.money[kid] || []).reduce((s, m) => s + (m.kind === 'out' ? -m.amount : m.amount), 0);
}
function kbShortDate(ts) {
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
function kbDefaultPeriod() {
  return new Date().getHours() < 12 ? 'morning' : 'evening';
}

/* ---------------- 렌더: 시계 ---------------- */
function renderKidsClock() {
  const now = new Date();
  const dateEl = $('#kbDate');
  if (dateEl) dateEl.textContent = dateLabel(now);
  const ampm = $('#kbAmpm');
  if (ampm) ampm.textContent = now.getHours() < 12 ? '오전' : '오후';
  const digits = $('#kbDigits');
  if (digits) {
    const h = now.getHours() % 12 || 12;
    digits.innerHTML = pixClockSVG(`${h}:${pad2(now.getMinutes())}`);
    digits.setAttribute('aria-label', `현재 시각 ${dateLabel(now)} ${fmtHM(`${pad2(now.getHours())}:${pad2(now.getMinutes())}`)}`);
  }
}

/* ---------------- 렌더: 아이 카드 ---------------- */
function renderKidsColumns() {
  KB_KIDS.forEach(k => renderKidsColumn(k.id));
}

function renderKidsColumn(kid, opts = {}) {
  const col = document.getElementById('kbCol-' + kid);
  const k = KB_KID_MAP[kid];
  if (!col || !k) return;
  const key = dateKey();
  const data = kb.kids[kid];
  const done = (kb.done[key] && kb.done[key][kid]) || {};
  const stars = kb.stars[kid] || 0;
  const doneToday = kbDoneCount(key, kid);
  const total = kbTotalCount(kid);
  const week = kbWeekProgress(kid);

  col.innerHTML = `
    <section class="kb-profile" style="--kid:${k.color};--kid-soft:${k.soft}">
      <span class="kb-avatar" aria-hidden="true">${kbAvatarSVG(kid)}</span>
      <div class="kb-profile-main">
        <div class="kb-name-row">
          <h2 class="kb-name">${esc(k.name)}</h2>
          <span class="kb-nick">${esc(data.nick || '')}</span>
        </div>
        <p class="kb-goal">🎯 ${data.goal ? esc(data.goal) : '목표를 정해 보세요'}</p>
        <div class="kb-badges">
          <span class="kb-badge kb-stars"><span aria-hidden="true">★</span> 별 ${stars}</span>
          <span class="kb-badge">오늘 완료 ${doneToday}개</span>
          <span class="kb-badge">전체 ${doneToday}/${total}</span>
        </div>
      </div>
      <div class="kb-profile-actions">
        <button class="kb-piggy" type="button" data-kb-money="${kid}" aria-label="${esc(k.name)} 용돈 기입장 열기">
          <span class="kb-piggy-emoji" aria-hidden="true">🐷</span>
          <span class="kb-piggy-bal">${money(kbBalance(kid))}원</span>
          <span class="kb-piggy-label">용돈 기입장</span>
        </button>
        <button class="kb-pet" type="button" data-kb-pet="${kid}" aria-label="${esc(k.name)} 친구 ${esc(k.petName)}와 놀기">
          <span class="kb-pet-art" aria-hidden="true">${kbPetSVG(kid)}</span>
          <span class="kb-pet-name">${esc(k.petName)}</span>
        </button>
      </div>
    </section>
    <section class="kb-gauge" style="--kid:${k.color};--kid-soft:${k.soft}" aria-label="이번 주 용돈 달성률">
      <div class="kb-gauge-head">
        <h3>🐷 용돈 90% 달성</h3>
        <strong class="kb-gauge-pct">${week.pct}%</strong>
      </div>
      <div class="kb-gauge-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${week.pct}">
        <span class="kb-gauge-fill" style="width:${week.pct}%"></span>
        <i class="kb-gauge-mark" aria-hidden="true"><b>90%</b></i>
      </div>
      <p class="kb-gauge-note">${week.pct >= 90
        ? '🎉 이번 주 용돈 받을 수 있어요!'
        : `이번 주 ${week.done}/${week.total} · 90% 넘으면 용돈!`}</p>
    </section>
    ${kbRoutineSection(kid, 'morning', '🌞 아침 루틴', done)}
    ${kbRoutineSection(kid, 'evening', '🌙 저녁 루틴', done)}
    ${kbHomeworkSection(kid, done)}
  `;
  renderKidSwitch();
}

function kbRoutineSection(kid, period, title, done) {
  const items = kbListOf(kid, period);
  const nDone = items.filter(it => done[it.id]).length;
  const hidden = kbUI.period !== 'all' && kbUI.period !== period;
  const cards = items.length
    ? items.map(it => `
        <button class="kb-routine ${done[it.id] ? 'is-done' : ''}" type="button"
          data-kb-routine="${it.id}" data-kb-kid="${kid}" data-kb-period="${period}"
          aria-pressed="${!!done[it.id]}" aria-label="${esc(it.text)} ${done[it.id] ? '완료됨 — 누르면 취소' : '완료하기'}">
          <span class="kb-routine-icon" aria-hidden="true">${kbIconSVG(it.icon)}</span>
          <span class="kb-routine-text">${esc(it.text)}</span>
          <span class="kb-stamp" aria-hidden="true">완료</span>
        </button>`).join('')
    : '<p class="kb-empty">아직 루틴이 없어요 — ⚙️ 부모 설정에서 넣어 주세요</p>';
  return `
    <section class="kb-routine-sec${hidden ? ' is-filtered' : ''}" data-kb-sec="${period}">
      <div class="kb-sec-head"><h3>${title}</h3><span class="kb-sec-note">${nDone}/${items.length} 완료</span></div>
      <div class="kb-routines">${cards}</div>
    </section>`;
}

function kbHomeworkSection(kid, done) {
  const items = kbListOf(kid, 'homework');
  const nDone = items.filter(it => done[it.id]).length;
  const rows = items.length
    ? items.map(it => `
        <button class="kb-hw-item ${done[it.id] ? 'is-done' : ''}" type="button"
          data-kb-hw="${it.id}" data-kb-kid="${kid}" aria-pressed="${!!done[it.id]}"
          aria-label="${esc(it.text)} ${done[it.id] ? '완료됨 — 누르면 취소' : '완료하기'}">
          <span class="kb-hw-check" aria-hidden="true">${done[it.id] ? '✓' : ''}</span>
          <span class="kb-hw-text">${esc(it.text)}</span>
          <span class="kb-hw-star" aria-hidden="true">★</span>
        </button>`).join('')
    : '<p class="kb-empty">아직 숙제가 없어요 — 부모님이 ＋ 숙제 추가로 넣어 주세요</p>';
  return `
    <section class="kb-hw-sec">
      <div class="kb-sec-head"><h3>📚 홈스쿨 숙제</h3><span class="kb-sec-note">${nDone}/${items.length} 완료</span></div>
      <div class="kb-hw-list">${rows}</div>
      <button class="kb-add-btn" type="button" data-kb-addhw="${kid}">＋ 숙제 추가</button>
    </section>`;
}

/* ---------------- 동작: 완료 / 취소 ---------------- */
function kbToggleItem(kid, id) {
  const key = dateKey();
  const d = kbDoneMap(key, kid);
  const on = !d[id];
  if (on) d[id] = 1; else delete d[id];
  kb.stars[kid] = Math.max(0, (kb.stars[kid] || 0) + (on ? 1 : -1));
  kbSave();
  return on;
}

function kbToggleRoutine(btn) {
  const kid = btn.dataset.kbKid;
  const id = btn.dataset.kbRoutine;
  const on = kbToggleItem(kid, id);
  renderKidsColumn(kid);
  if (on) {
    const fresh = document.querySelector(`#kbCol-${kid} [data-kb-routine="${id}"]`);
    if (fresh) {
      fresh.classList.add('just-done');
      const r = fresh.getBoundingClientRect();
      const target = document.querySelector(`#kbCol-${kid} .kb-stars`);
      if (target) flyCoinFromRect(r, '+1 ★', target);
      confetti(r.left + r.width / 2, r.top + r.height / 2, 14);
      setTimeout(() => fresh.classList.remove('just-done'), 650);
    }
    kbPlay('done');
  } else {
    kbPlay('undo');
  }
}

function kbToggleHomework(btn) {
  const kid = btn.dataset.kbKid;
  const id = btn.dataset.kbHw;
  const on = kbToggleItem(kid, id);
  renderKidsColumn(kid);
  if (on) {
    const fresh = document.querySelector(`#kbCol-${kid} [data-kb-hw="${id}"]`);
    if (fresh) {
      const r = fresh.getBoundingClientRect();
      const target = document.querySelector(`#kbCol-${kid} .kb-stars`);
      if (target) flyCoinFromRect(r, '+1 ★', target);
      confetti(r.left + r.width / 2, r.top + 10, 12);
    }
    kbPlay('star');
    toast('숙제 완료! ★ 별 하나');
  } else {
    kbPlay('undo');
  }
}

/* ---------------- 동작: 도트 펫 ---------------- */
function kbPetPlay(kid, btn) {
  const k = KB_KID_MAP[kid];
  if (!k || !btn) return;
  const wrap = btn.parentElement;
  if (!wrap) return;
  wrap.querySelectorAll('.kb-bubble').forEach(n => n.remove());
  const line = KB_PET_LINES[Math.floor(Math.random() * KB_PET_LINES.length)].replace('{n}', k.name);
  const bubble = document.createElement('div');
  bubble.className = 'kb-bubble';
  bubble.textContent = `${k.petName}: ${line}`;
  wrap.appendChild(bubble);
  btn.classList.remove('is-happy');
  void btn.offsetWidth;
  btn.classList.add('is-happy');
  kbPlay('pet');
  const r = btn.getBoundingClientRect();
  confetti(r.left + r.width / 2, r.top + r.height / 2, 12);
  setTimeout(() => { bubble.remove(); btn.classList.remove('is-happy'); }, 2300);
}

/* ---------------- 렌더: 아이들 보드 노래방 (8비트 멜로디) ---------------- */
let kbSongNow = null;
function renderKidsSongs() {
  const box = document.getElementById('kbSongs');
  if (!box) return;
  box.innerHTML = JUKE_PRESETS.map(p => {
    const mel = MELODIES[p.mel];
    const on = kbSongNow === p.mel;
    return `<button class="kb-song-btn ${on ? 'is-playing' : ''}" type="button" data-kb-song="${esc(p.mel)}"
      aria-pressed="${on}" aria-label="${esc(p.label)} 8비트 멜로디 듣기">
      <span class="kb-song-emoji" aria-hidden="true">${p.emoji}</span>
      <span class="kb-song-text">${esc(p.label)}<em>${mel ? esc(mel.label) : ''}</em></span>
      <span class="kb-song-play" aria-hidden="true">${on ? '❚❚' : '▶'}</span>
    </button>`;
  }).join('');
}

function kbPlaySong(id) {
  const mel = MELODIES[id];
  if (!mel) return;
  if (kbSongNow === id) { stopMelody(); kbSongNow = null; renderKidsSongs(); return; }
  const ok = playMelody(id);
  if (!ok) { toast('이 기기에서는 소리가 나지 않아요'); return; }
  kbSongNow = id;
  renderKidsSongs();
  const r = document.querySelector(`[data-kb-song="${id}"]`);
  if (r) confetti(r.getBoundingClientRect().left + 20, r.getBoundingClientRect().top + 10, 10);
  setTimeout(() => {
    const dur = mel.notes.reduce((s, n) => s + (Number(n[1]) || 1), 0) * (60 / (mel.bpm || 120)) * 1000;
    setTimeout(() => { if (kbSongNow === id) { kbSongNow = null; renderKidsSongs(); } }, Math.min(dur, 30000));
  }, 0);
}

/* ---------------- 렌더: 달력·일정 ---------------- */
function kbEventsOn(key) {
  try { return eventsOn(key); } catch (err) { return []; }
}
function kbEventWhen(ev, key) {
  const d = parseKey(key);
  return `${d.getMonth() + 1}/${d.getDate()}${ev.time ? ' ' + fmtHM(ev.time) : ''}`;
}
function kbUpcoming(max = 4) {
  const out = [];
  const today = new Date();
  for (let i = 0; i <= 90 && out.length < max; i++) {
    const key = dateKey(addDays(today, i));
    const seen = new Set();
    kbEventsOn(key).forEach(ev => {
      if (seen.has(ev.title) || out.length >= max) return;
      seen.add(ev.title);
      out.push({ ev, key, dday: i });
    });
  }
  return out;
}

function renderKidsCalendar() {
  const ref = kbUI.month;
  const mEl = $('#kbCalMonth');
  if (mEl) mEl.textContent = `${ref.getMonth() + 1}월`;
  const grid = $('#kbCalGrid');
  if (grid) {
    const first = new Date(ref.getFullYear(), ref.getMonth(), 1);
    const offset = first.getDay();
    const lastDay = new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate();
    const today = dateKey();
    const cells = [];
    for (let i = 0; i < offset; i++) cells.push('<span class="kb-cal-cell is-empty" aria-hidden="true"></span>');
    for (let d = 1; d <= lastDay; d++) {
      const key = dateKey(new Date(ref.getFullYear(), ref.getMonth(), d));
      const evs = kbEventsOn(key);
      const cls = ['kb-cal-cell', key === today ? 'is-today' : '', evs.length ? 'has-ev' : ''].join(' ').replace(/\s+/g, ' ').trim();
      const label = `${ref.getMonth() + 1}월 ${d}일${evs.length ? ` · 일정 ${evs.length}개` : ''}`;
      cells.push(`<span class="${cls}" aria-label="${esc(label)}">${d}</span>`);
    }
    grid.innerHTML = cells.join('');
  }

  const up = $('#kbUpList');
  if (up) {
    const list = kbUpcoming();
    up.innerHTML = list.length
      ? list.map(x => `
        <div class="kb-up-row">
          <span aria-hidden="true">${x.ev.kind === 'bday' ? '🎂' : '📌'}</span>
          <span class="kb-up-title">${esc(x.ev.title)}</span>
          <span class="kb-up-when">${esc(kbEventWhen(x.ev, x.key))}</span>
          <span class="kb-up-dday ${x.dday === 0 ? 'today' : ''}">${x.dday === 0 ? '오늘' : 'D-' + x.dday}</span>
        </div>`).join('')
      : '<p class="kb-empty">다가오는 일정이 없어요</p>';
  }

  const tk = $('#kbTodayKids');
  if (tk) {
    tk.innerHTML = KB_KIDS.map(k => {
      const evs = kbEventsOn(dateKey()).filter(ev => ev.member === k.id || ev.member === 'family');
      const inner = evs.length
        ? evs.map(ev => `<span class="kb-today-chip">${ev.time ? esc(fmtHM(ev.time)) + ' ' : ''}${esc(ev.title)}${ev.member === 'family' ? ' (가족)' : ''}</span>`).join('')
        : '<span class="kb-today-none">오늘은 일정이 없어요</span>';
      return `<div class="kb-today-row"><span class="kb-today-who">${k.icon} ${esc(k.name)}</span><span class="kb-today-items">${inner}</span></div>`;
    }).join('');
  }
}

/* ---------------- 렌더: 오늘 아빠는? ---------------- */
function renderKidsDad() {
  const st = dadStatus();
  const emoji = $('#kbDadEmoji');
  if (emoji) emoji.textContent = st.emoji;
  const label = $('#kbDadLabel');
  if (label) label.textContent = st.label;
  const sprite = $('#kbDadSprite');
  if (sprite && !sprite.dataset.ready) {
    sprite.innerHTML = pixSVG(KB_DAD_PIX, KB_DAD_PAL, 3);
    sprite.dataset.ready = '1';
  }
  const chips = $('#kbDadChips');
  if (chips) {
    chips.innerHTML = DAD_STATUSES.map(s => `
      <button class="kb-pick ${s.id === st.id ? 'is-on' : ''}" type="button" data-kb-dad="${s.id}" aria-pressed="${s.id === st.id}">
        <span aria-hidden="true">${s.emoji}</span> ${esc(s.label)}
      </button>`).join('');
  }
  const note = $('#kbDadNote');
  if (note) note.textContent = `아빠 지금 ${st.emoji} ${st.label} · 눌러서 바꿔요 🕺`;
}

function kbDadDance() {
  const sprite = $('#kbDadSprite');
  const panel = $('.kb-dad-panel');
  if (sprite) {
    sprite.classList.remove('is-dancing');
    void sprite.offsetWidth;
    sprite.classList.add('is-dancing');
  }
  if (panel && !prefersReducedMotion()) {
    const notes = ['🎵', '🎶', '✨', '💫', '⭐'];
    for (let i = 0; i < 6; i++) {
      const n = document.createElement('span');
      n.className = 'kb-note';
      n.textContent = notes[Math.floor(Math.random() * notes.length)];
      n.style.left = (12 + Math.random() * 76) + '%';
      n.style.top = (30 + Math.random() * 22) + '%';
      n.style.animationDelay = (i * 0.13).toFixed(2) + 's';
      panel.appendChild(n);
      setTimeout(() => n.remove(), 1500 + i * 140);
    }
  }
  if (kbSoundOn() && !fun.muted) playDanceTune();
  const card = $('#kbDadCard');
  if (card) {
    const r = card.getBoundingClientRect();
    confetti(r.left + r.width / 2, r.top + 12, 22);
  }
  clearTimeout(kbDadDance.timer);
  kbDadDance.timer = setTimeout(() => { if (sprite) sprite.classList.remove('is-dancing'); }, DANCE_MS);
}

function kbSetDadStatus(id) {
  if (!DAD_STATUSES.some(s => s.id === id)) return;
  fun.dadStatus = id;
  saveFun();
  renderFamily();
  renderDadStatus();
  renderKidsDad();
  kbDadDance();
  const st = dadStatus();
  toast(`아빠 지금 ${st.emoji} ${st.label}`);
}

/* ---------------- 렌더: 우체통 요약 ---------------- */
function renderKidsMailSub() {
  const el = $('#kbMailSub');
  if (el) {
    const n = kb.mailbox.length;
    el.textContent = n ? `쪽지 ${n}장` : '쪽지를 남겨요';
  }
  const peek = $('#kbMailPeek');
  if (peek) {
    const last = kb.mailbox[kb.mailbox.length - 1];
    if (!last) {
      peek.innerHTML = '<span aria-hidden="true">📮</span><span class="peek-text">아직 쪽지가 없어요 — 첫 쪽지를 남겨 보세요</span>';
    } else {
      const from = KB_WHO_MAP[last.from] || KB_WHO_MAP.dad;
      const to = last.to === 'all' ? { name: '가족 모두' } : (KB_WHO_MAP[last.to] || { name: '가족' });
      peek.innerHTML = `<span aria-hidden="true">📮</span><span class="peek-text"><strong>${esc(from.name)} → ${esc(to.name)}</strong> · ${esc(last.text)}</span>`;
    }
  }
}

function renderKidsAll() {
  renderKidsClock();
  renderKidsColumns();
  renderKidsCalendar();
  renderKidsDad();
  renderKidsSongs();
  renderKidsMailSub();
  kbSyncSound();
  kbSyncWake();
  kbSyncPeriod();
}

/* ---------------- 컨트롤 바 ---------------- */
function kbSetPeriod(period, rerender = true) {
  if (!['all', 'morning', 'evening'].includes(period)) return;
  kbUI.period = period;
  kbSyncPeriod();
  if (rerender) {
    $$('#kidsView .kb-routine-sec').forEach(sec => {
      sec.classList.toggle('is-filtered', period !== 'all' && sec.dataset.kbSec !== period);
    });
  }
}
function kbSyncPeriod() {
  $$('#kidsView .kb-period').forEach(b => {
    const on = b.dataset.kbPeriod === kbUI.period;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

function kbSyncSound() {
  const btn = $('#kbSound');
  if (!btn) return;
  const on = kbSoundOn();
  btn.textContent = on ? '🔊 소리 알림' : '🔇 소리 꺼짐';
  btn.classList.toggle('is-on', false);
  btn.setAttribute('aria-pressed', String(on));
}
function kbToggleSound() {
  kb.settings.sound = !kb.settings.sound;
  kbSave();
  kbSyncSound();
  if (kb.settings.sound) { kbPlay('star'); toast('소리 알림을 켰어요 🔊'); }
  else toast('소리 알림을 껐어요 🔇');
}

function kbIsFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}
function kbSyncFullscreen() {
  const btn = $('#kbFull');
  if (!btn) return;
  const on = kbIsFullscreen();
  btn.textContent = on ? '⛶ 전체 화면 끄기' : '⛶ 전체 화면';
  btn.classList.toggle('is-on', on);
  btn.setAttribute('aria-pressed', String(on));
}
function kbToggleFullscreen() {
  const root = document.documentElement;
  if (!kbIsFullscreen()) {
    const req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!req) { toast('이 브라우저는 전체 화면을 지원하지 않아요'); return; }
    try {
      const p = req.call(root);
      if (p && p.catch) p.catch(() => toast('전체 화면을 켜지 못했어요 — 브라우저가 막았어요'));
      else toast('전체 화면으로 봐요 ⛶');
    } catch (err) {
      toast('전체 화면을 켜지 못했어요');
    }
  } else {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (exit) {
      try {
        const p = exit.call(document);
        if (p && p.catch) p.catch(() => {});
      } catch (err) { /* 무시 */ }
    }
  }
  setTimeout(kbSyncFullscreen, 220);
}

let kbWake = null;
let kbWakeWanted = false;
function kbSyncWake() {
  const btn = $('#kbWake');
  if (!btn) return;
  btn.textContent = kbWake ? '💡 화면 유지 켜짐' : '💡 화면 유지';
  btn.classList.toggle('is-on', !!kbWake);
  btn.setAttribute('aria-pressed', String(!!kbWake));
}
async function kbToggleWake() {
  if (kbWake) {
    kbWakeWanted = false;
    try { await kbWake.release(); } catch (err) { /* 무시 */ }
    kbWake = null;
    kbSyncWake();
    toast('화면 유지를 껐어요');
    return;
  }
  if (!('wakeLock' in navigator) || !navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') {
    toast('이 브라우저는 화면 유지를 지원하지 않아요 — 기기 설정에서 화면 꺼짐 시간을 늘려 주세요');
    return;
  }
  try {
    kbWakeWanted = true;
    kbWake = await navigator.wakeLock.request('screen');
    kbWake.addEventListener('release', () => { kbWake = null; kbSyncWake(); });
    kbSyncWake();
    toast('화면을 계속 켜 둘게요 💡');
  } catch (err) {
    kbWakeWanted = false;
    kbWake = null;
    kbSyncWake();
    toast('화면 유지를 켜지 못했어요 — 배터리·브라우저 설정을 확인해 주세요');
  }
}
function kbWakeReacquire() {
  if (!kbWakeWanted || kbWake || document.visibilityState !== 'visible') return;
  if (!navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') return;
  navigator.wakeLock.request('screen').then(lock => {
    kbWake = lock;
    lock.addEventListener('release', () => { kbWake = null; kbSyncWake(); });
    kbSyncWake();
  }).catch(() => { kbWakeWanted = false; kbSyncWake(); });
}

/* ---------------- 모달: 부모 설정 ---------------- */
function kbOpenSettings(kid, focusKind) {
  if (kid && KB_KID_MAP[kid]) kbUI.settingsKid = kid;
  kbRenderSettings();
  openModal('modalKidsSettings');
  if (focusKind) {
    setTimeout(() => {
      const input = document.querySelector(`#kbSetBody [data-kb-addinput="${focusKind}"]`);
      if (input) {
        input.scrollIntoView({ block: 'center' });
        input.focus({ preventScroll: true });
      }
    }, 240);
  }
}

function kbSettingsList(kid, kind, title) {
  const items = kbListOf(kid, kind);
  const max = kind === 'homework' ? 24 : 20;
  const rows = items.length
    ? items.map(it => `
      <div class="kb-set-row" data-kb-item="${it.id}">
        ${kind === 'homework'
          ? '<span class="kb-set-icon flat" aria-hidden="true">★</span>'
          : `<button class="kb-set-icon" type="button" data-kb-cycle="${it.id}" data-kb-kind="${kind}" aria-label="아이콘 바꾸기">${kbIconSVG(it.icon, 'kb-ico-sm')}</button>`}
        <input class="kb-set-text" type="text" maxlength="${max}" value="${esc(it.text)}"
          data-kb-text="${it.id}" data-kb-kind="${kind}" aria-label="${esc(it.text)} 내용 고치기">
        <button class="kb-set-del" type="button" data-kb-del="${it.id}" data-kb-kind="${kind}" aria-label="${esc(it.text)} 지우기">✕</button>
      </div>`).join('')
    : '<p class="kb-empty">아직 없어요 — 아래에서 추가해요</p>';
  return `
    <section class="kb-set-sec" data-kb-setsec="${kind}">
      <div class="kb-sec-head"><h3 class="modal-sub">${title}</h3><span class="kb-sec-note">${items.length}개</span></div>
      ${rows}
      <div class="kb-set-add">
        <input class="text-input" type="text" maxlength="${max}" data-kb-addinput="${kind}"
          placeholder="${kind === 'homework' ? '예) 수학 10~12쪽' : '예) 물 마시기'}" aria-label="${title} 추가할 내용">
        <button class="btn btn-ghost btn-small" type="button" data-kb-add="${kind}">＋ 추가</button>
      </div>
    </section>`;
}

function kbRenderSettings() {
  const body = $('#kbSetBody');
  if (!body) return;
  const kid = kbUI.settingsKid;
  const data = kb.kids[kid];
  body.innerHTML = `
    <div class="kb-set-kids" role="group" aria-label="아이 고르기">
      ${KB_KIDS.map(k => `
        <button class="kb-pick ${k.id === kid ? 'is-on' : ''}" type="button" data-kb-setkid="${k.id}" aria-pressed="${k.id === kid}">
          <span aria-hidden="true">${k.icon}</span> ${esc(k.name)}
        </button>`).join('')}
    </div>
    <h3 class="modal-sub">프로필</h3>
    <label class="field-label" for="kbSetNick">별명</label>
    <input class="text-input" id="kbSetNick" type="text" maxlength="12" data-kb-field="nick" value="${esc(data.nick)}">
    <label class="field-label" for="kbSetGoal">이번 주 목표</label>
    <input class="text-input" id="kbSetGoal" type="text" maxlength="40" data-kb-field="goal" value="${esc(data.goal)}">
    <p class="modal-help">여기서 바꾸면 바로 저장돼요.</p>
    ${kbSettingsList(kid, 'morning', '🌞 아침 루틴')}
    ${kbSettingsList(kid, 'evening', '🌙 저녁 루틴')}
    ${kbSettingsList(kid, 'homework', '📚 홈스쿨 숙제')}
    <p class="modal-help">아이콘을 누르면 그림이 바뀌어요. 지운 루틴은 오늘 완료 표시에서도 빠져요.</p>
  `;
}

function kbAddItem(kid, kind, text) {
  const list = kbListOf(kid, kind);
  list.push(kind === 'homework'
    ? { id: uid(), text }
    : { id: uid(), icon: KB_ICONS[0], text });
  kbSave();
  kbRenderSettings();
  renderKidsColumn(kid);
  kbPlay('star');
  toast(`‘${text}’ 넣었어요`);
}

function kbDeleteItem(kid, kind, id) {
  const list = kbListOf(kid, kind);
  const idx = list.findIndex(it => it.id === id);
  if (idx < 0) return;
  const [removed] = list.splice(idx, 1);
  // 오늘 완료 표시도 함께 정리
  const d = kbDoneMap(dateKey(), kid);
  if (d[id]) { delete d[id]; kb.stars[kid] = Math.max(0, (kb.stars[kid] || 0) - 1); }
  kbSave();
  kbRenderSettings();
  renderKidsColumn(kid);
  toast(`‘${removed.text}’ 지웠어요`);
}

function kbSetClick(e) {
  const t = e.target;
  const kidBtn = t.closest('[data-kb-setkid]');
  if (kidBtn) { kbUI.settingsKid = kidBtn.dataset.kbSetkid; kbRenderSettings(); return; }

  const cyc = t.closest('[data-kb-cycle]');
  if (cyc) {
    const kid = kbUI.settingsKid;
    const item = kbFindItem(kid, cyc.dataset.kbKind, cyc.dataset.kbCycle);
    if (!item) return;
    const at = KB_ICONS.indexOf(kbIconKey(item.icon));
    item.icon = KB_ICONS[(at + 1) % KB_ICONS.length];
    cyc.innerHTML = kbIconSVG(item.icon, 'kb-ico-sm');
    kbSave();
    renderKidsColumn(kid);
    kbPlay('tick');
    return;
  }

  const del = t.closest('[data-kb-del]');
  if (del) { kbDeleteItem(kbUI.settingsKid, del.dataset.kbKind, del.dataset.kbDel); return; }

  const add = t.closest('[data-kb-add]');
  if (add) {
    const kind = add.dataset.kbAdd;
    const input = document.querySelector(`#kbSetBody [data-kb-addinput="${kind}"]`);
    const text = ((input && input.value) || '').trim();
    if (!text) { toast('내용을 적어 주세요'); if (input) input.focus(); return; }
    kbAddItem(kbUI.settingsKid, kind, text);
  }
}

function kbSetInput(e) {
  const el = e.target;
  const kid = kbUI.settingsKid;
  if (el.dataset.kbField === 'nick') {
    kb.kids[kid].nick = el.value.slice(0, 12);
    kbSave();
    renderKidsColumn(kid);
    return;
  }
  if (el.dataset.kbField === 'goal') {
    kb.kids[kid].goal = el.value.slice(0, 40);
    kbSave();
    renderKidsColumn(kid);
    return;
  }
  const id = el.dataset.kbText;
  if (!id) return;
  const item = kbFindItem(kid, el.dataset.kbKind, id);
  if (!item) return;
  const text = el.value.trim();
  if (!text) { el.value = item.text; return; }
  item.text = text;
  kbSave();
  renderKidsColumn(kid);
}

/* ---------------- 모달: 용돈 기입장 ---------------- */
function kbOpenMoney(kid) {
  if (!KB_KID_MAP[kid]) return;
  kbUI.moneyKid = kid;
  kbRenderMoney();
  openModal('modalKidsMoney');
}

function kbRenderMoney() {
  const kid = kbUI.moneyKid;
  const k = KB_KID_MAP[kid];
  const body = $('#kbMoneyBody');
  if (!body || !k) return;
  const title = $('#kbMoneyTitle');
  if (title) title.textContent = `🐷 ${k.name} 용돈 기입장`;
  const list = (kb.money[kid] || []).slice().reverse();
  body.innerHTML = `
    <div class="kb-money-bal">
      <span>지금 잔액</span>
      <strong id="kbMoneyBal">${money(kbBalance(kid))}원</strong>
    </div>
    <div class="kb-money-form">
      <div class="kb-money-row">
        <input class="text-input" id="kbMoneyAmount" type="number" min="1" step="100" inputmode="numeric" placeholder="금액">
        <input class="text-input" id="kbMoneyMemo" type="text" maxlength="20" placeholder="예) 문구점 색연필">
      </div>
      <div class="kb-money-chips">
        ${[500, 1000, 5000].map(v => `<button class="chip" type="button" data-kb-amt="${v}">${money(v)}원</button>`).join('')}
        <button class="chip" type="button" data-kb-amt="">지우기</button>
      </div>
      <div class="kb-money-actions">
        <button class="btn btn-mint" id="kbMoneyIn" type="button">＋ 입금 (용돈·칭찬)</button>
        <button class="btn btn-ghost" id="kbMoneyOut" type="button">－ 출금 (지출)</button>
      </div>
    </div>
    <h3 class="modal-sub">최근 기록</h3>
    <div class="kb-money-list">
      ${list.length ? list.map(m => `
        <div class="kb-money-item ${m.kind === 'out' ? 'out' : 'in'}">
          <span class="kb-money-when">${esc(kbShortDate(m.at))}</span>
          <span class="kb-money-memo">${esc(m.memo || (m.kind === 'out' ? '지출' : '용돈'))}</span>
          <span class="kb-money-amt">${m.kind === 'out' ? '−' : '+'}${money(m.amount)}원</span>
          <button class="mini-btn danger" type="button" data-kb-money-del="${m.id}" aria-label="이 기록 지우기">✕</button>
        </div>`).join('') : '<p class="kb-empty">아직 기록이 없어요</p>'}
    </div>
    <p class="modal-help">용돈 기록은 이 기기에만 저장되고, ⚙️ 설정의 JSON 백업에도 함께 담겨요.</p>
  `;
}

function kbMoneyAdd(kind) {
  const kid = kbUI.moneyKid;
  const amount = Math.round(Number($('#kbMoneyAmount').value) || 0);
  const memoEl = $('#kbMoneyMemo');
  const memo = memoEl ? memoEl.value.trim() : '';
  if (amount <= 0) { toast('금액을 적어 주세요'); $('#kbMoneyAmount').focus(); return; }
  if (kind === 'out' && amount > kbBalance(kid)) { toast('잔액보다 많아요 — 금액을 줄여 주세요'); return; }
  kb.money[kid] = kb.money[kid] || [];
  kb.money[kid].push({
    id: uid(),
    kind: kind === 'out' ? 'out' : 'in',
    amount,
    memo,
    at: Date.now(),
  });
  kbSave();
  kbRenderMoney();
  renderKidsColumn(kid);
  kbPlay(kind === 'out' ? 'undo' : 'star');
  toast(`${KB_KID_MAP[kid].name} ${kind === 'out' ? '출금' : '입금'} ${money(amount)}원 · 잔액 ${money(kbBalance(kid))}원`);
}

function kbMoneyClick(e) {
  const t = e.target;
  const amt = t.closest('[data-kb-amt]');
  if (amt) {
    $('#kbMoneyAmount').value = amt.dataset.kbAmt || '';
    $('#kbMoneyMemo').focus({ preventScroll: true });
    return;
  }
  const del = t.closest('[data-kb-money-del]');
  if (del) {
    const kid = kbUI.moneyKid;
    kb.money[kid] = (kb.money[kid] || []).filter(m => m.id !== del.dataset.kbMoneyDel);
    kbSave();
    kbRenderMoney();
    renderKidsColumn(kid);
    toast('기록을 지웠어요');
    return;
  }
  if (t.closest('#kbMoneyIn')) kbMoneyAdd('in');
  else if (t.closest('#kbMoneyOut')) kbMoneyAdd('out');
}

/* ---------------- 모달: 누가 먼저? ---------------- */
function kbOpenWho() {
  kbRenderWho();
  openModal('modalKidsWho');
}

function kbRenderWho() {
  const picks = $('#kbWhoPicks');
  if (picks) {
    picks.innerHTML = KB_WHO.map(w => `
      <button class="kb-pick ${kb.roulette.includes(w.id) ? 'is-on' : ''}" type="button"
        data-kb-who="${w.id}" aria-pressed="${kb.roulette.includes(w.id)}">
        <span aria-hidden="true">${w.emoji}</span> ${esc(w.name)}
      </button>`).join('');
  }
  const wheel = $('#kbWheel');
  if (wheel && !kbUI.spinning) {
    wheel.classList.remove('is-winner');
    wheel.textContent = kb.roulette.length >= 2 ? '준비!' : '두 명 이상 골라요';
  }
  const sub = $('#kbWhoSub');
  if (sub) sub.textContent = kb.roulette.length ? `${kb.roulette.length}명 중에 골라요` : '돌려서 정해요';
}

function kbSpinWho() {
  if (kbUI.spinning) return;
  const picks = kb.roulette.filter(id => KB_WHO_MAP[id]);
  if (picks.length < 2) { toast('순서를 정할 사람을 두 명 이상 골라 주세요'); return; }
  const wheel = $('#kbWheel');
  const result = $('#kbWhoResult');
  if (!wheel) return;
  kbUI.spinning = true;
  wheel.classList.remove('is-winner');
  wheel.classList.add('is-spinning');
  if (result) result.textContent = '두구두구…';
  let i = 0;
  const total = 17;
  const iv = setInterval(() => {
    const w = KB_WHO_MAP[picks[i % picks.length]];
    wheel.textContent = `${w.emoji} ${w.name}`;
    kbPlay('tick');
    i++;
    if (i >= total) {
      clearInterval(iv);
      const win = KB_WHO_MAP[picks[Math.floor(Math.random() * picks.length)]];
      kbUI.spinning = false;
      wheel.classList.remove('is-spinning');
      wheel.classList.add('is-winner');
      wheel.textContent = `${win.emoji} ${win.name}`;
      if (result) result.textContent = `🎉 ${win.name}${iGa(win.name)} 먼저!`;
      kbPlay('win');
      const r = wheel.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + 24, 34);
      setTimeout(() => wheel.classList.remove('is-winner'), 1400);
    }
  }, 95);
}

function kbWhoClick(e) {
  const btn = e.target.closest('[data-kb-who]');
  if (!btn) return;
  const id = btn.dataset.kbWho;
  if (!KB_WHO_MAP[id]) return;
  const at = kb.roulette.indexOf(id);
  if (at >= 0) kb.roulette = kb.roulette.filter(x => x !== id);
  else kb.roulette = kb.roulette.concat([id]);
  kbSave();
  kbRenderWho();
  kbPlay('tick');
}

/* ---------------- 모달: 가족 우체통 ---------------- */
function kbOpenMail() {
  kbRenderMail();
  openModal('modalKidsMail');
}

function kbRenderMail() {
  const toEl = $('#kbMailTo');
  if (toEl) {
    toEl.innerHTML = KB_MAIL_TO.map(w => `
      <button class="kb-pick ${kbUI.mailTo === w.id ? 'is-on' : ''}" type="button"
        data-kb-mailto="${w.id}" aria-pressed="${kbUI.mailTo === w.id}">
        <span aria-hidden="true">${w.emoji}</span> ${esc(w.name)}
      </button>`).join('');
  }
  const fromEl = $('#kbMailFrom');
  if (fromEl) {
    fromEl.innerHTML = KB_WHO.map(w => `
      <button class="kb-pick ${kbUI.mailFrom === w.id ? 'is-on' : ''}" type="button"
        data-kb-mailfrom="${w.id}" aria-pressed="${kbUI.mailFrom === w.id}">
        <span aria-hidden="true">${w.emoji}</span> ${esc(w.name)}
      </button>`).join('');
  }
  const list = $('#kbMailList');
  if (list) {
    const notes = kb.mailbox.slice().reverse();
    list.innerHTML = notes.length ? notes.map(n => {
      const from = KB_WHO_MAP[n.from] || KB_WHO_MAP.dad;
      const to = n.to === 'all' ? { name: '가족 모두', emoji: '🏡' } : (KB_WHO_MAP[n.to] || { name: '가족', emoji: '🏡' });
      return `
        <div class="kb-mail-item">
          <span aria-hidden="true">${to.emoji}</span>
          <div class="kb-mail-body">
            <div class="kb-mail-head">${esc(from.name)} → ${esc(to.name)} · ${esc(kbShortDate(n.at))}</div>
            <div class="kb-mail-text">${esc(n.text)}</div>
          </div>
          <button class="mini-btn danger" type="button" data-kb-mail-del="${n.id}" aria-label="쪽지 지우기">✕</button>
        </div>`;
    }).join('') : '<p class="kb-empty">아직 쪽지가 없어요 — 첫 쪽지를 남겨 보세요</p>';
  }
}

function kbSendMail() {
  const input = $('#kbMailText');
  const text = (input && input.value || '').trim();
  if (!text) { toast('쪽지 내용을 적어 주세요'); if (input) input.focus(); return; }
  kb.mailbox.push({
    id: uid(),
    from: kbUI.mailFrom,
    to: kbUI.mailTo,
    text: text.slice(0, 80),
    at: Date.now(),
  });
  kbSave();
  if (input) input.value = '';
  kbRenderMail();
  renderKidsMailSub();
  kbPlay('star');
  const to = kbUI.mailTo === 'all' ? '가족 모두' : KB_WHO_MAP[kbUI.mailTo].name;
  toast(`${to}에게 쪽지를 넣었어요 📮`);
}

function kbMailClick(e) {
  const t = e.target;
  const to = t.closest('[data-kb-mailto]');
  if (to) { kbUI.mailTo = to.dataset.kbMailto; kbRenderMail(); return; }
  const from = t.closest('[data-kb-mailfrom]');
  if (from) { kbUI.mailFrom = from.dataset.kbMailfrom; kbRenderMail(); return; }
  const del = t.closest('[data-kb-mail-del]');
  if (del) {
    kb.mailbox = kb.mailbox.filter(n => n.id !== del.dataset.kbMailDel);
    kbSave();
    kbRenderMail();
    renderKidsMailSub();
    toast('쪽지를 지웠어요');
  }
}

/* ---------------- 아이들 보드 클릭 ---------------- */
function kidsViewClick(e) {
  const routine = e.target.closest('[data-kb-routine]');
  if (routine) { kbToggleRoutine(routine); return; }
  const hw = e.target.closest('[data-kb-hw]');
  if (hw) { kbToggleHomework(hw); return; }
  const pet = e.target.closest('[data-kb-pet]');
  if (pet) { kbPetPlay(pet.dataset.kbPet, pet); return; }
  const piggy = e.target.closest('[data-kb-money]');
  if (piggy) { kbOpenMoney(piggy.dataset.kbMoney); return; }
  const addhw = e.target.closest('[data-kb-addhw]');
  if (addhw) { kbOpenSettings(addhw.dataset.kbAddhw, 'homework'); return; }
  const song = e.target.closest('[data-kb-song]');
  if (song) { kbPlaySong(song.dataset.kbSong); return; }
}

/* ---------------- 시작 ---------------- */
function initKids() {
  if (!$('#kidsView')) return;
  kbUI.period = kbDefaultPeriod();

  const on = (sel, fn) => { const el = $(sel); if (el) el.addEventListener('click', fn); };
  on('#btnKidsToggle', () => setMode('kids'));
  on('#btnBoardToKids', () => setMode('kids'));
  on('#btnTravelToKids', () => setMode('kids'));
  on('#kbToRecord', () => setMode('record'));
  on('#kbToBoard', () => setMode('board'));
  on('#kbToTravel', () => setMode('travel'));

  on('#kbFull', kbToggleFullscreen);
  on('#kbWake', kbToggleWake);
  on('#kbSound', kbToggleSound);
  on('#kbSettings', () => kbOpenSettings());

  $$('#kidsView .kb-period').forEach(b => b.addEventListener('click', () => kbSetPeriod(b.dataset.kbPeriod)));

  on('#kbCalPrev', () => {
    kbUI.month = new Date(kbUI.month.getFullYear(), kbUI.month.getMonth() - 1, 1);
    renderKidsCalendar();
  });
  on('#kbCalNext', () => {
    kbUI.month = new Date(kbUI.month.getFullYear(), kbUI.month.getMonth() + 1, 1);
    renderKidsCalendar();
  });

  on('#kbWhoOpen', kbOpenWho);
  on('#kbWhoSpin', kbSpinWho);
  on('#kbWhoPicks', kbWhoClick);
  on('#kbDadCard', () => { renderKidsDad(); openModal('modalKidsDad'); });
  on('#kbDadDanceBtn', kbDadDance);
  on('#kbDanceBtn', kbDadDance);
  on('#kbDadChips', e => {
    const chip = e.target.closest('[data-kb-dad]');
    if (chip) kbSetDadStatus(chip.dataset.kbDad);
  });
  on('#kbMailOpen', kbOpenMail);
  on('#kbMailSend', kbSendMail);
  on('#kbMailTo', kbMailClick);
  on('#kbMailFrom', kbMailClick);
  on('#kbMailList', kbMailClick);

  on('#kidsView', kidsViewClick);
  on('#kbKidSwitch', e => {
    const btn = e.target.closest('[data-kb-solo]');
    if (btn) kbSetSolo(btn.dataset.kbSolo);
  });
  on('#kbSetBody', kbSetClick);
  const setBody = $('#kbSetBody');
  if (setBody) {
    setBody.addEventListener('input', kbSetInput);
    setBody.addEventListener('change', kbSetInput);
  }
  on('#kbMoneyBody', kbMoneyClick);
  const mailInput = $('#kbMailText');
  if (mailInput) mailInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); kbSendMail(); } });

  document.addEventListener('fullscreenchange', kbSyncFullscreen);
  document.addEventListener('webkitfullscreenchange', kbSyncFullscreen);
  document.addEventListener('visibilitychange', kbWakeReacquire);

  renderKidsAll();
  kbApplySolo();
  setInterval(() => { if (kidsActive()) renderKidsClock(); }, 1000);
}
