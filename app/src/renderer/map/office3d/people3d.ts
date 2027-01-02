// 3D 사무실의 직원 움직임 — 실제 상태가 자리를 정하고(state3d), 상태가 바뀌면 걸어서 옮긴다.
// 몸짓은 앱 도트 직원과 같은 동작(손 들기·머리 긁기·커피·책)을 쓰고, 쉬지 않고 흔들지 않는다: 자세를 잡고, 멈추고, 불규칙하게 다음으로 간다
import * as T from 'three'
import { poseRig, SEAT_Y, swingOf, type Furnished, type Rig, type Seat, type Stop3d } from './furniture'
import { DESK_MENU, deskAct, GEAR_ACTS, heldFor, isOwnProp, LEAN_BACK, pickAct, REST_MENU, restAct, SCREENS, STAND_MENU, TYPE, type Act, type Doing } from './acts3d'
import { WALKING_DESK } from './gear3d'
import type { PlacedToy } from './toys3d'
import type { PersonLook } from './look3d'
import type { Gait, Models, Pose } from './models'
import { freshLine, GEAR_LINES, HI_LINES, TOY_LINES, murmurAt, MURMURS, TALKS, TURNS, type GearSay, type Murmur, type MurmurSay, type ShortSay, type TalkSay, type ToySay } from '@shared/office3dTalk'
import type { BondLevel } from '@shared/office3dBonds'
import { MOOD_LINES, TEMPO_3D, type Policy3d } from '@shared/office3dPolicy'
import type { Season3d } from '@shared/office3dSeasons'
import { LIKES, likesItem, likesToy, tasteAt, type Taste } from '@shared/office3dTastes'
import type { Rect } from './plan3d'
import type { Nav, Point } from './nav3d'
import { BODY, freeNear, newBody, rest, SEATED, walkOn, type Body, type Mover } from './steer3d'
import type { Act3d, Mark3d } from './state3d'
import type { CheckStage } from '@shared/checks'

export interface Person3d {
  id: string
  look: PersonLook
  /** 팀 색 — 옷 색을 고르지 않은 직원의 상의 */
  color: string
  act: Act3d
  mark: Mark3d
  /** 지금 있어야 할 방 (roomFor 결과) */
  roomId: string
  /** 제 방과 그 안의 자리 순서 */
  homeId: string
  seat: number
  /** 쉴 때의 모습만 정한다 */
  tastes: readonly Taste[]
}

/** 머리 위에 띄울 말. id = 직원, say = 몇 번째 이야기의 어느 쪽 말인지 (잠은 zzz, 회의에서 말하는 중은 …) */
export interface Say3d {
  id: string
  /** AI가 쓴 이야기의 한 줄 (say는 'ai') */
  talk?: { id: string; text: string }
  say: 'ai' | TalkSay | GearSay | ShortSay | MurmurSay | ToySay | 'zzz' | 'dots' | CheckSay
}
/** 확인 담당의 말과, 다음 담당에게 일을 넘기는 직원의 말 — 실제 진행에서만 나온다 */
export type CheckSay = 'check.come' | `check.${CheckStage}` | 'hand.give'
/** 직원이 지금 받고 있는 확인 */
export interface Check3d {
  id: string
  stage: CheckStage
}
/** 확인 담당의 이름은 'check:직원' */
const CHECKER = 'check:'
export const checkerOf = (staffId: string) => CHECKER + staffId
export const checkedBy = (id: string) => (id.startsWith(CHECKER) ? id.slice(CHECKER.length) : null)
interface Checker {
  a: Actor
  makerId: string
  stage: CheckStage
  /** 오는 중 → 결과물 받기 → 써 보기 → 알려 주기 */
  phase: 'come' | 'take' | 'read' | 'tell'
  /** 써 본 초, 알려 준 초 */
  t: number
}
/** AI가 미리 쓴 이야기 (shared/officeLife.ts) */
export interface Script3d {
  id: string
  a: string
  b: string
  act: 'rest' | 'work'
  lines: readonly { by: 'a' | 'b'; text: string }[]
}
interface Chat {
  a: string
  b: string
  /** 둘 다 이 상태인 동안만 이야기한다 */
  act: 'rest' | 'work'
  kind: keyof typeof TALKS
  n: number
  t: number
  script?: Script3d
}
const linesOf = (c: Chat) => c.script?.lines.length ?? TALKS[c.kind].lines
const lineSeconds = (c: Chat) => (c.script ? SCRIPT_SECONDS : LINE_SECONDS)

interface Trip {
  path: Point[]
  i: number
  /** 도착해서 머무는 초 */
  stay: number
  t: number
  ry?: number
  /** 걸음 빠르기 배수 */
  haste?: number
  act?: Stop3d['act'] | 'chat' | 'give'
  /** 놀이 기구의 몇 번째 자리로 가는지. isOn = 올라타서 노는 중 */
  play?: { on: PlacedToy; i: number; isOn: boolean }
  end?: () => void
  /** 이 이야기를 하러 가는 길 */
  script?: Script3d
  /** 좋아하는 가구를 써 보러 가는 길 — 다 쓰면 고맙다고 한다 */
  isThanks?: boolean
}
interface Actor {
  p: Person3d
  g: T.Group
  lookKey: string
  gait: Gait
  /** 차지한 자리 이름 — 같으면 움직이지 않는다 */
  spotKey: string
  spot: Seat
  isSeated: boolean
  trip: Trip | null
  isLeaving: boolean
  /** 다른 사람이 비켜 갈 몸 */
  body: Mover
  phase: number
  walked: number
  /** 지금 하는 몸짓 (책상에서, 또는 쉬면서) */
  doing: Doing | null
  hands: { t: number; pose: Pose; hy: number }
  blinkAt: number
  shutUntil: number
  isDozing: boolean
  /** 마주친 친한 동료에게 손을 흔드는 중. n이 있으면 인사말도 한다 */
  hello: { to: Actor; left: number; n: number | null } | null
  /** 소원이 이뤄져 기뻐하는 남은 시간 */
  joy: number
  /** 소원이 이뤄져서 기뻐하는 중 (아니면 함께 외치는 중) */
  isThankful: boolean
  /** 들고 있는 음료·책을 내려놓을 때까지 남은 초 (0이면 계속 든다) */
  drinkUntil: number
}

export const WALK_SPEED = 1.5
/** 자리가 모자랄 때 서는 간격과, 마지막 자리에서 몇 칸까지 찾을지 */
const STANDS_GAP = 0.8
const STANDS_WIDE = 8
/** 탁구공이 한 번 건너가는 초 */
const PONG_SECONDS = 0.62
const SCALE = 1.1
/** 한마디가 떠 있는 초와 한 번에 이야기하는 쌍 */
const LINE_SECONDS = 2.8
/** AI가 쓴 말은 더 길어 읽을 틈을 준다 */
const SCRIPT_SECONDS = 4.2
const NEXT_SCRIPT = [5, 11] as const
/** 이만큼 가까우면 앉은 채로 이야기한다 */
const NEAR = 3.4
const DRINK_SECONDS = 24
/** 마시던 컵·읽던 책을 들고 있는 초 — 내려놓은 뒤에는 다른 몸짓을 한다 */
const HOLD_SECONDS = [12, 26] as const
/** 친한 동료를 먼저 찾을 확률, 이만큼 가까이 지나가면 인사한다, 인사 길이, 같은 사람에게 다시 인사할 때까지 */
const FRIEND_FIRST = 0.7
const HELLO_NEAR = 1.7
/** 같은 기계 앞에 나란히 서는 간격 */
const BESIDE = 0.8
const HELLO_SECONDS = 1.7
const HELLO_AGAIN = 90
const HELLO_RETRY = 3
const JOY_SECONDS = 4
/** 취향에 맞는 곳을 먼저 고를 확률, 취향 이야기를 할 확률, 새 가구를 써 보는 초 */
const TASTE_FIRST = 0.6
const TASTE_MURMUR = 0.3
const WELCOME_SECONDS = 6
/** 취향에 맞는 몸짓을 더 자주 고른다 */
const menuFor = (menu: typeof REST_MENU, tastes: readonly Taste[]) => menu.map(([k, n, a, b]) => [k, tastes.some((q) => LIKES[q].acts?.includes(k)) ? n * 3 : n, a, b] as const)
/** 분위기 혼잣말 간격과, 함께 외치는 직원 수·시간 (초) */
const NEXT_MOOD = [12, 22] as const
const SHOUT_SIZE = 4
const SHOUT_SECONDS = 2.6
export type Friends = ReadonlyMap<string, ReadonlyMap<string, BondLevel>>
/** 빈백에서 조는 주기: 앞의 DOZE초는 존다 */
const DOZE_CYCLE = 46
const DOZE = 30
const SLEEP: Pose = { tx: -0.2, hL: -1.25, kL: 0.95, hR: -1.32, kR: 1.15, aLx: -0.3, aLz: 0.12, eLx: -0.9, eLz: 0.5, aRx: -0.3, aRz: -0.12, eRx: -0.9, eRz: -0.5 }
/** 확인이 금방 끝나도 이만큼은 살펴보는 모습을 보인다, 알려 주는 초, 결과물을 건네는 초, 둘 사이 거리 */
const READ_MIN_SECONDS = 3
const TELL_SECONDS = 4
const GIVE_SECONDS = 1.6
const GIVE_GAP = 0.8
/** 확인 담당은 서둘러 걷고, 이만큼 떨어진 곳에서 나타난다 */
const HASTE = 1.7
const COME_FAR = 9
const CHECKER_LOOK: PersonLook = { style: 'lowbun', hair: '#3b2b22', skin: '#f3cfae', fit: 'blazer', bot: 'slacks', shoes: 'loafer', topC: '#ffffff' }
/** 한 번에 자리를 뜨는 직원 수 (사람이 많으면 넷 중 하나까지) */
const MAX_OUTINGS = 2
export const between = (a: number, b: number) => a + Math.random() * (b - a)
export const oneOf = <V>(list: readonly V[]): V => list[Math.floor(Math.random() * list.length)]
/** 이름마다 늘 같은 0~1 값 */
const hashOf = (id: string, n: number) => {
  let h = 2166136261 ^ n
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return ((h >>> 0) % 1000) / 1000
}
/** 사람마다 다른 걸음 */
const gaitOf = (id: string): Gait => ({ a: 0.84 + hashOf(id, 1) * 0.3, m: 0.6 + hashOf(id, 2) * 0.8, l: hashOf(id, 3) * 0.07 - 0.02, s: hashOf(id, 4) * 0.05, v: 0.88 + hashOf(id, 5) * 0.26 })

/** 한 방에서 서서 쉬는 직원 수 */
const STAND_MAX = 2
const PAPER: Pose = { aLx: -0.42, aLz: 0.02, eLx: -1.15, eLz: 0.42, aRx: -0.42, aRz: -0.02, eRx: -1.15, eRz: -0.42 }
const MUG: Pose = { aRx: -0.4, aRz: 0.05, eRx: -1.45, eRz: -0.1 }
const GESTURES: Pose[] = [
  {},
  { aRx: -0.5, aRz: 0.3, eRx: -1.25, eRz: 0.35 },
  { aLx: -0.5, aLz: -0.25, eLx: -1.2, eLz: -0.3, aRx: -0.5, aRz: 0.25, eRx: -1.2, eRz: 0.3 },
  { aLx: -0.45, aLz: -0.2, eLx: -1.3, eLz: -0.2 },
  // 크게 벌려 보이기, 가리키기, 으쓱하기
  { aLx: -0.6, aLz: -0.75, eLx: -0.7, aRx: -0.6, aRz: 0.75, eRx: -0.7 },
  { aRx: -1.35, aRz: 0.25, eRx: -0.15 },
  { aLx: -0.3, aLz: -0.5, eLx: -1.5, eLz: -0.7, aRx: -0.3, aRz: 0.5, eRx: -1.5, eRz: 0.7, hz: 0.12 },
]
/** 오락에서 이겼을 때 */
const K_CHEER: Pose = { aLx: 0, aLz: -2.5, eLx: 0, eLz: -0.2, aRx: 0, aRz: 2.5, eRx: 0, eRz: 0.2, hx: -0.18 }
/** 일하는 동안 장비 몸짓이 나올 확률과 길이, 혼잣말 간격 (초) */
const GEAR_CHANCE = 0.36
const GEAR_SECONDS = [2.8, 4.4] as const
const SOLO_SECONDS = 3.4
const SOLO_FRESH_SECONDS = 5
const NEXT_SOLO = [6, 11] as const
/** 혼잣말 간격과, 들른 곳에서 한마디 할 확률, 시각에 맞는 말을 고를 확률 */
const NEXT_MURMUR = [1.8, 4.2] as const
const STOP_MURMUR = 0.6
const TIME_MURMUR = 0.14
/** 걷는 직원도 혼잣말할 차례에 넣을 확률 */
const WALK_MURMUR = 0.25
/** 옆자리·마주 앉은 동료와 앉은 채 이야기하는 간격과 거리 */
const NEXT_DESK_CHAT = [5, 10] as const
const DESK_NEAR = 1.7
/** 다 같이 기지개를 켜는 간격, 모이는 수 */
const NEXT_TEAM = [34, 64] as const
const TEAM_SIZE = 5
/** 쉬는 직원이 구경하러 나서는 간격 */
const NEXT_STROLL = [3, 7] as const
/** 멀리까지는 가지 않는다 */
const STROLL_FAR = 14
/** 놀이 기구로 보내는 간격 (초), 함께 놀 동료를 데려갈 확률, 놀면서 혼잣말할 확률 */
const NEXT_PLAY = [2, 5] as const
const JOIN = 0.8
const TOY_MURMUR = 0.6
/** 모션 데스크 높이를 바꾸는 간격, 오르내리는 초, 이보다 낮아지면 앉는다 */
const NEXT_LIFT = [22, 44] as const
const LIFT_SECONDS = 1.7
const SIT_BELOW = 0.12
/** 걷는 책상의 빠르기 (발판 무늬와 같다) */
const BELT_SPEED = 0.6

/** 손이 빠르게 움직이는 몸짓 */
const FAST_ACTS: ReadonlySet<Act> = new Set(['type', 'mash', 'clack', 'keys', 'pen', 'write', 'walk', 'massage'])

export const turnTo = (o: T.Object3D, a: number, k: number) => {
  const d = a - o.rotation.y
  o.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * k
}
export const freeGeometry = (g: T.Object3D) => g.traverse((o) => (o as T.Mesh).isMesh && (o as T.Mesh).geometry.dispose())

export class People {
  readonly group = new T.Group()
  private readonly actors = new Map<string, Actor>()
  private nextOuting = 2
  private talkerId: string | null = null
  private talkLeft = 0
  private serveLeft = 4
  private cheerLeft = 0
  private chats: Chat[] = []
  private nextChat = 2.5
  private scripts: readonly Script3d[] = []
  /** 이번에 이미 나눈 이야기 */
  private readonly toldScripts = new Set<string>()
  private nextScript = 4
  /** 미리 쓴 이야기를 나누기 시작했다 */
  onTold: (id: string) => void = () => {}
  private tempo = TEMPO_3D.free
  private moods: (Exclude<Policy3d, 'free'> | Season3d)[] = []
  private mood: { id: string; say: ShortSay; left: number } | null = null
  private nextMood = 5
  private nextShout = 6
  private shouter: { id: string; n: number } | null = null
  private saidKey = ''
  /** 산 장비를 두고 하는 혼잣말 */
  private solo: { id: string; itemId: string; n: number; left: number } | null = null
  private nextSolo = 4
  private murmurs: { id: string; say: MurmurSay | ToySay; left: number }[] = []
  private nextMurmur = 1.5
  private nextDeskChat = 3
  private nextTeam = 18
  private nextStroll = 3
  private nextPlay = 1.5
  private lastToy = ''
  /** 직원이 놀이 기구를 쓰기 시작할 때마다 (신문의 '가장 붐빈 곳') */
  onPlay: (model: string) => void = () => {}
  private friends: Friends = new Map()
  /** 두 사람이 다시 인사해도 되는 때 */
  private readonly greeted = new Map<string, number>()
  private clock = 0
  private checks: readonly Check3d[] = []
  private readonly checkers = new Map<string, Checker>()

  constructor(
    private readonly K: Models,
    private readonly place: Furnished,
    private readonly nav: Nav,
    /** 드나드는 곳: 1층은 정문 밖, 위층은 계단·엘리베이터 앞 */
    private readonly gate: Point,
    private readonly motion: { readonly isCalm: boolean },
    private readonly onSay: (list: Say3d[]) => void = () => {},
  ) {}

  /** 지금 층의 직원 목록. isFirst면 걷지 않고 바로 자리에 둔다 */
  sync(list: readonly Person3d[], isFirst: boolean) {
    const now = new Set(list.map((p) => p.id))
    for (const a of this.actors.values()) if (!now.has(a.p.id) && !a.isLeaving && !checkedBy(a.p.id)) this.leave(a)
    const taken = new Map<string, Set<number>>()
    // 이미 앉은 자리를 먼저 지켜 준 다음 새 자리를 나눈다
    for (const p of list) {
      const a = this.actors.get(p.id)
      const [room, i] = a && !a.isLeaving ? splitKey(a.spotKey) : ['', -1]
      if (a && a.p.act === p.act && a.p.roomId === p.roomId && i >= 0) setOf(taken, room).add(i)
    }
    for (const p of list) {
      const old = this.actors.get(p.id)
      const keeps = old && !old.isLeaving && old.p.act === p.act && old.p.roomId === p.roomId && old.p.homeId === p.homeId && old.p.seat === p.seat
      const { key, spot } = keeps ? { key: old.spotKey, spot: old.spot } : this.seatFor(p, taken)
      if (!old || old.isLeaving) {
        if (old) this.remove(old)
        const a = this.spawn(p, key, spot)
        if (isFirst || this.motion.isCalm) this.settle(a)
        else {
          this.placeNear(a, this.gate)
          this.walkToSpot(a)
        }
        continue
      }
      const isMoved = old.spotKey !== key
      // 제 책상에서 쉬다가 놀러 간 직원은 자리가 그대로여도, 일을 받으면 바로 돌아온다
      const isCalled = !!old.trip?.play && p.act !== 'rest'
      if (old.p.act !== p.act) this.quit(old)
      old.p = p
      this.refreshLook(old)
      if (!isMoved && !isCalled) continue
      old.spotKey = key
      this.standUp(old)
      old.spot = spot
      if (this.motion.isCalm) this.settle(old)
      else this.walkToSpot(old)
    }
  }

  setFriends(friends: Friends) {
    this.friends = friends
  }
  private isFriend = (a: Actor, b: Actor) => !!this.friends.get(a.p.id)?.has(b.p.id)

  /** 회사 방침과 철에 맞춘 분위기 */
  setMood(policy: Policy3d, season: Season3d | null) {
    this.tempo = TEMPO_3D[policy]
    this.moods = [...(policy === 'free' ? [] : [policy]), ...(season ? [season] : [])]
    this.nextShout = Math.min(this.nextShout, 6)
  }
  /** 이따금 한 명이 방침이나 계절에 어울리는 혼잣말을 한다 */
  private mutter(dt: number) {
    if (this.mood && (this.mood.left -= dt) <= 0) this.mood = null
    if (this.motion.isCalm || !this.moods.length || (this.nextMood -= dt) > 0) return
    this.nextMood = between(...NEXT_MOOD)
    const free = [...this.actors.values()].filter((a) => a.isSeated && !a.trip && !a.isLeaving && !a.isDozing && !a.hello && !a.joy && !this.chatOf(a) && this.solo?.id !== a.p.id && (a.p.act === 'rest' || a.p.act === 'work'))
    if (free.length) this.mood = { id: oneOf(free).p.id, say: `mood.${oneOf(this.moods)}.${Math.floor(Math.random() * MOOD_LINES)}`, left: SOLO_SECONDS }
  }
  /** 활기 방침: 가까운 몇 명이 함께 팔을 들고 외친다 */
  private shout(dt: number) {
    const { shout } = this.tempo
    if (this.motion.isCalm || !shout || (this.nextShout -= dt) > 0) return
    this.nextShout = between(...shout)
    const free = [...this.actors.values()].filter((a) => a.isSeated && !a.trip && !a.isLeaving && !a.isDozing && !a.hello && !this.chatOf(a) && (a.p.act === 'rest' || a.p.act === 'work'))
    if (!free.length) return
    const lead = oneOf(free)
    const far = (a: Actor) => Math.hypot(a.g.position.x - lead.g.position.x, a.g.position.z - lead.g.position.z)
    for (const a of [...free].sort((p, q) => far(p) - far(q)).slice(0, SHOUT_SIZE)) a.joy = SHOUT_SECONDS
    this.shouter = { id: lead.p.id, n: Math.floor(Math.random() * MOOD_LINES) }
  }

  /** 직원이 아닌 사람들 (손님·비서) — 서로 비켜 간다 */
  others: () => readonly Body[] = () => []
  bodies = (): Body[] => [...this.actors.values()].map((a) => a.body)
  private crowd: readonly Body[] = []
  /** 드나드는 곳에 여럿이 한꺼번에 나타나도 겹치지 않는 자리 */
  private placeNear(a: Actor, p: Point) {
    const [x, z] = freeNear(p, [...this.bodies(), ...this.others()].filter((b) => b !== a.body), this.nav)
    a.g.position.set(x, 0, z)
  }

  objects(): T.Object3D[] {
    return [...this.actors.values()].map((a) => a.g)
  }
  ids(): string[] {
    return [...this.actors.values()].filter((a) => !a.isLeaving).map((a) => a.p.id)
  }
  objectOf(id: string): T.Group | null {
    return this.actors.get(id)?.g ?? null
  }
  /** 시험·확인용: 직원마다 지금 있는 자리 */
  where() {
    return [...this.actors.values()].map((a) => ({ id: a.p.id, act: a.p.act, spot: a.spotKey, kind: a.spot.kind, isWalking: !!a.trip, x: a.g.position.x, z: a.g.position.z }))
  }

  step(t: number, dt: number) {
    this.clock = t
    if ((this.nextOuting -= dt) < 0) {
      this.nextOuting = between(1.6, 4) * this.tempo.outing
      if (Math.random() < this.tempo.drink) this.fetchDrink()
      else this.sendOut()
    }
    if ((this.nextStroll -= dt) < 0) {
      this.nextStroll = between(...NEXT_STROLL) * this.tempo.outing
      this.stroll()
    }
    if ((this.nextPlay -= dt) < 0) {
      this.nextPlay = between(...NEXT_PLAY) * this.tempo.outing
      this.playToy()
    }
    this.moveToys()
    this.talk(dt)
    this.praise(dt)
    this.mutter(dt)
    this.murmur(dt)
    this.teamUp(dt)
    this.shout(dt)
    this.serve(dt)
    this.cheerLeft = Math.max(0, this.cheerLeft - dt)
    this.rally(t)
    this.pickTalker(dt)
    this.stepChecks(dt)
    for (const r of this.place.rigs) r.aim = { turn: 0, tip: 0 }
    this.crowd = [...this.bodies(), ...this.others()]
    for (const a of [...this.actors.values()]) {
      a.body.r = a.isSeated || a.trip?.play?.isOn ? SEATED : BODY
      if (a.hello || !a.trip || a.trip.i >= a.trip.path.length) rest(a.body)
      a.isDozing = this.isAsleep(a, t)
      this.blink(a, t)
      a.joy = Math.max(0, a.joy - dt)
      if (!a.joy) a.isThankful = false
      if (a.hello && (a.hello.left -= dt) <= 0) a.hello = null
      if (a.hello) this.wave(a, dt)
      else if (a.trip) this.stepTrip(a, dt)
      else this.pose(a, t, dt)
    }
    this.stepRigs(dt)
    this.tellSays()
  }

  dispose() {
    if (this.saidKey) this.onSay([])
    for (const a of [...this.actors.values()]) this.remove(a)
  }

  /** 다 같이 만세를 부른다 (축하 파티) */
  cheer(seconds: number) {
    this.cheerLeft = this.motion.isCalm ? 0 : seconds
  }

  // ── 확인 과정 ──

  /** 실제로 확인이 시작되면 담당이 걸어오고, 끝나면 결과를 알려 주고 돌아간다. isFirst면 이미 써 보는 중인 모습으로 둔다 */
  setChecks(list: readonly Check3d[], isFirst = false) {
    this.checks = list
    for (const c of list) {
      const now = this.checkers.get(c.id)
      if (now) now.stage = c.stage
      else if (c.stage === 'checking') this.callChecker(c.id, isFirst)
    }
    for (const c of [...this.checkers.values()]) if (!list.some((x) => x.id === c.makerId)) this.sendBack(c)
  }

  private callChecker(makerId: string, isFirst: boolean) {
    const maker = this.actors.get(makerId)
    const spot = maker && !maker.isLeaving && this.checkSpot(maker)
    if (!spot) return
    const id = checkerOf(makerId)
    const old = this.actors.get(id)
    if (old) this.remove(old)
    const a = this.spawn({ id, look: CHECKER_LOOK, color: '#ffffff', act: 'work', mark: null, roomId: maker.p.roomId, homeId: maker.p.homeId, seat: -1, tastes: [] }, id, spot)
    const c: Checker = { a, makerId, stage: 'checking', phase: 'come', t: 0 }
    this.checkers.set(makerId, c)
    if (isFirst || this.motion.isCalm) return this.read(c)
    a.g.userData.live = 1
    this.placeNear(a, this.nearStart(spot.exit))
    if (!this.go(a, spot.exit, { haste: HASTE, end: () => this.takeWork(c) })) this.read(c)
  }

  /** 입구에서 오는 길 위의 한 점 — 넓은 층에서 확인이 끝나기 전에 닿게 COME_FAR 앞에서 나타난다 */
  private nearStart(to: Point): Point {
    const path = [this.gate, ...(this.nav.route(this.gate, to) ?? [])]
    let left = COME_FAR
    for (let i = path.length - 1; i > 0; i--) {
      const [p, q] = [path[i], path[i - 1]]
      const d = Math.hypot(q[0] - p[0], q[1] - p[1])
      if (d >= left) return [p[0] + ((q[0] - p[0]) * left) / d, p[1] + ((q[1] - p[1]) * left) / d]
      left -= d
    }
    return this.gate
  }

  /** 만든 직원 가까이에서 서서 볼 빈자리: 다른 사람과 가장 멀리 떨어진 곳 */
  private checkSpot(maker: Actor): Seat | null {
    const from = maker.spot.exit
    const busy = [...this.actors.values()].filter((a) => a !== maker).map((a): Point => a.spot.exit)
    let best: { p: Point; room: number } | null = null
    for (const far of [1.6, 2.1, 2.6])
      for (let i = 0; i < 12; i++) {
        const p: Point = [from[0] + Math.sin((i * Math.PI) / 6) * far, from[1] + Math.cos((i * Math.PI) / 6) * far]
        if (this.nav.isStopped(p)) continue
        // 벽 너머 자리는 돌아서 가야 하므로 길이로 거른다
        const path = this.nav.route(from, p)
        if (!path || path.length > 2) continue
        const room = Math.min(2, ...busy.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1])))
        if (!best || room > best.room + 0.05) best = { p, room }
      }
    if (!best) return null
    const [x, z] = best.p
    return { kind: 'stand', x, z, ry: Math.atan2(from[0] - x, from[1] - z), exit: best.p }
  }

  /** 만든 직원이 결과물을 들고 확인 담당에게 간다 */
  private takeWork(c: Checker) {
    this.settle(c.a)
    const maker = this.actors.get(c.makerId)
    const [x, z] = c.a.spot.exit
    if (!maker || maker.isLeaving || maker.p.act !== 'work') return this.read(c)
    c.phase = 'take'
    this.standUp(maker)
    this.K.hand(maker.g, 'paper')
    const { x: mx, z: mz } = maker.g.position
    const far = Math.hypot(mx - x, mz - z) || 1
    const at: Point = [x + ((mx - x) / far) * GIVE_GAP, z + ((mz - z) / far) * GIVE_GAP]
    const end = () => {
      this.K.hand(maker.g, null)
      this.read(c)
      this.walkToSpot(maker)
    }
    if (!this.go(maker, at, { stay: GIVE_SECONDS, act: 'give', ry: Math.atan2(x - at[0], z - at[1]), end })) end()
  }

  private read(c: Checker) {
    if (!c.a.trip) this.settle(c.a)
    this.K.hand(c.a.g, 'paper')
    c.phase = 'read'
    c.t = 0
  }

  /** 만든 직원 자리로 가서 결과를 알려 준다 */
  private tell(c: Checker) {
    const maker = this.actors.get(c.makerId)
    c.phase = 'tell'
    c.t = 0
    if (!maker) return
    if (c.stage === 'passed' && !this.motion.isCalm) maker.joy = JOY_SECONDS
    if (this.motion.isCalm) return
    const at = maker.spot.exit
    this.go(c.a, at, { stay: TELL_SECONDS, act: 'give', ry: Math.atan2(maker.spot.x - at[0], maker.spot.z - at[1]), end: () => this.told(c) })
  }
  /** 알려 준 사이 고친 것을 다시 봐 달라고 했으면 한 번 더, 아니면 돌아간다 */
  private told(c: Checker) {
    if (c.stage !== 'checking') return this.sendBack(c)
    c.phase = 'come'
    this.K.hand(c.a.g, null)
    if (!this.go(c.a, c.a.spot.exit, { end: () => this.takeWork(c) })) this.read(c)
  }
  private sendBack(c: Checker) {
    this.checkers.delete(c.makerId)
    if (!c.a.isLeaving) this.leave(c.a)
  }

  private stepChecks(dt: number) {
    // 직원이 나중에 이 층에 나타났으면 그때 부른다
    for (const x of this.checks) if (x.stage === 'checking' && !this.checkers.has(x.id)) this.callChecker(x.id, false)
    for (const c of [...this.checkers.values()]) {
      const maker = this.actors.get(c.makerId)
      if (!maker || maker.isLeaving) {
        this.sendBack(c)
        continue
      }
      c.t += dt
      // 건네러 오던 직원이 결재·회의로 불려 가면 그대로 살펴본다
      if (c.phase === 'take' && maker.trip?.act !== 'give') this.read(c)
      else if (c.phase === 'read' && c.stage !== 'checking' && c.t > READ_MIN_SECONDS) this.tell(c)
      else if (c.phase === 'tell' && !c.a.trip && c.t > TELL_SECONDS) this.told(c)
    }
  }

  /** 앞 단계를 끝낸 직원이 결과물을 들고 다음 담당에게 간다 */
  handOver(fromId: string, toId: string) {
    const a = this.actors.get(fromId)
    const b = this.actors.get(toId)
    if (!a || !b || a === b || a.isLeaving || b.isLeaving || this.motion.isCalm || a.p.act === 'meet' || a.p.act === 'wait' || a.trip?.act === 'give') return
    const at = b.spot.exit
    this.standUp(a)
    this.K.hand(a.g, 'paper')
    if (!this.go(a, at, { stay: GIVE_SECONDS * 2, act: 'give', ry: Math.atan2(b.spot.x - at[0], b.spot.z - at[1]), end: () => this.walkToSpot(a) })) this.settle(a)
  }

  // ── 몸짓과 의자 ──

  private start(a: Actor, k: Act, d: number, t = 0) {
    a.doing = { k, t, d, n: 0, q: 0, side: oneOf([-1, 1]) }
    this.K.hand(a.g, heldFor(k))
  }
  /** 하던 몸짓을 그만두고 그때 쥔 것을 내려놓는다 */
  private quit(a: Actor) {
    const isMine = a.doing && heldFor(a.doing.k) === a.g.userData.held
    a.doing = null
    if (isMine || isOwnProp(a.g.userData.held)) this.K.hand(a.g, null)
  }
  /** 의자와 책상 윗부분을 목표로 옮기고, 앉은 직원도 의자와 함께 움직인다 */
  private stepRigs(dt: number) {
    const k = Math.min(1, dt * 8)
    for (const r of this.place.rigs) {
      // 한 바퀴 돌고 나면 되감지 않고 이어 간다
      if (!r.aim.turn && Math.abs(r.turn) > Math.PI) r.turn -= Math.sign(r.turn) * Math.PI * 2
      const calm = this.motion.isCalm ? 0 : 1
      r.turn += (r.aim.turn * calm - r.turn) * k
      r.tip += (r.aim.tip * calm - r.tip) * k
      if (r.top) {
        const step = this.motion.isCalm ? 1 : dt / LIFT_SECONDS
        r.up = r.isUp ? Math.min(1, r.up + step) : Math.max(0, r.up - step)
        r.back += ((r.isUp || r.up > SIT_BELOW ? 1 : 0) - r.back) * k
      }
      poseRig(r)
    }
    for (const a of this.actors.values()) {
      const r = a.spot.rig
      if (!r || !a.isSeated || a.trip) continue
      const d = swingOf(r)
      a.g.position.x = a.spot.x + Math.sin(a.spot.ry) * d
      a.g.position.z = a.spot.z + Math.cos(a.spot.ry) * d
      a.g.rotation.x = r.tip
      a.g.rotation.y = a.spot.ry + r.turn
    }
  }
  /** 모션 데스크: 이따금 높이를 바꾸고, 높이에 맞춰 앉거나 일어선다 */
  private stepLift(a: Actor, r: Rig, dt: number) {
    if (a.p.act === 'off') r.isUp = false
    else if (a.p.act === 'work' && !this.motion.isCalm && !this.chatOf(a) && (r.wait -= dt) < 0) {
      r.wait = between(...NEXT_LIFT)
      r.isUp = !r.isUp
      this.start(a, 'press', LIFT_SECONDS + 0.5)
    }
    const isLow = !r.isUp && r.up < SIT_BELOW
    if (isLow === a.isSeated || a.g.userData.slide) return
    a.isSeated = isLow
    a.spot.sitY = isLow ? SEAT_Y : undefined
    if (isLow) this.K.sit(a.g)
    else a.g.userData.sitting = false
    a.g.rotation.x = 0
    this.K.shift(a.g, a.spot.x, isLow ? SEAT_Y : 0, a.spot.z, a.spot.ry)
  }

  // ── 이야기 ──

  private isAsleep = (a: Actor, t: number) => !this.motion.isCalm && this.cheerLeft <= 0 && a.p.act === 'rest' && a.spot.kind === 'bean' && a.isSeated && !a.trip && (!a.g.userData.held || isOwnProp(a.g.userData.held)) && !this.chatOf(a) && !a.joy && (t + hashOf(a.p.id, 7) * DOZE_CYCLE) % DOZE_CYCLE < DOZE
  private chatOf = (a: Actor) => this.chats.find((c) => c.a === a.p.id || c.b === a.p.id)
  /** 가까이서 함께 쉬는 둘이 이따금 이야기를 나눈다 */
  private talk(dt: number) {
    for (const c of this.chats) c.t += dt
    const isOn = (id: string, act: Act3d) => {
      const a = this.actors.get(id)
      return !!a && !a.isLeaving && a.p.act === act && (!a.trip || a.trip.act === 'chat')
    }
    this.chats = this.chats.filter((c) => {
      if (c.t < lineSeconds(c) * linesOf(c) && isOn(c.a, c.act) && isOn(c.b, c.act)) return true
      // 이야기가 끊기면 찾아간 사람도 바로 제자리로
      const trip = c.script && this.actors.get(c.a)?.trip
      if (trip?.script) trip.stay = Math.min(trip.stay, 0.2)
      return false
    })
    this.stepScripts(dt)
    this.deskTalk(dt)
    if (this.motion.isCalm || (this.nextChat -= dt) > 0) return
    this.nextChat = between(2.4, 5) * this.tempo.chat
    if (this.chats.length >= this.maxChats()) return
    const free = [...this.actors.values()].filter((a) => a.p.act === 'rest' && !a.trip && !a.isLeaving && !a.isDozing && !this.chatOf(a) && !['queue', 'pong', 'run', 'arcade', 'desk'].includes(a.spot.kind))
    const pairs = free.flatMap((a, i) => free.slice(i + 1).flatMap((b) => (a.p.roomId === b.p.roomId && !this.hasScript(a, b, 'rest') && Math.hypot(a.g.position.x - b.g.position.x, a.g.position.z - b.g.position.z) < NEAR ? [[a, b] as const] : [])))
    const close = pairs.filter(([a, b]) => this.isFriend(a, b))
    if (pairs.length) this.startChat(...oneOf(close.length && Math.random() < FRIEND_FIRST ? close : pairs), 'rest')
  }
  setScripts(list: readonly Script3d[]) {
    this.scripts = list
  }
  /** 곧 AI가 쓴 이야기를 나눌 둘은 정해 둔 말을 먼저 하지 않는다 (그 말이 늘 자리를 차지해 이야기를 못 한다) */
  private hasScript = (a: Actor, b: Actor, act: Chat['act']) => this.scripts.some((s) => s.act === act && !this.toldScripts.has(s.id) && ((s.a === a.p.id && s.b === b.p.id) || (s.a === b.p.id && s.b === a.p.id)))
  /** AI가 쓴 이야기가 있는 둘은 떨어져 있어도 한 사람이 다가가 이야기한다 */
  private stepScripts(dt: number) {
    if (this.motion.isCalm || (this.nextScript -= dt) > 0) return
    if (this.chats.some((c) => c.script)) {
      this.nextScript = between(...NEXT_SCRIPT)
      return
    }
    // 둘이 함께 비는 틈은 짧다 — 자주 살핀다
    this.nextScript = 0.4
    const all = [...this.actors.values()]
    if (all.some((a) => a.trip?.script)) return
    for (const s of this.scripts) {
      if (this.toldScripts.has(s.id)) continue
      const [a, b] = [this.actors.get(s.a), this.actors.get(s.b)]
      if (!a || !b || !this.canChat(a, s.act) || !this.canChat(b, s.act)) continue
      if (a.p.roomId === b.p.roomId && Math.hypot(a.g.position.x - b.g.position.x, a.g.position.z - b.g.position.z) < NEAR) return this.startScript(a, b, s)
      if (this.isBusyOutside(all)) return
      this.standUp(a)
      const at = b.spot.exit
      if (this.go(a, at, { stay: SCRIPT_SECONDS * s.lines.length + 0.5, act: 'chat', script: s, ry: Math.atan2(b.spot.x - at[0], b.spot.z - at[1]), end: () => this.walkToSpot(a) })) return
      this.settle(a)
      this.nextScript = NEXT_SCRIPT[1]
      return
    }
  }
  private canChat = (a: Actor, act: Chat['act']) =>
    act === 'work' ? this.atDesks().includes(a) : a.p.act === 'rest' && !a.trip && !a.isLeaving && !a.isDozing && !a.hello && !a.joy && !this.chatOf(a) && !['queue', 'pong', 'run', 'arcade'].includes(a.spot.kind)
  private startScript(a: Actor, b: Actor, script: Script3d) {
    this.quit(a)
    this.quit(b)
    this.toldScripts.add(script.id)
    this.chats.push({ a: script.a, b: script.b, act: script.act, kind: script.act, n: 0, t: 0, script })
    this.onTold(script.id)
  }
  /** 사람이 많으면 더 여러 쌍이 이야기한다 */
  private maxChats = () => Math.min(8, Math.max(this.tempo.chats, Math.round((this.tempo.chats * this.actors.size) / 12)))
  /** 가까운 자리에서 함께 일하는 둘이 앉은 채로 한마디씩 나눈다 */
  private deskTalk(dt: number) {
    if (this.motion.isCalm || (this.nextDeskChat -= dt) > 0) return
    this.nextDeskChat = between(...NEXT_DESK_CHAT) * this.tempo.chat
    if (this.chats.length >= this.maxChats()) return
    const free = this.atDesks()
    const pairs = free.flatMap((a, i) => free.slice(i + 1).flatMap((b) => (a.p.homeId === b.p.homeId && !this.hasScript(a, b, 'work') && Math.hypot(a.spot.x - b.spot.x, a.spot.z - b.spot.z) < DESK_NEAR ? [[a, b] as const] : [])))
    if (pairs.length) this.startChat(...oneOf(pairs), 'work')
  }
  /** 제 책상에서 일하고 있고 지금 불러도 되는 직원 */
  private atDesks = () => [...this.actors.values()].filter((a) => a.p.act === 'work' && a.spot.kind === 'desk' && !a.trip && !a.isLeaving && !a.hello && !a.joy && a.doing?.k !== 'press' && !this.chatOf(a) && !this.checkers.has(a.p.id))
  private startChat(a: Actor, b: Actor, act: Chat['act']) {
    const kind = this.isFriend(a, b) && Math.random() < 0.6 ? 'pal' : act === 'rest' && Math.random() < 0.35 ? 'long' : act
    this.quit(a)
    this.quit(b)
    this.chats.push({ a: a.p.id, b: b.p.id, act, kind, n: this.fresh(kind, TALKS[kind].count), t: 0 })
  }
  /** 이 직원이 지금 제 책상에서 일하고 있으면 가진 장비들 */
  private gearsOf = (a: Actor): string[] => (a.p.act === 'work' && a.spot.kind === 'desk' && !a.trip && !a.isLeaving ? [a.spot.gear?.desk, a.isSeated ? a.spot.gear?.chair : undefined].filter((id): id is string => !!id && id in GEAR_ACTS) : [])
  /** 산 책상·의자에 앉은 직원이 이따금 혼잣말하며 몸짓한다 */
  private praise(dt: number) {
    if (this.solo) {
      const a = this.actors.get(this.solo.id)
      if ((this.solo.left -= dt) <= 0 || !a || !this.gearsOf(a).includes(this.solo.itemId) || this.chatOf(a)) this.solo = null
    }
    if (this.motion.isCalm || this.solo || (this.nextSolo -= dt) > 0) return
    this.nextSolo = between(...NEXT_SOLO)
    const free = [...this.actors.values()].filter((a) => this.gearsOf(a).length && !this.chatOf(a))
    if (!free.length) return
    const a = oneOf(free)
    const gear = oneOf(this.gearsOf(a))
    this.say(a, gear, this.fresh(gear, GEAR_LINES), SOLO_SECONDS)
  }
  private say(a: Actor, itemId: string, n: number, left: number) {
    this.solo = { id: a.p.id, itemId, n, left }
    this.start(a, oneOf(GEAR_ACTS[itemId]), left)
  }

  /** 지금 떠 있는 혼잣말이 너무 많지 않은지 */
  private hasRoom = () => this.murmurs.length < Math.min(7, Math.max(2, Math.ceil(this.actors.size / 5)))
  /** 온 사무실이 최근에 한 말은 피한다 — 두 자리에서 같은 이야기가 잇달아 나오면 녹음처럼 들린다 */
  private fresh(kind: string, count: number): number {
    const recent = this.lately.get(kind) ?? []
    this.lately.set(kind, recent)
    return freshLine(count, recent)
  }
  private mumble(a: Actor, kind: Murmur) {
    this.murmurs = this.murmurs.filter((m) => m.id !== a.p.id)
    this.murmurs.push({ id: a.p.id, say: `me.${kind}.${this.fresh(`me.${kind}`, MURMURS[kind])}`, left: SOLO_SECONDS })
  }
  /** 일하거나 쉬거나 걷는 직원이 하던 일에 어울리는 혼잣말을 한다 */
  private murmur(dt: number) {
    for (const m of this.murmurs) m.left -= dt
    this.murmurs = this.murmurs.filter((m) => {
      const a = this.actors.get(m.id)
      return m.left > 0 && a && !a.isLeaving && !a.isDozing && !this.chatOf(a) && (a.p.act === 'work' || a.p.act === 'rest')
    })
    if (this.motion.isCalm || (this.nextMurmur -= dt) > 0) return
    this.nextMurmur = between(...NEXT_MURMUR) * this.tempo.chat * (this.actors.size < 5 ? 2 : 1)
    if (!this.hasRoom()) return
    const hasWalkers = Math.random() < WALK_MURMUR
    const free = [...this.actors.values()].filter((a) => (hasWalkers || !a.trip) && !a.isLeaving && !a.isDozing && !a.hello && !a.joy && !checkedBy(a.p.id) && !this.checkers.has(a.p.id) && !this.chatOf(a) && this.solo?.id !== a.p.id && this.mood?.id !== a.p.id && !this.murmurs.some((m) => m.id === a.p.id) && this.murmurOf(a))
    if (!free.length) return
    const a = oneOf(free)
    const time = !a.trip && Math.random() < TIME_MURMUR ? murmurAt(new Date().getHours()) : null
    const like = !time && !a.trip && Math.random() < TASTE_MURMUR ? this.tasteMurmur(a) : null
    this.mumble(a, time ?? like ?? this.murmurOf(a)!)
  }
  /** 지금 이야기할 만한 취향 하나 */
  private tasteMurmur(a: Actor): Murmur | null {
    const list = tasteAt(a.p.tastes, new Date().getHours())
    return list.length ? `like_${oneOf(list)}` : null
  }
  private murmurOf(a: Actor): Murmur | null {
    if (a.p.act !== 'work' && a.p.act !== 'rest') return null
    if (a.trip) return a.trip.act === 'give' || a.trip.act === 'chat' || a.trip.i >= a.trip.path.length ? null : 'walk'
    if (a.p.act === 'work') return a.spot.kind === 'desk' ? 'work' : null
    switch (a.spot.kind) {
      case 'pong':
      case 'arcade':
        return 'play'
      case 'run':
        return 'run'
      case 'queue':
        return 'queue'
      default:
        return a.g.userData.held === 'book' ? 'read' : 'rest'
    }
  }
  /** 한 방에서 몇 명이 차례로 기지개를 켠다 */
  private teamUp(dt: number) {
    if (this.motion.isCalm || (this.nextTeam -= dt) > 0) return
    this.nextTeam = between(...NEXT_TEAM) * this.tempo.outing
    const free = this.atDesks()
    const groups = [...new Set(free.map((a) => a.p.homeId))].map((id) => free.filter((a) => a.p.homeId === id)).filter((g) => g.length >= 3)
    if (!groups.length) return
    const team = oneOf(groups).slice(0, TEAM_SIZE)
    team.forEach((a, i) => this.start(a, 'stretch', 2.6, i * -0.28))
    this.mumble(team[0], 'team')
  }
  /** 방금 새 책상·의자를 받은 직원이 바로 기뻐한다 */
  enjoy(id: string, itemId: string) {
    const a = this.actors.get(id)
    if (a && !this.motion.isCalm && this.gearsOf(a).includes(itemId)) this.say(a, itemId, 0, SOLO_FRESH_SECONDS)
  }
  /** 소원이 이뤄진 직원이 만세를 부른다 */
  rejoice(id: string) {
    const a = this.actors.get(id)
    if (!a || this.motion.isCalm) return
    a.joy = JOY_SECONDS
    a.isThankful = true
  }
  /** 새로 놓은 가구를 좋아하는 직원이 가장 먼저 가서 써 보고 고맙다고 한다. 갈 사람이 없으면 그대로 둔다 */
  welcome({ key, model, cat, r }: { key: string; model: string; cat: string; r: Rect }) {
    if (this.motion.isCalm) return
    const fans = [...this.actors.values()].filter((a) => likesItem(a.p.tastes, model, cat) && (a.p.act === 'rest' || a.p.act === 'work') && !a.trip && !a.isLeaving && !this.chatOf(a) && !this.checkers.has(a.p.id))
    const toy = this.place.toys.find((q) => q.key === key)
    const [x, z] = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]
    const sides: Point[] = [[x, r[3] + 0.45], [r[2] + 0.45, z], [r[0] - 0.45, z], [x, r[1] - 0.45]]
    // 쉬는 직원부터
    for (const a of fans.sort((p, q) => Number(q.p.act === 'rest') - Number(p.p.act === 'rest'))) {
      const at = sides.find((q) => !this.nav.isStopped(q) && this.nav.route([a.g.position.x, a.g.position.z], q))
      if (!toy && !at) continue
      a.isDozing = false
      let isGone = !!toy && a.p.act === 'rest' && this.sendToToy(a, toy, toy.spots.findIndex((_, i) => !this.isToyTaken(toy, i)), WELCOME_SECONDS)
      if (!isGone && at) {
        this.standUp(a)
        isGone = this.go(a, at, { stay: 2.5, act: 'view', ry: Math.atan2(x - at[0], z - at[1]), end: () => this.walkToSpot(a) })
        if (!isGone) this.settle(a)
      }
      if (!isGone || !a.trip) continue
      a.trip.isThanks = true
      return
    }
  }
  /** 걷다가 친한 동료 옆을 지나면 서로 손을 흔든다 */
  private greet(a: Actor) {
    const mates = this.friends.get(a.p.id)
    if (!mates || a.isLeaving) return
    for (const id of mates.keys()) {
      const b = this.actors.get(id)
      if (!b || b.isLeaving || b.hello || b.isDozing || this.chatOf(b) || (b.p.act !== 'rest' && b.p.act !== 'work')) continue
      if (Math.hypot(b.g.position.x - a.g.position.x, b.g.position.z - a.g.position.z) > HELLO_NEAR) continue
      const key = [a.p.id, id].sort().join()
      if (this.clock < (this.greeted.get(key) ?? 0)) continue
      // 벽 너머에 있으면 인사하지 않는다 — 걸어가는 길이 훨씬 멀다
      const isBehindWall = this.walkLength(a, b) > HELLO_NEAR * 2
      this.greeted.set(key, this.clock + (isBehindWall ? HELLO_RETRY : HELLO_AGAIN))
      if (isBehindWall) continue
      a.body.speed = 0
      a.hello = { to: b, left: HELLO_SECONDS, n: Math.floor(Math.random() * HI_LINES) }
      b.hello = { to: a, left: HELLO_SECONDS, n: null }
      return
    }
  }
  private walkLength(a: Actor, b: Actor): number {
    let [x, z] = [a.g.position.x, a.g.position.z]
    const path = this.nav.route([x, z], b.isSeated ? b.spot.exit : [b.g.position.x, b.g.position.z])
    if (!path) return Infinity
    let n = 0
    for (const [px, pz] of path) {
      n += Math.hypot(px - x, pz - z)
      ;[x, z] = [px, pz]
    }
    return n
  }
  private wave(a: Actor, dt: number) {
    const { to, left } = a.hello!
    const dir = Math.atan2(to.g.position.x - a.g.position.x, to.g.position.z - a.g.position.z)
    // 앉은 직원은 고개만 돌린다
    if (!a.isSeated) turnTo(a.g, dir, Math.min(1, dt * 9))
    const turn = this.lookAt(a, to.g)
    this.K.drive(a.g, dt, { ...this.K.motionAt('wave', HELLO_SECONDS - left), hy: turn, ty: a.isSeated ? turn * 0.25 : 0 }, 14)
  }
  /** 번갈아 한마디씩: a → b → … */
  private speakerOf = (c: Chat) => c.script?.lines[this.turnOf(c)].by ?? (this.turnOf(c) % 2 ? 'b' : 'a')
  private readonly lately = new Map<string, number[]>()
  private turnOf = (c: Chat) => Math.min(linesOf(c) - 1, Math.floor(c.t / lineSeconds(c)))
  /** 화면에는 바뀔 때만 알린다 */
  private tellSays() {
    const list: Say3d[] = this.chats.flatMap((c): Say3d[] => {
      const who = this.speakerOf(c)
      if (c.script) return [{ id: c[who], say: 'ai', talk: { id: c.script.id, text: c.script.lines[this.turnOf(c)].text } }]
      return [{ id: c[who], say: `${c.kind}.${c.n}.${TURNS[this.turnOf(c)]}` }]
    })
    if (this.mood && !list.some((q) => q.id === this.mood?.id) && this.actors.get(this.mood.id)?.trip === null && !this.actors.get(this.mood.id)?.joy) list.push({ id: this.mood.id, say: this.mood.say })
    if (this.solo) list.push({ id: this.solo.id, say: `gear.${this.solo.itemId}.${this.solo.n}` })
    for (const a of this.actors.values()) {
      if (a.joy > 0 && a.isThankful) list.push({ id: a.p.id, say: 'thanks' })
      else if (a.joy > 0) {
        if (this.shouter?.id === a.p.id) list.push({ id: a.p.id, say: `mood.cheer.${this.shouter.n}` })
      }
      else if (a.hello && a.hello.n !== null) list.push({ id: a.p.id, say: `hi.${a.hello.n}` })
    }
    for (const m of this.murmurs) if (!list.some((q) => q.id === m.id)) list.push({ id: m.id, say: m.say })
    for (const a of this.actors.values()) if (a.isDozing) list.push({ id: a.p.id, say: 'zzz' })
    for (const c of this.checkers.values()) {
      list.push({ id: c.a.p.id, say: c.phase === 'read' ? 'check.checking' : c.phase === 'tell' ? `check.${c.stage}` : 'check.come' })
    }
    for (const a of this.actors.values()) if (a.trip?.act === 'give' && a.trip.t > 0 && !checkedBy(a.p.id) && !this.checkers.has(a.p.id)) list.push({ id: a.p.id, say: 'hand.give' })
    const talker = this.talkerId ? this.actors.get(this.talkerId) : undefined
    if (talker && !talker.trip && talker.p.act === 'meet' && !this.motion.isCalm) list.push({ id: talker.p.id, say: 'dots' })
    const key = list.map((q) => `${q.id}=${q.say}${q.talk?.text ?? ''}`).join()
    if (key === this.saidKey) return
    this.saidKey = key
    this.onSay(list)
  }
  /** 이야기하는 동안의 자세: 말하는 쪽은 손짓하고, 듣는 쪽은 바라보며 끄덕인다 */
  private chatPose(a: Actor, c: Chat, dt: number): Pose {
    const other = this.actors.get(c.a === a.p.id ? c.b : c.a)
    const turn = other ? this.lookAt(a, other.g) : 0
    const held = a.g.userData.held
    const base: Pose = held === 'mug' || held === 'can' ? MUG : held === 'book' ? (this.K.motionAt('book', 0.75) ?? {}) : {}
    if (c[this.speakerOf(c)] !== a.p.id) {
      // 마지막 말에는 웃기도 하고, 아니면 끄덕이거나 갸웃한다
      const isLast = this.turnOf(c) === linesOf(c) - 1
      if (isLast && c.n % 2 === 0) return { ...base, ...restAct({ k: 'giggle', t: c.t % LINE_SECONDS, d: LINE_SECONDS, n: 0, q: 0, side: 1 }, { K: this.K, isSeated: false }), hy: turn }
      return { ...base, hy: turn, ty: turn * 0.2, hx: c.t % 1.9 < 0.32 ? 0.2 : 0, hz: (this.turnOf(c) + c.n) % 3 === 1 ? 0.14 : 0 }
    }
    if ((a.hands.t -= dt) < 0) a.hands = { t: between(0.5, 1.1), pose: oneOf(GESTURES), hy: between(-0.1, 0.1) }
    return { ...base, ...(held ? {} : a.hands.pose), hy: turn + a.hands.hy, ty: turn * 0.2, hx: -0.04 }
  }
  /** 쉬는 직원이 자판기나 커피 기계에서 마실 것을 뽑아 제자리로 돌아온다. mate = 따라나선 친한 동료, beside = 먼저 간 사람이 쓰는 기계 */
  private fetchDrink(mate?: Actor, beside?: Stop3d) {
    if (this.motion.isCalm) return
    const all = [...this.actors.values()]
    if (this.isBusyOutside(all)) return
    const stops = this.place.stops.filter((q) => q.act === 'vending' || q.act === 'coffee')
    const free = all.filter((a) => a.p.act === 'rest' && !a.trip && !a.isLeaving && !this.chatOf(a) && a.isSeated && (a.spot.kind === 'sofa' || a.spot.kind === 'bean') && (!a.g.userData.held || a.g.userData.held === 'book' || isOwnProp(a.g.userData.held)))
    if (!stops.length || !free.length) return
    const a = mate ?? oneOf(free)
    if (!free.includes(a)) return
    const near = [...stops].sort((p, q) => Math.hypot(p.at[0] - a.g.position.x, p.at[1] - a.g.position.z) - Math.hypot(q.at[0] - a.g.position.x, q.at[1] - a.g.position.z))
    const isTaken = (q: Stop3d) => this.isTaken(q, a, all)
    // 빈 기계가 없으면 먼저 간 동료 옆에 나란히 선다
    const sides = beside ? [1, -1].map((s): Stop3d => ({ ...beside, at: [beside.at[0] + Math.cos(beside.ry) * BESIDE * s, beside.at[1] - Math.sin(beside.ry) * BESIDE * s] })) : []
    const stop = [...near.slice(0, 2), ...sides].find((q) => !isTaken(q) && this.nav.route([a.g.position.x, a.g.position.z], q.at))
    if (!stop) return
    this.standUp(a)
    const drink = stop.act === 'vending' ? 'can' : 'mug'
    if (!this.go(a, stop.at, { stay: 2.6, act: stop.act, ry: stop.ry, end: () => this.walkToSpot(a, drink) })) this.settle(a)
    // 친한 동료도 함께 일어난다
    const pal = mate ? undefined : free.find((b) => b !== a && this.isFriend(a, b))
    if (pal) this.fetchDrink(pal, stop)
  }
  private isTaken = (q: Stop3d, a: Actor, all: readonly Actor[]) => all.some((o) => {
    if (o === a) return false
    const end = o.trip?.path.at(-1) ?? [o.g.position.x, o.g.position.z]
    return Math.hypot(end[0] - q.at[0], end[1] - q.at[1]) < 0.6
  })
  /** 자리를 뜬 직원이 이미 넷 중 하나쯤 되는지 */
  private isBusyOutside = (all: readonly Actor[]) => all.filter((a) => a.trip && !a.trip.play).length >= Math.min(8, Math.max(MAX_OUTINGS, Math.round(all.length / 4)))
  /** 멀지 않고 비어 있는 들를 곳 */
  private stopFor(a: Actor, all: readonly Actor[]): Stop3d | null {
    const list = this.place.stops.filter((q) => Math.hypot(q.at[0] - a.g.position.x, q.at[1] - a.g.position.z) < STROLL_FAR && !this.nav.isStopped(q.at) && !this.isTaken(q, a, all))
    if (!list.length) return null
    // 화분이 많아도 물만 주지 않게 할 일부터 고른다
    const acts = [...new Set(list.map((q) => q.act))]
    const liked = acts.filter((k) => a.p.tastes.some((q) => LIKES[q].stops?.includes(k)))
    const act = oneOf(liked.length && Math.random() < TASTE_FIRST ? liked : acts)
    return oneOf(list.filter((q) => q.act === act))
  }
  /** 쉬는 직원이 둘러보러 갔다가 제자리로 돌아온다 */
  private stroll() {
    const all = [...this.actors.values()]
    if (this.motion.isCalm || this.isBusyOutside(all)) return
    const free = all.filter((a) => a.p.act === 'rest' && !a.trip && !a.isLeaving && !a.isDozing && !a.hello && !a.joy && !this.chatOf(a) && ['sofa', 'bean', 'stand', 'cafe', 'desk'].includes(a.spot.kind))
    const a = free.length ? oneOf(free) : null
    const stop = a && this.stopFor(a, all)
    if (a && stop) this.visitStop(a, stop)
  }
  private playersOf = (toy: PlacedToy) => [...this.actors.values()].filter((a) => a.trip?.play?.on === toy)
  /** 쉬는 직원이 놀이 기구를 쓰러 간다. 여럿이 쓰는 기구는 동료를 데려간다 */
  private playToy() {
    if (this.motion.isCalm || !this.place.toys.length) return
    const all = [...this.actors.values()]
    const resting = all.filter((a) => a.p.act === 'rest' && !a.isLeaving)
    if (all.filter((a) => a.trip?.play).length >= Math.max(2, Math.ceil(resting.length / 2))) return
    const free = resting.filter((a) => !a.trip && !a.isDozing && !a.hello && !a.joy && !this.chatOf(a) && ['sofa', 'bean', 'stand', 'cafe', 'desk'].includes(a.spot.kind))
    if (!free.length) return
    const idle = this.place.toys.filter((q) => !this.playersOf(q).length)
    const others = idle.filter((q) => q.key !== this.lastToy)
    if (!idle.length) return
    // 좋아하는 기구가 비어 있으면 그 직원이 먼저 나선다
    const fans = (others.length ? others : idle).flatMap((q) => free.filter((a) => likesToy(a.p.tastes, q.model)).map((a) => [a, q] as const))
    const fan = fans.length && Math.random() < TASTE_FIRST ? oneOf(fans) : null
    const toy = fan?.[1] ?? oneOf(others.length ? others : idle)
    const seconds = between(...toy.toy.seconds)
    const open = toy.spots.flatMap((q, i) => (this.nav.isStopped(q.at) ? [] : [i]))
    // 먼저 고른 한 사람과 친한 동료부터 데려간다
    const lead = fan?.[0] ?? oneOf(free)
    const team = [...free.filter((a) => a !== lead && !this.isFriend(lead, a)), ...free.filter((a) => a !== lead && this.isFriend(lead, a)), lead]
    let sent = 0
    for (const i of open) {
      if (sent && Math.random() > JOIN) break
      const a = team.pop()
      if (!a) break
      if (this.sendToToy(a, toy, i, seconds)) sent++
    }
    if (sent) this.lastToy = toy.key
  }
  private isToyTaken = (toy: PlacedToy, i: number) => this.playersOf(toy).some((a) => a.trip?.play?.i === i)
  /** 그 자리를 누가 쓰거나 쓰러 가는 중이면 보내지 않는다 — 겹쳐 앉지 않게 */
  private sendToToy(a: Actor, on: PlacedToy, i: number, stay: number): boolean {
    const spot = on.spots[i]
    if (!spot || this.isToyTaken(on, i) || !this.nav.route([a.g.position.x, a.g.position.z], spot.at)) return false
    this.standUp(a)
    const isOk = this.go(a, spot.at, { stay, play: { on, i, isOn: false }, end: () => this.walkToSpot(a) })
    if (!isOk) this.settle(a)
    return isOk
  }
  /** 기구 위에서 노는 한 장. 처음이면 올라타고, 시간이 다 되면 내려온다 */
  private stepPlay(a: Actor, t: Trip, play: NonNullable<Trip['play']>, dt: number) {
    const { on, i } = play
    const { x, z, ry, y, isSeat } = on.spots[i]
    if (!play.isOn) {
      play.isOn = true
      this.onPlay(on.model)
      this.K.shift(a.g, x, y, z, ry)
      if (isSeat) this.K.sit(a.g)
      if (this.hasRoom() && Math.random() < TOY_MURMUR) {
        this.murmurs = this.murmurs.filter((m) => m.id !== a.p.id)
        this.murmurs.push({ id: a.p.id, say: `toy.${on.model}.${this.fresh(`toy.${on.model}`, TOY_LINES)}`, left: SOLO_SECONDS })
      }
    }
    t.t += dt
    const n = this.playersOf(on).filter((b) => b.trip?.play?.isOn).length
    const { pose, hop = 0, rate = 12, held = null } = on.toy.play(t.t, { K: this.K, i, n, beat: this.clock })
    this.K.hand(a.g, held)
    a.g.position.y = y + hop
    this.K.drive(a.g, dt, pose, rate)
    if ((t.stay -= dt) > 0) return
    this.offToy(a)
    a.trip = null
    if (t.isThanks) this.rejoice(a.p.id)
    t.end?.()
  }
  private offToy(a: Actor) {
    const play = a.trip?.play
    if (!play?.isOn) return
    play.isOn = false
    a.g.userData.sitting = false
    this.K.hand(a.g, null)
    this.stepOff(a, play.on.spots[play.i].at)
  }
  /** 노는 동안에만 공이 오간다 */
  private moveToys() {
    for (const q of this.place.toys) {
      if (!q.fx) continue
      const ts = q.spots.map(() => -1)
      for (const a of this.playersOf(q)) if (a.trip?.play?.isOn) ts[a.trip.play.i] = a.trip.t
      const at = this.motion.isCalm || ts.every((t) => t < 0) ? null : q.toy.move?.(this.clock, ts)
      q.fx.visible = !!at
      if (at) q.fx.position.set(...at)
    }
  }
  private visitStop(a: Actor, stop: Stop3d) {
    this.standUp(a)
    const end = () => {
      const { held } = a.g.userData
      this.walkToSpot(a, held === 'mug' || held === 'can' ? held : null)
    }
    if (!this.go(a, stop.at, { stay: between(3, 5), act: stop.act, ry: stop.ry, end })) this.settle(a)
  }
  /** 일하다가 옆자리 동료에게 들러 이야기한다 */
  private visit(a: Actor, all: readonly Actor[]): boolean {
    const mates = all.filter((b) => b !== a && b.p.act === 'work' && !b.trip && b.spot.kind === 'desk' && !this.chatOf(b) && (b.p.homeId === a.p.homeId || this.isFriend(a, b)))
    if (!mates.length) return false
    const close = mates.filter((b) => this.isFriend(a, b))
    const b = oneOf(close.length && Math.random() < FRIEND_FIRST ? close : mates)
    this.standUp(a)
    const at = b.spot.exit
    const ry = Math.atan2(b.spot.x - at[0], b.spot.z - at[1])
    const isOk = this.go(a, at, { stay: LINE_SECONDS * TALKS.work.lines, act: 'chat', ry, end: () => this.walkToSpot(a) })
    if (!isOk) this.settle(a)
    return true
  }

  // ── 방마다 하는 일 ──

  private at(room: string, i: number) {
    return [...this.actors.values()].find((a) => !a.isLeaving && a.spotKey === `${room}#${i}`)
  }
  private moveSeat(a: Actor, room: string, i: number, held: 'mug' | null) {
    const spot = this.place.seats.get(room)?.others[i]
    if (!spot) return
    this.standUp(a)
    a.spotKey = `${room}#${i}`
    a.spot = spot
    this.K.hand(a.g, held)
    this.walkToSpot(a)
  }
  /** 카페 줄: 맨 앞은 커피를 받아 자리로 가고, 뒤가 한 칸씩 당겨 선다. 줄이 비면 앉아 있던 직원이 다시 온다 */
  private serve(dt: number) {
    if (this.motion.isCalm || (this.serveLeft -= dt) > 0) return
    this.serveLeft = between(6, 11)
    for (const [room, { others }] of this.place.seats) {
      const line = others.flatMap((s, i) => (s.kind === 'queue' ? [i] : []))
      if (!line.length) continue
      const chairs = others.flatMap((s, i) => (s.kind === 'cafe' ? [i] : []))
      const front = this.at(room, line[0])
      const empty = chairs.filter((i) => !this.at(room, i))
      if (front && !front.trip && empty.length) this.moveSeat(front, room, oneOf(empty), 'mug')
      line.slice(1).forEach((from, k) => {
        const a = this.at(room, from)
        if (a && !a.trip && !this.at(room, line[k])) this.moveSeat(a, room, line[k], null)
      })
      const sitting = chairs.map((i) => this.at(room, i)).filter((a) => a && a !== front && !a.trip)
      if (!line.some((i) => this.at(room, i)) && sitting.length) this.moveSeat(oneOf(sitting)!, room, line[0], null)
    }
  }
  /** 둘이 마주 섰을 때만 공이 오간다 */
  private rally(t: number) {
    for (const b of this.place.balls) {
      const n = [...this.actors.values()].filter((a) => a.spot.kind === 'pong' && a.p.roomId === b.roomId && !a.trip && !a.isLeaving).length
      b.o.visible = n === 2 && !this.motion.isCalm
      if (!b.o.visible) continue
      const q = (t / PONG_SECONDS) % 2
      const u = q < 1 ? q : 2 - q
      b.o.position.set(b.from[0] + Math.sin(Math.floor(t / PONG_SECONDS) * 2.4) * 0.3 * Math.sin(u * Math.PI), 0.72 + Math.abs(Math.sin((u * 1.35 + 0.2) * Math.PI)) * 0.2, b.from[1] + (b.to[1] - b.from[1]) * u)
    }
  }

  // ── 자리 ──

  private seatFor(p: Person3d, taken: Map<string, Set<number>>): { key: string; spot: Seat } {
    const isHome = p.act === 'work' || p.act === 'stop' || p.act === 'off' || (p.act === 'wait' && p.roomId === p.homeId)
    const desk = this.place.seats.get(p.homeId)?.desks[p.seat]
    if (isHome && desk) return { key: `desk:${p.homeId}#${p.seat}`, spot: desk }
    const room = this.place.seats.get(p.roomId) ? p.roomId : p.homeId
    const seats = this.place.seats.get(room)?.others ?? []
    const used = setOf(taken, room)
    const isFree = (_: Seat, k: number) => !used.has(k)
    const standing = [...used].filter((k) => seats[k]?.kind === 'stand').length
    // 쉬는 직원은 앉을 곳이 없으면 두엇만 서 있고 나머지는 제 책상에서 쉰다 (모두 서 있으면 방이 사람으로 막힌다)
    let i = p.act === 'rest' && desk && standing >= STAND_MAX ? seats.findIndex((q, k) => q.kind !== 'stand' && isFree(q, k)) : seats.findIndex(isFree)
    if (i < 0 && p.act === 'rest' && desk) return { key: `desk:${p.homeId}#${p.seat}`, spot: desk }
    // 자리가 모자라면 마지막 자리 둘레에 한 사람씩 따로 선다
    if (i < 0) {
      const more = seats.length ? this.standsIn(room, seats) : []
      const k = more.findIndex((_, n) => !used.has(seats.length + n))
      if (k >= 0) {
        used.add(seats.length + k)
        return { key: `${room}#${seats.length + k}`, spot: more[k] }
      }
      // 방이 꽉 찼으면 제 책상으로, 책상도 없으면 다른 방의 빈자리로 — 남이 앉은 자리에 겹쳐 앉히지 않는다
      if (desk) return { key: `desk:${p.homeId}#${p.seat}`, spot: desk }
      for (const [id, { others }] of this.place.seats) {
        const k = others.findIndex((_, n) => !setOf(taken, id).has(n))
        if (k < 0) continue
        setOf(taken, id).add(k)
        return { key: `${id}#${k}`, spot: others[k] }
      }
      // 층 전체가 꽉 찼다: 드나드는 곳에 나란히 선다
      const line = setOf(taken, 'gate')
      const n = line.size
      line.add(n)
      const at: Point = [this.gate[0] + ((n % 2 ? 1 : -1) * Math.ceil(n / 2)) * STANDS_GAP, this.gate[1]]
      return { key: `gate#${n}`, spot: { kind: 'stand', x: at[0], z: at[1], ry: 0, exit: at } }
    }
    used.add(i)
    return { key: `${room}#${i}`, spot: seats[i] }
  }

  private readonly stands = new Map<string, Seat[]>()
  /** 자리가 모자랄 때 서 있을 곳: 마지막 자리에서 곧게 갈 수 있는 빈 바닥을 가까운 순으로 */
  private standsIn(room: string, seats: readonly Seat[]): Seat[] {
    const made = this.stands.get(room)
    if (made) return made
    const from = seats[seats.length - 1].exit
    const steps = Array.from({ length: STANDS_WIDE * 2 + 1 }, (_, n) => (n - STANDS_WIDE) * STANDS_GAP)
    const list = steps
      .flatMap((x) => steps.map((z): Point => [from[0] + x, from[1] + z]))
      .filter((q) => !this.nav.isStopped(q) && this.nav.wallGap(q) >= this.nav.keep && this.nav.isClear(from, q) && seats.every((o) => Math.hypot(o.exit[0] - q[0], o.exit[1] - q[1]) > STANDS_GAP - 0.05 && Math.hypot(o.x - q[0], o.z - q[1]) > STANDS_GAP - 0.05))
      .sort((p, q) => Math.hypot(p[0] - from[0], p[1] - from[1]) - Math.hypot(q[0] - from[0], q[1] - from[1]))
      .map((q, n): Seat => ({ kind: 'stand', x: q[0], z: q[1], ry: ((n * 7) % 6) - 3, exit: q }))
    this.stands.set(room, list)
    return list
  }

  private build(p: Person3d) {
    const MOOD: Record<Act3d, string> = { stop: 'sad', wait: 'open', rest: 'grin', work: 'smile', meet: 'smile', off: 'smile' }
    const g = this.K.person({ ...p.look, top: p.color, tag: p.color, big: 1, mood: MOOD[p.act] })
    g.scale.setScalar(SCALE)
    g.rotation.order = 'YXZ'
    return g
  }
  private lookKeyOf = (p: Person3d) => JSON.stringify([p.look, p.color, p.act])

  private spawn(p: Person3d, spotKey: string, spot: Seat): Actor {
    const g = this.build(p)
    this.group.add(g)
    const a: Actor = { p, g, lookKey: this.lookKeyOf(p), gait: gaitOf(p.id), spotKey, spot, isSeated: false, trip: null, isLeaving: false, body: newBody(g), phase: hashOf(p.id, 9) * 8, walked: 0, doing: null, hands: { t: 0, pose: {}, hy: 0 }, blinkAt: 0, shutUntil: 0, isDozing: false, hello: null, joy: 0, isThankful: false, drinkUntil: 0 }
    this.actors.set(p.id, a)
    return a
  }

  /** 표정·차림이 바뀌면 모형만 갈아 끼운다 (있던 자리·자세 그대로) */
  private refreshLook(a: Actor) {
    const key = this.lookKeyOf(a.p)
    if (key === a.lookKey) return
    a.lookKey = key
    const held = a.g.userData.held as Parameters<Models['hand']>[1]
    const g = this.build(a.p)
    if (a.isSeated || (a.trip?.play?.isOn && a.trip.play.on.spots[a.trip.play.i].isSeat)) this.K.sit(g)
    g.position.copy(a.g.position)
    g.rotation.copy(a.g.rotation)
    g.userData.cur = { ...a.g.userData.cur }
    g.userData.live = a.g.userData.live
    if (held) this.K.hand(g, held)
    a.g.removeFromParent()
    freeGeometry(a.g)
    a.g = g
    a.body.g = g
    this.group.add(g)
  }

  private remove(a: Actor) {
    a.g.removeFromParent()
    freeGeometry(a.g)
    if (this.actors.get(a.p.id) === a) this.actors.delete(a.p.id)
  }

  private leave(a: Actor) {
    a.isLeaving = true
    this.standUp(a)
    if (this.motion.isCalm || !this.go(a, this.gate, { haste: checkedBy(a.p.id) ? HASTE : 1, end: () => this.remove(a) })) this.remove(a)
  }

  private standUp(a: Actor) {
    this.offToy(a)
    a.trip = null
    a.doing = null
    this.K.hand(a.g, null)
    if (!a.isSeated) {
      // 러닝머신에서 내려온다
      if (a.spot.y && a.g.position.y) this.stepOff(a, a.spot.exit)
      return
    }
    a.isSeated = false
    a.g.userData.sitting = false
    a.g.userData.live = 1
    a.g.position.y = 0
    a.g.rotation.x = 0
    this.stepOff(a, a.spot.exit)
  }
  /** 자리에서 내려선다. 그 앞을 누가 지나고 있으면 바로 옆 빈 곳으로 */
  private stepOff(a: Actor, at: Point) {
    const [x, z] = freeNear(at, [...this.bodies(), ...this.others()].filter((b) => b !== a.body), this.nav)
    a.body.r = BODY
    this.K.shift(a.g, x, 0, z)
  }

  /** 자리에 앉히거나 세운다 */
  private settle(a: Actor, drink: 'mug' | 'can' | null = null) {
    const { spot, g } = a
    const isLive = !!g.userData.live
    a.isSeated = spot.sitY !== undefined
    if (a.isSeated) this.K.sit(g)
    if (isLive) this.K.shift(g, spot.x, spot.sitY ?? spot.y ?? 0, spot.z, spot.ry)
    else {
      g.position.set(spot.x, spot.sitY ?? spot.y ?? 0, spot.z)
      g.rotation.y = spot.ry
    }
    g.userData.live = 1
    const isResting = a.p.act === 'rest'
    const isReading = spot.kind === 'read' || (spot.kind !== 'stand' && this.place.seats.get(a.p.roomId)?.others.some((q) => q.kind === 'read'))
    if (a.p.act === 'work' && spot.kind === 'desk') {
      // 들고 온 음료는 한 모금 마시고 내려놓는다
      a.drinkUntil = 0
      if (drink) this.start(a, 'sip', 4.6)
      this.K.hand(g, drink)
      return
    }
    a.drinkUntil = drink ? DRINK_SECONDS : isResting && (!isReading || spot.kind === 'sofa') && spot.kind !== 'pong' ? between(...HOLD_SECONDS) : 0
    this.K.hand(g, drink ?? (spot.kind === 'boss' ? 'paper' : isResting && spot.kind === 'pong' ? 'bat' : isResting && isReading ? 'book' : isResting && spot.kind === 'sofa' && hashOf(a.p.id, 6) < 0.5 ? 'book' : isResting && (spot.kind === 'cafe' || spot.kind === 'stand') ? 'mug' : null))
  }

  private walkToSpot(a: Actor, drink: 'mug' | 'can' | null = null) {
    a.g.userData.live = 1
    if (drink) this.K.hand(a.g, drink)
    else if (isOwnProp(a.g.userData.held)) this.K.hand(a.g, null)
    if (a.spot.kind === 'boss') this.K.hand(a.g, 'paper')
    if (!this.go(a, a.spot.exit, { end: () => this.settle(a, drink) })) this.settle(a, drink)
  }

  private go(a: Actor, to: Point, o: Partial<Trip>): boolean {
    const path = this.nav.route([a.g.position.x, a.g.position.z], to)
    if (!path) return false
    rest(a.body)
    a.trip = { path, i: 0, stay: 0, t: 0, ...o }
    return true
  }

  /** 일하는 직원이 잠깐 자리를 떴다가 돌아온다 */
  private sendOut() {
    if (this.motion.isCalm || !this.place.stops.length) return
    const all = [...this.actors.values()]
    if (this.isBusyOutside(all)) return
    const free = all.filter((a) => a.p.act === 'work' && a.spot.kind === 'desk' && !a.trip && !this.chatOf(a) && !this.checkers.has(a.p.id))
    if (!free.length) return
    const a = oneOf(free)
    if (Math.random() < 0.4 && this.visit(a, all)) return
    const stop = this.stopFor(a, all)
    if (stop) this.visitStop(a, stop)
  }

  // ── 걷기 ──

  private stepTrip(a: Actor, dt: number) {
    const t = a.trip
    if (!t) return
    const to = t.path[t.i]
    if (to) {
      if (!a.trip?.play) this.greet(a)
      if (a.hello) return
      return this.stepTo(a, dt, t)
    }
    if (t.play) return this.stepPlay(a, t, t.play, dt)
    if (t.act === 'chat' && t.t === 0) this.meetMate(a)
    else if (t.t === 0 && t.act && t.act in MURMURS && this.hasRoom() && Math.random() < STOP_MURMUR) this.mumble(a, t.act as Murmur)
    t.t += dt
    if (t.ry !== undefined) turnTo(a.g, t.ry, Math.min(1, dt * 8))
    const chat = this.chatOf(a)
    this.K.drive(a.g, dt, chat ? this.chatPose(a, chat, dt) : this.poseAtStop(a, t), 13)
    if ((t.stay -= dt) > 0) return
    a.trip = null
    if (t.isThanks) this.rejoice(a.p.id)
    t.end?.()
  }

  /** 동료 자리에 닿으면 이야기를 시작한다. 그 사이 동료가 떠났으면 바로 돌아간다 */
  private meetMate(a: Actor) {
    const script = a.trip?.script
    if (script) {
      const mate = this.actors.get(script.b)
      if (mate && a.p.act === script.act && this.canChat(mate, script.act)) this.startScript(a, mate, script)
      else if (a.trip) a.trip.stay = 0.2
      return
    }
    const b = [...this.actors.values()].find((q) => q !== a && !q.trip && q.spot.kind === 'desk' && q.p.act === 'work' && !this.chatOf(q) && Math.hypot(q.g.position.x - a.g.position.x, q.g.position.z - a.g.position.z) < 1.4)
    if (b && a.p.act === 'work') this.startChat(a, b, 'work')
    else if (a.trip) a.trip.stay = 0.2
  }
  /** 한 걸음: 다른 사람과 벽을 비켜 간다. 간 거리만큼만 다리를 움직여 발이 미끄러지지 않는다 */
  private stepTo(a: Actor, dt: number, t: Trip) {
    const { g, gait } = a
    const { moved, dir } = walkOn(a.body, t, WALK_SPEED * gait.v * (t.haste ?? 1), g.rotation.y, dt, this.crowd, this.nav)
    turnTo(g, dir, Math.min(1, dt * 11))
    a.walked = (a.walked + (moved / (this.K.WALK_LEN * gait.a * g.scale.x)) * 8) % 8
    const held = g.userData.held
    const arms = held === 'paper' ? PAPER : held === 'mug' || held === 'can' ? MUG : undefined
    // 길을 비켜 주느라 선 동안에는 다리를 모은다
    if (a.body.speed < 0.12 && a.body.stuck > 0.2) this.K.drive(g, dt, arms ?? {}, 10)
    else this.K.drive(g, dt, this.K.walkAt(a.walked, arms, gait), 26)
  }

  private poseAtStop(a: Actor, t: Trip): Pose {
    if (t.act === 'give') {
      const maker = checkedBy(a.p.id)
      if (maker && this.checkers.get(maker)?.stage === 'passed') return this.K.motionAt('cheer', t.t % 2.4) ?? {}
      // 내밀어 보이고 고개를 끄덕인다
      return { ...PAPER, aLx: -0.95, aRx: -0.95, eLx: -0.7, eRx: -0.7, tx: 0.1, hx: t.t % 1.4 < 0.35 ? 0.24 : 0.04 }
    }
    if (t.act === 'coffee' || t.act === 'cooler') {
      if (t.t < 1.1) return { aRx: -0.95, eRx: -0.55, hx: 0.12 }
      this.K.hand(a.g, 'mug')
      return this.K.motionAt('coffee', t.t - 1.1) ?? MUG
    }
    if (t.act === 'vending') {
      // 단추를 누르고 → 몸을 숙여 꺼내고 → 들고 본다
      if (t.t < 0.8) return { aRx: -1.35, eRx: -0.35, hx: 0.05 }
      if (t.t < 1.9) return { aRx: -0.75, eRx: -0.2, tx: 0.55, hx: 0.15, hL: -0.35, kL: 0.5, hR: -0.35, kR: 0.5 }
      this.K.hand(a.g, 'can')
      return { ...MUG, hx: 0.18 }
    }
    if (t.act === 'shelf') {
      if (t.t < 0.9) return { aRx: -1.7, aRz: 0.15, eRx: -0.5, hx: -0.12 }
      this.K.hand(a.g, 'book')
      return this.K.motionAt('book', t.t - 0.9) ?? {}
    }
    if (t.act === 'whiteboard') {
      const k = Math.floor(t.t / 0.22) % 9
      return k > 6 ? { hz: 0.1, aRx: -0.5, eRx: -1.3 } : { aRx: -1.85, aRz: 0.1 - (k % 3) * 0.09, eRx: -0.35 - (k % 2) * 0.14, hx: -0.08 }
    }
    if (t.act === 'water') {
      this.K.hand(a.g, 'water')
      // 잎을 살펴보고 골고루 붓는다
      return t.t < 0.6 ? { hx: 0.22, tx: 0.08 } : { aRx: -1.15, aRz: Math.sin(t.t * 1.8) * 0.2, eRx: -0.35, eRz: -0.12, tx: 0.16, hx: 0.24, hy: Math.sin(t.t * 1.8) * 0.12 }
    }
    if (t.act === 'view') return t.t % 3.4 < 1.7 ? { tx: 0.3, hx: -0.06, aLx: 0.35, aLz: 0.1, eLx: -0.2, aRx: 0.35, aRz: -0.1, eRx: -0.2, hL: -0.16, hR: -0.16, hy: Math.sin(t.t * 1.6) * 0.25 } : { aRx: -1.3, aRz: 0.1 + Math.sin(t.t * 3) * 0.1, eRx: -0.2, hz: 0.12 }
    if (t.act === 'snack') {
      if (t.t < 0.9) return { aRx: -0.95, eRx: -0.4, tx: 0.25, hx: 0.2 }
      this.K.hand(a.g, 'cookie')
      return this.K.motionAt('coffee', (t.t - 0.9) % 2.6) ?? {}
    }
    if (t.act === 'pet') return { hL: -1.5, kL: 2, hR: -1.2, kR: 2.1, y: -0.2, tx: 0.34, aRx: -1 + Math.sin(t.t * 4) * 0.16, aRz: 0.05, eRx: -0.3, aLx: -0.7, eLx: -0.9, hx: 0.1, hz: Math.sin(t.t * 1.5) * 0.14 }
    if (t.act === 'printer') return t.t < 0.7 ? { aRx: -0.9, eRx: -0.5, hx: 0.2 } : { hx: 0.2, aLx: -0.2, eLx: -0.5 }
    return {}
  }

  // ── 자리에서 ──

  private blink(a: Actor, t: number) {
    if (t > a.blinkAt) {
      a.blinkAt = t + between(1.8, 5.5)
      a.shutUntil = t + 0.11
    }
    const eyes = a.g.userData.part?.eyes as T.Object3D | undefined
    // 꺼진 직원은 눈을 감고 있다
    if (eyes) eyes.scale.y = t < a.shutUntil || a.p.act === 'off' || a.isDozing ? 0.1 : 1
  }

  private pickTalker(dt: number) {
    const inMeeting = [...this.actors.values()].filter((a) => a.p.act === 'meet' && !a.trip && !a.isLeaving)
    if ((this.talkLeft -= dt) > 0 && inMeeting.some((a) => a.p.id === this.talkerId)) return
    this.talkerId = inMeeting.length ? oneOf(inMeeting).p.id : null
    this.talkLeft = between(3, 6.5)
  }

  private lookAt(a: Actor, o: T.Object3D): number {
    const d = Math.atan2(o.position.x - a.g.position.x, o.position.z - a.g.position.z) - a.g.rotation.y
    return Math.max(-0.95, Math.min(0.95, Math.atan2(Math.sin(d), Math.cos(d))))
  }

  private loop(name: 'raise' | 'scratch', t: number, gap: number): Pose | null {
    const [frames, sec] = this.K.PLAY[name]
    const length = frames.length * sec
    const at = t % (length + gap)
    return at < length ? this.K.motionAt(name, at) : null
  }

  /** 놀이방·카페 줄에서 하는 몸짓. 다른 자리면 null */
  private restPose(a: Actor, t: number, dt: number): [Pose, number] | null {
    const own = t + a.phase * 3
    switch (a.spot.kind) {
      case 'queue': {
        // 맨 앞은 주문하고, 뒤에서는 기웃거린다
        if (a.spot.ry === Math.PI) return [own % 5 < 2.2 ? { aRx: -1.05, aRz: 0.05, eRx: -0.5, hx: 0.06 } : { hx: -0.12, hy: own % 5 < 3.6 ? 0.25 : -0.2 }, 9]
        const c = own % 7
        return [c < 2.4 ? { hz: 0.12, hy: 0.35 } : c < 3.4 ? { aLx: -0.9, eLx: -1.5, eLz: 0.3, hx: 0.26 } : {}, 8]
      }
      case 'pong': {
        const isFar = a.spot.ry !== 0
        const q = (t / PONG_SECONDS) % 2
        // 공이 내 쪽 끝에 닿는 순간 휘두른다
        const gap = isFar ? Math.abs(q - 1) : Math.min(q, 2 - q)
        const swing = gap < 0.22 ? 1 - gap / 0.22 : 0
        return [{ aRx: -0.85 - swing * 0.5, aRz: 0.35 - swing * 0.75, eRx: -0.7, aLx: -0.35, eLx: -0.8, tx: 0.14, ty: swing * 0.22, hL: -0.18, kL: 0.35, hR: -0.18, kR: 0.35 }, 20]
      }
      case 'arcade': {
        const c = own % 9
        if (c > 7.6) return [K_CHEER, 14]
        const k = Math.floor(own / 0.17)
        return [{ aLx: -1, aLz: 0.05, eLx: -0.5, eLz: (k % 3) * 0.1 - 0.1, aRx: -1, aRz: -0.05, eRx: -0.5 - (k % 2) * 0.12, tx: 0.08, hx: 0.1, tz: Math.sin(own * 1.7) * 0.04 }, 18]
      }
      case 'run':
        a.walked = (a.walked + dt * 13) % 8
        return [this.K.walkAt(a.walked, { aLx: -0.5 + Math.sin(a.walked * 0.785) * 0.5, eLx: -1.5, aRx: -0.5 - Math.sin(a.walked * 0.785) * 0.5, eRx: -1.5 }, a.gait), 26]
      default:
        return null
    }
  }

  private pose(a: Actor, t: number, dt: number) {
    const { K } = this
    const { g, p } = a
    const rig = a.spot.kind === 'desk' ? a.spot.rig : undefined
    if (rig?.top) this.stepLift(a, rig, dt)
    if (checkedBy(p.id)) {
      // 넘겨 보고, 가까이 들여다보고, 갸웃한다
      const c = (t + a.phase) % 6.4
      return K.drive(g, dt, g.userData.held !== 'paper' ? { hy: 0.1 } : c < 2.4 ? { ...PAPER, hx: 0.3 } : c < 4.2 ? { ...PAPER, aLx: -0.95, aRx: -0.95, eLx: -0.75, eRx: -0.75, hx: 0.12 } : { ...PAPER, hx: 0.22, hz: 0.18, hy: -0.15 }, 8)
    }
    if ((this.cheerLeft > 0 || a.joy > 0) && (p.act === 'rest' || p.act === 'work')) return K.drive(g, dt, K.motionAt('cheer', (t + a.phase * 0.4) % 2.4) ?? {}, 15)
    if (p.act === 'meet') {
      const talker = this.talkerId ? this.actors.get(this.talkerId) : undefined
      if (talker === a) {
        if ((a.hands.t -= dt) < 0) a.hands = { t: between(0.5, 1.1), pose: oneOf(GESTURES), hy: between(-0.12, 0.12) }
        return K.drive(g, dt, { ...a.hands.pose, hy: a.hands.hy, hx: -0.04 }, 11)
      }
      const turn = talker ? this.lookAt(a, talker.g) : 0
      const isNodding = (t + a.phase) % 4.6 < 0.7 && (t % 0.35) < 0.18
      return K.drive(g, dt, { hy: turn, ty: turn * 0.18, hx: isNodding ? 0.2 : 0.03 }, 9)
    }
    if (p.act === 'wait') {
      if (a.spot.kind === 'boss') {
        const c = (t + a.phase) % 7.5
        return K.drive(g, dt, c < 0.9 ? { ...PAPER, hx: 0.34 } : c < 2.6 ? { ...PAPER, hx: 0.06 } : c < 3.7 ? { ...PAPER, aLx: -0.95, aRx: -0.95, eLx: -0.75, eRx: -0.75, tx: 0.13 } : { ...PAPER, hy: c < 6 ? 0.3 : -0.2 }, 8)
      }
      return K.drive(g, dt, this.loop('raise', t + a.phase * 2, 2.4) ?? { ...TYPE, tx: 0, hx: -0.12, hy: 0.15 }, 16)
    }
    if (p.act === 'stop') return K.drive(g, dt, this.loop('scratch', t + a.phase * 2, 2.2) ?? { ...TYPE, tx: 0.12, hx: 0.26 }, 15)
    if (p.act === 'off') return K.drive(g, dt, { ...TYPE, tx: 0.34, hx: 0.42, hz: 0.1 }, 6)
    const chat = this.chatOf(a)
    if (chat && rig && p.act === 'work') {
      // 의자째 상대 쪽으로 돌아앉는다
      const mate = this.actors.get(chat.a === p.id ? chat.b : chat.a)
      const d = mate ? Math.atan2(mate.g.position.x - a.spot.x, mate.g.position.z - a.spot.z) - a.spot.ry : 0
      rig.aim.turn = Math.max(-0.6, Math.min(0.6, Math.atan2(Math.sin(d), Math.cos(d)) * 0.6))
    }
    if (chat && (p.act === 'rest' || p.act === 'work')) return K.drive(g, dt, { ...(a.isSeated && p.act === 'rest' ? LEAN_BACK : {}), ...this.chatPose(a, chat, dt) }, 9)
    if (p.act === 'rest') {
      if (a.drinkUntil > 0 && (a.drinkUntil -= dt) <= 0) K.hand(g, null)
      if (a.isDozing) {
        this.quit(a)
        // 고개가 천천히 떨어졌다가 깜짝 들린다
        const c = (t + a.phase * 2) % 7
        return K.drive(g, dt, { ...SLEEP, hx: c < 6.3 ? 0.12 + Math.min(1, c / 5) * 0.34 : 0.04, hz: 0.16, tx: -0.2 + Math.sin(t * 1.5 + a.phase) * 0.018 }, c < 6.3 ? 3 : 12)
      }
      const own = this.restPose(a, t, dt)
      if (own) return K.drive(g, dt, ...own)
      const held = g.userData.held
      const back: Pose = a.isSeated ? LEAN_BACK : {}
      if (held === 'mug' || held === 'can') return K.drive(g, dt, { ...(a.spot.kind === 'cafe' ? {} : back), ...(K.motionAt('coffee', (t + a.phase * 3) % 6) ?? MUG) }, 8)
      if (held === 'book') return K.drive(g, dt, { ...K.motionAt('book', t + a.phase), ...back }, 8)
      if (!a.doing || (a.doing.t += dt) > a.doing.d) this.start(a, ...pickAct(menuFor(a.isSeated ? REST_MENU : STAND_MENU, a.p.tastes), a.doing?.k))
      return K.drive(g, dt, restAct(a.doing!, { K, isSeated: a.isSeated }), 9)
    }
    if (a.spot.kind !== 'desk') return K.drive(g, dt, { hy: 0.1 }, 9)
    if (!a.doing || (a.doing.t += dt) > a.doing.d) this.nextAct(a)
    const doing = a.doing!
    const { pose, turn = 0, tip = 0, hop = 0 } = deskAct(doing, dt, { K, isSeated: a.isSeated, screens: SCREENS[a.spot.gear?.desk ?? ''] ?? 1 })
    if (rig && a.isSeated) {
      rig.aim = { turn, tip }
      g.position.y = SEAT_Y + (this.motion.isCalm ? 0 : hop)
    }
    // 걷는 책상에서는 무엇을 하든 발은 걷는다. 발판과 같은 빠르기라 미끄러지지 않는다
    if (a.spot.gear?.desk === WALKING_DESK && !this.motion.isCalm) {
      a.walked = (a.walked + ((BELT_SPEED * dt) / (K.WALK_LEN * a.gait.a * g.scale.x)) * 8) % 8
      const { hL, kL, hR, kR, y } = K.walkAt(a.walked, null, a.gait)
      return K.drive(g, dt, { ...pose, hL, kL, hR, kR, y }, 24)
    }
    K.drive(g, dt, pose, FAST_ACTS.has(doing.k) ? 24 : 9)
  }
  private nextAct(a: Actor) {
    const gears = this.gearsOf(a)
    if (gears.length && Math.random() < GEAR_CHANCE) return this.start(a, oneOf(GEAR_ACTS[oneOf(gears)]), between(...GEAR_SECONDS))
    this.start(a, ...pickAct(DESK_MENU, a.doing?.k))
  }
}

const setOf = (m: Map<string, Set<number>>, k: string) => {
  let s = m.get(k)
  if (!s) m.set(k, (s = new Set()))
  return s
}
/** 'desk:방#자리'는 의자 나누기와 상관없다 */
const splitKey = (key: string): [string, number] => {
  const i = key.lastIndexOf('#')
  return key.startsWith('desk:') ? ['', -1] : [key.slice(0, i), Number(key.slice(i + 1))]
}
