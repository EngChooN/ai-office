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
  }
  return tiles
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
