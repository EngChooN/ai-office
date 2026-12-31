// 상점 가구 가운데 시안에 없던 모형 — 예전 도트 그림의 물건을 3D로 새로 그렸다. 앞은 +z, 바닥은 y 0
import * as T from 'three'
import type { BitsLike, Models } from './models'
import type { Move } from './motion3d'

const HP = Math.PI / 2
const WHITE = '#ffffff'
const LIGHT = '#eef1f6'
const GREY = '#d3dae4'
const DARK = '#9aa6b6'
const INK = '#5a6678'
const OAK = '#ecdcc6'
const OAK2 = '#dcc4a4'
const BLUE = '#8fbcf3'
const PALE = '#dbe9fb'
const GOLD = '#f0cf7a'
const PINK = '#f7b7c5'
const RED = '#f0a08c'
const GREEN = '#9ccaa2'

type Kit = InstanceType<Models['Kit']>
type At = readonly [x: number, y: number, z: number]

export function shopModels(K: Models): Record<string, (...args: any[]) => T.Object3D> {
  const { box, cyl, sph, tor, slab, cap } = K.geo
  const kit = (draw: (b: BitsLike, k: Kit) => void) => () =>
    K.exact(() => {
      const k = new K.Kit()
      draw(k.m, k)
      return k.group()
    })()
  const ball = (b: BitsLike, c: string, [x, y, z]: At, s: number | number[], mv?: Move) => b.add(sph(16, 12), c, x, y, z, { s, mv })
  const legs = (b: BitsLike, w: number, d: number, h: number, c = DARK) => {
    for (const x of [-w, w]) for (const z of [-d, d]) b.add(cyl(0.02, 0.016, h, 8), c, x, h / 2, z)
  }
  /** 자판기처럼 네모난 기계: 몸통·유리창 */
  const machine = (b: BitsLike, k: Kit, c: string, h = 1.5, w = 0.72) => {
    b.add(box(w, h, 0.6, 0.07), c, 0, h / 2, 0).add(box(w - 0.14, h * 0.46, 0.02, 0.01), PALE, 0, h * 0.66, 0.3)
    k.g.add(box(w - 0.12, h * 0.48, 0.03, 0.01), WHITE, 0, h * 0.66, 0.31)
  }
  const wall = (c: string, draw?: (b: BitsLike, k: Kit) => void, w = 1.9, h = 1.5) =>
    kit((b, k) => {
      b.add(box(w, h, 0.1, 0.03), c, 0, h / 2 + 0.03, 0).add(box(w + 0.06, 0.06, 0.24, 0.02), LIGHT, 0, 0.03, 0)
      draw?.(b, k)
    })
  const picture = (b: BitsLike, x: number, y: number, z: number) => b.add(box(0.72, 0.54, 0.04, 0.015), OAK2, x, y, z).add(box(0.6, 0.42, 0.05, 0.01), PALE, x, y, z).add(sph(10, 8), GOLD, x + 0.14, y + 0.08, z + 0.02, { s: [0.06, 0.06, 0.01] }).add(box(0.6, 0.14, 0.052, 0.01), GREEN, x, y - 0.14, z)
  const person = (b: BitsLike, c: string, y = 0) => b.add(cap(0.11, 0.3), c, 0, y + 0.3, 0).add(sph(14, 10), c, 0, y + 0.66, 0, { s: 0.12 }).add(cap(0.035, 0.26), c, 0.16, y + 0.56, 0, { rz: -2.5 }).add(cap(0.035, 0.22), c, -0.15, y + 0.36, 0, { rz: 0.4 })

  return {
    fishbowl: kit((b, k) => {
      b.add(cyl(0.24, 0.2, 0.62, 24), OAK, 0, 0.31, 0).add(cyl(0.2, 0.2, 0.03, 24), '#f0dfb8', 0, 0.7, 0)
      b.mv = { k: 'ride', rx: 0.09, rz: 0.09, v: -1.1, ph: HP, isTurning: true, at: [0, 0.9, 0.09] }
      ball(b, '#f29a55', [0, 0.9, 0.09], [0.06, 0.042, 0.028])
      b.add(cyl(0.004, 0.03, 0.05, 8), '#f29a55', -0.065, 0.9, 0.09, { rz: -HP })
      b.mv = null
      ball(b, BLUE, [0, 0.8, 0], [0.19, 0.1, 0.19])
      k.g.add(sph(20, 14), WHITE, 0, 0.84, 0, { s: 0.24 })
    }),
    lavaLamp: kit((b, k) => {
      b.add(cyl(0.12, 0.17, 0.26, 20), GREY, 0, 0.13, 0).add(cyl(0.05, 0.09, 0.12, 20), GREY, 0, 1.02, 0)
      k.l.add(sph(12, 9), '#ff9fb4', 0, 0.44, 0, { s: [0.08, 0.1, 0.08], mv: { k: 'slide', a: 'y', v: 0.6, amp: 0.08, at: [0, 0.44, 0] } }).add(sph(12, 9), '#ffb48f', 0.02, 0.66, 0, { s: 0.06, mv: { k: 'slide', a: 'y', v: 0.8, amp: 0.18, ph: 2, at: [0.02, 0.66, 0] } }).add(sph(10, 8), '#ff9fb4', -0.02, 0.8, 0, { s: 0.045, mv: { k: 'slide', a: 'y', v: 1, amp: 0.13, ph: 4, at: [-0.02, 0.8, 0] } })
      k.g.add(cyl(0.08, 0.13, 0.72, 20), WHITE, 0, 0.62, 0)
    }),
    popcorn: kit((b, k) => {
      b.add(box(0.7, 0.62, 0.56, 0.05), '#f3a597', 0, 0.42, 0).add(box(0.78, 0.16, 0.64, 0.06), '#f3a597', 0, 1.42, 0)
      for (const x of [-0.24, 0, 0.24]) b.add(box(0.1, 0.6, 0.58, 0.02), WHITE, x, 0.42, 0)
      for (let i = 0; i < 16; i++) ball(b, i % 3 ? '#fff3cf' : '#ffe6a0', [Math.sin(i * 2.4) * 0.24, 0.8 + (i % 4) * 0.035, Math.cos(i * 1.7) * 0.18], 0.065, i % 2 ? { k: 'hop', v: 5 + (i % 5), h: 0.28, ph: i * 1.9, at: [0, 0, 0] } : undefined)
      k.g.add(box(0.66, 0.6, 0.52, 0.02), WHITE, 0, 1.03, 0)
      legs(b, 0.28, 0.2, 0.14)
    }),
    recordShelf: kit((b) => {
      b.add(box(0.96, 0.8, 0.44, 0.03), OAK, 0, 0.5, 0)
      legs(b, 0.4, 0.15, 0.12)
      for (let i = 0; i < 16; i++) b.add(box(0.036, 0.3, 0.3, 0.004), [BLUE, PINK, GOLD, GREEN, WHITE][i % 5], -0.4 + (i % 8) * 0.112, i < 8 ? 0.3 : 0.68, 0.1)
      b.add(box(0.44, 0.07, 0.34, 0.02), WHITE, -0.12, 0.94, 0)
      b.mv = { k: 'spin', a: 'y', v: -3.2, at: [-0.14, 0.985, 0] }
      b.add(cyl(0.14, 0.14, 0.015, 26), INK, -0.14, 0.985, 0).add(cyl(0.045, 0.045, 0.02, 16), RED, -0.14, 0.99, 0).add(box(0.02, 0.004, 0.26, 0.002), DARK, -0.14, 0.9935, 0)
    }),
    iceFridge: kit((b, k) => {
      b.add(box(1, 0.76, 0.62, 0.07), '#cfe6fb', 0, 0.42, 0).add(box(1.02, 0.06, 0.64, 0.02), WHITE, 0, 0.82, 0)
      for (let i = 0; i < 8; i++) ball(b, [PINK, '#fff1cf', '#c9e8c9', '#d8c3b4'][i % 4], [-0.33 + (i % 4) * 0.22, 0.82, i < 4 ? -0.13 : 0.13], [0.09, 0.06, 0.1])
      k.g.add(box(0.96, 0.12, 0.58, 0.03), WHITE, 0, 0.92, 0)
    }),
    jukebox: kit((b, k) => {
      b.add(box(0.76, 0.86, 0.5, 0.06), '#f2b8a6', 0, 0.43, 0).add(cyl(0.38, 0.38, 0.5, 30), '#f2b8a6', 0, 0.86, 0, { rx: HP }).add(cyl(0.26, 0.26, 0.02, 30), PALE, 0, 0.88, 0.25, { rx: HP })
      k.l.add(tor(0.32, 0.035, Math.PI), '#ffe08a', 0, 0.88, 0.25)
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.l.add(box(0.05, 0.1, 0.03, 0.01), ['#a9d8ff', '#ffb0d0', '#ffe08a', '#b9f0c0'][i], s * 0.32, 0.41 + i * 0.125, 0.25, { mv: { k: 'blink', v: 1.4, on: 0.7, ph: i / 4, at: [0, 0, 0] } })
      for (let i = 0; i < 5; i++) b.add(box(0.44, 0.03, 0.02, 0.005), WHITE, 0, 0.2 + i * 0.09, 0.255)
    }),
    gacha: kit((b, k) => {
      b.add(box(0.54, 0.6, 0.5, 0.06), '#f3a597', 0, 0.36, 0).add(box(0.56, 0.06, 0.52, 0.02), WHITE, 0, 1.22, 0).add(cyl(0.09, 0.09, 0.04, 20), WHITE, 0, 0.44, 0.26, { rx: HP }).add(box(0.2, 0.12, 0.03, 0.02), INK, 0, 0.2, 0.25)
      for (let i = 0; i < 14; i++) ball(b, [BLUE, PINK, GOLD, GREEN, WHITE][i % 5], [Math.sin(i * 2.4) * 0.16, 0.74 + (i % 5) * 0.07, Math.cos(i * 1.9) * 0.14], 0.07, i % 3 ? undefined : { k: 'hop', v: 2.5 + i * 0.2, h: 0.1, ph: i, at: [0, 0, 0] })
      k.g.add(box(0.5, 0.54, 0.46, 0.05), WHITE, 0, 0.93, 0)
    }),
    lowWall: (c: string, w = 1.8) => wall(c, undefined, w, 0.86)(),
    woodWall: (w = 1.9) => wall(OAK, (b) => { for (let x = -w / 2 + 0.12; x < w / 2 - 0.05; x += 0.16) b.add(box(0.07, 1.42, 0.13, 0.01), OAK2, x, 0.78, 0) }, w)(),
    whiteWall: wall(WHITE, undefined, 1),
    brickWall: wall('#f0c4b0', (b) => { for (let y = 0; y < 7; y++) for (let i = 0; i < 5; i++) b.add(box(0.33, 0.16, 0.13, 0.015), i % 2 ? '#ecb7a1' : '#f3cbb9', -0.76 + i * 0.38 + (y % 2 ? 0.09 : -0.05), 0.2 + y * 0.2, 0) }),
    greenWall: wall('#dbeed8', (b) => { for (let i = 0; i < 56; i++) for (const s of [1, -1]) ball(b, ['#9ccba0', '#b5dab2', '#84ba8d'][i % 3], [-0.86 + (i % 14) * 0.132, 0.24 + Math.floor(i / 14) * 0.38 + (i % 3) * 0.05, s * 0.07], [0.12, 0.13, 0.07]) }),
    glassPanel: (w = 1.9, h = 1.5) => kit((b, k) => {
      b.add(box(w, 0.06, 0.12, 0.015), WHITE, 0, 0.05, 0).add(box(w, 0.05, 0.08, 0.015), WHITE, 0, h, 0)
      for (const x of [-w / 2, 0, w / 2]) b.add(box(0.05, h, 0.08, 0.01), WHITE, x, h / 2, 0)
      k.g.add(box(w, h - 0.1, 0.02, 0.005), WHITE, 0, h / 2, 0)
    })(),
    bookStack: kit((b) => [BLUE, WHITE, PINK, GOLD, GREEN, PALE].forEach((c, i) => b.add(box(0.42 - (i % 3) * 0.04, 0.075, 0.3, 0.012), c, (i % 2) * 0.03, 0.04 + i * 0.077, 0, { ry: ((i * 7) % 5) * 0.13 - 0.25 }))),
    umbrellas: kit((b) => {
      b.add(cyl(0.17, 0.15, 0.4, 24), WHITE, 0, 0.2, 0)
      ;[BLUE, PINK, INK].forEach((c, i) => b.add(cyl(0.05, 0.02, 0.62, 12), c, (i - 1) * 0.08, 0.5, i % 2 ? 0.05 : -0.03, { rz: (1 - i) * 0.12 }).add(tor(0.035, 0.01, Math.PI), OAK2, (i - 1) * 0.12, 0.84, i % 2 ? 0.05 : -0.03))
    }),
    snackBasket: kit((b) => {
      b.add(cyl(0.2, 0.2, 0.03, 24), OAK, 0, 0.66, 0).add(cyl(0.025, 0.025, 0.64, 10), DARK, 0, 0.33, 0).add(cyl(0.17, 0.17, 0.03, 24), GREY, 0, 0.02, 0).add(cyl(0.21, 0.15, 0.14, 24), OAK2, 0, 0.75, 0)
      ;['#f3a597', GOLD, BLUE, GREEN, PINK].forEach((c, i) => b.add(box(0.11, 0.15, 0.05, 0.02), c, Math.sin(i * 1.26) * 0.09, 0.86, Math.cos(i * 1.26) * 0.09, { ry: i, rx: 0.2 }))
    }),
    corkBoard: kit((b) => {
      b.add(box(1.1, 0.78, 0.05, 0.02), OAK2, 0, 1.12, 0).add(box(1, 0.68, 0.055, 0.01), '#e9cfa6', 0, 1.12, 0)
      ;[WHITE, '#fff0b8', '#ffd7de', '#d4e8ff', '#d9f0d6'].forEach((c, i) => b.add(box(0.22, 0.2, 0.06, 0.005), c, -0.33 + (i % 3) * 0.32, i < 3 ? 1.27 : 0.98, 0.004, { rz: (i % 3) * 0.07 - 0.07 }))
      for (const x of [-0.42, 0.42]) b.add(cyl(0.02, 0.02, 0.78, 8), OAK2, x, 0.39, 0).add(box(0.05, 0.03, 0.4, 0.01), OAK2, x, 0.02, 0)
    }),
    miniFridge: kit((b) => b.add(box(0.56, 0.78, 0.52, 0.08), '#cfe6fb', 0, 0.42, 0).add(box(0.03, 0.24, 0.04, 0.01), WHITE, -0.19, 0.52, 0.27).add(box(0.4, 0.04, 0.4, 0.01), GREY, 0, 0.02, 0)),
    parrot: kit((b) => {
      b.add(cyl(0.2, 0.22, 0.04, 24), OAK2, 0, 0.02, 0).add(cyl(0.022, 0.022, 1, 10), OAK2, 0, 0.5, 0).add(cyl(0.02, 0.02, 0.46, 10), OAK2, 0, 1, 0, { rz: HP })
      b.mv = { k: 'sway', a: 'z', v: 2.6, amp: 0.16, at: [0, 1.02, 0] }
      ball(b, '#8fcf9b', [0, 1.17, 0], [0.1, 0.16, 0.1])
      ball(b, '#f6d36b', [0, 1.33, 0.03], 0.085)
      ball(b, INK, [0.04, 1.36, 0.1], 0.014)
      ball(b, INK, [-0.04, 1.36, 0.1], 0.014)
      b.add(cyl(0, 0.03, 0.07, 10), '#f29a55', 0, 1.32, 0.13, { rx: 1.9 }).add(box(0.07, 0.24, 0.03, 0.015), '#7fb8e8', 0, 0.98, -0.07, { rx: 0.35 })
    }),
    dogBed: kit((b) => {
      b.add(tor(0.33, 0.1), '#cfdcf0', 0, 0.1, 0, { rx: HP }).add(cyl(0.32, 0.32, 0.08, 28), WHITE, 0, 0.06, 0)
      ball(b, '#f1d9b8', [0, 0.2, -0.04], [0.24, 0.13, 0.17], { k: 'pulse', v: 1.8, amp: 0.04, at: [0, 0.1, -0.04] })
      ball(b, '#f1d9b8', [0.2, 0.3, 0.09], 0.12)
      for (const s of [-1, 1]) ball(b, '#d9b58b', [0.2 + s * 0.1, 0.33, 0.06], [0.04, 0.08, 0.05])
      ball(b, INK, [0.22, 0.29, 0.21], 0.02)
      b.add(cap(0.025, 0.12), '#f1d9b8', -0.26, 0.24, -0.02, { rz: 0.9, mv: { k: 'sway', a: 'y', v: 4, amp: 0.4, at: [-0.2, 0.2, -0.02] } })
    }),
    trophyCase: kit((b, k) => {
      b.add(box(1.5, 1.4, 0.42, 0.04), OAK, 0, 0.72, 0).add(box(1.38, 1.26, 0.04, 0.01), WHITE, 0, 0.74, 0.2)
      for (const y of [0.16, 0.76]) for (let i = 0; i < 4; i++) {
        const x = -0.5 + i * 0.333
        b.add(cyl(0.05, 0.06, 0.05, 16), INK, x, y + 0.03, 0.26).add(cyl(0.085, 0.03, 0.15, 18), GOLD, x, y + 0.2, 0.26).add(cyl(0.014, 0.014, 0.09, 8), GOLD, x, y + 0.09, 0.26)
      }
      b.add(box(1.4, 0.03, 0.14, 0.008), OAK2, 0, 0.74, 0.25)
      k.g.add(box(1.44, 1.32, 0.03, 0.01), WHITE, 0, 0.74, 0.34)
    }),
    goldStatue: kit((b) => {
      b.add(cyl(0.26, 0.3, 0.36, 28), WHITE, 0, 0.18, 0).add(cyl(0.27, 0.27, 0.04, 28), GOLD, 0, 0.38, 0)
      person(b, GOLD, 0.44)
      b.add(cyl(0.09, 0.09, 0.02, 5), '#ffe7a3', 0.27, 1.24, 0, { rx: HP })
    }),
    vrBooth: kit((b) => {
      b.add(cyl(0.44, 0.44, 0.07, 36), WHITE, 0, 0.035, 0).add(cyl(0.36, 0.36, 0.02, 36), PALE, 0, 0.08, 0).add(tor(0.32, 0.03), BLUE, 0, 0.86, 0, { rx: HP, mv: { k: 'slide', a: 'y', v: 1.1, amp: 0.22, at: [0, 0.86, 0] } })
      for (let i = 0; i < 3; i++) b.add(cyl(0.022, 0.022, 0.84, 10), GREY, Math.sin(i * 2.09 + Math.PI) * 0.36, 0.44, Math.cos(i * 2.09 + Math.PI) * 0.36)
      b.add(cyl(0.02, 0.02, 1.5, 10), GREY, 0, 0.8, -0.38).add(box(0.24, 0.13, 0.12, 0.05), INK, 0, 1.4, -0.32)
    }),
    rocket: kit((b) => {
      b.add(cyl(0.32, 0.36, 0.1, 30), GREY, 0, 0.05, 0).add(cyl(0.2, 0.17, 0.9, 28), WHITE, 0, 0.72, 0).add(cyl(0.01, 0.2, 0.42, 28), RED, 0, 1.38, 0).add(cyl(0.1, 0.15, 0.14, 20), DARK, 0, 0.2, 0).add(cyl(0.09, 0.09, 0.05, 24), BLUE, 0, 0.95, 0.18, { rx: HP }).add(tor(0.09, 0.018), GREY, 0, 0.95, 0.205)
      for (let i = 0; i < 3; i++) b.add(box(0.03, 0.4, 0.22, 0.012), RED, Math.sin(i * 2.09) * 0.24, 0.38, Math.cos(i * 2.09) * 0.24, { ry: i * 2.09 })
    }),
    dino: kit((b) => {
      const bone = '#f3ead8'
      b.add(box(1.5, 0.12, 0.6, 0.04), OAK2, 0, 0.06, 0)
      for (let i = 0; i < 13; i++) ball(b, bone, [-0.68 + i * 0.095, 0.62 + Math.sin(i * 0.24) * 0.24 + Math.max(0, i - 9) * 0.1, 0], 0.05)
      for (let i = 0; i < 5; i++) b.add(tor(0.13, 0.014, Math.PI * 1.3), bone, -0.12 + i * 0.09, 0.72, 0, { ry: HP, rz: -0.4 })
      for (const s of [-1, 1]) b.add(cap(0.032, 0.32), bone, -0.05, 0.42, s * 0.1, { rz: 0.35 }).add(cap(0.026, 0.24), bone, -0.03, 0.22, s * 0.1, { rz: -0.3 }).add(cap(0.02, 0.12), bone, 0.3, 0.66, s * 0.09, { rz: 0.9 })
      b.add(box(0.34, 0.16, 0.18, 0.05), bone, 0.62, 1.3, 0).add(box(0.28, 0.05, 0.14, 0.02), bone, 0.63, 1.17, 0, { rz: -0.12, mv: { k: 'sway', a: 'z', v: 1.6, amp: 0.12, mid: -0.1, at: [0.48, 1.2, 0] } })
      for (const s of [-1, 1]) ball(b, INK, [0.55, 1.33, s * 0.09], 0.028)
    }),
    goldVault: kit((b) => {
      b.add(box(0.8, 0.3, 0.56, 0.04), GREY, 0, 0.15, 0)
      for (const [n, y] of [[3, 0.38], [2, 0.53], [1, 0.68]]) for (let i = 0; i < n; i++) b.add(box(0.21, 0.13, 0.42, 0.03), i % 2 ? '#f7dc92' : GOLD, (i - (n - 1) / 2) * 0.235, y, 0)
    }),
    airPurifier: kit((b, k) => {
      b.add(cyl(0.19, 0.21, 0.82, 30), WHITE, 0, 0.43, 0).add(cyl(0.14, 0.14, 0.02, 26), GREY, 0, 0.85, 0)
      for (let i = 0; i < 6; i++) b.add(tor(0.205, 0.006), GREY, 0, 0.14 + i * 0.06, 0, { rx: HP })
      k.l.add(tor(0.1, 0.012), '#bfe6ff', 0, 0.865, 0, { rx: HP, mv: { k: 'pulse', v: 2, amp: 0.15, at: [0, 0.865, 0] } })
    }),
    climbWall: kit((b) => {
      b.add(box(1.9, 2, 0.2, 0.04), OAK, 0, 1, -0.2).add(box(1.9, 0.12, 0.9, 0.05), '#cfe0f7', 0, 0.06, 0.2)
      for (let i = 0; i < 20; i++) ball(b, [RED, BLUE, GOLD, GREEN, PINK][i % 5], [-0.78 + ((i * 7) % 11) * 0.156, 0.32 + Math.floor(i / 4) * 0.36, -0.08], [0.07, 0.055, 0.06])
    }),
    coldBrew: kit((b, k) => {
      b.add(box(0.5, 0.66, 0.42, 0.04), OAK, 0, 0.33, 0)
      for (const x of [-0.19, 0.19]) b.add(cyl(0.014, 0.014, 0.96, 8), OAK2, x, 1.12, 0)
      for (const [y, r] of [[1.46, 0.12], [1.14, 0.075], [0.8, 0.12]]) {
        b.add(tor(r + 0.01, 0.01), OAK2, 0, y, 0, { rx: HP }).add(cyl(r * 0.8, r * 0.8, 0.12, 20), '#c39f7e', 0, y - 0.03, 0)
        k.g.add(cyl(r, r * 0.9, 0.24, 22), WHITE, 0, y, 0)
      }
    }),
    droneDock: kit((b) => {
      b.add(cyl(0.36, 0.38, 0.08, 34), WHITE, 0, 0.7, 0).add(cyl(0.06, 0.12, 0.68, 20), GREY, 0, 0.34, 0).add(cyl(0.24, 0.24, 0.03, 26), GREY, 0, 0.015, 0).add(tor(0.26, 0.012), BLUE, 0, 0.745, 0, { rx: HP })
      b.mv = { k: 'slide', a: 'y', v: 2.2, amp: 0.05, at: [0, 0.92, 0] }
      b.add(box(0.26, 0.08, 0.18, 0.035), INK, 0, 0.92, 0)
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(box(0.03, 0.02, 0.24, 0.008), DARK, x * 0.16, 0.94, z * 0.13, { ry: x * z * 0.8 }).add(cyl(0.11, 0.11, 0.012, 20), PALE, x * 0.24, 0.98, z * 0.21)
    }),
    cottonCandy: kit((b) => {
      b.add(box(0.7, 0.62, 0.52, 0.06), PINK, 0, 0.42, 0).add(cyl(0.3, 0.24, 0.16, 30), WHITE, 0, 0.8, 0)
      legs(b, 0.27, 0.18, 0.14)
      b.mv = { k: 'spin', a: 'y', v: 2.4, at: [0, 1.1, 0] }
      for (const [x, y, z, s] of [[0, 1.12, 0, 0.2], [0.13, 1.02, 0.05, 0.14], [-0.13, 1.03, 0, 0.14], [0, 1.27, 0, 0.13]]) ball(b, '#ffdbe6', [x, y, z], s)
      b.mv = null
      b.add(cyl(0.012, 0.012, 0.3, 6), WHITE, 0, 0.88, 0)
    }),
    sushiBelt: kit((b) => {
      b.add(slab(2.7, 0.9, 0.66, 0.42), OAK, 0, 0.66, 0).add(slab(2.76, 0.96, 0.05, 0.44), WHITE, 0, 0.71, 0).add(slab(1.9, 0.3, 0.06, 0.14), OAK2, 0, 0.74, 0)
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2
        const [x, z] = [Math.cos(a) * 1.1, Math.sin(a) * 0.31]
        b.mv = { k: 'ride', rx: 1.1, rz: 0.31, v: 0.3, ph: a, at: [x, 0.73, z] }
        b.add(cyl(0.1, 0.07, 0.025, 18), [BLUE, WHITE, PINK, GOLD][i % 4], x, 0.73, z).add(box(0.09, 0.04, 0.05, 0.015), WHITE, x, 0.76, z).add(box(0.1, 0.02, 0.055, 0.008), ['#ffb7a2', '#ffd98f', '#f7a7a0'][i % 3], x, 0.79, z)
      }
    }),
    spotlight: kit((b, k) => {
      b.add(cyl(0.022, 0.022, 1.4, 10), DARK, 0, 0.75, 0)
      const mv: Move = { k: 'sway', a: 'y', v: 0.7, amp: 0.55, at: [0, 1.45, 0] }
      b.add(cyl(0.13, 0.16, 0.3, 24), INK, 0, 1.5, 0.05, { rx: 1.1, mv })
      k.l.add(cyl(0.15, 0.15, 0.02, 24), '#fff3cf', 0, 1.43, 0.19, { rx: 1.1, mv })
      for (let i = 0; i < 3; i++) b.add(cyl(0.015, 0.015, 0.5, 8), DARK, Math.sin(i * 2.09) * 0.16, 0.17, Math.cos(i * 2.09) * 0.16, { rx: Math.cos(i * 2.09) * 0.75, rz: -Math.sin(i * 2.09) * 0.75 })
    }),
    holoGlobe: kit((b, k) => {
      b.add(cyl(0.3, 0.36, 0.3, 32), WHITE, 0, 0.15, 0)
      k.l.add(cyl(0.22, 0.22, 0.02, 30), '#a9dcff', 0, 0.31, 0)
      k.l.mv = { k: 'spin', a: 'y', v: 0.9, at: [0, 0.86, 0] }
      k.l.add(tor(0.32, 0.01), '#a9dcff', 0, 0.86, 0, { rx: HP }).add(tor(0.32, 0.01), '#a9dcff', 0, 0.86, 0).add(tor(0.32, 0.01), '#a9dcff', 0, 0.86, 0, { ry: HP }).add(tor(0.27, 0.008), '#a9dcff', 0, 1.02, 0, { rx: HP })
      k.g.add(sph(24, 16), WHITE, 0, 0.86, 0, { s: 0.31 })
    }),
    firePit: kit((b, k) => {
      b.add(cyl(0.4, 0.3, 0.26, 32), GREY, 0, 0.22, 0).add(cyl(0.34, 0.34, 0.03, 30), INK, 0, 0.35, 0)
      for (let i = 0; i < 4; i++) b.add(cyl(0.035, 0.035, 0.42, 10), OAK2, 0, 0.4, 0, { rz: HP - 0.12, ry: i * 0.8 })
      for (const [r, h, c, x, z] of [[0.13, 0.4, '#ffc06b', 0, 0], [0.08, 0.26, '#ff9b6b', 0.1, 0.04], [0.07, 0.22, '#ffdf8a', -0.09, 0.03]] as const) k.l.add(cyl(0, r, h, 14), c, x, 0.38 + h / 2, z, { mv: { k: 'flame', ph: h * 20, at: [x, 0.38, z] } })
    }),
    greenhouse: kit((b, k) => {
      b.add(box(1.7, 0.2, 1.5, 0.03), OAK, 0, 0.1, 0)
      for (const x of [-0.82, 0.82]) for (const z of [-0.72, 0.72]) b.add(box(0.06, 1.2, 0.06, 0.01), WHITE, x, 0.8, z)
      for (const s of [-1, 1]) {
        b.add(box(0.05, 0.05, 0.9, 0.01), WHITE, -0.82, 1.6, s * 0.36, { rx: s * 0.55 }).add(box(0.05, 0.05, 0.9, 0.01), WHITE, 0.82, 1.6, s * 0.36, { rx: s * 0.55 })
        k.g.add(box(1.64, 0.02, 0.88, 0.005), WHITE, 0, 1.61, s * 0.36, { rx: s * 0.55 }).add(box(1.64, 1.2, 0.02, 0.005), WHITE, 0, 0.8, s * 0.73).add(box(0.02, 1.2, 1.44, 0.005), WHITE, s * 0.83, 0.8, 0)
      }
      b.add(box(1.7, 0.06, 0.06, 0.01), WHITE, 0, 1.83, 0)
      for (let i = 0; i < 12; i++) {
        const at: At = [-0.6 + (i % 4) * 0.4, 0.36 + (i % 3) * 0.08, -0.42 + Math.floor(i / 4) * 0.42]
        ball(b, i % 2 ? '#a5d1a5' : '#8cc094', at, 0.17)
        ball(b, [PINK, GOLD, WHITE][i % 3], [at[0], at[1] + 0.16, at[2]], 0.05)
      }
    }),
    wineCellar: kit((b, k) => {
      b.add(box(0.76, 1.6, 0.52, 0.04), OAK2, 0, 0.82, 0).add(box(0.64, 1.44, 0.04, 0.01), '#f6ede0', 0, 0.84, 0.24)
      for (let y = 0; y < 6; y++) for (let i = 0; i < 4; i++) b.add(cyl(0.05, 0.05, 0.05, 14), (y + i) % 3 ? '#c98a94' : '#a9c6a0', -0.23 + i * 0.153, 0.26 + y * 0.23, 0.28, { rx: HP })
      k.g.add(box(0.68, 1.48, 0.03, 0.01), WHITE, 0, 0.84, 0.32)
    }),
    planetarium: kit((b, k) => {
      b.add(cyl(0.85, 0.9, 0.16, 40), WHITE, 0, 0.08, 0).add(cyl(0.05, 0.1, 0.6, 18), DARK, 0, 0.46, 0)
      k.l.add(sph(20, 14), '#ffd98f', 0, 0.98, 0, { s: 0.2 })
      ;[[0.42, BLUE, 0.07, 0.5], [0.6, PINK, 0.09, 2.6], [0.78, GREEN, 0.075, 4.4]].forEach(([r, c, s, a], i) => {
        b.add(tor(Number(r), 0.008), GREY, 0, 0.98, 0, { rx: HP + (i - 1) * 0.16 })
        ball(b, String(c), [Math.cos(Number(a)) * Number(r), 0.98 - Math.sin(Number(a)) * Number(r) * (i - 1) * 0.16, Math.sin(Number(a)) * Number(r)], Number(s), { k: 'ride', rx: Number(r), rz: Number(r), dy: Number(r) * (1 - i) * 0.16, v: 0.9 - i * 0.22, ph: Number(a), at: [Math.cos(Number(a)) * Number(r), 0.98 - Math.sin(Number(a)) * Number(r) * (i - 1) * 0.16, Math.sin(Number(a)) * Number(r)] })
      })
    }),
    redCarpet: kit((b) => {
      b.add(slab(0.96, 2.9, 0.025, 0.04), '#ee9a92', 0, 0.03, 0)
      for (const s of [-1, 1]) b.add(box(0.05, 0.01, 2.86, 0.004), GOLD, s * 0.42, 0.036, 0)
    }),
    aiCore: kit((b, k) => {
      b.add(cyl(0.36, 0.42, 0.18, 6), WHITE, 0, 0.09, 0).add(cyl(0.42, 0.36, 0.14, 6), WHITE, 0, 1.62, 0)
      for (let i = 0; i < 3; i++) b.add(cyl(0.02, 0.02, 1.4, 8), GREY, Math.sin(i * 2.09) * 0.33, 0.86, Math.cos(i * 2.09) * 0.33)
      k.l.add(new T.OctahedronGeometry(0.26, 0), '#9fd0ff', 0, 0.86, 0, { s: [1, 1.5, 1], mv: { k: 'spin', a: 'y', v: 1.3, at: [0, 0.86, 0] } }).add(tor(0.3, 0.012), '#cfe8ff', 0, 0.86, 0, { rx: HP, mv: { k: 'slide', a: 'y', v: 1.5, amp: 0.45, at: [0, 0.86, 0] } })
      k.g.add(cyl(0.34, 0.34, 1.36, 30), WHITE, 0, 0.86, 0)
    }),
    diamond: kit((b, k) => {
      b.add(cyl(0.3, 0.36, 0.3, 30), WHITE, 0, 0.15, 0).add(cyl(0.12, 0.12, 0.04, 20), GOLD, 0, 0.32, 0)
      b.mv = { k: 'spin', a: 'y', v: 0.9, at: [0, 0.72, 0] }
      b.add(cyl(0.42, 0.01, 0.62, 8), '#bfe2ff', 0, 0.72, 0).add(cyl(0.26, 0.42, 0.2, 8), '#dff1ff', 0, 1.13, 0)
      k.l.add(sph(8, 6), WHITE, 0.24, 1.2, 0.2, { s: 0.03 })
    }),
    pumpkin: kit((b, k) => {
      for (let i = 0; i < 8; i++) ball(b, i % 2 ? '#f6b06e' : '#f2a25a', [Math.sin(i * 0.785) * 0.15, 0.24, Math.cos(i * 0.785) * 0.15], [0.17, 0.23, 0.17])
      b.add(cyl(0.025, 0.04, 0.12, 8), '#8fb890', 0, 0.5, 0, { rz: 0.2 })
      k.l.mv = { k: 'pulse', v: 5, amp: 0.05, at: [0, 0.25, 0.31] }
      for (const s of [-1, 1]) k.l.add(cyl(0.045, 0.045, 0.03, 3), '#fff0a8', s * 0.1, 0.3, 0.31, { rx: HP })
      k.l.add(box(0.2, 0.05, 0.03, 0.01), '#fff0a8', 0, 0.17, 0.31)
    }),
    ghost: kit((b) => {
      b.add(cyl(0.006, 0.006, 0.7, 6), GREY, 0, 0.35, 0)
      b.mv = { k: 'slide', a: 'y', v: 1.7, amp: 0.07, at: [0, 0.98, 0] }
      b.add(cap(0.23, 0.24), WHITE, 0, 0.98, 0)
      for (let i = 0; i < 6; i++) ball(b, WHITE, [Math.sin(i * 1.05) * 0.17, 0.76, Math.cos(i * 1.05) * 0.17], 0.08)
      for (const s of [-1, 1]) {
        ball(b, INK, [s * 0.08, 1.1, 0.21], [0.03, 0.045, 0.02])
        ball(b, '#ffc6d2', [s * 0.14, 1.01, 0.19], [0.03, 0.02, 0.02])
      }
      b.mv = null
      b.add(cyl(0.07, 0.07, 0.03, 16), GREY, 0, 0.015, 0)
    }),
    blossomPot: kit((b) => {
      b.add(cyl(0.2, 0.15, 0.28, 24), '#dfe9f8', 0, 0.14, 0).add(cyl(0.18, 0.18, 0.02, 20), OAK2, 0, 0.28, 0).add(cyl(0.02, 0.032, 0.5, 8), '#b99a82', 0, 0.52, 0).add(cyl(0.012, 0.02, 0.26, 8), '#b99a82', 0.09, 0.72, 0, { rz: -0.8 })
      for (const [x, y, z, s] of [[0, 0.92, 0, 0.2], [0.2, 0.84, 0.05, 0.14], [-0.16, 0.82, -0.02, 0.15], [0.04, 0.84, 0.16, 0.12]]) ball(b, x ? '#f9cbd8' : '#f7b9ca', [x, y, z], s)
      for (let i = 0; i < 6; i++) ball(b, '#ffe3ea', [Math.sin(i * 2.4) * 0.16, 0.02, Math.cos(i * 2.4) * 0.25], [0.025, 0.006, 0.02])
    }),
    xmasTree: kit((b, k) => {
      b.add(cyl(0.16, 0.13, 0.22, 20), RED, 0, 0.11, 0).add(cyl(0.05, 0.05, 0.2, 10), OAK2, 0, 0.3, 0)
      ;[0.5, 0.41, 0.31, 0.2].forEach((r, i) => b.add(cyl(0.02, r, 0.5, 20), ['#86b592', '#93c09c', '#a2cba7', '#b3d7b3'][i], 0, 0.58 + i * 0.3, 0))
      for (let i = 0; i < 16; i++) {
        const y = 0.45 + (i % 4) * 0.3
        const r = [0.46, 0.37, 0.27, 0.17][i % 4]
        k.l.add(sph(10, 8), ['#ffb0a2', '#ffe08a', '#a9d3ff', WHITE][(i * 3) % 4], Math.sin(i * 2.4) * r, y, Math.cos(i * 2.4) * r, { s: 0.04, mv: { k: 'blink', v: 0.8, on: 0.7, ph: (i % 4) / 4, at: [0, 0, 0] } })
      }
      k.l.add(sph(8, 6), '#ffe08a', 0, 1.78, 0, { s: 0.07 })
    }),
    lanterns: kit((b, k) => {
      b.add(cyl(0.02, 0.025, 1.6, 10), OAK2, 0, 0.8, 0).add(cyl(0.18, 0.2, 0.05, 22), GREY, 0, 0.025, 0).add(cyl(0.015, 0.015, 0.8, 8), OAK2, 0, 1.55, 0, { rz: HP })
      for (const s of [-1, 1]) {
        b.mv = k.l.mv = { k: 'sway', a: 'z', v: 1.5, amp: 0.13, ph: s, at: [s * 0.33, 1.54, 0] }
        k.l.add(cyl(0.12, 0.12, 0.17, 20), '#ff9d92', s * 0.33, 1.33, 0).add(cyl(0.12, 0.12, 0.17, 20), '#9fc4f5', s * 0.33, 1.16, 0)
        b.add(cyl(0.07, 0.07, 0.03, 16), OAK2, s * 0.33, 1.43, 0).add(cyl(0.07, 0.07, 0.03, 16), OAK2, s * 0.33, 1.06, 0).add(cyl(0.004, 0.02, 0.14, 8), RED, s * 0.33, 0.98, 0)
      }
    }),
    juiceBar: kit((b) => {
      b.add(box(1.7, 0.86, 0.6, 0.06), '#a9d6a8', 0, 0.43, 0).add(box(1.78, 0.06, 0.68, 0.02), WHITE, 0, 0.89, 0)
      for (let i = 0; i < 5; i++) b.add(box(0.14, 0.8, 0.62, 0.02), '#8cc48f', -0.68 + i * 0.34, 0.43, 0)
      b.add(cyl(0.2, 0.2, 0.12, 26), '#8cc48f', -0.5, 1.02, 0, { rx: 1.2 }).add(cyl(0.17, 0.17, 0.13, 26), '#ff9f9f', -0.5, 1.03, 0.005, { rx: 1.2 })
      for (const x of [0, 0.24, 0.48]) b.add(cyl(0.06, 0.045, 0.2, 16), '#ffb3b3', x, 1.02, 0.05).add(cyl(0.008, 0.008, 0.16, 6), GREEN, x + 0.02, 1.16, 0.05, { rz: -0.2 })
      for (const x of [-0.8, 0.8]) b.add(cyl(0.02, 0.02, 1.1, 8), OAK2, x, 1.4, -0.2)
      b.add(box(1.9, 0.06, 0.8, 0.03), '#ffb3b3', 0, 1.95, -0.05, { rx: 0.14 })
    }),
    frame: kit((b) => {
      picture(b, 0, 1.25, 0)
      b.add(cyl(0.018, 0.018, 1, 8), GREY, 0, 0.5, -0.02).add(slab(0.5, 0.26, 0.03, 0.08), GREY, 0, 0.03, 0)
    }),
    wallClock: kit((b) => {
      b.add(cyl(0.26, 0.26, 0.05, 34), OAK2, 0, 1.34, 0, { rx: HP }).add(cyl(0.22, 0.22, 0.06, 34), WHITE, 0, 1.34, 0, { rx: HP }).add(box(0.016, 0.17, 0.01, 0.003), INK, 0, 1.415, 0.035, { mv: { k: 'hand', of: 'minute', at: [0, 1.34, 0.035] } }).add(box(0.024, 0.11, 0.01, 0.003), INK, 0, 1.385, 0.035, { mv: { k: 'hand', of: 'hour', at: [0, 1.34, 0.035] } })
      b.add(cyl(0.018, 0.018, 1.1, 8), GREY, 0, 0.55, -0.02).add(cyl(0.18, 0.2, 0.03, 22), GREY, 0, 0.015, 0)
    }),
    chandelier: kit((b, k) => {
      b.add(cyl(0.2, 0.24, 0.04, 26), GREY, 0, 0.02, 0).add(cyl(0.02, 0.02, 1.3, 10), GOLD, 0, 0.65, 0).add(tor(0.32, 0.018), GOLD, 0, 1.3, 0, { rx: HP })
      for (let i = 0; i < 6; i++) {
        const [x, z] = [Math.sin(i * 1.047) * 0.32, Math.cos(i * 1.047) * 0.32]
        b.add(cyl(0.01, 0.01, 0.34, 6), GOLD, x / 2, 1.36, z / 2, { rx: z ? HP - 0.4 : 0, ry: i * 1.047 })
        k.l.add(sph(10, 8), '#fff0c0', x, 1.42, z, { s: [0.05, 0.075, 0.05], mv: { k: 'flame', ph: i, at: [x, 1.35, z] } })
        b.add(sph(8, 6), PALE, x, 1.2, z, { s: [0.025, 0.05, 0.025] })
      }
    }),
    teaTable: kit((b) => {
      b.add(slab(1.5, 0.76, 0.07, 0.08), OAK2, 0, 0.36, 0)
      legs(b, 0.62, 0.28, 0.3, OAK2)
      b.add(cyl(0.1, 0.08, 0.13, 20), '#cfdcc8', -0.2, 0.44, 0).add(sph(12, 8), '#cfdcc8', -0.2, 0.52, 0, { s: [0.08, 0.03, 0.08] }).add(cyl(0.012, 0.02, 0.12, 8), '#cfdcc8', -0.32, 0.47, 0, { rz: 0.9 })
      for (const [x, z] of [[0.1, 0.14], [0.3, -0.12], [0.45, 0.14]]) b.add(cyl(0.05, 0.035, 0.06, 16), WHITE, x, 0.4, z)
      for (const s of [-1, 1]) b.add(slab(0.5, 0.42, 0.08, 0.1), PALE, s * 0.42, 0.09, 0.62)
    }),
    spaceConsole: kit((b, k) => {
      b.add(box(1.8, 0.6, 0.5, 0.08), WHITE, 0, 0.3, 0).add(box(1.8, 0.08, 0.56, 0.03), GREY, 0, 0.66, 0.05, { rx: 0.35 })
      for (let i = 0; i < 12; i++) k.l.add(cyl(0.025, 0.025, 0.02, 12), ['#ffb0a2', '#ffe08a', '#a9d3ff', '#bfe8c0'][i % 4], -0.72 + (i % 6) * 0.13, 0.72 - Math.floor(i / 6) * 0.045, 0.02 + Math.floor(i / 6) * 0.12, { rx: 0.35, mv: { k: 'blink', v: 0.9, on: 0.65, ph: ((i * 5) % 6) / 6, at: [0, 0, 0] } })
      for (const x of [-0.6, 0, 0.6]) {
        b.add(box(0.56, 0.42, 0.05, 0.03), GREY, x, 1.1, -0.18, { ry: -x * 0.4 })
        k.l.add(box(0.5, 0.36, 0.055, 0.015), x ? '#bcdcff' : '#a9d0ff', x, 1.1, -0.176, { ry: -x * 0.4 })
      }
      b.add(cyl(0.02, 0.02, 0.18, 10), INK, 0.55, 0.77, 0.12).add(sph(10, 8), RED, 0.55, 0.88, 0.12, { s: 0.04 })
    }),
    miniPlant: kit((b) => {
      b.add(cyl(0.16, 0.16, 0.03, 22), OAK, 0, 0.5, 0).add(cyl(0.02, 0.02, 0.5, 8), OAK2, 0, 0.25, 0).add(cyl(0.12, 0.13, 0.03, 20), OAK2, 0, 0.015, 0).add(cyl(0.08, 0.06, 0.1, 18), WHITE, 0, 0.57, 0)
      for (const [x, y, z, s] of [[0, 0.72, 0, 0.09], [0.06, 0.67, 0.03, 0.06], [-0.06, 0.67, 0, 0.06]]) ball(b, '#a5d1a5', [x, y, z], s)
    }),
    sleepPod: kit((b, k) => {
      b.add(slab(0.96, 1.9, 0.36, 0.3), WHITE, 0, 0.36, 0).add(slab(0.8, 1.7, 0.08, 0.26), PALE, 0, 0.44, 0).add(slab(0.5, 0.28, 0.1, 0.1), WHITE, 0, 0.53, -0.62)
      b.add(sph(24, 14), WHITE, 0, 0.44, -0.5, { s: [0.48, 0.52, 0.45] })
      k.g.add(sph(24, 14), WHITE, 0, 0.44, 0, { s: [0.47, 0.5, 0.94] })
      k.l.add(box(0.7, 0.02, 0.02, 0.005), '#bfe6ff', 0, 0.2, 0.95, { mv: { k: 'pulse', v: 1.2, amp: 0.3, at: [0, 0.2, 0.95] } })
    }),
    shower: kit((b, k) => {
      b.add(box(0.9, 0.08, 0.9, 0.03), WHITE, 0, 0.04, 0).add(box(0.9, 1.9, 0.05, 0.01), PALE, 0, 1, -0.43).add(cyl(0.014, 0.014, 1.3, 8), DARK, 0, 1.1, -0.38).add(cyl(0.1, 0.05, 0.05, 20), GREY, 0, 1.76, -0.24).add(cyl(0.012, 0.012, 0.18, 8), DARK, 0, 1.76, -0.32, { rx: HP })
      for (const s of [-1, 1]) k.g.add(box(0.03, 1.85, 0.88, 0.005), WHITE, s * 0.43, 0.98, 0)
      b.add(box(0.94, 0.05, 0.94, 0.01), GREY, 0, 1.94, 0, { s: [1, 1, 0.06] })
    }),
    stage: kit((b, k) => {
      b.add(box(3.8, 0.24, 1.8, 0.04), OAK, 0, 0.12, 0).add(box(1, 0.12, 0.3, 0.02), OAK2, 0, 0.06, 1.02).add(box(3.6, 1.7, 0.06, 0.02), '#f1b7b0', 0, 1.09, -0.84)
      for (let i = 0; i < 13; i++) b.add(cyl(0.09, 0.09, 1.7, 12), i % 2 ? '#f5c5be' : '#eeaaa2', -1.7 + i * 0.283, 1.09, -0.8)
      b.add(box(0.46, 0.7, 0.36, 0.04), WHITE, 1.1, 0.59, 0.2).add(cyl(0.01, 0.01, 0.22, 6), INK, 1.1, 1.04, 0.2).add(sph(8, 6), INK, 1.1, 1.17, 0.2, { s: 0.03 })
      for (let i = 0; i < 6; i++) k.l.add(sph(8, 6), '#fff0c0', -1.6 + i * 0.64, 0.24, 0.88, { s: 0.05, mv: { k: 'blink', v: 1, on: 0.7, ph: (i % 3) / 3, at: [0, 0, 0] } })
    }),
    hallSeats: kit((b) => {
      for (let i = 0; i < 6; i++) {
        const x = -1.45 + i * 0.58
        b.add(box(0.48, 0.1, 0.44, 0.04), '#b9d0ef', x, 0.42, 0.04).add(box(0.48, 0.52, 0.1, 0.04), '#c7daf3', x, 0.72, -0.2, { rx: -0.12 })
      }
      for (let i = 0; i < 7; i++) b.add(box(0.06, 0.6, 0.46, 0.02), WHITE, -1.74 + i * 0.58, 0.3, 0)
    }),
    saladBar: kit((b, k) => {
      b.add(box(1.7, 0.78, 0.7, 0.05), WHITE, 0, 0.39, 0).add(box(1.76, 0.06, 0.76, 0.02), OAK, 0, 0.81, 0)
      ;['#a9d6a0', '#f7a99c', '#ffe09a', '#f6c08f', '#cfe8b8', '#e8c3e0', '#a9d6a0', '#fff1cf'].forEach((c, i) => {
        const [x, z] = [-0.6 + (i % 4) * 0.4, i < 4 ? -0.16 : 0.16]
        b.add(box(0.34, 0.06, 0.27, 0.02), GREY, x, 0.85, z)
        for (let j = 0; j < 5; j++) ball(b, c, [x + Math.sin(j * 2.4) * 0.09, 0.89, z + Math.cos(j * 2.4) * 0.07], 0.05)
      })
      for (const x of [-0.8, 0.8]) b.add(cyl(0.014, 0.014, 0.5, 8), DARK, x, 1.08, 0)
      k.g.add(box(1.7, 0.02, 0.6, 0.005), WHITE, 0, 1.33, 0)
    }),
    hallOfFame: kit((b, k) => {
      b.add(box(2.7, 1.8, 0.14, 0.03), WHITE, 0, 0.92, 0).add(box(1.4, 0.16, 0.04, 0.02), GOLD, 0, 1.62, 0.08)
      for (let i = 0; i < 8; i++) {
        const [x, y] = [-0.96 + (i % 4) * 0.64, i < 4 ? 1.18 : 0.62]
        b.add(box(0.42, 0.44, 0.04, 0.015), OAK2, x, y, 0.08).add(box(0.34, 0.36, 0.05, 0.01), PALE, x, y, 0.08).add(sph(12, 9), '#f6dcc4', x, y + 0.04, 0.1, { s: [0.075, 0.085, 0.02] }).add(sph(12, 9), [BLUE, PINK, GREEN, GOLD][i % 4], x, y - 0.13, 0.1, { s: [0.12, 0.08, 0.02] })
      }
      for (const x of [-0.96, 0, 0.96]) k.l.add(sph(8, 6), '#fff0c0', x, 1.8, 0.12, { s: 0.05, mv: { k: 'pulse', v: 2.4, amp: 0.25, ph: x * 3, at: [x, 1.8, 0.12] } })
    }),
    projector: kit((b, k) => {
      b.add(cyl(0.02, 0.02, 0.8, 10), DARK, 0, 0.4, 0).add(cyl(0.2, 0.22, 0.03, 22), GREY, 0, 0.015, 0).add(box(0.42, 0.16, 0.34, 0.05), WHITE, 0, 0.9, 0).add(cyl(0.06, 0.06, 0.06, 20), INK, 0.09, 0.91, 0.18, { rx: HP })
      k.l.add(cyl(0.045, 0.045, 0.065, 20), '#cfe8ff', 0.09, 0.91, 0.18, { rx: HP })
    }),
    kettleShelf: kit((b) => {
      b.add(box(0.8, 0.8, 0.42, 0.04), OAK, 0, 0.4, 0).add(box(0.7, 0.3, 0.02, 0.01), WHITE, 0, 0.58, 0.21).add(box(0.7, 0.3, 0.02, 0.01), WHITE, 0, 0.22, 0.21).add(cyl(0.1, 0.13, 0.2, 22), WHITE, -0.18, 0.9, 0).add(tor(0.07, 0.014, Math.PI), INK, -0.18, 1, 0)
      for (const [x, c] of [[0.08, PINK], [0.2, BLUE], [0.32, GOLD]] as const) b.add(cyl(0.05, 0.045, 0.1, 16), c, x, 0.85, 0.05)
    }),
    toolShelf: kit((b) => {
      b.add(box(1.5, 0.78, 0.05, 0.02), PALE, 0, 1.2, -0.12).add(box(1.5, 0.7, 0.42, 0.04), WHITE, 0, 0.42, 0)
      legs(b, 0.7, 0.16, 0.1)
      for (let i = 0; i < 6; i++) b.add(box(0.2, 0.14, 0.03, 0.01), [BLUE, GOLD, GREEN][i % 3], -0.48 + (i % 3) * 0.48, i < 3 ? 0.58 : 0.3, 0.21)
      for (let i = 0; i < 6; i++) b.add(cap(0.018, 0.26), OAK2, -0.6 + i * 0.24, 1.14, -0.08).add(box(0.13, 0.08, 0.05, 0.015), [RED, DARK, BLUE][i % 3], -0.6 + i * 0.24, 1.34, -0.08)
    }),
    floorSign: kit((b) => {
      b.add(box(0.52, 1.36, 0.07, 0.03), WHITE, 0, 0.72, 0).add(slab(0.6, 0.3, 0.04, 0.08), GREY, 0, 0.04, 0).add(box(0.42, 0.18, 0.08, 0.01), BLUE, 0, 1.24, 0)
      for (let i = 0; i < 4; i++) b.add(box(0.08, 0.08, 0.08, 0.01), BLUE, -0.16, 1 - i * 0.19, 0).add(box(0.24, 0.035, 0.08, 0.008), GREY, 0.06, 1 - i * 0.19, 0)
    }),
    foldTable: kit((b) => {
      b.add(slab(1.4, 0.66, 0.045, 0.05), WHITE, 0, 0.72, 0)
      for (const x of [-0.5, 0.5]) for (const s of [-1, 1]) b.add(cyl(0.016, 0.016, 0.82, 8), DARK, x, 0.35, 0, { rx: s * 0.5 })
    }),
    foldChair: kit((b) => {
      b.add(slab(0.42, 0.4, 0.04, 0.05), PALE, 0, 0.45, 0.02).add(box(0.42, 0.26, 0.03, 0.015), PALE, 0, 0.8, -0.2, { rx: -0.12 })
      for (const x of [-0.19, 0.19]) b.add(cyl(0.013, 0.013, 0.98, 8), DARK, x, 0.46, -0.08, { rx: 0.24 }).add(cyl(0.013, 0.013, 0.5, 8), DARK, x, 0.22, 0.04, { rx: -0.5 })
    }),
    cubicle: kit((b, k) => {
      b.add(slab(1.4, 0.64, 0.045, 0.04), WHITE, 0, 0.7, 0.02).add(box(1.6, 1.2, 0.05, 0.02), '#c9dcf5', 0, 0.62, -0.36)
      for (const s of [-1, 1]) b.add(box(0.05, 1.2, 0.76, 0.02), '#c9dcf5', s * 0.78, 0.62, 0)
      b.add(box(0.5, 0.32, 0.03, 0.02), WHITE, 0, 0.98, -0.14).add(cyl(0.015, 0.015, 0.14, 8), GREY, 0, 0.78, -0.15)
      k.l.add(box(0.45, 0.27, 0.032, 0.01), PALE, 0, 0.98, -0.138)
    }),
    glassTable: kit((b, k) => {
      b.add(slab(2.4, 1.2, 0.03, 0.2), '#e6f2fd', 0, 0.7, 0)
      k.g.add(slab(2.44, 1.24, 0.05, 0.22), WHITE, 0, 0.72, 0)
      for (const x of [-0.75, 0.75]) b.add(box(0.08, 0.66, 0.8, 0.02), GREY, x, 0.34, 0)
    }),
    trash: kit((b) => {
      ;[BLUE, GREEN, GREY].forEach((c, i) => b.add(box(0.26, 0.6, 0.34, 0.04), WHITE, (i - 1) * 0.28, 0.3, 0).add(box(0.27, 0.08, 0.35, 0.03), c, (i - 1) * 0.28, 0.62, 0).add(cyl(0.05, 0.05, 0.02, 16), c, (i - 1) * 0.28, 0.4, 0.17, { rx: HP }))
    }),
    kitchen: kit((b) => {
      b.add(box(2.6, 0.84, 0.6, 0.03), WHITE, 0, 0.42, 0).add(box(2.66, 0.05, 0.66, 0.015), OAK, 0, 0.865, 0).add(box(2.6, 0.5, 0.3, 0.03), WHITE, 0, 1.6, -0.15).add(box(0.56, 0.03, 0.4, 0.02), GREY, -0.7, 0.88, 0).add(tor(0.09, 0.014, Math.PI), DARK, -0.7, 0.99, -0.14).add(box(0.6, 0.02, 0.44, 0.01), INK, 0.6, 0.895, 0)
      for (let i = 0; i < 5; i++) b.add(box(0.48, 0.66, 0.02, 0.01), LIGHT, -1.04 + i * 0.52, 0.42, 0.3).add(box(0.12, 0.015, 0.02, 0.005), DARK, -1.04 + i * 0.52, 0.68, 0.315)
      for (const x of [0.46, 0.74]) b.add(tor(0.07, 0.008), DARK, x, 0.91, 0, { rx: HP })
    }),
    roofAc: kit((b) => {
      b.add(box(1.3, 0.8, 0.6, 0.04), WHITE, 0, 0.46, 0)
      for (const x of [-0.32, 0.32]) b.add(cyl(0.24, 0.24, 0.02, 30), GREY, x, 0.48, 0.3, { rx: HP }).add(tor(0.24, 0.014), DARK, x, 0.48, 0.31).add(box(0.42, 0.06, 0.02, 0.01), DARK, x, 0.48, 0.32, { rz: 0.7, mv: { k: 'spin', a: 'z', v: 5, at: [x, 0.48, 0.32] } }).add(box(0.42, 0.06, 0.02, 0.01), DARK, x, 0.48, 0.32, { rz: -0.87, mv: { k: 'spin', a: 'z', v: 5, at: [x, 0.48, 0.32] } })
    }),
    waterTank: kit((b) => {
      b.add(cyl(0.42, 0.42, 0.8, 32), PALE, 0, 0.86, 0).add(cyl(0.02, 0.44, 0.22, 32), WHITE, 0, 1.37, 0)
      for (let i = 0; i < 4; i++) b.add(cyl(0.03, 0.03, 0.48, 8), DARK, Math.sin(i * HP + 0.78) * 0.32, 0.24, Math.cos(i * HP + 0.78) * 0.32)
      for (const y of [0.62, 1.1]) b.add(tor(0.425, 0.012), DARK, 0, y, 0, { rx: HP })
    }),
    antenna: kit((b, k) => {
      b.add(cyl(0.03, 0.05, 1.7, 10), GREY, 0, 0.85, 0).add(cyl(0.2, 0.24, 0.08, 20), DARK, 0, 0.04, 0).add(sph(18, 10), WHITE, 0.12, 1.2, 0.12, { s: [0.24, 0.24, 0.08], ry: 0.7, mv: { k: 'sway', a: 'y', v: 0.6, amp: 0.7, at: [0, 1.2, 0] } })
      for (let i = 0; i < 4; i++) b.add(box(0.5 - i * 0.09, 0.02, 0.02, 0.005), DARK, 0, 1.4 + i * 0.09, 0)
      k.l.add(sph(8, 6), '#ff8f80', 0, 1.74, 0, { s: 0.05, mv: { k: 'blink', v: 0.8, on: 0.5, at: [0, 1.74, 0] } })
    }),
    menuBoard: kit((b) => {
      b.add(box(0.6, 0.86, 0.04, 0.02), OAK2, 0, 0.62, 0.06, { rx: -0.16 }).add(box(0.5, 0.74, 0.045, 0.01), INK, 0, 0.62, 0.065, { rx: -0.16 }).add(box(0.6, 0.86, 0.04, 0.02), OAK2, 0, 0.62, -0.14, { rx: 0.16 })
      for (let i = 0; i < 4; i++) b.add(box(0.34 - (i % 2) * 0.08, 0.03, 0.01, 0.004), i ? WHITE : GOLD, 0, 0.86 - i * 0.14, 0.055 + i * 0.022, { rx: -0.16 })
    }),
    bossSuite: kit((b, k) => {
      b.add(slab(2.2, 0.9, 0.08, 0.1), OAK2, 0, 0.72, 0).add(box(0.5, 0.62, 0.76, 0.03), OAK, -0.78, 0.34, 0).add(box(0.5, 0.62, 0.76, 0.03), OAK, 0.78, 0.34, 0).add(box(1.1, 0.5, 0.04, 0.02), OAK, 0, 0.42, 0.34)
      b.add(box(0.6, 0.38, 0.03, 0.02), WHITE, -0.2, 1.04, -0.1).add(box(0.5, 0.05, 0.12, 0.02), GOLD, 0.6, 0.76, 0.3).add(slab(0.6, 0.56, 0.1, 0.12), '#9db8dc', 0, 0.5, -0.85).add(box(0.6, 0.8, 0.12, 0.06), '#9db8dc', 0, 0.94, -1.1, { rx: -0.1 }).add(cyl(0.03, 0.03, 0.4, 10), DARK, 0, 0.24, -0.85).add(cyl(0.24, 0.26, 0.03, 20), DARK, 0, 0.02, -0.85)
      k.l.add(box(0.54, 0.32, 0.032, 0.01), PALE, -0.2, 1.04, -0.098)
    }),
    // ── 평판이 오르면 열리는 물건 ──
    guestBook: kit((b) => {
      b.add(cyl(0.2, 0.24, 0.04, 24), GOLD, 0, 0.02, 0).add(cyl(0.03, 0.03, 0.86, 12), GOLD, 0, 0.45, 0).add(slab(0.62, 0.46, 0.04, 0.05), OAK, 0, 0.92, 0)
      for (const s of [-1, 1]) b.add(box(0.24, 0.02, 0.32, 0.008), WHITE, s * 0.122, 0.96, 0, { rz: s * 0.12 })
      for (let i = 0; i < 4; i++) b.add(box(0.16, 0.004, 0.012, 0.002), DARK, -0.13, 0.97, -0.1 + i * 0.06, { rz: -0.12 })
      b.add(cyl(0.01, 0.004, 0.22, 8), BLUE, 0.2, 1.02, 0.04, { rz: -0.5, mv: { k: 'sway', a: 'z', v: 2.4, amp: 0.12, mid: -0.5, at: [0.2, 1.02, 0.04] } })
    }),
    mascot: kit((b) => {
      const mv = (ph: number): Move => ({ k: 'hop', v: 2.2, h: 0.07, ph, at: [0, 0.12, 0] })
      b.add(cyl(0.5, 0.54, 0.12, 36), GREY, 0, 0.06, 0)
      b.add(sph(24, 18), BLUE, 0, 0.62, 0, { s: [0.44, 0.48, 0.4], mv: mv(0) }).add(sph(32, 24), WHITE, 0, 0.56, 0.2, { s: [0.3, 0.34, 0.24], mv: mv(0) })
      b.add(sph(24, 18), BLUE, 0, 1.28, 0, { s: [0.4, 0.36, 0.36], mv: mv(0) }).add(sph(32, 24), WHITE, 0, 1.28, 0.14, { s: [0.32, 0.25, 0.25], mv: mv(0) })
      for (const s of [-1, 1]) {
        b.add(sph(12, 10), INK, s * 0.11, 1.31, 0.375, { s: [0.035, 0.05, 0.02], mv: mv(0) }).add(sph(12, 8), PINK, s * 0.18, 1.22, 0.335, { s: [0.045, 0.028, 0.015], mv: mv(0) })
        b.add(cap(0.09, 0.26), BLUE, s * 0.46, 0.74, 0.04, { rz: s * 0.7, mv: { k: 'sway', a: 'z', v: 4, amp: 0.5, mid: s * 1.7, at: [s * 0.4, 0.86, 0.04] } })
        b.add(sph(12, 8), INK, s * 0.2, 0.16, 0.08, { s: [0.16, 0.09, 0.2], mv: mv(0) })
      }
      b.add(cyl(0.012, 0.012, 0.2, 8), DARK, 0, 1.7, 0, { mv: mv(0) }).add(sph(12, 10), GOLD, 0, 1.82, 0, { s: 0.06, mv: mv(0) })
    }),
    bigGlobe: kit((b, k) => {
      const at: At = [0, 1.15, 0]
      b.add(cyl(0.42, 0.5, 0.1, 36), OAK2, 0, 0.05, 0).add(cyl(0.06, 0.1, 0.42, 16), GOLD, 0, 0.3, 0).add(tor(0.74, 0.03), GOLD, 0, 1.15, 0, { rz: 0.4 })
      const mv: Move = { k: 'spin', a: 'y', v: 0.5, at }
      b.add(sph(36, 26), '#a9cbf5', ...at, { s: 0.64, mv })
      for (const [a, e, w, h] of [[0.2, 0.5, 0.3, 0.2], [0.5, -0.3, 0.18, 0.28], [1.9, 0.35, 0.34, 0.24], [2.6, -0.1, 0.16, 0.16], [3.5, 0.55, 0.36, 0.18], [4.1, -0.5, 0.2, 0.14], [5.2, 0.2, 0.22, 0.26]])
        b.add(sph(14, 10), GREEN, Math.sin(a) * Math.cos(e) * 0.6, 1.15 + Math.sin(e) * 0.6, Math.cos(a) * Math.cos(e) * 0.6, { ry: a, rx: 0, s: [w, h, 0.07], mv })
      k.l.add(sph(10, 8), GOLD, 0.29, 1.84, 0, { s: 0.05 })
    }),
    goldTree: kit((b, k) => {
      b.add(cyl(0.34, 0.28, 0.36, 32), WHITE, 0, 0.18, 0).add(cyl(0.3, 0.3, 0.02, 32), OAK2, 0, 0.36, 0).add(cyl(0.04, 0.07, 0.9, 12), '#d8b45c', 0, 0.8, 0)
      for (const [x, y, z, r] of [[0, 1.6, 0, 0.44], [0.36, 1.34, 0.08, 0.3], [-0.34, 1.38, 0.04, 0.32], [0.04, 1.3, 0.32, 0.28], [0, 1.34, -0.3, 0.28]]) b.add(sph(18, 14), GOLD, x, y, z, { s: r, mv: { k: 'pulse', v: 1.4, amp: 0.02, at: [x, y, z] } })
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4
        const p: At = [Math.sin(a) * 0.46, 1.25 + (i % 4) * 0.2, Math.cos(a) * 0.46]
        k.l.add(sph(8, 6), '#fff6d8', ...p, { s: 0.045, mv: { k: 'blink', v: 0.5, on: 0.6, ph: (i * 0.37) % 1, at: p } })
      }
    }),
    welcomeArch: kit((b, k) => {
      for (const s of [-1, 1]) {
        b.add(box(0.26, 1.9, 0.26, 0.05), WHITE, s * 1.3, 0.95, 0).add(box(0.36, 0.12, 0.36, 0.03), GREY, s * 1.3, 0.06, 0).add(sph(16, 12), GOLD, s * 1.3, 2.3, 0, { s: 0.13 })
        for (let i = 0; i < 5; i++) b.add(sph(10, 8), [PINK, GREEN, GOLD][i % 3], s * 1.3 + ((i % 2) - 0.5) * 0.2, 0.18 + i * 0.09, 0.15, { s: 0.08 })
      }
      b.add(box(2.9, 0.42, 0.2, 0.08), BLUE, 0, 2.02, 0)
      for (let i = 0; i < 7; i++) k.l.add(sph(10, 8), '#fff3c4', -1.05 + i * 0.35, 2.02, 0.12, { s: 0.06, mv: { k: 'blink', v: 0.7, on: 0.7, ph: i / 7, at: [-1.05 + i * 0.35, 2.02, 0.12] } })
      for (let i = 0; i < 8; i++) b.add(cyl(0.0, 0.09, 0.18, 3), [GOLD, PINK, GREEN, BLUE][i % 4], -1 + i * 0.286, 1.7, 0, { rx: Math.PI, mv: { k: 'sway', a: 'x', v: 2, amp: 0.25, mid: Math.PI, ph: i, at: [-1 + i * 0.286, 1.78, 0] } })
    }),
    flowerClock: kit((b) => {
      const tilt = -0.95
      b.add(cyl(1.02, 1.1, 0.24, 40), GREY, 0, 0.12, 0).add(cyl(0.94, 0.94, 0.12, 40), GREEN, 0, 0.42, 0, { rx: 0.62 })
      const on = (x: number, y: number, z: number): At => [x, 0.42 + y * Math.cos(0.62) - z * Math.sin(0.62), y * Math.sin(0.62) + z * Math.cos(0.62)]
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2
        b.add(sph(10, 8), i % 3 ? PINK : GOLD, ...on(Math.sin(a) * 0.76, 0.09, -Math.cos(a) * 0.76), { s: i % 3 ? 0.08 : 0.12 })
      }
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2
        b.add(sph(8, 6), WHITE, ...on(Math.sin(a) * 0.92, 0.06, -Math.cos(a) * 0.92), { s: 0.055 })
      }
      const c = on(0, 0.1, 0)
      // 바늘은 12시 쪽(위)으로 그리고, 판의 기울기는 세워서 맞춘다
      b.add(box(0.07, 0.44, 0.03, 0.012), WHITE, c[0], c[1] + 0.2, c[2] + 0.06, { mv: { k: 'hand', of: 'hour', at: [c[0], c[1], c[2] + 0.06] } }).add(box(0.05, 0.62, 0.03, 0.012), GOLD, c[0], c[1] + 0.29, c[2] + 0.1, { mv: { k: 'hand', of: 'minute', at: [c[0], c[1], c[2] + 0.1] } })
      b.add(sph(12, 10), RED, c[0], c[1], c[2] + 0.12, { s: 0.07, rx: tilt })
    }),
    hotAirBalloon: kit((b) => {
      const mv: Move = { k: 'slide', a: 'y', v: 0.7, amp: 0.14, at: [0, 0, 0] }
      b.add(cyl(0.5, 0.56, 0.06, 32), OAK, 0, 0.03, 0)
      for (const s of [-1, 1]) b.add(cyl(0.01, 0.01, 0.7, 6), DARK, s * 0.4, 0.38, 0, { rz: s * 0.25 })
      b.add(box(0.62, 0.42, 0.62, 0.1), OAK2, 0, 0.86, 0, { mv }).add(box(0.68, 0.06, 0.68, 0.03), OAK, 0, 1.08, 0, { mv })
      for (const x of [-0.27, 0.27]) for (const z of [-0.27, 0.27]) b.add(cyl(0.012, 0.012, 0.7, 6), DARK, x * 1.15, 1.42, z * 1.15, { mv })
      b.add(cyl(0.72, 0.36, 0.62, 32), BLUE, 0, 2.02, 0, { mv }).add(sph(32, 24), WHITE, 0, 2.62, 0, { s: [0.95, 0.92, 0.95], mv })
      for (let i = 0; i < 8; i++) b.add(sph(12, 20), i % 2 ? BLUE : GOLD, Math.sin((i * Math.PI) / 4) * 0.2, 2.62, Math.cos((i * Math.PI) / 4) * 0.2, { ry: (i * Math.PI) / 4, s: [0.22, 0.915, 0.79], mv })
    }),
    // ── 상점에 없는 물건 (손님·택배) ──
    nestingDolls: kit((b) => {
      ;[[-0.36, 1, RED], [0.12, 0.72, BLUE], [0.46, 0.48, GOLD]].forEach(([x, s, c], i) => {
        const n = s as number
        const p: At = [x as number, 0, 0]
        const mv: Move = { k: 'sway', a: 'z', v: 1.7, amp: 0.06, ph: i * 1.6, at: p }
        const on = (y: number, z = 0, dx = 0): At => [p[0] + dx * n, y * n, z * n]
        b.add(sph(24, 18), c as string, ...on(0.36), { s: [0.32 * n, 0.38 * n, 0.32 * n], mv }).add(sph(24, 18), c as string, ...on(0.8), { s: 0.24 * n, mv })
        b.add(sph(20, 14), '#ffe3cf', ...on(0.8, 0.12), { s: [0.16 * n, 0.17 * n, 0.13 * n], mv }).add(sph(20, 14), WHITE, ...on(0.36, 0.14), { s: [0.2 * n, 0.25 * n, 0.2 * n], mv })
        for (const e of [-1, 1]) b.add(sph(8, 6), INK, ...on(0.82, 0.245, e * 0.055), { s: 0.018 * n, mv }).add(sph(8, 6), PINK, ...on(0.76, 0.238, e * 0.09), { s: [0.03 * n, 0.02 * n, 0.01 * n], mv })
        for (let k = 0; k < 5; k++) b.add(sph(8, 6), k ? PINK : GOLD, ...on(0.38 + (k ? Math.sin(k * HP) * 0.06 : 0), 0.335, k ? Math.cos(k * HP) * 0.06 : 0), { s: 0.032 * n, mv })
      })
    }),
    luckyCat: kit((b) => {
      b.add(cyl(0.42, 0.46, 0.1, 36), RED, 0, 0.05, 0).add(cyl(0.4, 0.4, 0.04, 36), GOLD, 0, 0.12, 0)
      b.add(sph(28, 20), WHITE, 0, 0.46, 0, { s: [0.34, 0.36, 0.3] }).add(sph(28, 20), WHITE, 0, 0.94, 0.02, { s: [0.33, 0.27, 0.27] })
      for (const s of [-1, 1]) {
        b.add(cyl(0, 0.1, 0.18, 4), WHITE, s * 0.2, 1.2, 0.02, { rz: -s * 0.3 }).add(cyl(0, 0.06, 0.12, 4), PINK, s * 0.2, 1.19, 0.05, { rz: -s * 0.3 })
        b.add(tor(0.05, 0.012, Math.PI), INK, s * 0.12, 0.95, 0.275).add(sph(10, 8), PINK, s * 0.2, 0.87, 0.225, { s: [0.045, 0.028, 0.02] }).add(sph(14, 10), WHITE, s * 0.17, 0.18, 0.24, { s: [0.11, 0.07, 0.13] })
      }
      b.add(sph(8, 6), RED, 0, 0.9, 0.29, { s: [0.028, 0.02, 0.02] }).add(tor(0.23, 0.03), RED, 0, 0.72, 0.02, { rx: HP }).add(sph(12, 10), GOLD, 0, 0.68, 0.26, { s: 0.055 })
      b.add(cyl(0.13, 0.13, 0.03, 24), GOLD, 0.02, 0.42, 0.3, { rx: HP }).add(cap(0.075, 0.16), WHITE, 0.24, 0.5, 0.2, { rz: 0.9 })
      const at: At = [-0.3, 0.68, 0.06]
      const mv: Move = { k: 'sway', a: 'x', v: 3.2, amp: 0.5, mid: 0.25, at }
      b.add(cap(0.075, 0.34), WHITE, at[0], at[1] + 0.22, at[2], { mv }).add(sph(14, 10), WHITE, at[0], at[1] + 0.46, at[2] + 0.02, { s: 0.105, mv })
    }),
    snowGlobe: kit((b, k) => {
      b.add(cyl(0.42, 0.52, 0.26, 40), OAK2, 0, 0.13, 0).add(cyl(0.44, 0.44, 0.05, 40), GOLD, 0, 0.27, 0).add(sph(28, 12), WHITE, 0, 0.36, 0, { s: [0.4, 0.09, 0.4] })
      b.add(box(0.24, 0.2, 0.2, 0.02), '#f6d9c4', 0.1, 0.5, 0).add(cyl(0, 0.2, 0.16, 4), RED, 0.1, 0.68, 0, { ry: Math.PI / 4 }).add(box(0.06, 0.1, 0.02, 0.005), OAK2, 0.1, 0.46, 0.105)
      for (const [x, z, n] of [[-0.2, 0.06, 1], [-0.07, -0.18, 0.8]]) for (let i = 0; i < 3; i++) b.add(cyl(0, (0.12 - i * 0.025) * n, 0.16 * n, 12), GREEN, x, (0.5 + i * 0.1) * 1, z)
      for (let i = 0; i < 22; i++) {
        const a = i * 2.4
        const r = 0.08 + (i % 5) * 0.065
        k.l.add(sph(6, 5), WHITE, Math.sin(a) * r, 1.05, Math.cos(a) * r, { s: 0.018, mv: { k: 'shoot', vel: [0, -0.16, 0], life: 3.6, wob: 0.03, ph: i / 22, at: [Math.sin(a) * r, 1.05, Math.cos(a) * r] } })
      }
      k.g.add(sph(36, 26), WHITE, 0, 0.72, 0, { s: 0.5 })
    }),
    musicBox: kit((b) => {
      b.add(box(0.86, 0.34, 0.62, 0.05), PINK, 0, 0.21, 0).add(box(0.9, 0.05, 0.66, 0.02), GOLD, 0, 0.38, 0).add(box(0.86, 0.6, 0.06, 0.03), PINK, 0, 0.68, -0.31, { rx: -0.18 }).add(box(0.7, 0.46, 0.02, 0.01), PALE, 0, 0.68, -0.27, { rx: -0.18 })
      for (const x of [-0.36, 0.36]) for (const z of [-0.24, 0.24]) b.add(sph(10, 8), GOLD, x, 0.04, z, { s: 0.05 })
      const mv: Move = { k: 'spin', a: 'y', v: 1.6, at: [0, 0.4, 0.04] }
      b.add(cyl(0.16, 0.18, 0.04, 28), WHITE, 0, 0.42, 0.04, { mv }).add(cyl(0.012, 0.012, 0.3, 8), '#ffe3cf', 0, 0.58, 0.04, { mv }).add(cyl(0.05, 0.17, 0.07, 20), WHITE, 0, 0.74, 0.04, { mv }).add(cap(0.04, 0.1), PINK, 0, 0.83, 0.04, { mv })
      b.add(sph(14, 10), '#ffe3cf', 0, 0.97, 0.04, { s: 0.065, mv }).add(sph(10, 8), INK, 0, 1.04, 0.02, { s: 0.035, mv })
      for (const s of [-1, 1]) b.add(cap(0.014, 0.2), '#ffe3cf', s * 0.07, 0.98, 0.04, { rz: s * -0.5, mv })
      const at: At = [0.47, 0.24, 0.06]
      b.add(cyl(0.015, 0.015, 0.1, 8), GOLD, at[0], at[1], at[2], { rz: HP }).add(box(0.02, 0.16, 0.03, 0.008), GOLD, 0.52, at[1] + 0.06, at[2], { mv: { k: 'spin', a: 'x', v: 2.4, at: [0.52, at[1], at[2]] } })
    }),
    cuckooClock: kit((b) => {
      b.add(cyl(0.3, 0.36, 0.08, 28), OAK2, 0, 0.04, 0).add(box(0.12, 0.9, 0.1, 0.03), OAK2, 0, 0.5, -0.06).add(box(0.66, 0.72, 0.34, 0.04), OAK, 0, 1.24, 0)
      for (const s of [-1, 1]) b.add(box(0.56, 0.07, 0.46, 0.02), RED, s * 0.21, 1.72, 0, { rz: s * -0.72 }).add(sph(10, 8), GREEN, s * 0.3, 0.92, 0.17, { s: [0.09, 0.06, 0.04] })
      b.add(cyl(0.21, 0.21, 0.03, 32), WHITE, 0, 1.18, 0.18, { rx: HP }).add(tor(0.21, 0.02), OAK2, 0, 1.18, 0.19)
      for (let i = 0; i < 12; i++) b.add(sph(6, 5), i % 3 ? GREY : DARK, Math.sin(i * 0.5236) * 0.17, 1.18 + Math.cos(i * 0.5236) * 0.17, 0.2, { s: i % 3 ? 0.01 : 0.016 })
      b.add(box(0.024, 0.11, 0.01, 0.004), INK, 0, 1.225, 0.205, { mv: { k: 'hand', of: 'hour', at: [0, 1.18, 0.205] } }).add(box(0.018, 0.16, 0.01, 0.004), INK, 0, 1.25, 0.215, { mv: { k: 'hand', of: 'minute', at: [0, 1.18, 0.215] } })
      b.add(box(0.18, 0.18, 0.02, 0.01), INK, 0, 1.52, 0.168)
      const mv: Move = { k: 'slide', a: 'z', v: 1.5, amp: 0.09, at: [0, 0, 0.02] }
      b.add(sph(14, 10), BLUE, 0, 1.5, 0.2, { s: [0.055, 0.055, 0.08], mv: { ...mv, at: [0, 1.5, 0.2] } }).add(cyl(0, 0.02, 0.06, 6), GOLD, 0, 1.51, 0.3, { rx: HP, mv: { ...mv, at: [0, 1.51, 0.3] } })
      const p: At = [0, 0.9, 0.13]
      const swing: Move = { k: 'sway', a: 'z', v: 3, amp: 0.3, at: p }
      b.add(cyl(0.01, 0.01, 0.36, 6), GOLD, 0, 0.72, 0.13, { mv: swing }).add(cyl(0.075, 0.075, 0.02, 24), GOLD, 0, 0.52, 0.13, { rx: HP, mv: swing })
    }),
    paperMoon: kit((b, k) => {
      b.add(cyl(0.36, 0.42, 0.07, 36), OAK2, 0, 0.035, 0).add(tor(0.62, 0.022, Math.PI), OAK2, 0, 0.07, 0, { s: [0.58, 2.6, 1] })
      const at: At = [0, 1.62, 0]
      const mv: Move = { k: 'sway', a: 'y', v: 0.7, amp: 0.5, at }
      b.add(cyl(0.006, 0.006, 0.3, 6), DARK, 0, 1.52, 0)
      for (let i = 0; i < 13; i++) {
        const a = -2.2 + (i / 12) * 4.4
        k.l.add(sph(16, 12), '#fff0c2', Math.cos(a) * -0.3 + 0.06, 1.05 + Math.sin(a) * 0.3, 0, { s: 0.045 + Math.cos(a / 1.45) * 0.085, mv: { ...mv, at } })
      }
      for (const [x, y, ph] of [[0.24, 1.2, 0], [0.3, 0.92, 0.4], [0.12, 1.02, 0.7]]) k.l.add(sph(8, 6), GOLD, x, y, 0.05, { s: 0.034, mv: { k: 'blink', v: 0.5, on: 0.7, ph, at: [x, y, 0.05] } })
    }),
    toyTrain: kit((b, k) => {
      const R = 0.62
      b.add(cyl(0.86, 0.9, 0.1, 44), GREEN, 0, 0.05, 0).add(tor(R - 0.05, 0.012), DARK, 0, 0.115, 0, { rx: HP }).add(tor(R + 0.05, 0.012), DARK, 0, 0.115, 0, { rx: HP })
      for (let i = 0; i < 26; i++) b.add(box(0.17, 0.014, 0.035, 0.004), OAK2, Math.cos((i / 26) * Math.PI * 2) * R, 0.108, Math.sin((i / 26) * Math.PI * 2) * R, { ry: -(i / 26) * Math.PI * 2 })
      b.add(sph(20, 12), '#b9dcae', 0.02, 0.1, 0, { s: [0.32, 0.26, 0.3] }).add(box(0.13, 0.12, 0.12, 0.01), WHITE, 0.06, 0.4, 0.02).add(cyl(0, 0.12, 0.1, 4), RED, 0.06, 0.51, 0.02, { ry: 0.785 })
      for (const [x, z] of [[-0.18, 0.16], [-0.16, -0.14], [0.26, -0.12]]) b.add(cyl(0, 0.09, 0.24, 12), GREEN, x, 0.38, z)
      const v = -0.8
      ;[RED, BLUE, GOLD].forEach((c, i) => {
        const a = i * 0.42
        const spin: Move = { k: 'spin', a: 'y', v, at: [0, 0, 0], ph: 0 }
        const x = Math.cos(a) * R
        const z = Math.sin(a) * R
        const on = (y: number, f = 0): At => [x - Math.sin(a) * f, y, z + Math.cos(a) * f]
        b.add(box(0.13, 0.11, 0.2, 0.02), c, ...on(0.2), { ry: -a, mv: spin }).add(box(0.12, 0.03, 0.22, 0.01), INK, ...on(0.138), { ry: -a, mv: spin })
        if (!i) b.add(box(0.13, 0.13, 0.08, 0.015), WHITE, ...on(0.3, 0.05), { ry: -a, mv: spin }).add(cyl(0.03, 0.02, 0.1, 12), INK, ...on(0.3, -0.06), { mv: spin }).add(sph(8, 6), GOLD, ...on(0.2, -0.11), { s: 0.025, mv: spin })
        else for (let q = 0; q < 3; q++) b.add(sph(8, 6), [PINK, WHITE, GREEN][q], ...on(0.27, (q - 1) * 0.055), { s: 0.035, mv: spin })
      })
      k.l.add(sph(8, 6), '#fff3c4', 0.06, 0.4, 0.085, { s: 0.02 })
    }),
    robotDog: kit((b, k) => {
      b.add(box(0.34, 0.3, 0.62, 0.1), WHITE, 0, 0.42, -0.04).add(box(0.36, 0.1, 0.4, 0.04), BLUE, 0, 0.52, -0.06)
      for (const x of [-0.13, 0.13]) for (const z of [-0.26, 0.18]) b.add(cap(0.05, 0.16), GREY, x, 0.2, z).add(sph(12, 8), INK, x, 0.05, z + 0.02, { s: [0.065, 0.05, 0.085] })
      const at: At = [0, 0.62, 0.24]
      const mv: Move = { k: 'sway', a: 'z', v: 1.3, amp: 0.2, at }
      b.add(cyl(0.06, 0.07, 0.14, 14), GREY, 0, 0.6, 0.24).add(box(0.42, 0.34, 0.34, 0.12), WHITE, 0, 0.84, 0.3, { mv }).add(box(0.18, 0.13, 0.14, 0.05), WHITE, 0, 0.76, 0.5, { mv }).add(sph(10, 8), INK, 0, 0.81, 0.575, { s: [0.035, 0.026, 0.02], mv })
      b.add(box(0.32, 0.15, 0.03, 0.04), INK, 0, 0.9, 0.465, { mv })
      for (const s of [-1, 1]) {
        k.l.add(sph(12, 8), '#9fe0ff', s * 0.08, 0.905, 0.483, { s: [0.03, 0.036, 0.012], mv })
        b.add(box(0.07, 0.24, 0.14, 0.035), BLUE, s * 0.24, 0.84, 0.28, { rz: s * 0.18, mv })
      }
      const tail: At = [0, 0.5, -0.33]
      const wag: Move = { k: 'sway', a: 'z', v: 9, amp: 0.55, at: tail }
      b.add(cap(0.03, 0.2), GREY, 0, 0.6, -0.36, { mv: wag })
      k.l.add(sph(10, 8), RED, 0, 0.75, -0.36, { s: 0.045, mv: wag })
    }),
    petalLamp: kit((b, k) => {
      b.add(cyl(0.2, 0.24, 0.07, 28), OAK2, 0, 0.035, 0).add(cyl(0.025, 0.035, 1.1, 12), '#b99a82', 0, 0.6, 0)
      const at: At = [0, 1.22, 0]
      const mv: Move = { k: 'sway', a: 'z', v: 1.2, amp: 0.05, at }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2
        b.add(sph(18, 12), i % 2 ? '#f9cbd8' : '#f7b9ca', Math.sin(a) * 0.22, 1.24, Math.cos(a) * 0.22, { s: [0.17, 0.2, 0.17], mv })
      }
      k.l.add(sph(18, 14), '#fff3c4', 0, 1.32, 0, { s: 0.16, mv })
      for (let i = 0; i < 4; i++) {
        const p: At = [Math.sin(i * 1.7) * 0.25, 1.1, Math.cos(i * 1.7) * 0.25]
        b.add(sph(6, 5), '#ffe3ea', ...p, { s: [0.04, 0.012, 0.03], mv: { k: 'shoot', fx: 1, vel: [0.04, -0.3, 0.02], life: 3.4, wob: 0.07, ph: i / 4, at: p } })
      }
    }),
    poolFloat: kit((b) => {
      const at: At = [0, 0, 0]
      const mv: Move = { k: 'sway', a: 'z', v: 1.3, amp: 0.045, at }
      const F = '#f79ab2'
      b.add(tor(0.42, 0.17, Math.PI * 2, 48), F, 0, 0.19, 0, { rx: HP, mv })
      // 목은 토막을 이어 휘게
      for (let i = 0; i < 9; i++) {
        const u = i / 8
        b.add(sph(16, 12), F, 0, 0.32 + u * 0.62, 0.45 + Math.sin(u * Math.PI * 1.25) * 0.17, { s: 0.105 - u * 0.02, mv })
      }
      b.add(sph(18, 14), F, 0, 1.0, 0.42, { s: [0.13, 0.13, 0.15], mv }).add(cyl(0.015, 0.06, 0.15, 14), INK, 0, 0.93, 0.6, { rx: 2.2, mv }).add(cyl(0.06, 0.075, 0.07, 14), WHITE, 0, 0.98, 0.54, { rx: 1.9, mv })
      for (const s of [-1, 1]) b.add(sph(8, 6), INK, s * 0.105, 1.04, 0.48, { s: 0.022, mv }).add(sph(16, 10), '#fbb9ca', s * 0.5, 0.38, -0.06, { s: [0.07, 0.15, 0.26], mv })
      b.add(cyl(0, 0.13, 0.26, 14), '#fbb9ca', 0, 0.38, -0.55, { rx: -0.9, mv })
    }),
    scarecrow: kit((b) => {
      b.add(cyl(0.3, 0.36, 0.12, 28), '#e8cf94', 0, 0.06, 0).add(cyl(0.03, 0.035, 1.3, 10), OAK2, 0, 0.65, 0)
      const mv: Move = { k: 'sway', a: 'y', v: 1.1, amp: 0.14, at: [0, 0.9, 0] }
      b.add(cap(0.17, 0.32), '#8fb0e0', 0, 0.86, 0, { mv }).add(cyl(0.025, 0.025, 1.1, 8), OAK2, 0, 1.0, 0, { rz: HP, mv })
      for (const s of [-1, 1]) {
        b.add(cyl(0.075, 0.085, 0.4, 14), '#8fb0e0', s * 0.3, 1.0, 0, { rz: HP, mv })
        for (let i = 0; i < 4; i++) b.add(cyl(0.008, 0.012, 0.15, 5), '#eed28c', s * 0.58, 1.0 + (i - 1.5) * 0.03, 0, { rz: HP + (i - 1.5) * 0.25 * s, mv })
        b.add(sph(8, 6), INK, s * 0.075, 1.35, 0.175, { s: 0.022, mv })
        b.add(box(0.1, 0.1, 0.02, 0.01), s > 0 ? RED : GOLD, s * 0.08, 0.76 + s * 0.05, 0.165, { mv })
      }
      b.add(sph(20, 16), '#f7e3bd', 0, 1.32, 0, { s: 0.19, mv }).add(cyl(0, 0.03, 0.08, 10), '#f2a25a', 0, 1.31, 0.21, { rx: HP, mv }).add(tor(0.06, 0.009, Math.PI, 14), INK, 0, 1.275, 0.18, { rx: Math.PI, mv })
      b.add(cyl(0.34, 0.34, 0.025, 30), '#e0bd74', 0, 1.45, 0, { mv }).add(cyl(0.1, 0.19, 0.2, 24), '#e0bd74', 0, 1.55, 0, { mv }).add(cyl(0.185, 0.195, 0.045, 24), RED, 0, 1.48, 0, { mv })
    }),
    giftSled: kit((b, k) => {
      for (const s of [-1, 1]) {
        b.add(box(0.04, 0.04, 1.1, 0.015), GOLD, s * 0.26, 0.05, 0).add(tor(0.12, 0.02, Math.PI * 0.75, 16), GOLD, s * 0.26, 0.17, 0.55, { ry: -HP, rz: 0 })
        for (const z of [-0.32, 0.32]) b.add(cyl(0.018, 0.018, 0.16, 8), GOLD, s * 0.26, 0.13, z)
      }
      b.add(box(0.64, 0.24, 0.95, 0.08), RED, 0, 0.31, 0).add(box(0.68, 0.045, 0.99, 0.02), WHITE, 0, 0.44, 0).add(box(0.62, 0.38, 0.09, 0.04), RED, 0, 0.55, -0.45, { rx: -0.15 })
      const gift = (x: number, y: number, z: number, w: number, c: string, tie: string) => b.add(box(w, w * 0.85, w, 0.025), c, x, y, z).add(box(w + 0.01, w * 0.86, 0.045, 0.01), tie, x, y, z).add(box(0.045, w * 0.86, w + 0.01, 0.01), tie, x, y, z).add(sph(10, 8), tie, x, y + w * 0.47, z, { s: [0.06, 0.035, 0.04] })
      gift(-0.13, 0.58, -0.2, 0.3, BLUE, WHITE)
      gift(0.16, 0.56, -0.05, 0.25, '#f7dc8e', RED)
      gift(-0.1, 0.56, 0.2, 0.26, GREEN, WHITE)
      gift(0.02, 0.84, -0.12, 0.21, PINK, GOLD)
      for (let i = 0; i < 6; i++) k.l.add(sph(8, 6), i % 2 ? '#ffe08a' : '#a9d3ff', i < 3 ? 0.335 : -0.335, 0.35, -0.3 + (i % 3) * 0.3, { s: 0.028, mv: { k: 'blink', v: 0.8, on: 0.65, ph: (i % 2) / 2, at: [0, 0, 0] } })
    }),
    newsStand: kit((b) => {
      const RED = '#d9412b'
      b.add(box(1.1, 0.84, 0.56, 0.03), RED, 0, 0.42, 0).add(box(1.16, 0.05, 0.62, 0.015), OAK, 0, 0.86, 0)
      for (const s of [-1, 1]) b.add(cyl(0.022, 0.022, 0.86, 10), WHITE, s * 0.52, 1.3, -0.22)
      // 줄무늬 차양
      for (let i = 0; i < 7; i++) b.add(box(0.171, 0.03, 0.72, 0.008), i % 2 ? WHITE : RED, (i - 3) * 0.17, 1.76, 0.04, { rx: 0.26 })
      for (let i = 0; i < 4; i++) b.add(box(0.21, 0.05 + (i % 2) * 0.03, 0.28, 0.006), WHITE, (i - 1.5) * 0.26, 0.92, 0.08).add(box(0.15, 0.006, 0.05, 0.002), i % 2 ? BLUE : DARK, (i - 1.5) * 0.26, 0.95 + (i % 2) * 0.03, 0.0)
      // 앞에 꽂은 신문
      for (let i = 0; i < 3; i++) b.add(box(0.27, 0.36, 0.02, 0.005), WHITE, (i - 1) * 0.33, 0.46, 0.3, { rx: -0.12 }).add(box(0.21, 0.05, 0.02, 0.003), DARK, (i - 1) * 0.33, 0.58, 0.29, { rx: -0.12 }).add(box(0.21, 0.12, 0.02, 0.003), ['#f5c04a', '#f08a6c', '#5b9bef'][i], (i - 1) * 0.33, 0.44, 0.306, { rx: -0.12 })
    }),
    starLamp: kit((b, k) => {
      b.add(cyl(0.24, 0.3, 0.08, 32), WHITE, 0, 0.04, 0).add(cyl(0.022, 0.022, 0.8, 10), GOLD, 0, 0.46, 0)
      const at: At = [0, 1.18, 0]
      const mv: Move = { k: 'spin', a: 'y', v: 0.7, at }
      const star = new T.Shape()
      for (let i = 0; i < 10; i++) {
        const [a, r] = [(i / 10) * Math.PI * 2, i % 2 ? 0.17 : 0.38]
        star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r)
      }
      star.closePath()
      const g = new T.ExtrudeGeometry(star, { depth: 0.1, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.04, bevelSegments: 3, curveSegments: 4 })
      g.translate(0, 0, -0.05)
      k.l.add(g, '#ffe08a', ...at, { mv })
      for (let i = 0; i < 4; i++) {
        const p: At = [Math.sin(i * 1.57) * 0.45, 1.05 + (i % 2) * 0.35, Math.cos(i * 1.57) * 0.45]
        k.l.add(sph(6, 5), '#fff6d6', ...p, { s: 0.022, mv: { k: 'shoot', fx: 1, vel: [0, 0.06, 0], life: 1.8, ph: i / 4, at: p } })
      }
    }),
    crystalGlobe: kit((b, k) => {
      b.add(cyl(0.26, 0.34, 0.12, 32), OAK2, 0, 0.06, 0).add(cyl(0.09, 0.2, 0.4, 24), GOLD, 0, 0.32, 0).add(tor(0.2, 0.035), GOLD, 0, 0.56, 0, { rx: HP })
      k.g.add(sph(34, 24), '#dcecff', 0, 0.9, 0, { s: 0.38 })
      const mv: Move = { k: 'spin', a: 'y', v: 0.6, at: [0, 0.9, 0] }
      // 구슬 안의 작은 사무실
      b.add(cyl(0.22, 0.17, 0.06, 26), '#cfe8c9', 0, 0.74, 0, { mv })
      for (const [x, z, h, c] of [[0, 0, 0.36, BLUE], [0.12, 0.05, 0.22, WHITE], [-0.12, 0.03, 0.26, PALE], [0.02, 0.13, 0.13, PINK]] as const) b.add(box(0.1, h, 0.1, 0.012), c, x, 0.77 + h / 2, z, { mv })
      for (let i = 0; i < 7; i++) k.l.add(sph(6, 5), '#fff0b8', Math.sin(i * 0.9) * 0.25, 0.85 + (i % 3) * 0.1, Math.cos(i * 0.9) * 0.25, { s: 0.014, mv: { ...mv, v: -0.9 } })
    }),
    crown: kit((b, k) => {
      b.add(box(0.62, 0.72, 0.62, 0.06), WHITE, 0, 0.36, 0).add(box(0.68, 0.06, 0.68, 0.02), GOLD, 0, 0.74, 0).add(sph(24, 14), RED, 0, 0.84, 0, { s: [0.27, 0.1, 0.27] })
      const mv: Move = { k: 'spin', a: 'y', v: 0.6, at: [0, 1.0, 0] }
      b.add(cyl(0.21, 0.19, 0.14, 32), '#f2c94c', 0, 0.98, 0, { mv }).add(sph(20, 12), '#d9786c', 0, 1.05, 0, { s: [0.17, 0.12, 0.17], mv })
      for (let i = 0; i < 8; i++) {
        const [x, z] = [Math.sin(i * 0.785) * 0.2, Math.cos(i * 0.785) * 0.2]
        b.add(cyl(0, 0.06, 0.18, 4), '#f2c94c', x, 1.12, z, { ry: i * 0.785, mv }).add(sph(10, 8), i % 2 ? '#9fc4f5' : WHITE, x, 1.22, z, { s: 0.03, mv }).add(sph(8, 6), ['#f08aa6', '#8fbcf3'][i % 2], x * 1.05, 0.98, z * 1.05, { s: 0.028, mv })
      }
      const at: At = [0.2, 1.35, 0.12]
      for (const [i, p] of ([at, [-0.22, 1.2, 0.15], [0.05, 1.42, -0.16]] as At[]).entries()) k.l.add(sph(6, 5), '#fff6d6', ...p, { s: 0.025, mv: { k: 'shoot', fx: 1, vel: [0, 0.05, 0], life: 1.7, ph: i / 3, at: p } })
    }),
    bigDuck: kit((b) => {
      const Y = '#ffd968'
      const mv: Move = { k: 'sway', a: 'z', v: 1.5, amp: 0.07, at: [0, 0, 0] }
      b.add(sph(32, 22), Y, 0, 0.44, -0.04, { s: [0.52, 0.42, 0.62], mv }).add(sph(28, 20), Y, 0, 1.0, 0.2, { s: [0.36, 0.35, 0.35], mv }).add(cyl(0, 0.2, 0.34, 16), Y, 0, 0.72, -0.56, { rx: -0.9, mv })
      b.add(sph(18, 12), '#f7a04b', 0, 0.94, 0.56, { s: [0.16, 0.055, 0.13], mv }).add(cap(0.05, 0.05), Y, 0.02, 1.36, 0.16, { rz: 0.5, mv })
      for (const s of [-1, 1]) b.add(sph(12, 10), INK, s * 0.15, 1.09, 0.48, { s: [0.04, 0.052, 0.03], mv }).add(sph(6, 5), WHITE, s * 0.15 + 0.012, 1.11, 0.508, { s: 0.014, mv }).add(sph(18, 14), '#ffcf4a', s * 0.47, 0.5, -0.1, { s: [0.11, 0.22, 0.34], rx: 0.25, mv }).add(sph(10, 8), PINK, s * 0.25, 0.97, 0.45, { s: [0.05, 0.032, 0.02], mv })
    }),
    orrery: kit((b, k) => {
      b.add(cyl(0.32, 0.4, 0.08, 36), OAK2, 0, 0.04, 0).add(cyl(0.03, 0.05, 0.9, 14), GOLD, 0, 0.5, 0)
      k.l.add(sph(28, 20), '#ffd976', 0, 1.1, 0, { s: 0.17, mv: { k: 'pulse', v: 1.6, amp: 0.04, at: [0, 1.1, 0] } })
      ;[[0.3, 0.045, GREY, 1.5], [0.42, 0.065, '#f3bd8a', 1.1], [0.56, 0.07, BLUE, 0.8], [0.7, 0.055, RED, 0.62], [0.88, 0.12, '#efd3a8', 0.4]].forEach(([r, s, c, v], i) => {
        const R = r as number
        const ph = i * 2.1
        const p: At = [Math.cos(ph) * R, 1.1, Math.sin(ph) * R]
        b.add(tor(R, 0.006, Math.PI * 2, 48), GOLD, 0, 1.1, 0, { rx: HP }).add(sph(18, 14), c as string, ...p, { s: s as number, mv: { k: 'ride', rx: R, rz: R, v: v as number, ph, at: p } })
        if (i === 4) b.add(tor(0.19, 0.016), OAK2, ...p, { rx: HP, mv: { k: 'ride', rx: R, rz: R, v: v as number, ph, at: p } })
      })
    }),
    bubbleMachine: kit((b, k) => {
      b.add(box(0.56, 0.5, 0.44, 0.1), BLUE, 0, 0.33, 0).add(box(0.6, 0.08, 0.48, 0.03), WHITE, 0, 0.1, 0).add(cyl(0.2, 0.12, 0.2, 28), WHITE, 0, 0.68, 0).add(tor(0.19, 0.022), GOLD, 0, 0.79, 0, { rx: HP })
      for (const [x, c] of [[-0.14, RED], [0, GOLD], [0.14, GREEN]] as const) b.add(sph(12, 8), c, x, 0.42, 0.225, { s: [0.04, 0.04, 0.02] })
      b.add(cyl(0.09, 0.09, 0.03, 24), WHITE, 0, 0.26, 0.222, { rx: HP }).add(box(0.02, 0.15, 0.01, 0.004), INK, 0, 0.26, 0.242, { mv: { k: 'spin', a: 'z', v: 3, at: [0, 0.26, 0.242] } })
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4
        k.g.add(sph(14, 10), ['#cfeaff', '#ffdff0', '#e3ffe9'][i % 3], 0, 0.82, 0, { s: 0.05 + (i % 4) * 0.02, mv: { k: 'shoot', vel: [Math.sin(a) * 0.16, 0.34 + (i % 3) * 0.07, Math.cos(a) * 0.16], life: 3.6, wob: 0.07, ph: i / 12, at: [0, 0.82, 0], fx: 1 } })
      }
    }),
    ufoLamp: kit((b, k) => {
      b.add(cyl(0.38, 0.44, 0.08, 36), GREY, 0, 0.04, 0).add(sph(18, 10), GREEN, 0, 0.09, 0, { s: [0.32, 0.05, 0.32] })
      const at: At = [0, 1.3, 0]
      const mv: Move = { k: 'slide', a: 'y', v: 1.4, amp: 0.06, at }
      const up = (y: number): Move => ({ ...mv, at: [0, y, 0] })
      b.add(sph(36, 16), GREY, 0, 1.3, 0, { s: [0.52, 0.12, 0.52], mv: up(1.3) }).add(tor(0.47, 0.03), BLUE, 0, 1.3, 0, { rx: HP, mv: up(1.3) }).add(sph(12, 10), '#9fdc9a', 0, 1.44, 0, { s: [0.1, 0.12, 0.1], mv: up(1.44) })
      for (const s of [-1, 1]) b.add(sph(8, 6), INK, s * 0.04, 1.46, 0.088, { s: [0.022, 0.032, 0.014], mv: { ...mv, at: [s * 0.04, 1.46, 0.088] } })
      k.g.add(sph(24, 16), WHITE, 0, 1.4, 0, { s: [0.26, 0.22, 0.26], mv: up(1.4) }).add(cyl(0.18, 0.36, 1.06, 32), '#fff3b8', 0, 0.64, 0)
      for (let i = 0; i < 8; i++) {
        const a = i * 0.785
        const p: At = [Math.sin(a) * 0.4, 1.235, Math.cos(a) * 0.4]
        k.l.add(sph(8, 6), i % 2 ? '#ffe08a' : '#ff9fb4', ...p, { s: 0.036, mv: { k: 'blink', v: 0.8, on: 0.6, ph: i / 8, at: p } })
      }
      // 강아지 대신 작은 화분이 빨려 올라간다
      const lift = (y: number): Move => ({ k: 'slide', a: 'y', v: 0.9, amp: 0.14, at: [0, y, 0] })
      b.add(cyl(0.075, 0.055, 0.1, 16), RED, 0, 0.5, 0, { mv: lift(0.5) }).add(sph(10, 8), GREEN, 0, 0.6, 0, { s: 0.075, mv: lift(0.6) })
    }),
    // ── 넓힌 땅의 건물 ──
    annex: kit((b, k) => {
      b.add(box(7.4, 0.12, 6.4, 0.05), GREY, 0, 0.06, 0).add(box(7, 2.2, 6, 0.08), WHITE, 0, 1.2, 0).add(box(5, 2, 4.6, 0.08), '#f3f6fb', -0.7, 3.3, -0.5)
      b.add(box(7.3, 0.14, 6.3, 0.05), PALE, 0, 2.36, 0).add(box(5.3, 0.14, 4.9, 0.05), PALE, -0.7, 4.34, -0.5)
      for (let i = 0; i < 4; i++) if (i !== 2) k.l.add(box(1.1, 1.2, 0.04, 0.02), '#d5e5f7', -2.6 + i * 1.5, 1.25, 3.01)
      for (let i = 0; i < 3; i++) for (const z of [3.02, -3.02]) if (z < 0) k.l.add(box(1.3, 1, 0.04, 0.02), '#d5e5f7', -2.1 + i * 2.1, 1.3, z)
      for (let i = 0; i < 3; i++) {
        k.l.add(box(1.2, 1, 0.04, 0.02), '#d5e5f7', -2.3 + i * 1.6, 3.3, 1.82)
        for (const s of [-1, 1]) k.l.add(box(0.04, 1.1, 1.2, 0.02), '#d5e5f7', s * 3.51, 1.3, -1.9 + i * 1.9)
      }
      b.add(box(1.24, 1.7, 0.1, 0.03), OAK2, 0.4, 0.95, 3).add(box(2.2, 0.1, 1.1, 0.04), BLUE, 0.4, 2, 3.5)
      k.g.add(box(1, 1.44, 0.04, 0.01), PALE, 0.4, 0.92, 3.06)
      for (const x of [-0.6, 1.4]) b.add(cyl(0.03, 0.03, 1.86, 10), GREY, x, 1, 3.96)
      // 옥상 쉼터
      b.add(box(1.3, 0.3, 0.5, 0.06), OAK, 2.6, 2.6, 1.6)
      for (let i = 0; i < 4; i++) b.add(sph(12, 10), GREEN, 2.15 + i * 0.3, 2.86, 1.6, { s: 0.2 })
      for (let i = 0; i < 3; i++) b.add(box(0.04, 0.4, 0.04, 0.01), GREY, 1.95 + i * 0.75, 2.6, 2.95)
      b.add(box(1.7, 0.04, 0.04, 0.01), GREY, 2.7, 2.8, 2.95)
    }),
    // ── 직원이 노는 물건 (toys3d의 자리와 맞춘다) ──
    karaoke: kit((b, k) => {
      b.add(slab(1.9, 1.3, 0.07, 0.1), '#7a6bb0', 0, 0.07, 0).add(box(1.9, 1.7, 0.08, 0.03), '#5d5180', 0, 0.9, -0.6)
      for (const s of [-1, 1]) {
        b.add(box(0.07, 1.7, 0.07, 0.02), '#5d5180', s * 0.92, 0.9, 0.58).add(box(0.24, 0.62, 0.24, 0.04), INK, s * 0.74, 0.38, -0.4)
        for (const y of [0.24, 0.5]) b.add(cyl(0.075, 0.075, 0.02, 18), GREY, s * 0.74, y, -0.275, { rx: HP })
        k.g.add(box(0.03, 1.1, 1.05, 0.01), '#d8ccf5', s * 0.92, 0.62, 0)
      }
      b.add(box(1.9, 0.07, 0.07, 0.02), '#5d5180', 0, 1.72, 0.58).add(box(1.1, 0.64, 0.05, 0.02), INK, 0, 1.2, -0.54).add(cyl(0.008, 0.008, 0.2, 6), GREY, 0, 1.62, 0.5)
      k.l.add(box(1.02, 0.56, 0.01, 0.004), '#c9a8ff', 0, 1.2, -0.51).add(box(0.7, 0.05, 0.012, 0.004), WHITE, 0, 1.06, -0.505, { mv: { k: 'pulse', v: 4, amp: 0.08, at: [0, 1.06, -0.505] } })
      k.l.add(sph(14, 10), '#ffe9a8', 0, 1.46, 0.5, { s: 0.11, mv: { k: 'spin', a: 'y', v: 1.6, at: [0, 1.46, 0.5] } })
      for (let i = 0; i < 7; i++) k.l.add(sph(8, 6), [PINK, '#ffe08a', '#a5d8ff'][i % 3], -0.78 + i * 0.26, 1.79, 0.58, { s: 0.04, mv: { k: 'blink', v: 1.4, on: 0.7, ph: (i % 3) / 3, at: [-0.78 + i * 0.26, 1.79, 0.58] } })
    }),
    photoBooth: kit((b, k) => {
      b.add(slab(1.5, 1.1, 0.05, 0.08), PINK, 0, 0.05, -0.1).add(box(1.5, 1.75, 0.06, 0.02), '#ffdbe6', 0, 0.9, -0.62)
      for (let i = 0; i < 9; i++) ball(b, [WHITE, GOLD, BLUE][i % 3], [-0.58 + (i % 3) * 0.58 + (Math.floor(i / 3) % 2) * 0.14, 0.62 + Math.floor(i / 3) * 0.42, -0.585], [0.07, 0.07, 0.012])
      for (const s of [-1, 1]) b.add(cyl(0.035, 0.035, 1.8, 10), WHITE, s * 0.76, 0.9, -0.5).add(box(0.05, 1.3, 0.34, 0.02), RED, s * 0.75, 1.06, -0.32)
      b.add(cyl(0.02, 0.02, 1.62, 8), WHITE, 0, 1.76, -0.5, { rz: HP })
      // 비스듬히 세운 카메라
      for (let i = 0; i < 3; i++) b.add(cyl(0.012, 0.016, 1.1, 8), INK, 0.66 + Math.sin(i * 2.09) * 0.12, 0.54, 0.74 + Math.cos(i * 2.09) * 0.12, { rx: Math.cos(i * 2.09) * -0.2, rz: Math.sin(i * 2.09) * 0.2 })
      b.add(box(0.22, 0.16, 0.14, 0.03), INK, 0.66, 1.16, 0.74, { ry: 0.6 }).add(cyl(0.05, 0.06, 0.1, 18), DARK, 0.6, 1.16, 0.64, { rx: HP, rz: 0.6 })
      k.l.add(tor(0.15, 0.018), '#fff6dd', 0.62, 1.16, 0.67, { ry: 0.6 })
    }),
    hoopGame: kit((b, k) => {
      b.add(box(1.1, 0.5, 1.3, 0.05), '#f7c59a', 0, 0.25, 0.05).add(box(0.96, 0.03, 1.3, 0.01), OAK, 0, 0.56, 0.05, { rx: 0.14 })
      for (const s of [-1, 1]) {
        b.add(box(0.05, 1.7, 0.05, 0.015), '#f0914a', s * 0.52, 0.85, -0.56).add(box(0.05, 0.86, 0.05, 0.015), '#f0914a', s * 0.52, 0.43, 0.66)
        k.g.add(box(0.02, 0.9, 1.14, 0.005), WHITE, s * 0.52, 0.98, 0.02)
      }
      b.add(box(1.04, 0.66, 0.05, 0.02), WHITE, 0, 1.78, -0.6).add(box(0.34, 0.24, 0.055, 0.005), '#f0914a', 0, 1.74, -0.598).add(box(0.29, 0.19, 0.06, 0.004), WHITE, 0, 1.74, -0.598).add(tor(0.17, 0.016), '#eb6a5b', 0, 1.56, -0.4, { rx: HP })
      for (let i = 0; i < 10; i++) b.add(cyl(0.004, 0.004, 0.22, 5), WHITE, Math.sin(i * 0.628) * 0.14, 1.45, -0.4 + Math.cos(i * 0.628) * 0.14, { rx: Math.cos(i * 0.628) * 0.25, rz: -Math.sin(i * 0.628) * 0.25 })
      for (const x of [-0.26, 0, 0.26]) ball(b, '#f0914a', [x, 0.6, 0.52], 0.11)
      k.l.add(box(0.3, 0.12, 0.02, 0.006), '#ff8a75', 0, 2.03, -0.57)
    }),
    footBath: kit((b, k) => {
      b.add(box(1.8, 0.42, 0.5, 0.05), OAK, 0, 0.21, -0.36).add(box(1.8, 0.05, 0.5, 0.02), OAK2, 0, 0.43, -0.36)
      for (const [w, d, x, z] of [[1.8, 0.08, 0, 0.56], [0.08, 0.7, -0.86, 0.23], [0.08, 0.7, 0.86, 0.23]]) b.add(box(w, 0.3, d, 0.02), OAK2, x, 0.15, z)
      b.add(box(1.66, 0.02, 0.66, 0.004), '#9fdcea', 0, 0.22, 0.22)
      for (const [x, z, s] of [[-0.62, 0.42, 0.07], [0.02, 0.4, 0.06], [0.66, 0.36, 0.08]]) ball(b, GOLD, [x, 0.24, z], s)
      for (let i = 0; i < 5; i++) k.g.add(sph(10, 8), WHITE, -0.6 + i * 0.3, 0.3, 0.2, { s: 0.07, mv: { k: 'shoot', vel: [0, 0.34, 0], life: 2.4, wob: 0.05, grow: 2.2, ph: i / 5, fx: 1, at: [-0.6 + i * 0.3, 0.3, 0.2] } })
      b.add(box(0.2, 0.1, 0.16, 0.03), WHITE, 0, 0.5, -0.42)
    }),
    boardGame: kit((b) => {
      b.add(cyl(0.5, 0.5, 0.05, 36), OAK2, 0, 0.58, 0).add(cyl(0.05, 0.07, 0.56, 14), OAK2, 0, 0.29, 0).add(cyl(0.26, 0.28, 0.04, 24), OAK2, 0, 0.02, 0).add(box(0.52, 0.016, 0.52, 0.006), '#bfe3bd', 0, 0.613, 0)
      for (let i = 0; i < 20; i++) {
        const [side, n] = [Math.floor(i / 5), i % 5]
        const a = -0.21 + n * 0.0875
        const [x, z] = [[a, -0.21], [0.21, a], [-a, 0.21], [-0.21, -a]][side]
        b.add(box(0.07, 0.008, 0.07, 0.003), [RED, BLUE, GOLD, WHITE, PINK][n], x, 0.625, z)
      }
      for (const [x, z, c] of [[0.21, 0.04, RED], [-0.12, 0.21, '#5B9BEF'], [-0.21, -0.12, GOLD], [0.04, -0.21, '#7bb986']] as const) b.add(cyl(0.008, 0.024, 0.06, 12), c, x, 0.655, z).add(sph(10, 8), c, x, 0.69, z, { s: 0.018 })
      for (let i = 0; i < 4; i++) b.add(cyl(0.2, 0.2, 0.08, 24), [BLUE, PINK, GOLD, GREEN][i], Math.sin(i * HP) * 0.82, 0.41, Math.cos(i * HP) * 0.82).add(cyl(0.04, 0.13, 0.37, 14), WHITE, Math.sin(i * HP) * 0.82, 0.19, Math.cos(i * HP) * 0.82)
    }),
    airHockey: kit((b, k) => {
      b.add(slab(1.7, 0.92, 0.2, 0.12), '#5B9BEF', 0, 0.76, 0).add(slab(1.5, 0.74, 0.02, 0.06), WHITE, 0, 0.77, 0).add(box(0.014, 0.004, 0.72, 0.001), RED, 0, 0.773, 0).add(tor(0.12, 0.006), RED, 0, 0.772, 0, { rx: HP })
      for (const x of [-0.6, 0.6]) b.add(box(0.12, 0.58, 0.6, 0.04), '#3d6fb5', x, 0.29, 0)
      for (const s of [-1, 1]) b.add(box(0.02, 0.03, 0.28, 0.005), INK, s * 0.75, 0.78, 0).add(cyl(0.05, 0.06, 0.03, 18), s > 0 ? RED : GREEN, s * 0.6, 0.79, 0.12).add(cyl(0.018, 0.024, 0.05, 12), s > 0 ? RED : GREEN, s * 0.6, 0.82, 0.12)
      b.add(cyl(0.02, 0.02, 0.7, 8), GREY, 0, 1.06, -0.46).add(box(0.42, 0.2, 0.06, 0.02), INK, 0, 1.4, -0.46)
      k.l.add(box(0.34, 0.12, 0.01, 0.003), '#ffd54f', 0, 1.4, -0.425)
    }),
    danceMachine: kit((b, k) => {
      b.add(slab(1.1, 1, 0.1, 0.08), '#4a5270', 0, 0.1, 0.2).add(box(0.94, 1.7, 0.36, 0.06), '#ff9fb8', 0, 0.85, -0.5).add(box(0.74, 0.56, 0.03, 0.02), INK, 0, 1.24, -0.31)
      k.l.add(box(0.66, 0.48, 0.01, 0.004), '#a5d8ff', 0, 1.24, -0.29)
      for (let i = 0; i < 4; i++) k.l.add(cyl(0.001, 0.06, 0.012, 3), [PINK, '#ffe08a', '#b9e3a9', WHITE][i], -0.21 + i * 0.14, 1.24, -0.28, { rx: HP, mv: { k: 'slide', a: 'y', v: 2.6, amp: 0.16, ph: i * 1.7, at: [-0.21 + i * 0.14, 1.24, -0.28] } })
      for (const [i, [x, z]] of [[0, 0.52], [0.32, 0.22], [0, -0.08], [-0.32, 0.22]].entries()) k.l.add(box(0.28, 0.012, 0.26, 0.004), ['#ffb3c6', '#a5d8ff', '#ffe08a', '#b9e3a9'][i], x, 0.105, z, { mv: { k: 'pulse', v: 5, amp: 0.05, ph: i * 1.6, at: [x, 0.105, z] } })
      for (const s of [-1, 1]) b.add(cyl(0.14, 0.14, 0.03, 22), INK, s * 0.26, 0.6, -0.31, { rx: HP }).add(cyl(0.09, 0.09, 0.035, 20), GREY, s * 0.26, 0.6, -0.308, { rx: HP })
      b.add(box(0.66, 0.14, 0.2, 0.03), '#ffd36b', 0, 1.66, -0.38)
    }),
    miniTramp: kit((b) => {
      b.add(tor(0.6, 0.045), BLUE, 0, 0.26, 0, { rx: HP }).add(cyl(0.57, 0.57, 0.016, 40), INK, 0, 0.255, 0).add(tor(0.3, 0.008), WHITE, 0, 0.266, 0, { rx: HP })
      for (let i = 0; i < 6; i++) b.add(cyl(0.02, 0.02, 0.26, 8), GREY, Math.sin(i * 1.047) * 0.58, 0.13, Math.cos(i * 1.047) * 0.58)
    }),
    ramenBar: kit((b, k) => {
      b.add(box(1.9, 0.74, 0.5, 0.04), '#c98d5a', 0, 0.37, 0).add(box(2, 0.05, 0.62, 0.02), OAK, 0, 0.77, 0.04)
      for (const x of [-0.92, 0.92]) b.add(box(0.07, 1.8, 0.07, 0.015), '#a56a45', x, 0.9, -0.2)
      b.add(box(2.1, 0.08, 0.8, 0.03), '#a56a45', 0, 1.82, 0.05)
      for (let i = 0; i < 4; i++) b.add(box(0.44, 0.3, 0.02, 0.006), i % 2 ? '#eb6a5b' : '#e25c50', -0.69 + i * 0.46, 1.62, 0.38, { mv: { k: 'sway', a: 'x', v: 1.3, amp: 0.06, ph: i * 0.8, at: [-0.69 + i * 0.46, 1.78, 0.38] } })
      // 끓는 냄비와 그릇
      b.add(cyl(0.17, 0.16, 0.22, 24), GREY, 0, 0.9, -0.1).add(cyl(0.15, 0.15, 0.01, 22), '#f3dca6', 0, 1.012, -0.1)
      for (let i = 0; i < 3; i++) k.g.add(sph(10, 8), WHITE, 0, 1.05, -0.1, { s: 0.06, mv: { k: 'shoot', vel: [0, 0.32, 0], life: 2, wob: 0.05, grow: 2, ph: i / 3, fx: 1, at: [0, 1.05, -0.1] } })
      for (const x of [-0.42, 0.42]) {
        b.add(cyl(0.11, 0.06, 0.08, 22), RED, x, 0.835, 0.17).add(cyl(0.098, 0.098, 0.01, 20), '#f3dca6', x, 0.873, 0.17).add(sph(10, 8), WHITE, x + 0.03, 0.88, 0.15, { s: [0.035, 0.015, 0.028] }).add(sph(8, 6), GOLD, x + 0.03, 0.89, 0.15, { s: 0.014 })
        b.add(cyl(0.19, 0.19, 0.07, 24), '#eb6a5b', x, 0.6, 0.62).add(cyl(0.03, 0.03, 0.56, 10), GREY, x, 0.3, 0.62).add(cyl(0.17, 0.18, 0.03, 22), GREY, x, 0.015, 0.62).add(tor(0.12, 0.012), GREY, x, 0.24, 0.62, { rx: HP })
      }
      b.add(sph(14, 10), '#ff8a75', -0.8, 1.52, 0.42, { s: [0.09, 0.12, 0.09] }).add(sph(14, 10), '#ff8a75', 0.8, 1.52, 0.42, { s: [0.09, 0.12, 0.09] })
    }),
    /** 붕어빵 수레 */
    bunCart: kit((b, k) => {
      b.add(box(1.2, 0.5, 0.62, 0.05), '#ffd98f', 0, 0.55, 0).add(box(1.28, 0.05, 0.7, 0.02), OAK2, 0, 0.82, 0)
      for (const x of [-0.42, 0.42]) for (const z of [-0.33, 0.33]) b.add(cyl(0.17, 0.17, 0.05, 24), INK, x, 0.17, z, { rx: HP }).add(cyl(0.07, 0.07, 0.06, 14), WHITE, x, 0.17, z, { rx: HP })
      for (const x of [-0.56, 0.56]) b.add(cyl(0.02, 0.02, 0.9, 8), WHITE, x, 1.28, -0.26).add(cyl(0.02, 0.02, 0.9, 8), WHITE, x, 1.28, 0.26)
      for (let i = 0; i < 6; i++) b.add(box(0.225, 0.05, 0.92, 0.015), i % 2 ? WHITE : '#f0914a', -0.5625 + i * 0.225, 1.76, 0.02, { rx: 0.12 })
      b.add(box(0.6, 0.05, 0.42, 0.01), INK, -0.2, 0.865, 0)
      const fish = (x: number, y: number, z: number, s = 1) => b.add(sph(12, 8), '#d99a55', x, y, z, { s: [0.075 * s, 0.028 * s, 0.045 * s] }).add(cyl(0.001, 0.045 * s, 0.05 * s, 3), '#d99a55', x - 0.085 * s, y, z, { rz: -HP }).add(sph(6, 5), '#7a4a30', x + 0.045 * s, y + 0.022 * s, z + 0.015 * s, { s: 0.008 })
      for (let i = 0; i < 6; i++) fish(-0.4 + (i % 3) * 0.2, 0.905, i < 3 ? -0.09 : 0.1)
      for (let i = 0; i < 4; i++) fish(0.36 + (i % 2) * 0.14, 0.88 + Math.floor(i / 2) * 0.05, 0.05)
      // 간판
      b.add(sph(16, 10), '#d99a55', 0.02, 0.56, 0.32, { s: [0.2, 0.12, 0.03] }).add(cyl(0.001, 0.12, 0.12, 3), '#d99a55', -0.22, 0.56, 0.32, { rz: -HP, s: [1, 1, 0.25] })
      ball(b, INK, [0.12, 0.6, 0.345], 0.014)
      for (let i = 0; i < 3; i++) k.g.add(sph(10, 8), WHITE, -0.2, 0.98, 0, { s: 0.05, mv: { k: 'shoot', vel: [0, 0.3, 0], life: 2, wob: 0.05, grow: 2, ph: i / 3, fx: 1, at: [-0.2, 0.98, 0] } })
    }),
    /** 견학단 깃발 */
    guideFlag: kit((b) => {
      b.add(cyl(0.012, 0.012, 1.1, 8), GREY, 0, 0.55, 0).add(box(0.34, 0.22, 0.02, 0.01), GOLD, 0.18, 0.98, 0)
    }),
  }
}
