// 리퀴드 글래스 굴절 (87절, 12-10 대표 확정 — 시안 docs/design/liquid-refraction.html·.js를 앱에 옮김)
// 작은 떠 있는 유리(폰 탭바·새 업무 동그라미·머리 동그라미 버튼·대화 입력칸과 ＋·맨 아래로·확인 창)에
// 크기별 변위 맵(canvas) → SVG feImage + feDisplacementMap 필터를 만들어 CSS 변수 --lg-rf(url(#id))로 넘긴다.
// 색·흐림·가장자리는 index.css ⑧ 굴절 유리 구역이 html[data-refract='on']일 때만 칠한다.
// 굴절을 못 쓰는 환경(게임 테마·움직임/투명도 줄이기·대비 높이기·크롬 계열 아님)은 data-refract='off' → 지금 흐림 유리 그대로.

/** 굴절을 거는 곳. 쓰는 곳이 표시한 lgx-field(입력칸)·lgx-bare(글 없는 동그라미) + 공통 부품 선택자 */
export const REFRACT_SELECTOR = [
  '.phone-tabbar > .glass-lg',
  '.glass.glass-btn',
  '.lgx-field',
  '.lgx-bare',
  "[data-slot='dialog'][data-dlg-confirm]:not([data-tall])",
  // 95절(12-11 대표 지시 '투명도까지 똑같게'): index.css ⑩의 떠 있는 유리 전부 — 입력칸과 같은 굴절
  '.glass-field:not(.lgx-field, .lgx-bare, .dialog-surface *)',
  '.glass-select:not(.dialog-surface *)',
  '.lg-plate',
  "[data-slot='chip']:not(:is([data-slot='dialog'], .glass-panel, .glass-menu, .glass, .lg-plate) *)",
  ":is(.page-actions, .pc-header, [data-layer-root='float']) :is([data-slot='button'][data-variant]:not([data-variant='default']), [data-slot='input'], [data-slot='select'], .help-button):not(.glass *)",
  // 브라우저 칸(폰의 위·아래 막대 포함)은 큰 판인 데다 안의 그림이 초당 60번 바뀐다 — 굴절을 걸면 앱 화면 전체가 초당 30번으로 느려진다 (12-23 측정)
  '.glass:not(.glass-btn, .glass-strong, [data-browser-pane] *)',
  // 메뉴는 확인 창(바텀시트) 규칙 — 같은 굴절 (12-11 대표 결정)
  '.glass-menu:not(.lg-dark)',
  // 큰 판(.glass-panel — 큰 작업 창·시트·서랍)은 굴절 제외: 변위 지도를 굽고 크기 변화마다 다시 굽는 비용이 커서 흐림만 쓴다
].join(',')

// 시안 DEFAULTS와 같은 값: 밀림 모양 circle · 안쪽에서 끌어오기 · 띠 = 짧은 변 × .3(8~32px) · 세기 = 띠 × 1
const EDGE = 0.3
const CAP = 32
const SCALE = 1
const N_GLASS = 1.5
const LUT_N = 256
/** 창 크기 끌기·입력칸 높이 변화가 멈춘 뒤 한 번만 맵을 다시 만든다 */
const SETTLE_MS = 120

/** 띠 안 위치(0 = 가장자리, 1 = 띠 안쪽 끝)별 밀림 비율. 둥근 윗면 h = √(1-(1-x)²) + 스넬 굴절 */
const PROFILE = (() => {
  const out = new Float32Array(LUT_N + 1)
  let max = 0
  for (let i = 0; i <= LUT_N; i++) {
    const a = 1 - Math.max(i / LUT_N, 1e-4)
    const inner = 1 - a * a
    const th = Math.atan(inner <= 0 ? 1e4 : a / Math.sqrt(inner))
    const tr = Math.asin(Math.sin(th) / N_GLASS)
    out[i] = Math.tan(th - tr)
    if (out[i] > max) max = out[i]
  }
  for (let i = 0; i <= LUT_N; i++) out[i] /= max
  return out
})()

export const bandFor = (w: number, h: number) => Math.max(8, Math.min(CAP, Math.min(w, h) * EDGE))

/** 둥근 사각형 변위 맵 PNG 주소. R = x 밀림, G = y 밀림(128 = 0), 안쪽에서 끌어오는 볼록 렌즈 */
export function makeRefractionMap(w: number, h: number, radius: number, band: number, dpr: number): string {
  const W = Math.max(1, Math.round(w * dpr))
  const H = Math.max(1, Math.round(h * dpr))
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  const img = ctx.createImageData(W, H)
  const d8 = img.data
  const r = Math.min(radius, w / 2, h / 2)
  const hx = w / 2 - r
  const hy = h / 2 - r
  for (let py = 0; py < H; py++) {
    const y = (py + 0.5) / dpr - h / 2
    const ay = Math.abs(y)
    const sy = y < 0 ? -1 : 1
    for (let px = 0; px < W; px++) {
      const x = (px + 0.5) / dpr - w / 2
      const qx = Math.abs(x) - hx
      const qy = ay - hy
      let dist: number
      let nx: number
      let ny: number
      if (qx > 0 && qy > 0) {
        const L = Math.hypot(qx, qy)
        dist = L - r
        nx = (qx / L) * (x < 0 ? -1 : 1)
        ny = (qy / L) * sy
      } else if (qx > qy) {
        dist = qx - r
        nx = x < 0 ? -1 : 1
        ny = 0
      } else {
        dist = qy - r
        nx = 0
        ny = sy
      }
      const depth = -dist
      let R = 128
      let G = 128
      if (depth >= 0 && depth < band) {
        const m = PROFILE[Math.round((depth / band) * LUT_N)]
        R = 128 - nx * m * 127
        G = 128 - ny * m * 127
      }
      const o = (py * W + px) * 4
      d8[o] = R
      d8[o + 1] = G
      d8[o + 2] = 128
      d8[o + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL('image/png')
}

/** 굴절을 켤지 한 곳에서 정한다 (시안 glassMode와 같은 규칙 + 앱의 투명도 줄이기·대비 높이기 대체 규칙) */
export function canRefract(): boolean {
  if (document.documentElement.dataset.skin === 'game') return false
  // 투명도 줄이기(설정·기기)·대비 높이기는 <html data-solid> 하나로 (lib/uiTheme paintSolid, 114절)
  if (document.documentElement.hasAttribute('data-solid') || matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  const nav = navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }
  const brands = nav.userAgentData?.brands?.map((b) => b.brand).join(' ') ?? ''
  const isChromium = /Chromium|Google Chrome|Electron/.test(brands) || /Electron\/|Chrome\//.test(navigator.userAgent)
  return isChromium && CSS.supports('backdrop-filter', 'url(#a)')
}

// ── 필터 저장: 같은 크기·둥글기면 한 장을 같이 쓰고, 쓰는 곳이 없어지면 지운다 ──
const SVGNS = 'http://www.w3.org/2000/svg'
type Entry = { id: string; el: SVGFilterElement; refs: number }
const filters = new Map<string, Entry>()
const keyOf = new WeakMap<Element, string>()
let defs: SVGDefsElement | null = null
let seq = 0

function defsEl(): SVGDefsElement {
  if (defs?.isConnected) return defs
  const svg = document.createElementNS(SVGNS, 'svg')
  svg.setAttribute('width', '0')
  svg.setAttribute('height', '0')
  svg.setAttribute('aria-hidden', 'true')
  svg.style.position = 'absolute'
  defs = document.createElementNS(SVGNS, 'defs')
  svg.appendChild(defs)
  document.body.appendChild(svg)
  return defs
}

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent: Element): SVGElementTagNameMap[K] {
  const n = document.createElementNS(SVGNS, tag)
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v))
  parent.appendChild(n)
  return n
}

function acquire(w: number, h: number, r: number): string {
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const key = `${w}x${h}r${r}d${dpr}`
  const hit = filters.get(key)
  if (hit) {
    hit.refs++
    return key
  }
  const band = bandFor(w, h)
  const id = `lgrf${++seq}`
  const f = svgEl('filter', { id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, defsEl())
  svgEl('feImage', { href: makeRefractionMap(w, h, r, band, dpr), x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'map' }, f)
  // feDisplacementMap 밀림 = scale × (값 - .5) → 최대 밀림이 띠 × SCALE이 되게 2배
  svgEl('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: 2 * band * SCALE, xChannelSelector: 'R', yChannelSelector: 'G' }, f)
  filters.set(key, { id, el: f, refs: 1 })
  return key
}

function release(node: Element) {
  const key = keyOf.get(node)
  if (!key) return
  keyOf.delete(node)
  const e = filters.get(key)
  if (e && --e.refs <= 0) {
    e.el.remove()
    filters.delete(key)
  }
}

function apply(node: HTMLElement) {
  const w = Math.round(node.offsetWidth)
  const h = Math.round(node.offsetHeight)
  if (!w || !h || !node.isConnected) return
  const radius = parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0
  const r = Math.round(Math.min(radius, w / 2, h / 2))
  const key = `${w}x${h}r${r}d${Math.min(2, window.devicePixelRatio || 1)}`
  if (keyOf.get(node) === key) return
  release(node)
  const k = acquire(w, h, r)
  keyOf.set(node, k)
  node.style.setProperty('--lg-rf', `url(#${filters.get(k)!.id})`)
}

function clear(node: HTMLElement) {
  release(node)
  node.style.removeProperty('--lg-rf')
}

// ── 크기 변화 → 멈춘 뒤 한 번 다시 만들기 ──
const watched = new Set<HTMLElement>()
const dirty = new Set<HTMLElement>()
let timer = 0
let isOn = false

function flush() {
  timer = 0
  for (const n of dirty) {
    if (!n.isConnected) continue
    if (isOn) apply(n)
    else clear(n)
  }
  dirty.clear()
}

function markDirty(n: HTMLElement, isNow = false) {
  dirty.add(n)
  if (timer) clearTimeout(timer)
  // 처음 나타난 유리는 바로(다음 프레임), 크기 변화는 멈춘 뒤
  timer = window.setTimeout(() => requestAnimationFrame(flush), isNow ? 0 : SETTLE_MS)
}

const ro = new ResizeObserver((entries) => {
  for (const e of entries) markDirty(e.target as HTMLElement)
})

function watch(n: HTMLElement) {
  if (watched.has(n)) return
  watched.add(n)
  ro.observe(n)
  markDirty(n, true)
}

function unwatch(n: HTMLElement) {
  if (!watched.delete(n)) return
  ro.unobserve(n)
  dirty.delete(n)
  release(n)
}

function scan(root: Element, fn: (n: HTMLElement) => void) {
  if (root.matches(REFRACT_SELECTOR)) fn(root as HTMLElement)
  if (root.firstElementChild) root.querySelectorAll<HTMLElement>(REFRACT_SELECTOR).forEach(fn)
}

function refreshMode() {
  isOn = canRefract()
  document.documentElement.dataset.refract = isOn ? 'on' : 'off'
  for (const n of watched) markDirty(n, true)
}

let isStarted = false

/** 앱 시작 때 한 번. 이후 나타나는 유리는 MutationObserver로 찾는다 */
export function startLiquidGlass() {
  if (isStarted || typeof ResizeObserver === 'undefined') return
  isStarted = true
  refreshMode()
  scan(document.body, watch)
  new MutationObserver((records) => {
    for (const rec of records) {
      if (rec.type === 'attributes') {
        // 테마(data-skin)·투명도 줄이기(data-solid) 변경, 또는 창이 긴 시트(data-tall)·확인 창으로 바뀌어 대상에서 빠지거나 들어올 때
        if (rec.target === document.documentElement) refreshMode()
        else if (rec.target instanceof HTMLElement) {
          if (rec.target.matches(REFRACT_SELECTOR)) watch(rec.target)
          else unwatch(rec.target)
        }
        continue
      }
      rec.removedNodes.forEach((n) => n instanceof Element && scan(n, unwatch))
      rec.addedNodes.forEach((n) => n instanceof Element && scan(n, watch))
    }
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-skin', 'data-solid', 'data-tall', 'data-dlg-confirm'] })
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', refreshMode)
}
