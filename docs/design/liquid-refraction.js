// 리퀴드 글래스 시안 — 굴절 맵·필터·대체 판정·조절 값·측정 도구 (12-10, 2차)
// 설계: 1차 박패턴 안, 2차 밀림 모양·띠·덮개는 최가독·박패턴 안을 조합. 시안 전용 파일이라 앱 코드(app/)와 연결되지 않는다.

const params = new URLSearchParams(location.search);
const num = (k, d) => {
  const v = parseFloat(params.get(k));
  return Number.isFinite(v) ? v : d;
};

/**
 * 테마별 덮개 시작 값 (2차). 덮개는 고르지 않다: 가운데(op·opt)는 진하게, 굴절 띠 쪽(rimop)은 옅게.
 * op = 글 없는 유리 가운데, opt = 글 있는 유리(탭바·입력칸·제목·메뉴·모달) 가운데, rimop = 띠 쪽.
 * 어둠은 흰 6% 대신 어두운 덮개 rgba(30,33,41,·).
 */
const DEFAULT_OV = {
  light: { op: 0.3, opt: 0.4, rimop: 0.1 },
  dark: { op: 0.4, opt: 0.6, rimop: 0.12 },
  game: { op: 1, opt: 1, rimop: 1 },
};
/** 3차 '전체 고르게' 시작 값: 대표가 진하기 단계 시안에서 고름(12-10) — 밝음 30% · 어둠 50%.
 *  글자 대비 4.5:1을 모두 넘는 가장 옅은 값(밝음 50% · 어둠 70%, contrast2 실측)보다 옅다 → 그림 위 글자 대비 미측정 */
const DEFAULT_OV_EVEN = {
  light: { op: 0.2, opt: 0.3, rimop: 0.2 },
  dark: { op: 0.35, opt: 0.5, rimop: 0.35 },
  game: { op: 1, opt: 1, rimop: 1 },
};
/** 손잡이 시작 값 (추천 한 벌) */
export const DEFAULTS = { profile: 'circle', dir: 'in', edge: 0.3, cap: 32, scale: 1, blur: 1, ca: 0 };
const PROFILE_NAMES = ['squircle', 'circle', 'smooth', 'linear'];

const ovNum = (k) => (params.has(k) ? num(k, 0) : null); // null이면 테마 시작 값
export const state = {
  theme: ['light', 'dark', 'game'].includes(params.get('theme')) ? params.get('theme') : 'light',
  op: ovNum('op'),
  opt: ovNum('opt'),
  rimop: ovNum('rimop'),
  profile: PROFILE_NAMES.includes(params.get('profile')) ? params.get('profile') : DEFAULTS.profile,
  dir: params.get('dir') === 'out' ? 'out' : DEFAULTS.dir, // in = 안쪽에서 끌어오기, out = 바깥에서
  scale: num('scale', DEFAULTS.scale), // 휘는 세기 = 띠 폭 × scale
  edge: num('edge', DEFAULTS.edge), // 굴절 띠 = 짧은 변 × edge (최대 cap px)
  cap: num('cap', DEFAULTS.cap),
  blur: num('blur', DEFAULTS.blur),
  ca: num('ca', DEFAULTS.ca), // 색수차(px)
  ladder: params.get('ladder') === '1', // 흐림 1~10 단계 비교 화면
  strength: params.get('strength') === '1', // 판 진하기 단계 비교 화면 (12-10 대표)
  tab: params.get('tab') === 'photo' ? 'photo' : 'now',
  fill: params.get('fill') === 'center' ? 'center' : 'even', // even = 유리 전체 같은 진하기(3차 시작), center = 2차 가운데 판
  ref: params.get('ref') === '1',
  w: num('w', 0), // 무대 폭 고정(0이면 화면에 맞춤)
  perf: params.has('perf') ? num('perf', 0) : null,
  perfKind: params.get('kind') === 'now' ? 'now' : 'new',
  force: params.get('force') || '', // 'fallback'이면 대체 화면 강제
};
const ovOf = (k) => (state[k] ?? (state.fill === 'even' ? DEFAULT_OV_EVEN : DEFAULT_OV)[state.theme][k]);
const opOf = () => ovOf('op');

// ───────────────────────── 1. 굴절 맵 ─────────────────────────

const N_GLASS = 1.5; // 굴절률
const LUT_N = 256;
/**
 * 띠 안 위치 x(0 = 맨 가장자리, 1 = 띠 안쪽 끝)별 밀림 비율(0~1). 가장자리에서 가장 크고 띠 끝에서 0.
 * - squircle(1차): 윗면 h = (1-(1-x)^4)^(1/4) + Snell(sinθ = n·sinθr), 밀림 = tan(θ-θr).
 *   맨 끝 몇 %에서 급히 떨어져 띠 대부분이 거의 0이다(1차에서 굴절이 안 보인 원인).
 * - circle: 윗면 h = √(1-(1-x)²) + Snell. 띠 30% 지점에서도 약 0.27이 남는다.
 * - smooth: m = (1-x)²,  linear: m = 1-x  (모양만 정한 단순 곡선)
 */
function snellProfile(slopeOf) {
  const out = new Float32Array(LUT_N + 1);
  let max = 0;
  for (let i = 0; i <= LUT_N; i++) {
    const slope = slopeOf(Math.max(i / LUT_N, 1e-4));
    const th = Math.atan(slope);
    const tr = Math.asin(Math.sin(th) / N_GLASS);
    out[i] = Math.tan(th - tr);
    if (out[i] > max) max = out[i];
  }
  for (let i = 0; i <= LUT_N; i++) out[i] /= max;
  return out;
}
function simpleProfile(f) {
  const out = new Float32Array(LUT_N + 1);
  for (let i = 0; i <= LUT_N; i++) out[i] = f(i / LUT_N);
  return out;
}
const PROFILES = {
  squircle: snellProfile((x) => {
    const a = 1 - x;
    const inner = 1 - a ** 4;
    return inner <= 0 ? 1e4 : a ** 3 / inner ** 0.75;
  }),
  circle: snellProfile((x) => {
    const a = 1 - x;
    const inner = 1 - a * a;
    return inner <= 0 ? 1e4 : a / Math.sqrt(inner);
  }),
  smooth: simpleProfile((x) => (1 - x) ** 2),
  linear: simpleProfile((x) => 1 - x),
};

const mapCanvas = document.createElement('canvas');
const mapCtx = mapCanvas.getContext('2d', { willReadFrequently: true });

/**
 * 변위 맵 이미지 주소를 만든다. 크기·둥글기·띠 폭·세기를 받아 data URL을 돌려준다.
 * R = x 밀림, G = y 밀림 (128 = 0). feDisplacementMap의 scale은 2 × strength로 써야 한다.
 * dir='in': 뒤 그림을 안쪽(가운데 쪽)에서 끌어온다 → 볼록 렌즈처럼 가장자리에 안쪽 내용이 눌려 보이고,
 *   밀림이 그 지점의 깊이보다 커지면(scale이 크면) 안쪽 내용이 뒤집혀 보인다.
 * dir='out': 바깥에서 끌어온다(유리 밖 뒤 그림이 가장자리로 들어옴).
 */
export function makeRefractionMap({ w, h, radius, band, strength, dpr = 1, profile = state.profile, dir = state.dir }) {
  const PROFILE = PROFILES[profile] ?? PROFILES.circle;
  const sgn = dir === 'out' ? 1 : -1;
  const W = Math.max(1, Math.round(w * dpr));
  const H = Math.max(1, Math.round(h * dpr));
  mapCanvas.width = W;
  mapCanvas.height = H;
  const img = mapCtx.createImageData(W, H);
  const d8 = img.data;
  const r = Math.min(radius, w / 2, h / 2);
  const hx = w / 2 - r;
  const hy = h / 2 - r;
  for (let py = 0; py < H; py++) {
    const y = (py + 0.5) / dpr - h / 2;
    const ay = Math.abs(y);
    const sy = y < 0 ? -1 : 1;
    for (let px = 0; px < W; px++) {
      const x = (px + 0.5) / dpr - w / 2;
      const ax = Math.abs(x);
      const qx = ax - hx;
      const qy = ay - hy;
      let dist; // 둥근 사각형까지의 부호 거리(안쪽 음수)
      let nx; // 바깥 방향 법선
      let ny;
      if (qx > 0 && qy > 0) {
        const L = Math.hypot(qx, qy);
        dist = L - r;
        nx = (qx / L) * (x < 0 ? -1 : 1);
        ny = (qy / L) * sy;
      } else if (qx > qy) {
        dist = qx - r;
        nx = x < 0 ? -1 : 1;
        ny = 0;
      } else {
        dist = qy - r;
        nx = 0;
        ny = sy;
      }
      const depth = -dist;
      let R = 128;
      let G = 128;
      if (depth >= 0 && depth < band) {
        const m = PROFILE[Math.round((depth / band) * LUT_N)]; // 0~1
        // 밀림 = ±법선 × m × strength → 정규화하면 ±법선 × m
        R = 128 + sgn * nx * m * 127;
        G = 128 + sgn * ny * m * 127;
      }
      const o = (py * W + px) * 4;
      d8[o] = R;
      d8[o + 1] = G;
      d8[o + 2] = 128;
      d8[o + 3] = 255;
    }
  }
  mapCtx.putImageData(img, 0, 0);
  return mapCanvas.toDataURL('image/png');
}

/** 짧은 변 × edge, 최소 8px·최대 cap px. 알약은 edge 0.5면 전체가 굽은 면, 큰 판(모달·메뉴)은 cap에서 멈춘다. */
export function bandFor(w, h) {
  return Math.max(8, Math.min(state.cap, Math.min(w, h) * state.edge));
}

// ───────────────────────── 2. 필터 연결 ─────────────────────────
// backdrop-filter: url(#굴절) blur() saturate() — 굴절(+색수차)은 SVG, 흐림·색 보정은 CSS 함수로 잇는다.
// 흐림을 SVG feGaussianBlur로 넣으면 필터 영역 밖이 투명으로 들어와 가장자리가 어둡게 번진다.
// CSS blur()는 가장자리를 거울처럼 채워 이 문제가 없다. 가장자리 빛은 덮개 위에 보여야 해서 inset 그림자로 둔다.

const SVGNS = 'http://www.w3.org/2000/svg';
const defs = (() => {
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.position = 'absolute';
  svg.setAttribute('aria-hidden', 'true');
  const d = document.createElementNS(SVGNS, 'defs');
  svg.appendChild(d);
  document.body.appendChild(svg);
  return d;
})();

const filterCache = new Map(); // key → filter id (크기별 저장)
let filterSeq = 0;

function el(tag, attrs, parent) {
  const n = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  parent?.appendChild(n);
  return n;
}

function filterFor(w, h, radius) {
  const band = bandFor(w, h);
  const strength = band * state.scale;
  const ca = state.ca;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const key = `${w}x${h}|r${radius}|b${band.toFixed(2)}|s${strength.toFixed(2)}|ca${ca}|d${dpr}|${state.profile}|${state.dir}`;
  const hit = filterCache.get(key);
  if (hit) return hit;
  const id = `lgf${++filterSeq}`;
  const f = el('filter', {
    id,
    x: 0, y: 0, width: w, height: h,
    filterUnits: 'userSpaceOnUse',
    primitiveUnits: 'userSpaceOnUse',
    'color-interpolation-filters': 'sRGB',
  }, defs);
  const href = makeRefractionMap({ w, h, radius, band, strength, dpr });
  el('feImage', { href, x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'map' }, f);
  if (ca > 0) {
    // 색수차: 빨강은 조금 더, 파랑은 조금 덜 휘게 해 세 장을 더한다.
    const ch = [['R', strength + ca, '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0'],
      ['G', strength, '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0'],
      ['B', Math.max(0, strength - ca), '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0']];
    for (const [c, s, m] of ch) {
      el('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: 2 * s, xChannelSelector: 'R', yChannelSelector: 'G', result: `d${c}` }, f);
      el('feColorMatrix', { in: `d${c}`, type: 'matrix', values: m, result: `c${c}` }, f);
    }
    el('feComposite', { in: 'cR', in2: 'cG', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0, result: 'rg' }, f);
    el('feComposite', { in: 'rg', in2: 'cB', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0, result: 'out' }, f);
  } else {
    el('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: 2 * strength, xChannelSelector: 'R', yChannelSelector: 'G', result: 'out' }, f);
  }
  filterCache.set(key, id);
  return id;
}

function clearFilters() {
  filterCache.clear();
  defs.replaceChildren();
}

// ───────────────────────── 3. 대체 판정 ─────────────────────────

/** 굴절을 켤지 한 곳에서 정한다. 아니면 지금 흐림 유리로 돌린다. */
export function glassMode() {
  if (state.force === 'fallback') return { refract: false, reason: '강제(force=fallback)' };
  if (state.theme === 'game') return { refract: false, reason: '게임 테마' };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return { refract: false, reason: '움직임 줄이기' };
  const brands = navigator.userAgentData?.brands?.map((b) => b.brand).join(' ') ?? '';
  const chromium = /Chromium|Google Chrome|Electron/.test(brands) || /Electron\//.test(navigator.userAgent);
  const supports = CSS.supports('backdrop-filter', 'url(#a)');
  if (!chromium || !supports) return { refract: false, reason: '기능 미지원(크롬 계열 아님)' };
  return { refract: true, reason: '굴절 켜짐' };
}

// ───────────────────────── 4. 크기 변화 → 맵 다시 만들기 ─────────────────────────

const dirty = new Set();
let rafQueued = false;
let mode = glassMode();

function applyRefraction(node) {
  const w = Math.round(node.offsetWidth);
  const h = Math.round(node.offsetHeight);
  if (!w || !h) return;
  const radius = parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0;
  const r = Math.min(radius, w / 2, h / 2);
  const id = filterFor(w, h, r);
  // 덮개 가운데 판(::before)을 띠 안쪽으로 들여 놓는다 → 띠 쪽은 옅은 덮개라 휨이 보이고, 가운데는 글이 읽힌다.
  const band = bandFor(w, h);
  const ins = Math.min(band * 0.5, Math.min(w, h) * 0.25);
  node.style.setProperty('--ins', `${ins.toFixed(1)}px`);
  node.style.setProperty('--ir', `${Math.max(0, r - ins).toFixed(1)}px`);
  node.style.setProperty('--fea', `${(band * 0.35).toFixed(1)}px`);
  const blur = node.closest('[data-blur]')?.dataset.blur ?? state.blur; // 흐림 단계 화면은 무대마다 다름
  const css = `url(#${id}) blur(${blur}px) saturate(1.4)`;
  node.style.backdropFilter = css;
  node.dataset.filter = id;
}

function flush() {
  rafQueued = false;
  for (const n of dirty) {
    if (mode.refract) applyRefraction(n);
    else node0(n);
  }
  dirty.clear();
}
function node0(n) {
  n.style.backdropFilter = '';
  delete n.dataset.filter;
}
function markDirty(n) {
  dirty.add(n);
  if (!rafQueued) {
    rafQueued = true;
    requestAnimationFrame(flush); // 한 프레임에 한 번만
  }
}

const ro = new ResizeObserver((entries) => {
  for (const e of entries) markDirty(e.target);
});

function refreshAll() {
  mode = glassMode();
  clearFilters();
  document.querySelectorAll('.lgx').forEach((n) => markDirty(n));
  document.documentElement.dataset.refract = mode.refract ? 'on' : 'off';
  const m = document.getElementById('mode-note');
  if (m) m.textContent = mode.reason;
}

// ───────────────────────── 5. 화면 만들기 ─────────────────────────

const ICON = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  chat: '<path d="M4 5h16v11H8l-4 4z"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>',
  more: '<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>',
  back: '<path d="M15 5 8 12l7 7"/>',
  head: '<path d="M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H4zM17 15h3v5h-3z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  send: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" class="ic" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;

const NAMES = ['김기획', '이디자', '최가독', '박패턴', '한리뷰', '오큐에이', '정리드'];
const LINES = [
  '리퀴드 글래스 기준표를 올렸습니다. 흐림은 2~4px로 줄이고 덮개로 대비를 맞춥니다.',
  '탭바 왼끝 8pt 띠에서 아래 글자가 뒤집혀 비칩니다. 짧은 변의 30% 정도입니다.',
  '굴절 맵은 크기별로 저장해 두고, 크기가 바뀐 프레임에만 다시 그립니다.',
  '게임 테마에서는 유리를 쓰지 않습니다. 판 색 단색으로 돌립니다.',
  '글자 대비 4.5:1 이상인지 흰 바탕·검은 사진·사무실 그림 위에서 잽니다.',
  'Figma · Cursor · design-tools · 1,689 members · 3 tabs',
  '스크롤 중에는 맵을 새로 만들지 않고 끝난 뒤 한 번만 만듭니다.',
];
const SWATCH = ['#E8453C', '#F4B400', '#0F9D58', '#4285F4', '#AB47BC', '#FF7043', '#26C6DA'];

function feedHTML() {
  let s = '<img class="office" src="assets/office-bg.png" alt="">';
  for (let i = 0; i < 46; i++) {
    if (i % 9 === 0) s += `<div class="date">${['어제', '12월 9일', '12월 8일', '12월 7일', '12월 6일', '12월 5일'][i / 9 | 0]}</div>`;
    const c = SWATCH[i % SWATCH.length];
    s += `<div class="msg"><span class="av" style="background:${c}">${NAMES[i % 7][0]}</span><div><b>${NAMES[i % 7]}</b> <small>${9 + (i % 9)}:${(i * 7) % 60 < 10 ? '0' : ''}${(i * 7) % 60}</small><p>${LINES[i % LINES.length]}</p>`;
    if (i % 6 === 2) s += '<img class="thumb" src="assets/office-bg.png" alt="">';
    if (i % 6 === 4) s += `<div class="card" style="--c:${c}"><b>designtools.fyi</b><span>Compare design tools across different capabilities.</span></div>`;
    s += '</div></div>';
  }
  return s;
}

function objectsHTML(kind) {
  const g = kind === 'new' ? 'lg lgx' : 'lg lg-now';
  return `
  <nav class="side ${g}" style="--r:22px">
    <div class="side-h">AI Office</div>
    ${['사무실', '대화', '업무 보드', '결재함', '팀', '설정'].map((t, i) => `<a class="${i === 1 ? 'on' : ''}">${t}</a>`).join('')}
  </nav>
  <div class="head">
    <button class="circ ${g}" aria-label="뒤로">${icon('back')}</button>
    <div class="title ${g}"><b># design-tools</b><small>1,689 members · 3 tabs</small></div>
    <button class="circ ${g}" aria-label="듣기">${icon('head')}</button>
  </div>
  <div class="modal ${g}"><b>업무를 보낼까요?</b><p>정리드에게 '리퀴드 글래스 시안'을 맡깁니다.</p><div class="mbtn"><span>취소</span><span class="pri">보내기</span></div></div>
  <div class="composer">
    <div class="field ${g}"><span class="plus">${icon('plus')}</span><span class="ph">메시지 #design-tools</span></div>
    <button class="send ${g}" aria-label="보내기">${icon('send')}</button>
  </div>
  <button class="fab-down ${g}" aria-label="맨 아래로">${icon('down')}</button>
  <div class="dock">
    <nav class="tabbar ${g}">
      ${[['home', '홈'], ['chat', '대화'], ['bell', '알림'], ['more', '더 보기']].map(([n, t], i) => `<a class="${i === 0 ? 'on' : ''}">${icon(n)}<span>${t}</span></a>`).join('')}
    </nav>
    <button class="circ big ${g}" aria-label="찾기">${icon('search')}</button>
  </div>`;
}

function perfObjectsHTML(n, kind) {
  const g = kind === 'new' ? 'lg lgx' : 'lg lg-now';
  let s = '';
  for (let i = 0; i < n; i++) s += `<div class="pp ${g}" data-i="${i}"><b>유리 ${i + 1}</b></div>`;
  return `<div class="pgrid">${s}</div>`;
}

function stageHTML(kind, label, perfN, blur, ov) {
  const st = ov ? ` style="--op:${ov.op};--opt:${ov.opt}"` : '';
  return `<section class="row">
    <h2>${label}</h2>
    <div class="stage" data-kind="${kind}"${blur != null ? ` data-blur="${blur}"` : ''}${st}>
      <div class="scroller">${feedHTML()}</div>
      <div class="layer">${perfN == null ? objectsHTML(kind) : perfObjectsHTML(perfN, kind)}</div>
    </div>
  </section>`;
}

// ───────────────────────── 6. 조절 값 (URL ↔ 화면) ─────────────────────────

function writeURL() {
  const p = new URLSearchParams();
  p.set('theme', state.theme);
  for (const k of ['op', 'opt', 'rimop']) if (state[k] != null) p.set(k, String(state[k]));
  p.set('profile', state.profile);
  p.set('dir', state.dir);
  p.set('scale', String(state.scale));
  p.set('edge', String(state.edge));
  p.set('cap', String(state.cap));
  p.set('blur', String(state.blur));
  p.set('ca', String(state.ca));
  if (state.ladder) p.set('ladder', '1');
  if (state.strength) p.set('strength', '1');
  if (state.tab !== 'now') p.set('tab', state.tab);
  if (state.fill !== 'even') p.set('fill', state.fill);
  if (state.ref) p.set('ref', '1');
  if (state.w) p.set('w', String(state.w));
  if (state.perf != null) { p.set('perf', String(state.perf)); if (state.perfKind === 'now') p.set('kind', 'now'); }
  if (state.force) p.set('force', state.force);
  history.replaceState(null, '', `?${p}`);
  const v = document.getElementById('vals');
  if (v) v.textContent = `profile ${state.profile} · dir ${state.dir} · scale ${state.scale} · edge ${state.edge} · cap ${state.cap}px · blur ${state.blur}px · 덮개 op ${opOf().toFixed(2)} / opt ${ovOf('opt').toFixed(2)} / rimop ${ovOf('rimop').toFixed(2)} · ca ${state.ca}px · 띠 예: 62px 탭바 → ${bandFor(340, 62).toFixed(1)}px, 44px 버튼 → ${bandFor(44, 44).toFixed(1)}px, 모달 → ${bandFor(300, 160).toFixed(1)}px`;
}

function applyVars() {
  const root = document.documentElement;
  root.dataset.mode = state.theme === 'dark' ? 'dark' : 'light';
  root.dataset.skin = state.theme === 'game' ? 'game' : '';
  root.dataset.tab = state.tab;
  root.dataset.fill = state.fill;
  root.dataset.ref = state.ref ? '1' : '';
  root.style.setProperty('--op', String(opOf()));
  root.style.setProperty('--opt', String(ovOf('opt')));
  root.style.setProperty('--rimop', String(ovOf('rimop')));
  root.classList.toggle('ladder', state.ladder || state.strength);
  root.style.setProperty('--nblur', `${state.blur}px`);
  if (state.w) root.style.setProperty('--stage-w', `${state.w}px`);
  else root.style.removeProperty('--stage-w');
  document.querySelectorAll('.stage').forEach((s) => s.classList.toggle('narrow', (state.w || s.clientWidth) < 600));
}

const SLIDERS = [
  ['op', '덮개 가운데', 0, 1, 0.01],
  ['opt', '글 유리 가운데', 0, 1, 0.01],
  ['rimop', '띠 쪽 덮개', 0, 1, 0.01],
  ['scale', '휘는 세기(×띠)', 0, 2.5, 0.05],
  ['edge', '굴절 띠(×짧은 변)', 0.1, 0.5, 0.01],
  ['cap', '띠 상한 px', 12, 60, 1],
  ['blur', '흐림 px', 0, 20, 0.5],
  ['ca', '색수차 px', 0, 3, 0.25],
];

function buildControls() {
  const c = document.getElementById('controls');
  c.innerHTML = `
    <div class="seg" data-k="theme">${[['light', '밝음'], ['dark', '어둠'], ['game', '게임']].map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('')}</div>
    <div class="seg" data-k="tab"><span>선택 탭</span>${[['now', '지금(흰색 밝게)'], ['photo', '사진처럼(살짝 어둡게)']].map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('')}</div>
    <div class="seg" data-k="fill"><span>덮개</span>${[['even', '전체 고르게'], ['center', '가운데 판']].map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('')}</div>
    <div class="seg" data-k="w"><span>폭</span>${[[0, '맞춤'], [1280, '1280'], [390, '390']].map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('')}</div>
    <div class="seg" data-k="profile"><span>밀림 모양</span>${PROFILE_NAMES.map((v) => `<button data-v="${v}">${v}</button>`).join('')}</div>
    <div class="seg" data-k="dir"><span>방향</span>${[['in', '안쪽에서'], ['out', '바깥에서']].map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('')}</div>
    <div class="seg" data-k="view"><span>보기</span>${[['cmp', '비교'], ['ladder', '흐림 1~10'], ['strength', '판 진하기']].map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('')}</div>
    ${SLIDERS.map(([k, t, mi, ma, st]) => `<label>${t} <input type="range" data-k="${k}" min="${mi}" max="${ma}" step="${st}"><output data-o="${k}"></output></label>`).join('')}
    <button id="ref-btn">참고 사진 ${state.ref ? '닫기' : '보기'}</button>
    <button id="reset-btn">시작 값</button>
    <span id="mode-note" class="note"></span>
    <div id="vals" class="note mono"></div>`;
  const sync = () => {
    const view = state.ladder ? 'ladder' : state.strength ? 'strength' : 'cmp';
    c.querySelectorAll('.seg').forEach((s) => s.querySelectorAll('button').forEach((b) => b.classList.toggle('on', String(s.dataset.k === 'view' ? view : state[s.dataset.k]) === b.dataset.v)));
    c.querySelectorAll('input[type=range]').forEach((i) => {
      const v = ['op', 'opt', 'rimop'].includes(i.dataset.k) ? ovOf(i.dataset.k) : state[i.dataset.k];
      i.value = String(v);
      c.querySelector(`[data-o="${i.dataset.k}"]`).textContent = String(+(+v).toFixed(2));
    });
    document.getElementById('ref-btn').textContent = `참고 사진 ${state.ref ? '닫기' : '보기'}`;
  };
  c.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'ref-btn') state.ref = !state.ref;
    else if (b.id === 'reset-btn') Object.assign(state, { op: null, opt: null, rimop: null, ...DEFAULTS });
    else {
      const k = b.parentElement.dataset.k;
      if (k === 'view') { state.ladder = b.dataset.v === 'ladder'; state.strength = b.dataset.v === 'strength'; writeURL(); location.reload(); return; }
      if (k === 'theme' && state.strength) { state.theme = b.dataset.v; writeURL(); location.reload(); return; } // 단계 값이 테마마다 달라 다시 그림
      state[k] = k === 'w' ? +b.dataset.v : b.dataset.v;
      if (k === 'theme' || k === 'fill') Object.assign(state, { op: null, opt: null, rimop: null });
    }
    sync(); applyVars(); writeURL(); refreshAll();
  });
  c.addEventListener('input', (e) => {
    const i = e.target;
    if (!i.dataset?.k) return;
    state[i.dataset.k] = +i.value;
    sync(); applyVars(); writeURL();
    if (!['op', 'opt', 'rimop', 'blur'].includes(i.dataset.k)) refreshAll();
    else document.querySelectorAll('.lgx').forEach((n) => markDirty(n)); // 흐림만: 저장된 맵 그대로
  });
  sync();
}

// ───────────────────────── 7. 측정 도구 (자동 측정 스크립트가 부른다) ─────────────────────────

/** 같은 속도(px/s)로 스크롤하며 프레임 간격을 잰다. */
window.__measure = (seconds = 5, speed = 600) => new Promise((resolve) => {
  const sc = [...document.querySelectorAll('.scroller')];
  const max = sc[0].scrollHeight - sc[0].clientHeight;
  const times = [];
  let t0 = null;
  let last = null;
  let pos = 0;
  let dir = 1;
  const step = (t) => {
    if (t0 == null) { t0 = t; last = t; }
    const dt = t - last;
    if (dt > 0) times.push(dt);
    pos += dir * speed * dt / 1000;
    if (pos > max) { pos = max; dir = -1; }
    if (pos < 0) { pos = 0; dir = 1; }
    sc.forEach((s) => { s.scrollTop = pos; });
    last = t;
    if (t - t0 < seconds * 1000) requestAnimationFrame(step);
    else {
      times.shift();
      const sorted = [...times].sort((a, b) => a - b);
      const avg = times.reduce((a, b) => a + b, 0) / times.length;
      const p95 = sorted[Math.floor(sorted.length * 0.95)];
      const long = times.filter((x) => x > 1000 / 50).length; // 20ms 넘는 프레임
      resolve({ frames: times.length, fps: +(1000 / avg).toFixed(1), p95ms: +p95.toFixed(1), slowPct: +(100 * long / times.length).toFixed(1) });
    }
  };
  requestAnimationFrame(step);
});

/** 글자 대비 측정용: 유리 위 글자가 있는 곳 목록(화면 좌표)과 글자색 */
window.__textTargets = () => [...document.querySelectorAll('.stage[data-kind="new"] .lgx')].flatMap((g) => {
  const out = [];
  // 글자가 직접 든 가장 안쪽 요소만(버튼처럼 불투명한 바탕 위 글자는 뺀다)
  g.querySelectorAll('b, small, span, a, p').forEach((t) => {
    if (t.children.length || t.closest('.mbtn, .plus') || !t.textContent.trim()) return;
    const r = t.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const cs = getComputedStyle(t);
    out.push({ name: `${g.className.split(' ')[0]}:${t.textContent.trim().slice(0, 12)}`, x: r.x, y: r.y, w: r.width, h: r.height, color: cs.color, alpha: +cs.opacity });
  });
  return out;
});

/** 대비 측정 때 글자만 숨긴다(뒤 유리 색만 남김). */
window.__hideText = (on) => document.documentElement.classList.toggle('hide-text', on);
window.__scrollTo = (y) => document.querySelectorAll('.scroller').forEach((s) => { s.scrollTop = y; });

// ───────────────────────── 8. 시작 ─────────────────────────

function init() {
  const main = document.getElementById('stages');
  if (state.perf != null) {
    main.innerHTML = stageHTML(state.perfKind, `성능 측정 — ${state.perfKind === 'new' ? '새 유리' : '지금 유리'} ${state.perf}개`, state.perf);
    document.documentElement.classList.add('perf');
  } else if (state.ladder) {
    // 흐림 1~10px 단계 비교 (대표 요청 12-10). 굴절 값은 같고 흐림만 다르다. 390폭 고정.
    state.w = 390;
    main.innerHTML = Array.from({ length: 10 }, (_, i) => stageHTML('new', `흐림 ${i + 1}px`, null, i + 1)).join('');
  } else if (state.strength) {
    // 판 진하기 단계 비교 (대표 요청 12-10). 굴절·흐림은 같고 덮개 진하기만 다르다. 390폭 고정.
    // opt = 글 있는 유리(탭바·입력칸·제목·모달), op = 글 없는 유리(동그라미 버튼). 시작 값 = 글자 기준(4.5:1) 넘는 가장 옅은 값
    state.w = 390;
    const base = DEFAULT_OV_EVEN[state.theme];
    const steps = state.theme === 'dark' ? [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9] : [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8];
    main.innerHTML = steps.map((opt, i) => {
      const ov = { opt, op: +Math.max(0, opt - (base.opt - base.op)).toFixed(2) };
      const tag = Math.abs(opt - base.opt) < 1e-6 ? ' ← 지금 시작 값' : '';
      return stageHTML('new', `${i + 1}단계 — 진하기 ${Math.round(opt * 100)}%${tag}`, null, null, ov);
    }).join('');
  } else {
    main.innerHTML = stageHTML('now', '지금 유리 — 흐림만 (index.css 값)', null) + stageHTML('new', '새 유리 — 굴절 (시작 값)', null);
  }
  // 두 줄을 같이 스크롤
  const sc = [...document.querySelectorAll('.scroller')];
  sc.forEach((s) => s.addEventListener('scroll', () => sc.forEach((o) => { if (o !== s && Math.abs(o.scrollTop - s.scrollTop) > 1) o.scrollTop = s.scrollTop; }), { passive: true }));
  buildControls();
  applyVars();
  writeURL();
  document.querySelectorAll('.lgx').forEach((n) => ro.observe(n));
  refreshAll();
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', refreshAll);
  window.__ready = new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))));
}

init();
