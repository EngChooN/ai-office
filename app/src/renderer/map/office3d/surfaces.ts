// 3D 사무실 바닥 무늬 — 그림 파일 없이 캔버스에 그려 반복해 깐다
import * as T from 'three'

/** 한 칸을 그리는 점 수 */
export const PX = 56
type Random = () => number
type Draw = (g: CanvasRenderingContext2D, r: Random) => void

/** 늘 같은 순서로 나오는 난수 — 볼 때마다 무늬가 바뀌지 않게 */
export const seededRandom = (seed: number): Random => {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export const makeCanvas = (w: number, h: number, draw: Draw = () => {}) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (!g) throw new Error('2d canvas unavailable')
  draw(g, seededRandom(w + h))
  return c
}
const tile = makeCanvas
const fuzz = (base: string, cs: string[], n: number, len: number) =>
  tile(512, 512, (g, r) => {
    g.fillStyle = base
    g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < n; i++) {
      g.strokeStyle = cs[i % cs.length]
      g.globalAlpha = 0.25 + r() * 0.45
      g.lineWidth = 1 + r() * 1.5
      const x = r() * 512
      const y = r() * 512
      const a = r() * 6.3
      const l = len * r()
      for (const o of [0, x > 490 ? -512 : 512]) {
        g.beginPath()
        g.moveTo(x + o, y)
        g.lineTo(x + o + Math.cos(a) * l, y + Math.sin(a) * l)
        g.stroke()
      }
    }
  })
const carpet = (a: string, b: string, c: string) =>
  tile(112, 112, (g, r) => {
    for (const [x, y, q] of [[0, 0, a], [56, 0, b], [0, 56, b], [56, 56, a]] as const) {
      g.fillStyle = q
      g.fillRect(x, y, 56, 56)
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = i % 2 ? c : '#ffffff'
      g.globalAlpha = 0.045
      g.fillRect(r() * 112, r() * 112, 2, 2)
    }
  })
const checker = (a: string, b: string, n: number) =>
  tile(n * 4, n * 4, (g) => {
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        g.fillStyle = (x + y) % 2 ? a : b
        g.fillRect(x * n, y * n, n, n)
      }
  })

export const makeTiles = () => {
  const tiles = {
      lawn: fuzz('#e4f0e1', ['#e0eddc', '#e8f3e5', '#ebf5e9', '#dfecdb'], 2600, 12), wild: fuzz('#deecda', ['#daead6', '#e3f0df', '#d8e8d3'], 2400, 12),
      grey: carpet('#f5f7fa', '#f1f3f7', '#8a97aa'), warm: carpet('#f9f8f9', '#f6f5f6', '#b9a9a6'), sand: carpet('#f9f9f7', '#f6f6f3', '#b7b19c'), violet: carpet('#f7f7fc', '#f4f4fa', '#a6a0cc'), blue: carpet('#f3f7fc', '#eff4fa', '#8fa9c8'), green: carpet('#f5f9f7', '#f1f6f3', '#96b4a2'), red: carpet('#f7f6f6', '#f3f2f2', '#a8a09c'),
      wood: tile(224, 224, (g, r) => { const c = ['#f8f4ee', '#f5f0e9', '#faf7f2', '#f3eee6']; for (let y = 0; y < 8; y++) for (let x = -1; x < 3; x++) { const o = (y % 3) * 37; g.fillStyle = c[Math.floor(r() * 4)]; g.fillRect(x * 112 + o, y * 28, 111, 27); g.fillStyle = '#ddd4c8'; g.globalAlpha = 0.45; g.fillRect(x * 112 + o + 111, y * 28, 1.4, 28); g.fillRect(x * 112 + o, y * 28 + 27, 112, 1.2); g.globalAlpha = 1 } }),
      tile: tile(112, 112, (g) => { g.fillStyle = '#dfe3ea'; g.fillRect(0, 0, 112, 112); for (const [x, y, c] of [[0, 0, '#fbfcfe'], [56, 0, '#f5f7fa'], [0, 56, '#f5f7fa'], [56, 56, '#fbfcfe']] as const) { g.fillStyle = c; g.fillRect(x + 1, y + 1, 54, 54) } }),
      roof: tile(112, 112, (g, q) => { g.fillStyle = '#dde1e8'; g.fillRect(0, 0, 112, 112); for (const [x, y] of [[0, 0], [56, 0], [0, 56], [56, 56]]) { g.fillStyle = ['#f1f3f6', '#edf0f4', '#f5f7f9'][Math.floor(q() * 3)]; g.fillRect(x + 1, y + 1, 54, 54) } }),
      deck: tile(112, 112, (g, q) => { for (let y = 0; y < 8; y++) { g.fillStyle = ['#ecdfcd', '#efe4d4', '#e8d9c5'][Math.floor(q() * 3)]; g.fillRect(0, y * 14, 112, 13); g.fillStyle = '#d0bfa8'; g.fillRect(0, y * 14 + 13, 112, 1) } }),
      terra: tile(224, 224, (g, q) => { g.fillStyle = '#f8f8f9'; g.fillRect(0, 0, 224, 224); for (let i = 0; i < 230; i++) { g.fillStyle = ['#dfe6ef', '#f1d9cf', '#d9e8dd', '#e6dff3', '#e8e2d5'][i % 5]; g.beginPath(); g.ellipse(6 + q() * 212, 6 + q() * 212, 1.5 + q() * 4, 1 + q() * 2.6, q() * 3, 0, 7); g.fill() } }),
      pave: tile(112, 112, (g, r) => { g.fillStyle = '#d3d8e0'; g.fillRect(0, 0, 112, 112); for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) { g.fillStyle = ['#eceff3', '#e6eaef', '#f2f4f7'][Math.floor(r() * 3)]; g.beginPath(); g.roundRect(x * 56 + (y % 2) * 28 + 1.5, y * 28 + 1.5, 53, 25, 4); g.fill(); if (y % 2 && x) { g.beginPath(); g.roundRect(-28 + 1.5, y * 28 + 1.5, 53, 25, 4); g.fill() } } }),
      // ── 상점에서 파는 바닥 (이름 = 물건 번호) ──
      'floor-vinyl': tile(112, 112, (g) => { g.fillStyle = '#f0e8d8'; g.fillRect(0, 0, 112, 112); g.fillStyle = '#ddd0b8'; for (let y = 0; y < 4; y++) { g.fillRect(0, y * 28, 112, 1.5); g.fillRect(y % 2 ? 28 : 84, y * 28, 1.5, 28) } }),
      'floor-cork': tile(112, 112, (g, q) => { g.fillStyle = '#e3c9a6'; g.fillRect(0, 0, 112, 112); for (let i = 0; i < 420; i++) { g.fillStyle = i % 2 ? '#cda982' : '#f0dcc0'; g.fillRect(q() * 110, q() * 110, 2, 2) } }),
      'floor-checker': checker('#7b8494', '#f8f9fc', 28),
      'floor-bluecarpet': carpet('#8a9bd0', '#8395cb', '#33406e'),
      'floor-terrazzo': tile(224, 224, (g, q) => { g.fillStyle = '#f6f3ed'; g.fillRect(0, 0, 224, 224); for (let i = 0; i < 260; i++) { g.fillStyle = ['#f0a98c', '#8ccbec', '#f3d68b', '#a6d3ae'][i % 4]; g.beginPath(); g.ellipse(6 + q() * 212, 6 + q() * 212, 2 + q() * 4, 1.4 + q() * 2.4, q() * 3, 0, 7); g.fill() } }),
      'floor-carpet': carpet('#c0c5d1', '#b8bdca', '#5b6170'),
      'floor-hex': tile(84, 146, (g) => { g.fillStyle = '#c6cad8'; g.fillRect(0, 0, 84, 146); for (const [x, y, c] of [[0, 0, '#f1f2f7'], [84, 0, '#f1f2f7'], [42, 73, '#e7e9f1'], [0, 146, '#f1f2f7'], [84, 146, '#f1f2f7']] as const) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + Math.sin((i * Math.PI) / 3) * 46.5, y + Math.cos((i * Math.PI) / 3) * 46.5); g.fill() } }),
      'floor-grass': fuzz('#b5dcab', ['#a3d099', '#c4e6bb', '#aad6a0'], 2600, 12),
      'floor-parquet': tile(112, 112, (g) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) for (let i = 0; i < 4; i++) { g.fillStyle = ['#e2c39c', '#d9b78e', '#e7cba8', '#dcbc94'][(i + x + y * 2) % 4]; if ((x + y) % 2) g.fillRect(x * 56, y * 56 + i * 14, 55, 13); else g.fillRect(x * 56 + i * 14, y * 56, 13, 55) } }),
      'floor-marble': tile(224, 224, (g, q) => { g.fillStyle = '#fafafc'; g.fillRect(0, 0, 224, 224); g.strokeStyle = '#d3d7e2'; for (let i = 0; i < 14; i++) { g.globalAlpha = 0.25 + q() * 0.5; g.lineWidth = 1 + q() * 2; g.beginPath(); let [x, y] = [q() * 224, q() * 224]; g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo((x += 12 + q() * 26), (y += 6 + q() * 26)); g.stroke() } g.globalAlpha = 1; g.strokeRect(0, 0, 224, 224) }),
      'floor-gold': checker('#eccb74', '#f6e2a6', 28),
      'floor-cloud': tile(224, 224, (g) => { g.fillStyle = '#b9dff7'; g.fillRect(0, 0, 224, 224); g.fillStyle = '#ffffff'; for (const [x, y] of [[60, 60], [170, 160]]) for (const [a, b, r] of [[0, 0, 22], [-22, 6, 15], [22, 6, 16], [0, 10, 18]]) { g.beginPath(); g.arc(x + a, y + b, r, 0, 7); g.fill() } }),
      'floor-leaves': tile(224, 224, (g, q) => { g.fillStyle = '#e2c39b'; g.fillRect(0, 0, 224, 224); for (let i = 0; i < 170; i++) { g.fillStyle = ['#ee9d72', '#f2cd72', '#d98a63', '#e8b562'][i % 4]; g.beginPath(); g.ellipse(8 + q() * 208, 8 + q() * 208, 7, 3.5, q() * 6, 0, 7); g.fill() } }),
      'floor-snow': tile(112, 112, (g, q) => { g.fillStyle = '#f7fafe'; g.fillRect(0, 0, 112, 112); g.fillStyle = '#dce8f5'; for (let i = 0; i < 34; i++) { g.beginPath(); g.arc(4 + q() * 104, 4 + q() * 104, 1 + q() * 2.4, 0, 7); g.fill() } }),
  }
  return tiles
}

/** 벽지를 벽에서 띄우는 거리 — 창틀·액자보다 뒤 */
export const WALL_BAND = 0.0915
const dots = (base: string, dot: string, r: number) => tile(56, 56, (g) => { g.fillStyle = base; g.fillRect(0, 0, 56, 56); g.fillStyle = dot; for (const [x, y] of [[14, 14], [42, 42]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() } })
const stripes = (...bands: [color: string, w: number][]) => tile(bands.reduce((a, [, w]) => a + w, 0), 56, (g) => { let x = 0; for (const [c, w] of bands) { g.fillStyle = c; g.fillRect(x, 0, w, 56); x += w } })
/** 벽지 무늬 (이름 = 물건 번호). 화이트 톤 사무실에 맞게 도트 그림보다 옅다 */
const WALLS: Record<string, () => HTMLCanvasElement> = {
  'wall-cream': () => stripes(['#f8efdd', 56]),
  'wall-polka': () => dots('#fce9ef', '#f4a9bf', 6),
  'wall-brick': () => tile(56, 56, (g) => { g.fillStyle = '#eecdbf'; g.fillRect(0, 0, 56, 56); for (let y = 0; y < 4; y++) for (let x = -1; x < 2; x++) { g.fillStyle = (x + y) % 2 ? '#dc9c82' : '#d8937a'; g.fillRect(x * 28 + (y % 2) * 14 + 1, y * 14 + 1, 26, 12) } }),
  'wall-wave': () => tile(56, 56, (g) => { g.fillStyle = '#e3f2fb'; g.fillRect(0, 0, 56, 56); g.strokeStyle = '#8fc9ec'; g.lineWidth = 4; for (const y of [14, 42]) { g.beginPath(); for (let x = -4; x <= 60; x += 2) g.lineTo(x, y + Math.sin((x / 56) * Math.PI * 2) * 7); g.stroke() } }),
  'wall-stripe': () => stripes(['#bfe5d6', 14], ['#e8f6f1', 28]),
  'wall-concrete': () => tile(112, 112, (g, q) => { g.fillStyle = '#c9ccd3'; g.fillRect(0, 0, 112, 112); for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? '#bfc3cb' : '#d4d7dd'; g.fillRect(q() * 110, q() * 110, 2, 2) } g.fillStyle = '#b3b7c0'; g.fillRect(0, 0, 112, 1.5); g.fillRect(0, 0, 1.5, 112) }),
  'wall-forest': () => tile(56, 56, (g) => { g.fillStyle = '#e0f1da'; g.fillRect(0, 0, 56, 56); g.fillStyle = '#94c987'; for (const [x, y] of [[14, 24], [42, 52]]) { g.beginPath(); g.moveTo(x, y - 20); g.lineTo(x + 9, y); g.lineTo(x - 9, y); g.fill() } }),
  'wall-navy': () => stripes(['#6c7ba6', 3], ['#5f6e9b', 53]),
  'wall-sunset': () => tile(8, 112, (g) => { const m = g.createLinearGradient(0, 0, 0, 112); m.addColorStop(0, '#fbd9a5'); m.addColorStop(1, '#c6a5da'); g.fillStyle = m; g.fillRect(0, 0, 8, 112) }),
  'wall-wood': () => stripes(['#d0a97f', 2], ['#e4c6a1', 12], ['#d0a97f', 2], ['#dfbe97', 12]),
  'wall-glass': () => tile(56, 112, (g) => { const m = g.createLinearGradient(0, 0, 0, 112); m.addColorStop(0, '#dcf0fb'); m.addColorStop(1, '#bfe0f4'); g.fillStyle = m; g.fillRect(0, 0, 56, 112); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 2, 112) }),
  'wall-gold': () => dots('#a98650', '#f0cf7a', 7),
  'wall-galaxy': () => tile(112, 112, (g, q) => { g.fillStyle = '#4a4380'; g.fillRect(0, 0, 112, 112); for (let i = 0; i < 50; i++) { g.fillStyle = ['#ffffff', '#d8ccff', '#ffe9b0'][i % 3]; g.beginPath(); g.arc(3 + q() * 106, 3 + q() * 106, 0.6 + q() * 1.6, 0, 7); g.fill() } }),
  'wall-halloween': () => dots('#6b5a80', '#f5a964', 7),
  'wall-xmas': () => stripes(['#dd7a7a', 14], ['#f8f5f0', 14]),
}
const drawn = new Map<string, HTMLCanvasElement>()
export function wallPattern(itemId: string): HTMLCanvasElement {
  let c = drawn.get(itemId)
  if (!c) drawn.set(itemId, (c = (WALLS[itemId] ?? WALLS['wall-cream'])()))
  return c
}
export type Tiles = ReturnType<typeof makeTiles>
export type TileName = keyof Tiles

const asTexture = (c: HTMLCanvasElement) => {
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}
/** 가로 w칸·세로 d칸에 무늬를 반복해 까는 재질 */
export const tiledMaterial = (c: HTMLCanvasElement, w: number, d: number) => {
  const map = asTexture(c)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set((w * PX) / c.width, (d * PX) / c.height)
  return new T.MeshLambertMaterial({ map })
}
export const canvasTexture = asTexture
