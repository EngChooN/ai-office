// 리퀴드 유리 모양 '약' (90절, 12-10 대표 결정 — 시안 docs/design-refresh/feedback-1210/liquid-shape-chat, 원본 src/template.html pathD)
// 끝만 반원인 알약 대신, 모서리가 긴 변으로 끊김 없이 이어지고(superellipse) 위아래 변 가운데가 살짝 솟은 모양을 SVG path로 계산해
// 바탕·흐림·굴절 층(::before)은 clip-path: path()로 오리고, 테두리 빛·바깥 머리선·그림자는 같은 path로 그린 SVG 그림(::after)으로 얹는다.
// 크기가 바뀌면(입력칸 여러 줄) 멈춘 뒤 한 번만 다시 계산한다. 굴절과 같은 조건(html[data-refract='on'])에서만 켜지고,
// 'off'(게임 테마·움직임/투명도 줄이기·대비 높이기·크롬 계열 아님)면 지금 둥근 모양 그대로다. 색·층 규칙은 index.css ⑨.
// 그 밖의 유리 부품(메뉴·창·찾기 칸·칩·선택칸 등, 95절)은 오리지 않고 같은 곡률을 corner-shape로 모서리에만 입힌다(CORNER_SELECTOR)

/** 모양을 입히는 곳: 폰 탭바·새 업무 동그라미, 머리 동그라미·버튼 묶음, 대화 입력칸과 칸 안 ＋·보내기, 맨 아래로, 제목 알약(.lgs) */
export const SHAPE_SELECTOR = ['.phone-tabbar > .glass-lg', '.phone-tabbar > .glass-lg > .mo-thumb', '.glass.glass-btn', '.lgx-field', '.lgx-bare', '.glass-send', '.lgs'].join(',')

/** 나머지 유리 부품 전부(95절, 12-11 대표 지시 '다른 컴포넌트도 단체방 머리·입력칸과 같은 곡률로 전부'): 같은 '약' 곡률을 모서리 모양(corner-shape)으로만 입힌다.
 *  입력칸·선택칸처럼 그림 층(::before·::after)을 못 달거나, 안이 스크롤되는 판·메뉴라 오릴 수 없는 것도 그대로 된다(그림자·흐림·테두리 빛이 모서리를 따라온다).
 *  위아래 변 가운데가 .6~.8px 솟는 것만 빠짐(눈으로 구분 안 되는 크기). 위 SHAPE_SELECTOR에 든 것은 그쪽(오리기)이 먼저 */
export const CORNER_SELECTOR = [
  '.glass',
  '.glass-field',
  '.glass-menu',
  '.glass-panel',
  "[data-slot='dialog']",
  '.glass-select',
  '.glass-primary',
  '.lg-plate',
  '.lg-chip',
  '.lg-on',
  '.lg-switch',
  '.mat-plate',
  "[data-slot='chip']",
  "[data-slot='button'][data-layer='plate']",
  ":is(.page-actions, .pc-header, [data-layer-root='float']) :is([data-slot='button'], [data-slot='input'], [data-slot='select'], .help-button)",
].join(',')
const ALL_SELECTOR = `${SHAPE_SELECTOR},${CORNER_SELECTOR}`

/** 시안 '약' 단계 값 (PRM[k][1]) — rxm: 모서리 가로 길이 배수, n: superellipse 지수, b/sb: 위아래·좌우 변 가운데가 솟는 px */
const LEVEL = {
  pill: { rxm: 1.25, n: 2.3, b: 0.6, sb: 0 },
  circle: { rxm: 1, n: 2.25, b: 0, sb: 0 },
  panel: { rxm: 1.2, n: 3, b: 0.8, sb: 0.5 },
}
type Kind = keyof typeof LEVEL
/** 그림자·바깥 머리선이 그려질 바깥 여백 (::after가 이만큼 크다) */
export const SHAPE_PAD = 18
const SETTLE_MS = 120
const CORNER_STEPS = 36
const EDGE_STEPS = 24

export function kindOf(w: number, h: number, radius: number): Kind {
  const r = Math.min(radius, w / 2, h / 2)
  if (Math.abs(w - h) < 1 && r >= w / 2 - 0.5) return 'circle'
  return r >= h / 2 - 0.5 ? 'pill' : 'panel'
}

/** 시안 pathD를 '약' 하나로 옮김. (0,0)~(w,h) 안에 그리고, 솟은 곳이 정확히 테두리에 닿는다 */
export function shapePath(w: number, h: number, kind: Kind, radius: number): string {
  const p = LEVEL[kind]
  const a = w / 2
  const b = h / 2
  const B = p.b
  const Bx = p.sb
  const a0 = a - Bx
  const b0 = b - B
  let rx: number
  let ry: number
  if (kind === 'pill') {
    ry = b0
    rx = Math.min(a0, b0 * p.rxm)
  } else if (kind === 'circle') {
    rx = a0
    ry = b0
  } else {
    const r = radius * p.rxm
    rx = Math.min(a0, r)
    ry = Math.min(b0, r)
  }
  const e = 2 / p.n
  const corner = (sx: number, sy: number, isReversed: boolean) => {
    const out: [number, number][] = []
    for (let i = 0; i <= CORNER_STEPS; i++) {
      const t = ((i / CORNER_STEPS) * Math.PI) / 2
      out.push([(a0 - rx + rx * Math.pow(Math.cos(t), e)) * sx, (b0 - ry + ry * Math.pow(Math.sin(t), e)) * sy])
    }
    return isReversed ? out.reverse() : out
  }
  const segs = [corner(1, 1, false), corner(-1, 1, true), corner(-1, -1, false), corner(1, -1, true)]
  const pts: [number, number][] = []
  for (let s = 0; s < 4; s++) {
    const cur = segs[s]
    const next = segs[(s + 1) % 4][0]
    pts.push(...cur)
    const last = cur[cur.length - 1]
    for (let j = 1; j < EDGE_STEPS; j++) pts.push([last[0] + ((next[0] - last[0]) * j) / EDGE_STEPS, last[1] + ((next[1] - last[1]) * j) / EDGE_STEPS])
  }
  return (
    'M' +
    pts
      .map(([x, y]) => {
        const X = x * (1 + (Bx / a0) * (1 - Math.min(1, (y / b0) ** 2)))
        const Y = y * (1 + (B / b0) * (1 - Math.min(1, (x / a0) ** 2)))
        return `${(a + X).toFixed(2)} ${(b - Y).toFixed(2)}`
      })
      .join('L') +
    'Z'
  )
}

/** 모서리 모양용 값 — shapePath와 같은 모서리(알약: 가로 1.25배·세로 반, 판: 둥글기 1.2배, 동그라미: 반)를 border-radius(가로 / 세로)로.
 *  모서리마다 원래 둥글기를 따로 받아 붙어 있는 판(위만 둥근 시트 등)의 각진 모서리는 각진 채로 둔다. superellipse 지수 n = 2^K */
export function cornerStyle(w: number, h: number, radii: number[]): { radius: string; shape: string } {
  const max = Math.max(...radii)
  const kind = kindOf(w, h, max)
  const p = LEVEL[kind]
  const shape = `superellipse(${Math.log2(p.n).toFixed(3)})`
  if (kind === 'circle') return { radius: '50%', shape }
  const one = (r: number): [number, number] => {
    if (r <= 0) return [0, 0]
    if (kind === 'pill' && r >= h / 2 - 0.5) return [Math.min(w / 2, (h / 2) * p.rxm), h / 2]
    return [Math.min(w / 2, r * p.rxm), Math.min(h / 2, r * p.rxm)]
  }
  const xy = radii.map(one)
  const f = (v: number) => `${+v.toFixed(2)}px`
  return { radius: `${xy.map((c) => f(c[0])).join(' ')} / ${xy.map((c) => f(c[1])).join(' ')}`, shape }
}

type Rim = { r1: string; r2: string; r3: string; hair: string; sh: string }

/** 테두리 빛(안쪽 1px 기울기 선)·바깥 머리선·아래 그림자를 같은 path로 그린 그림. 그림자·머리선은 모양 바깥만(유리가 비치므로) */
export function rimImage(d: string, w: number, h: number, c: Rim): string {
  const P = SHAPE_PAD
  const W = w + P * 2
  const H = h + P * 2
  const at = `transform="translate(${P} ${P})"`
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<defs><filter id="f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>` +
    `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/><path d="${d}" ${at} fill="#000"/></mask>` +
    // 오리기 틀은 쓰는 쪽(테두리 빛 path)의 translate 뒤 좌표에 놓이므로 틀 자체엔 translate를 또 주지 않는다 — 주면 18px 밀려 오른쪽·아래만 빛이 두 겹으로 굵게 남는다
    `<clipPath id="c"><path d="${d}"/></clipPath>` +
    `<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.r1}"/><stop offset=".5" stop-color="${c.r2}"/><stop offset="1" stop-color="${c.r3}"/></linearGradient></defs>` +
    `<g mask="url(#m)"><path d="${d}" transform="translate(${P} ${P + 3})" fill="${c.sh}" filter="url(#f)"/><path d="${d}" ${at} fill="none" stroke="${c.hair}" stroke-width="1.2"/></g>` +
    `<path d="${d}" ${at} fill="none" stroke="url(#g)" stroke-width="2" clip-path="url(#c)"/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

// ── 붙이기: 크기·둥글기·색이 같으면 같은 결과를 쓴다 ──
const cache = new Map<string, { clip: string; rim: string }>()
const keyOf = new WeakMap<Element, string>()

function readRim(node: HTMLElement): Rim {
  const cs = getComputedStyle(node)
  const v = (n: string) => cs.getPropertyValue(n).trim() || 'transparent'
  return { r1: v('--lgs-r1'), r2: v('--lgs-r2'), r3: v('--lgs-r3'), hair: v('--lgs-hair'), sh: v('--lgs-sh') }
}

/** 원래 둥글기 한 모서리(px). 50% 같은 비율은 가로 기준, '가로 세로' 두 값이면 가로 값 */
function radiusPx(v: string, w: number): number {
  const n = parseFloat(v) || 0
  return v.trim().split(' ')[0].endsWith('%') ? (n / 100) * w : n
}

type CornerRead = { w: number; h: number; radii: number[] } | null

/** 원래 크기·둥글기 읽기 — 쓰기(applyCorner)와 나눠 여러 부품을 한 번의 계산으로 읽는다 */
function readCorner(node: HTMLElement): CornerRead {
  const w = Math.round(node.offsetWidth)
  const h = Math.round(node.offsetHeight)
  if (!w || !h) return null
  const cs = getComputedStyle(node)
  return { w, h, radii: [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => radiusPx(v, w)) }
}

function applyCorner(node: HTMLElement, r: CornerRead) {
  if (!r || Math.max(...r.radii) <= 0) return clearCorner(node)
  const key = `c${r.w}x${r.h}r${r.radii.map(Math.round).join(',')}`
  if (keyOf.get(node) !== key) {
    const s = cornerStyle(r.w, r.h, r.radii)
    keyOf.set(node, key)
    node.style.setProperty('--lgs-br', s.radius)
    node.style.setProperty('--lgs-cs', s.shape)
  }
  node.dataset.lgsCorner = ''
}

function clearCorner(node: HTMLElement) {
  keyOf.delete(node)
  node.style.removeProperty('--lgs-br')
  node.style.removeProperty('--lgs-cs')
  delete node.dataset.lgsCorner
}

function apply(node: HTMLElement) {
  const w = Math.round(node.offsetWidth)
  const h = Math.round(node.offsetHeight)
  if (!w || !h || !node.isConnected) return
  const radius = parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0
  const kind = kindOf(w, h, radius)
  const c = readRim(node)
  const key = `${w}x${h}r${Math.round(radius)}${kind}|${c.r1}|${c.r2}|${c.r3}|${c.hair}|${c.sh}`
  if (keyOf.get(node) === key) return
  let hit = cache.get(key)
  if (!hit) {
    const d = shapePath(w, h, kind, Math.min(radius, w / 2, h / 2))
    hit = { clip: `path('${d}')`, rim: rimImage(d, w, h, c) }
    // 창 크기를 끌며 생긴 옛 크기들이 쌓이지 않게 적당히 비운다
    if (cache.size > 200) cache.clear()
    cache.set(key, hit)
  }
  keyOf.set(node, key)
  node.style.setProperty('--lg-clip', hit.clip)
  node.style.setProperty('--lg-rim', hit.rim)
  node.dataset.lgsOn = ''
}

function clear(node: HTMLElement) {
  clearCorner(node)
  node.style.removeProperty('--lg-clip')
  node.style.removeProperty('--lg-rim')
  delete node.dataset.lgsOn
}

// ── 크기·상태 변화 → 멈춘 뒤 한 번 다시 계산 ──
const watched = new Set<HTMLElement>()
const dirty = new Set<HTMLElement>()
let timer = 0
let isOn = false

function flush() {
  timer = 0
  const nodes = [...dirty].filter((n) => n.isConnected)
  dirty.clear()
  if (!isOn) return nodes.forEach(clear)
  // 모서리 모양 부품: 입힌 값을 모두 뗀 뒤(쓰기) 원래 둥글기를 한꺼번에 읽고(읽기) 다시 입힌다 — 부품마다 다시 계산하지 않게
  const corner = nodes.filter((n) => !n.matches(SHAPE_SELECTOR))
  corner.forEach((n) => delete n.dataset.lgsCorner)
  const reads = corner.map(readCorner)
  corner.forEach((n, i) => applyCorner(n, reads[i]))
  nodes.filter((n) => n.matches(SHAPE_SELECTOR)).forEach(apply)
}

function markDirty(n: HTMLElement, isNow = false) {
  dirty.add(n)
  if (timer) clearTimeout(timer)
  timer = window.setTimeout(() => requestAnimationFrame(flush), isNow ? 0 : SETTLE_MS)
}

const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((entries) => entries.forEach((e) => markDirty(e.target as HTMLElement)))

function watch(n: HTMLElement) {
  if (watched.has(n)) return
  watched.add(n)
  ro?.observe(n)
  markDirty(n, true)
}

function unwatch(n: HTMLElement) {
  if (!watched.delete(n)) return
  ro?.unobserve(n)
  dirty.delete(n)
  clear(n)
}

function scan(root: Element, fn: (n: HTMLElement) => void) {
  if (root.matches(ALL_SELECTOR)) fn(root as HTMLElement)
  if (root.firstElementChild) root.querySelectorAll<HTMLElement>(ALL_SELECTOR).forEach(fn)
}

function refreshAll() {
  isOn = document.documentElement.dataset.refract === 'on'
  for (const n of watched) markDirty(n, true)
}

let isStarted = false

/** 앱 시작 때 한 번 (startLiquidGlass 뒤 — data-refract를 그쪽이 정한다) */
export function startLiquidShape() {
  if (isStarted || !ro) return
  isStarted = true
  refreshAll()
  scan(document.body, watch)
  new MutationObserver((records) => {
    for (const rec of records) {
      if (rec.type === 'attributes') {
        const el = rec.target
        // 굴절 켜짐/꺼짐·밝음/어둠이 바뀌면 모두, 보내기 켜짐/꺼짐·＋ 메뉴 열림처럼 색이 바뀌는 상태는 그 부품만.
        // class는 고른 칸(.lg-on)처럼 클래스로 유리가 되고 빠지는 부품 때문에 본다
        if (el === document.documentElement) {
          if (rec.attributeName !== 'class') refreshAll()
        }
        else if (el instanceof HTMLElement) {
          if (el.matches(ALL_SELECTOR)) {
            if (watched.has(el)) markDirty(el, true)
            else watch(el)
          } else unwatch(el)
        }
        continue
      }
      rec.removedNodes.forEach((n) => n instanceof Element && scan(n, unwatch))
      rec.addedNodes.forEach((n) => n instanceof Element && scan(n, watch))
    }
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-refract', 'data-mode', 'data-skin', 'disabled', 'aria-expanded', 'aria-pressed', 'class'] })
}
