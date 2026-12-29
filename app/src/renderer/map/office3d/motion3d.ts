// 물건의 움직이는 부품 — 모형을 만들 때 부품마다 움직임을 적어 두면(Bits의 mv) 장면이 매 장 poseMove로 자세를 잡는다.
// 적은 자리(at)가 도는 축·커지는 중심이다. fx는 물방울·김처럼 덧붙인 효과라 물건 크기를 잴 때 뺀다
import * as T from 'three'

type V3 = readonly [x: number, y: number, z: number]
type Axis = 'x' | 'y' | 'z'
/** v = 빠르기, ph = 시작 위치 (life가 있는 것은 0~1, 나머지는 라디안) */
export type Move = { at: V3; fx?: 1; ph?: number } & (
  | { k: 'spin'; a: Axis; v: number }
  /** mid를 가운데로 흔들린다 */
  | { k: 'sway'; a: Axis; v: number; amp: number; mid?: number }
  | { k: 'slide'; a: Axis; v: number; amp: number }
  | { k: 'pulse'; v: number; amp: number }
  /** 밑동은 두고 위로 늘었다 줄었다 */
  | { k: 'stretch'; v: number; amp: number }
  | { k: 'flame' }
  /** on만큼(0~1) 켜졌다 꺼진다 */
  | { k: 'blink'; v: number; on: number }
  | { k: 'hop'; v: number; h: number }
  /** 타원을 따라 돈다. dy = 기운 정도, isTurning = 가는 쪽(+x가 앞)을 본다, flap = 날갯짓 */
  | { k: 'ride'; rx: number; rz: number; v: number; dy?: number; isTurning?: boolean; flap?: number }
  /** 곧게 len만큼 가고 처음으로 돌아간다 */
  | { k: 'belt'; a: Axis; len: number; life: number }
  /** 뿜어져 나갔다 사라진다. g = 떨어지는 힘, wob = 좌우 흔들림, grow = 끝에서 몇 배 */
  | { k: 'shoot'; vel: V3; g?: number; life: number; wob?: number; grow?: number }
  /** 물결 고리 */
  | { k: 'ring'; life: number }
  /** 지금 시각을 가리키는 시곗바늘 (12시 방향으로 그린다) */
  | { k: 'hand'; of: 'hour' | 'minute' }
)

const TAU = Math.PI * 2
const part = (n: number) => n - Math.floor(n)

export function poseMove(o: T.Object3D, m: Move, t: number) {
  const { at, ph = 0 } = m
  const { position: p, rotation: r, scale: s } = o
  switch (m.k) {
    case 'spin':
      r[m.a] = (ph + t * m.v) % TAU
      break
    case 'sway':
      r[m.a] = (m.mid ?? 0) + Math.sin(ph + t * m.v) * m.amp
      break
    case 'slide':
      p.set(...at)
      p[m.a] += Math.sin(ph + t * m.v) * m.amp
      break
    case 'pulse':
      s.setScalar(1 + Math.sin(ph + t * m.v) * m.amp)
      break
    case 'stretch':
      s.y = 1 + Math.sin(ph + t * m.v) * m.amp
      break
    case 'flame': {
      const w = Math.sin(ph + t * 11) * 0.5 + Math.sin(ph * 2 + t * 17.3) * 0.3
      s.set(1 - w * 0.12, 1 + w * 0.26, 1 - w * 0.12)
      r.z = Math.sin(ph + t * 6.1) * 0.1
      break
    }
    case 'blink':
      o.visible = part(ph + t * m.v) < m.on
      break
    case 'hop':
      p.set(at[0], at[1] + Math.max(0, Math.sin(ph + t * m.v)) * m.h, at[2])
      break
    case 'ride': {
      const a = ph + t * m.v
      p.set(at[0] + (Math.cos(a) - Math.cos(ph)) * m.rx, at[1] + (Math.sin(a) - Math.sin(ph)) * (m.dy ?? 0), at[2] + (Math.sin(a) - Math.sin(ph)) * m.rz)
      if (m.isTurning) r.y = Math.atan2(-Math.cos(a) * m.rz * m.v, -Math.sin(a) * m.rx * m.v)
      if (m.flap) {
        s.z = 0.25 + 0.75 * Math.abs(Math.sin(t * m.flap + ph))
        p.y += Math.sin(t * 2.3 + ph * 2) * 0.07
      }
      break
    }
    case 'belt': {
      const q = part(ph + t / m.life)
      p.set(...at)
      p[m.a] += q * m.len
      s.setScalar(Math.max(0.001, Math.min(1, q * 12, (1 - q) * 12)))
      break
    }
    case 'shoot': {
      const q = part(ph + t / m.life)
      const e = q * m.life
      const w = m.wob ?? 0
      p.set(at[0] + m.vel[0] * e + Math.sin(e * 3 + ph * 9) * w, at[1] + m.vel[1] * e - ((m.g ?? 0) * e * e) / 2, at[2] + m.vel[2] * e + Math.cos(e * 2.4 + ph * 7) * w)
      s.setScalar(Math.max(0.001, Math.min(1, q * 7, (1 - q) * 5) * (1 + q * ((m.grow ?? 1) - 1))))
      break
    }
    case 'ring': {
      const q = part(ph + t / m.life)
      const k = 0.15 + q * 0.85
      s.set(k, Math.max(0.001, 1 - q), k)
      break
    }
    case 'hand': {
      const now = new Date()
      const min = now.getMinutes() + now.getSeconds() / 60
      r.z = -(m.of === 'minute' ? min / 60 : ((now.getHours() % 12) + min / 60) / 12) * TAU
      break
    }
  }
}

export const moveOf = (o: T.Object3D) => o.userData.move as Move | undefined

/** 덧붙인 효과를 뺀 물건의 크기 */
export function boundsOf(root: T.Object3D): T.Box3 {
  const box = new T.Box3()
  const one = new T.Box3()
  root.updateWorldMatrix(true, true)
  root.traverse((o) => {
    const m = o as T.Mesh
    if (!m.isMesh || moveOf(o)?.fx) return
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
    if (!m.geometry.boundingBox?.isEmpty()) box.union(one.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld))
  })
  return box
}

interface Mover {
  o: T.Object3D
  move: Move
  t: number
  /** 눌러서 신이 난 남은 시간 (초) */
  hurry: number
}
const HOP_SECONDS = 0.55
const HURRY_SECONDS = 2.5
const HURRY = 3.5

/** 장면에 있는 움직이는 부품을 모아 매 장 움직인다 */
export class Movers {
  private list: Mover[] = []
  private hops: { o: T.Object3D; t: number }[] = []

  gather(roots: (T.Object3D | null | undefined)[]) {
    for (const h of this.hops) h.o.scale.y = 1
    this.hops = []
    this.list = []
    for (const root of roots)
      root?.traverse((o) => {
        const move = moveOf(o)
        if (!move) return
        // 같은 물건이 여럿이어도 똑같이 움직이지 않게 자리마다 시작 시각을 달리한다
        const e = o.parent?.matrixWorld.elements
        this.list.push({ o, move, t: e ? part(Math.abs(e[12] * 3.7 + e[14] * 2.3)) * 20 : 0, hurry: 0 })
      })
  }
  objects(): T.Object3D[] {
    return this.list.map((m) => m.o)
  }

  /** 누른 물건이 통통 튀고, 달린 부품은 잠깐 빨라진다 */
  poke(root: T.Object3D) {
    if (!this.hops.some((h) => h.o === root)) this.hops.push({ o: root, t: 0 })
    const own = new Set<T.Object3D>()
    root.traverse((o) => own.add(o))
    for (const m of this.list) if (own.has(m.o)) m.hurry = HURRY_SECONDS
  }

  step(dt: number, isCalm: boolean) {
    for (const m of this.list) {
      if (!isCalm) m.t += dt * (m.hurry > 0 ? HURRY : 1)
      m.hurry = Math.max(0, m.hurry - dt)
      poseMove(m.o, m.move, isCalm ? 0 : m.t)
      // 멈춘 화면에서는 깜빡이는 불을 모두 켜 둔다
      if (isCalm && m.move.k === 'blink') m.o.visible = true
    }
    this.hops = this.hops.filter((h) => {
      h.t = Math.min(1, h.t + dt / HOP_SECONDS)
      h.o.scale.y = isCalm || h.t === 1 ? 1 : 1 + Math.sin(h.t * TAU * 1.5) * 0.14 * (1 - h.t)
      return h.t < 1
    })
  }
}
