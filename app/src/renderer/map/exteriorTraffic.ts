import type { TimeOfDay } from '@shared/dayNight'
import { toCanvas } from './iso/isoArt'
import { P, tintFor, type Pt } from './iso/exteriorArt'
import { Cv } from './iso/isoArt'
import { preloadStreetMovers, STREET_CAR_COLORS, STREET_WALKERS, streetCar, streetWalker, WALK_FRAMES } from './iso/streetMovers'
import type { BlockLayout, BlockRoad } from './exteriorBlocks'

// 새 그림 동네(exteriorBlocks)의 길을 다니는 사람·차 (대표님 "움직이는 게 없어 정지 그림 같다", 2026-12-08).
// 큰길(↘)과 세로 길(↙) 차도 두 줄 + 양쪽 인도. 교차로는 신호를 번갈아 켜서 차·사람이 엇갈려 지나간다.
// 좌표는 칸(블록 한 칸 = 4칸), 시간은 초. 블록을 뒤 → 앞으로 그리며 그 블록에 선 사람·차를 바로 뒤에 그린다 (앞 블록 건물에 가려지게)

const WALK_FRAME_S = 0.18
/** 차 길이(칸, 움직임 계산용 — 새 그림은 배율 없이 그대로 그린다)와 같은 차선 차끼리 앞뒤 거리 */
const CAR_LEN = 1.4
const CAR_GAP = CAR_LEN + 0.6
/** 사람끼리 같은 줄에서 앞뒤 거리 */
const WALK_GAP = 0.7
/** 신호: 큰길 초록 → 세로 길 초록 (초). 노란불 대신 두 쪽 다 빨간 틈을 둔다 */
const GREEN_MAIN_S = 7
const GREEN_SIDE_S = 4.5
const ALL_RED_S = 1.2
/** 길 끝에서 나타나고 사라지는 구간 (칸) */
const FADE = 1

interface Mover {
  road: BlockRoad
  /** 차선·인도 번호 (road.lanes·road.walks) */
  line: number
  /** 길을 따라간 거리 (칸, 차는 뒤 범퍼 기준) */
  s: number
  dir: 1 | -1
  speed: number
  /** 차 색 또는 사람 생김새 */
  look: string | number
  t: number
  isCar: boolean
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)]

export class BlockStreet {
  private movers: Mover[] = []
  private clock = 0
  private nextWalker = 0
  private nextCar = 0
  private readonly sprites = new Map<string, { img: HTMLCanvasElement; o: Pt }>()

  constructor(
    private readonly layout: BlockLayout,
    private readonly phase: TimeOfDay,
    private readonly isStill: boolean,
  ) {
    void preloadStreetMovers()
    for (const road of layout.roads) {
      const n = Math.round(road.len / 3)
      for (let k = 0; k < n; k++) this.add(this.newWalker(road, rnd(0, road.len)))
      if (!isStill) for (let k = 0; k < Math.round(road.len / 8); k++) this.add(this.newCar(road, rnd(0, road.len - CAR_LEN)))
    }
  }

  private newWalker(road: BlockRoad, s?: number): Mover {
    const dir = Math.random() < 0.5 ? 1 : -1
    return { road, line: Math.floor(Math.random() * road.walks.length), s: s ?? (dir === 1 ? 0 : road.len), dir, speed: rnd(0.6, 0.95), look: Math.floor(Math.random() * STREET_WALKERS.length), t: Math.random(), isCar: false }
  }

  private newCar(road: BlockRoad, s?: number): Mover {
    // 0번 차선은 +방향, 1번은 −방향 (우측 통행 — 길 그림에서 잰 차선 순서대로)
    const line = Math.random() < 0.5 ? 0 : 1
    const dir = road.lanes[line].dir
    return { road, line, s: s ?? (dir === 1 ? -CAR_LEN : road.len), dir, speed: rnd(1.9, 2.9), look: pick(STREET_CAR_COLORS), t: 0, isCar: true }
  }

  /** 같은 줄 앞뒤로 자리가 비어 있을 때만 넣는다 */
  private add(m: Mover) {
    const gap = m.isCar ? CAR_GAP : WALK_GAP
    if (!this.movers.some((o) => o.road === m.road && o.isCar === m.isCar && o.line === m.line && o.dir === m.dir && Math.abs(o.s - m.s) < gap)) this.movers.push(m)
  }

  /** 이 길 쪽 신호가 초록인가 (큰길이 먼저) */
  private isGreen(road: BlockRoad) {
    const cycle = GREEN_MAIN_S + GREEN_SIDE_S + ALL_RED_S * 2
    const t = this.clock % cycle
    return road.isMain ? t < GREEN_MAIN_S : t >= GREEN_MAIN_S + ALL_RED_S && t < GREEN_MAIN_S + ALL_RED_S + GREEN_SIDE_S
  }

  /** 빨간불이면 멈출 자리 (s, 진행 방향 앞쪽 끝 기준). 교차로를 건너는 중이거나 이미 지났으면 null.
   * 사람도 걷는 길 쪽 신호를 본다 — 큰길 인도의 사람은 큰길이 초록일 때(세로 길 차가 설 때) 세로 길을 건넌다 */
  private stopAt(m: Mover): number | null {
    const box = m.isCar ? m.road.cross : m.road.crossWalk
    if (!box || this.isGreen(m.road)) return null
    const len = m.isCar ? CAR_LEN : 0
    const front = m.dir === 1 ? m.s + len : m.s
    const line = m.dir === 1 ? box[0] : box[1]
    return m.dir * (line - front) >= -0.05 ? line : null
  }

  /** 교차로 안에 다른 길의 차나 건너는 사람이 아직 있는가 — 초록불이어도 비울 때까지 기다린다 */
  private isBlocked(m: Mover) {
    return this.movers.some((o) => {
      if (o.road === m.road || o.isCar === m.isCar) return false
      const box = o.isCar ? o.road.cross : o.road.crossWalk
      return !!box && o.s + (o.isCar ? CAR_LEN : 0) > box[0] + 0.05 && o.s < box[1] - 0.05
    })
  }

  /** 멈출 자리 — 빨간불이거나, 초록불이어도 교차로가 비지 않았으면 정지선 */
  private holdAt(m: Mover): number | null {
    const stop = this.stopAt(m)
    if (stop !== null) return stop
    const box = m.isCar ? m.road.cross : m.road.crossWalk
    if (!box) return null
    const front = m.dir === 1 ? m.s + (m.isCar ? CAR_LEN : 0) : m.s
    const line = m.dir === 1 ? box[0] : box[1]
    return m.dir * (line - front) >= -0.05 && this.isBlocked(m) ? line : null
  }

  step(dt: number) {
    if (this.isStill) return
    this.clock += dt
    this.nextWalker -= dt
    if (this.nextWalker <= 0) {
      this.add(this.newWalker(pick(this.layout.roads)))
      this.nextWalker = rnd(1.2, 3)
    }
    this.nextCar -= dt
    if (this.nextCar <= 0) {
      // 큰길에 차가 더 자주
      const road = Math.random() < 0.7 ? (this.layout.roads.find((r) => r.isMain) ?? this.layout.roads[0]) : pick(this.layout.roads)
      this.add(this.newCar(road))
      this.nextCar = rnd(1.6, 4)
    }
    // 앞선 것부터 움직여 뒤따르는 것이 앞 자리를 보고 멈춘다
    const lineKey = (m: Mover) => `${this.layout.roads.indexOf(m.road)}-${m.isCar}-${m.line}-${m.dir}`
    const ahead = new Map<string, Mover>()
    for (const m of [...this.movers].sort((a, b) => b.dir * b.s - a.dir * a.s)) {
      m.t += dt
      const len = m.isCar ? CAR_LEN : 0
      let next = m.s + m.dir * m.speed * dt
      const stop = this.holdAt(m)
      // 사람이 신호를 기다릴 때는 다리를 멈춘다
      if (stop !== null) next = m.dir === 1 ? Math.min(next, stop - len) : Math.max(next, stop)
      const lead = ahead.get(lineKey(m))
      if (lead) {
        const gap = m.isCar ? CAR_GAP : WALK_GAP
        next = m.dir === 1 ? Math.min(next, lead.s - gap) : Math.max(next, lead.s + gap)
      }
      if (m.dir * (next - m.s) < 0) next = m.s
      if (!m.isCar && Math.abs(next - m.s) < 1e-4) m.t = 0
      m.s = next
      ahead.set(lineKey(m), m)
    }
    this.movers = this.movers.filter((m) => m.s >= -CAR_LEN - 0.1 && m.s <= m.road.len + 0.1)
  }

  /** 그림을 다 읽기 전에는 null (그리지 않고 다음 프레임에 다시 시도) */
  private sprite(key: string, make: () => { img: HTMLCanvasElement; o: Pt } | null) {
    let s = this.sprites.get(key)
    if (!s) {
      const made = make()
      if (!made) return null
      this.sprites.set(key, (s = made))
    }
    return s
  }

  /** 길을 따라 s만큼 간 자리의 칸 좌표 (cross = 길을 가로지르는 좌표) */
  private at(road: BlockRoad, s: number, cross: number): [number, number] {
    return road.isMain ? [road.from + s, cross] : [cross, road.from + s]
  }

  /** 앞쪽 끝이 놓인 블록 순번 (layout.pieces) — 그 블록 바로 뒤에 그린다 */
  private pieceOf(m: Mover) {
    const len = m.isCar ? CAR_LEN : 0
    const cross = m.isCar ? m.road.lanes[m.line].at + 0.85 : m.road.walks[m.line]
    const [gx, gy] = this.at(m.road, Math.min(m.road.len - 0.01, Math.max(0, m.s + len - 0.01)), cross)
    return this.layout.pieceAt(gx, gy)
  }

  /** 블록 순번별로 사람·차를 나눈다 (한 프레임에 한 번) */
  byPiece(): Map<number, Mover[]> {
    const map = new Map<number, Mover[]>()
    for (const m of this.movers) {
      const k = this.pieceOf(m)
      map.set(k, [...(map.get(k) ?? []), m])
    }
    // 같은 블록 안에서는 뒤(gx + gy 작은 것) → 앞
    for (const list of map.values()) list.sort((a, b) => this.depth(a) - this.depth(b))
    return map
  }

  private depth(m: Mover) {
    const cross = m.isCar ? m.road.lanes[m.line].at + 0.5 : m.road.walks[m.line]
    const [gx, gy] = this.at(m.road, m.s + (m.isCar ? CAR_LEN / 2 : 0), cross)
    return gx + gy
  }

  draw(c: CanvasRenderingContext2D, list: readonly Mover[]) {
    const { O } = this.layout
    for (const m of list) {
      const len = m.isCar ? CAR_LEN : 0
      // 길 끝에서는 흐리게 나타나고 사라진다
      const edge = Math.min(m.s + len, m.road.len - m.s)
      c.globalAlpha = Math.max(0, Math.min(1, edge / FADE))
      if (m.isCar) this.drawCar(c, O, m)
      else this.drawWalker(c, O, m)
      c.globalAlpha = 1
    }
  }

  /** 그림은 세로 길(front ↙ / rear ↗) 기준 — 큰길 차는 좌우로 뒤집어 front ↘ / rear ↖ */
  private drawCar(c: CanvasRenderingContext2D, O: Pt, m: Mover) {
        const lane = m.road.lanes[m.line].at
    const side = m.dir === 1 ? 'front' : 'rear'
    const s = this.sprite(`car-${m.look}-${side}`, () => {
      const art = streetCar(String(m.look), side)
      if (!art) return null
      const cv = new Cv(art.cv.w, art.cv.h)
      cv.blit(art.cv, 0, 0)
      tintFor(cv, this.phase)
      return { img: toCanvas(cv, 1), o: art.o }
    })
    if (!s) return
    // 차 가운데(바닥)를 차선 가운데에 놓는다
    const [x, y] = P(O, ...this.at(m.road, m.s + CAR_LEN / 2, lane + 0.5), 0)
    this.blit(c, s, x, y, m.road.isMain)
    if (this.phase === 'night') {
      // 전조등 빛: 진행 방향 앞으로 번지는 타원
      const [hx, hy] = P(O, ...this.at(m.road, m.dir === 1 ? m.s + CAR_LEN + 0.6 : m.s - 0.6, lane + 0.5), 0)
      c.fillStyle = 'rgba(255,236,170,0.16)'
      c.beginPath()
      c.ellipse(hx, hy, 9, 4, 0, 0, Math.PI * 2)
      c.fill()
    }
  }

  /** 그림 se=↘ / ne=↗, ↙=se 뒤집기 / ↖=ne 뒤집기. 큰길 +x는 ↘, 세로 길 +y는 ↙ */
  private drawWalker(c: CanvasRenderingContext2D, O: Pt, m: Mover) {
    const pose = this.isStill || m.t === 0 ? 'stand' : Math.floor(m.t / WALK_FRAME_S) % WALK_FRAMES
    const face = m.dir === 1 ? 'se' : 'ne'
    const s = this.sprite(`w-${m.look}-${pose}-${face}`, () => {
      const art = streetWalker(Number(m.look), face, pose)
      if (!art) return null
      const cv = new Cv(art.cv.w, art.cv.h)
      cv.blit(art.cv, 0, 0)
      tintFor(cv, this.phase)
      return { img: toCanvas(cv, 1), o: art.o }
    })
    if (!s) return
    const [x, y] = P(O, ...this.at(m.road, m.s, m.road.walks[m.line]), 0)
    c.fillStyle = 'rgba(42,46,80,0.18)'
    c.fillRect(Math.round(x) - 4, Math.round(y) - 1, 9, 2)
    this.blit(c, s, x, y, m.road.isMain !== (m.dir === 1))
  }

  /** 기준점(o)을 (x, y)에 맞춰 그린다. 뒤집으면 기준점 x → 폭 − 1 − x */
  private blit(c: CanvasRenderingContext2D, s: { img: HTMLCanvasElement; o: Pt }, x: number, y: number, isFlip: boolean) {
    const top = Math.round(y) - s.o[1]
    if (isFlip) {
      c.save()
      c.translate(Math.round(x) + s.o[0] + 1, top)
      c.scale(-1, 1)
      c.drawImage(s.img, 0, 0)
      c.restore()
    } else c.drawImage(s.img, Math.round(x) - s.o[0], top)
  }
}
